-- Attendance by QR code, after an independent review.
--
--   * Reopening an ended class starts its clock again, with the late time chosen when reopening. Before,
--     a class opened by mistake in the morning and reopened at the real time counted everyone late from
--     the morning, and refused every scan once four hours had passed since then.
--   * A code is accepted for 10 to 15 seconds (the step now and the 2 before it), down from 15 to 20.
--   * A scan says when it came from a phone this student has never scanned from, though they have scanned
--     from another before. A student in the room who signs in as an absent friend (in a private tab, or on
--     their own phone) shows up this way on the teacher's screen. The phone's id is a cookie, so this is a
--     sign for the teacher to look at, not a refusal: clearing a phone's data does the same.

-- ---------- reopening starts the clock again ----------

create or replace function public.attendance_sessions_fixed() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.id <> old.id or new.group_id <> old.group_id or new.day <> old.day or new.secret <> old.secret
     or new.opened_by <> old.opened_by
     or (new.opened_at <> old.opened_at and not (old.closed_at is not null and new.closed_at is null)) then
    raise exception 'only the late time and whether a class is open can change';
  end if;
  if old.closed_at is not null and new.closed_at is null and old.day <> cairo_today() then
    raise exception 'a class from another day cannot be opened again';
  end if;
  return new;
end $$;

-- Opens today's class for the group. An ended one is opened again from now; one already open is left as it is.
create or replace function public.open_attendance_session(g uuid, late integer default 15) returns uuid
language plpgsql set search_path = public as $$
declare
  sid uuid;
begin
  insert into attendance_sessions (group_id, late_after, opened_by)
  values (g, greatest(0, least(120, coalesce(late, 15))), auth.uid())
  on conflict (group_id, day) do update set
    opened_at = case when attendance_sessions.closed_at is null then attendance_sessions.opened_at else now() end,
    late_after = case when attendance_sessions.closed_at is null then attendance_sessions.late_after else excluded.late_after end,
    closed_at = null
  returning id into sid;
  return sid;
end $$;

-- ---------- a shorter life for each code ----------

create or replace function public.attendance_step_fresh(step bigint) returns boolean
language sql stable set search_path = public as $$
  select step between floor(extract(epoch from now()) / 5)::bigint - 2 and floor(extract(epoch from now()) / 5)::bigint + 1
$$;

-- ---------- a phone new to this student ----------

alter table public.attendance_scans add column new_device boolean not null default false;

create or replace function public.scan_attendance(code text, device text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  parts text[] := string_to_array(coalesce(code, ''), '.');
  s attendance_sessions;
  g groups;
  t timestamptz := now();
  st text;
  n integer;
  prev attendance_scans;
  fresh boolean;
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

  -- scanned before, but never from this phone
  fresh := exists (select 1 from attendance_scans x where x.student_id = auth.uid())
       and not exists (select 1 from attendance_scans x where x.student_id = auth.uid() and x.device = scan_attendance.device);

  insert into attendance_scans (session_id, student_id, device, scanned_at, new_device)
  values (s.id, auth.uid(), device, t, fresh)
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

-- ---------- the app needs this version (it reads new_device) ----------

create or replace function public.schema_version() returns integer
language sql immutable as $$ select 7 $$;
