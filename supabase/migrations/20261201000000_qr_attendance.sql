-- Attendance by QR code: the teacher opens the class on a screen, each student scans it from the app.
--
-- Against a photo of the code being passed to someone who is not in the room:
--   * the code on the screen changes every 5 seconds, and the database accepts one for about 15 seconds,
--     so a photo sent on WhatsApp has expired by the time it arrives
--   * it is signed with a secret that only the class's teacher and the manager can read, so it cannot be made up
--   * it means nothing to a phone's camera: only the app's scanner, signed in as a student of that group, can use it
--   * one phone marks one student per class, so a student in the room cannot sign in as a friend and scan again
--   * it works only while the class is open, and the teacher sees how many have scanned against who is in the room
-- Whoever has not scanned when the teacher ends the class is written down absent.

create extension if not exists pgcrypto with schema extensions;

-- ---------- tables ----------

-- One per group and day. Reopening a class the same day (ended by mistake) opens the same one again.
create table public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  day date not null default public.cairo_today(),
  secret text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  late_after integer not null default 15 check (late_after between 0 and 120),  -- minutes after opening
  opened_by uuid not null default auth.uid() references public.profiles (id),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (group_id, day)
);

-- Who scanned, when, and from which phone (a random id the app keeps on the phone).
create table public.attendance_scans (
  session_id uuid not null references public.attendance_sessions (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  device text not null check (length(device) between 16 and 64),
  scanned_at timestamptz not null default now(),
  primary key (session_id, student_id),
  unique (session_id, device)
);
create index on public.attendance_scans (student_id);

-- ---------- row-level security ----------

alter table public.attendance_sessions enable row level security;
alter table public.attendance_scans enable row level security;

-- The secret is in the row, so only those who may take this group's attendance read it. Students never do.
create policy attendance_sessions_read on public.attendance_sessions for select to authenticated
  using (is_admin() or (teaches_group(group_id) and teacher_can('attendance')));
create policy attendance_sessions_insert on public.attendance_sessions for insert to authenticated
  with check (
    (is_admin() or (teaches_group(group_id) and teacher_can('attendance') and opened_by = auth.uid()))
    and day = cairo_today()
    and exists (select 1 from groups g where g.id = group_id and g.archived_at is null));
create policy attendance_sessions_update on public.attendance_sessions for update to authenticated
  using (is_admin() or (teaches_group(group_id) and teacher_can('attendance')))
  with check (is_admin() or (teaches_group(group_id) and teacher_can('attendance')));
create policy attendance_sessions_delete on public.attendance_sessions for delete to authenticated
  using (is_admin() or (teaches_group(group_id) and teacher_can('attendance') and day >= cairo_today() - 14));

-- Scans are written only by scan_attendance below. A student reads their own; staff read their classes'.
create policy attendance_scans_read on public.attendance_scans for select to authenticated
  using (student_id = auth.uid()
         or exists (select 1 from attendance_sessions s where s.id = session_id));  -- that table's own rule decides

-- A class keeps its group, day, secret and opening time; only its late time and whether it is open change.
create function public.attendance_sessions_fixed() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.id <> old.id or new.group_id <> old.group_id or new.day <> old.day or new.secret <> old.secret
     or new.opened_by <> old.opened_by or new.opened_at <> old.opened_at then
    raise exception 'only the late time and whether a class is open can change';
  end if;
  if old.closed_at is not null and new.closed_at is null and old.day <> cairo_today() then
    raise exception 'a class from another day cannot be opened again';
  end if;
  return new;
end $$;
revoke execute on function public.attendance_sessions_fixed() from public, anon;
create trigger attendance_sessions_fixed before update on public.attendance_sessions
  for each row execute function public.attendance_sessions_fixed();

-- ---------- the code on the screen ----------

-- The code is "A1.<class id>.<step>.<signature>". A step is 5 seconds of the database's clock (the teacher's
-- screen corrects for its own clock); the signature is the first 20 hex digits of HMAC-SHA256("<class id>.<step>", secret).
create function public.attendance_code_ok(sid uuid, step bigint, sig text, secret text) returns boolean
language sql immutable set search_path = public as $$
  select left(encode(extensions.hmac(sid::text || '.' || step::text, secret, 'sha256'), 'hex'), 20) = sig
$$;

-- How old a code may be: the step now and the 3 before it (15 to 20 seconds), and one ahead for a fast clock.
create function public.attendance_step_fresh(step bigint) returns boolean
language sql stable set search_path = public as $$
  select step between floor(extract(epoch from now()) / 5)::bigint - 3 and floor(extract(epoch from now()) / 5)::bigint + 1
$$;

-- ---------- opening and ending a class (as the caller, so the rules above decide) ----------

-- Opens today's class for the group, or opens it again if it was ended. Returns its id.
create function public.open_attendance_session(g uuid, late integer default 15) returns uuid
language plpgsql set search_path = public as $$
declare
  sid uuid;
begin
  insert into attendance_sessions (group_id, late_after, opened_by)
  values (g, greatest(0, least(120, coalesce(late, 15))), auth.uid())
  on conflict (group_id, day) do update set closed_at = null
  returning id into sid;
  return sid;
end $$;

-- Ends the class and writes down absent every student of the group with nothing recorded for the day.
-- Returns how many were written absent, or -1 when the class is not the caller's to end.
create function public.close_attendance_session(sid uuid) returns integer
language plpgsql set search_path = public as $$
declare
  s attendance_sessions;
  n integer;
begin
  select * into s from attendance_sessions where id = sid for update;
  if not found then return -1; end if;
  update attendance_sessions set closed_at = coalesce(closed_at, now()) where id = sid;
  insert into attendance (group_id, student_id, day, status, recorded_by)
  select s.group_id, e.student_id, s.day, 'absent', auth.uid()
  from enrollments e where e.group_id = s.group_id
  on conflict (group_id, student_id, day) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- scanning (the database checks everything; a student cannot write attendance otherwise) ----------

-- result: ok | already | expired | bad | closed | not_in_group | device | not_student
create function public.scan_attendance(code text, device text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  parts text[] := string_to_array(coalesce(code, ''), '.');
  s attendance_sessions;
  g groups;
  t timestamptz := now();
  st text;
  n integer;
  prev attendance_scans;
begin
  if my_role() is distinct from 'student' then return jsonb_build_object('result', 'not_student'); end if;
  if coalesce(array_length(parts, 1), 0) <> 4 or parts[1] <> 'A1'
     or parts[2] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or parts[3] !~ '^[0-9]{1,12}$' or parts[4] !~ '^[0-9a-f]{20}$' then
    return jsonb_build_object('result', 'bad');
  end if;
  select * into s from attendance_sessions where id = parts[2]::uuid;
  -- the signature first, so a made-up code is told it is wrong rather than late
  if not found or not attendance_code_ok(s.id, parts[3]::bigint, parts[4], s.secret) then
    return jsonb_build_object('result', 'bad');
  end if;
  select * into g from groups where id = s.group_id;
  if not attendance_step_fresh(parts[3]::bigint) then
    return jsonb_build_object('result', 'expired', 'group', g.name);
  end if;
  if not exists (select 1 from enrollments e where e.group_id = s.group_id and e.student_id = auth.uid()) then
    return jsonb_build_object('result', 'not_in_group', 'group', g.name);
  end if;
  select * into prev from attendance_scans where session_id = s.id and student_id = auth.uid();
  if found then
    return jsonb_build_object('result', 'already', 'group', g.name, 'at', prev.scanned_at,
      'status', (select status from attendance where group_id = s.group_id and student_id = auth.uid() and day = s.day));
  end if;
  if s.closed_at is not null or s.day <> cairo_today() or t > s.opened_at + interval '4 hours' or g.archived_at is not null then
    return jsonb_build_object('result', 'closed', 'group', g.name);
  end if;
  if device is null or length(device) not between 16 and 64 then return jsonb_build_object('result', 'bad'); end if;

  insert into attendance_scans (session_id, student_id, device, scanned_at)
  values (s.id, auth.uid(), device, t)
  on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then
    -- either this student a moment ago in another tab, or this phone for someone else
    if exists (select 1 from attendance_scans where session_id = s.id and student_id = auth.uid()) then
      return jsonb_build_object('result', 'already', 'group', g.name);
    end if;
    return jsonb_build_object('result', 'device', 'group', g.name);
  end if;

  st := case when t > s.opened_at + make_interval(mins => s.late_after) then 'late' else 'present' end;
  -- A teacher's own entry stands, unless it says absent (written when the class was ended, before this scan).
  insert into attendance (group_id, student_id, day, status, recorded_by, recorded_at)
  values (s.group_id, auth.uid(), s.day, st, s.opened_by, t)
  on conflict (group_id, student_id, day) do update
    set status = excluded.status, recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at
    where attendance.status = 'absent';
  return jsonb_build_object('result', 'ok', 'group', g.name, 'at', t,
    'status', (select status from attendance where group_id = s.group_id and student_id = auth.uid() and day = s.day));
end $$;

revoke execute on function
  public.attendance_code_ok(uuid, bigint, text, text), public.attendance_step_fresh(bigint),
  public.open_attendance_session(uuid, integer), public.close_attendance_session(uuid), public.scan_attendance(text, text)
  from public, anon;
grant execute on function
  public.attendance_code_ok(uuid, bigint, text, text), public.attendance_step_fresh(bigint),
  public.open_attendance_session(uuid, integer), public.close_attendance_session(uuid), public.scan_attendance(text, text)
  to authenticated;

-- ---------- the app needs this version ----------

create or replace function public.schema_version() returns integer
language sql immutable as $$ select 6 $$;
