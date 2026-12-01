'use server'

import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { can, getMe } from '@/lib/me'
import { all } from '@/lib/data'
import { back, byName, int, isId, str, today } from '@/lib/util'
import { staffOnly } from './shared'

// ---------- the teacher's screen ----------

/** Opens today's class for a group (or opens it again) and goes to its screen. */
export async function openQr(fd: FormData) {
  const gid = str(fd, 'group')
  const path = `/attendance?g=${gid}`
  const { sb } = await staffOnly((me) => can(me, 'attendance'), path)
  const late = int(fd, 'late')
  const { data: sid, error } = await sb.rpc('open_attendance_session', { g: gid, late: Number.isNaN(late) ? 15 : late })
  if (error || !sid) back(path, 'الحصة متفتحتش: ' + (error?.message ?? ''), true)
  redirect(`/attendance/qr/${sid}`)
}

/** Ends the class: whoever has not scanned is written down absent. */
export async function closeQr(fd: FormData) {
  const sid = str(fd, 'id')
  const path = `/attendance/qr/${sid}`
  const { sb } = await staffOnly((me) => can(me, 'attendance'), path)
  const { data: n, error } = await sb.rpc('close_attendance_session', { sid })
  if (error || n == null || n < 0) back(path, 'الحصة متقفلتش: ' + (error?.message ?? 'مش من حصصك'), true)
  back(path, n ? `الحصة خلصت — ${n === 1 ? 'طالب واحد اتسجل' : n === 2 ? 'طالبين اتسجلوا' : `${n} اتسجلوا`} غياب` : 'الحصة خلصت')
}

export type Live = {
  now: number // the server's clock, so the screen's code follows it rather than the device's
  closed: boolean
  stale: boolean // still open, but its day is over (or it opened 4 hours ago): nobody can scan it, it only needs ending
  scanned: { id: string; name: string; at: string; status: string; newDevice: boolean }[]
  missing: { id: string; name: string; status: string | null }[] // did not scan; status is what is recorded for them, if anything
}

/** Who has scanned so far and who has not, for the teacher's screen. Null when the class is not theirs. */
export async function liveQr(sid: string): Promise<Live | null> {
  const { sb, me } = await getMe()
  if (!can(me, 'attendance') || !isId(sid)) return null
  const { data: s } = await sb.from('attendance_sessions').select('group_id, day, opened_at, closed_at').eq('id', sid).maybeSingle()
  if (!s) return null
  const [roster, scans, marks] = await Promise.all([
    all((a, b) => sb.from('enrollments').select('student:profiles(id, full_name)', { count: 'exact' }).eq('group_id', s.group_id).order('student_id').range(a, b)),
    all((a, b) => sb.from('attendance_scans').select('student_id, scanned_at, new_device', { count: 'exact' }).eq('session_id', sid).order('student_id').range(a, b)),
    all((a, b) => sb.from('attendance').select('student_id, status', { count: 'exact' }).eq('group_id', s.group_id).eq('day', s.day).order('student_id').range(a, b)),
  ])
  const name = new Map(roster.map((r) => [r.student.id, r.student.full_name]))
  const status = new Map(marks.map((m) => [m.student_id, m.status]))
  const at = new Map(scans.map((x) => [x.student_id, x.scanned_at]))
  return {
    now: Date.now(),
    closed: !!s.closed_at,
    stale: !s.closed_at && (s.day !== today() || Date.now() > new Date(s.opened_at).getTime() + 4 * 3600_000),
    scanned: scans
      .map((x) => ({ id: x.student_id, name: name.get(x.student_id) ?? 'طالب خرج من المجموعة', at: x.scanned_at, status: status.get(x.student_id) ?? 'present', newDevice: x.new_device }))
      .sort((a, b) => b.at.localeCompare(a.at)),
    missing: roster.map((r) => ({ id: r.student.id, name: r.student.full_name, status: status.get(r.student.id) ?? null })).filter((x) => !at.has(x.id)).sort((a, b) => byName({ full_name: a.name }, { full_name: b.name })),
  }
}

// ---------- the student's scan ----------

export type Scan = { ok: boolean; title: string; text: string; retry: boolean }

const DEVICE = /^[A-Za-z0-9_-]{16,64}$/

/** A scanned code, checked by the database. The phone keeps a random id, so one phone marks one student per class. */
export async function scanAttendance(code: string): Promise<Scan> {
  const { sb, me } = await getMe()
  if (me.role !== 'student') return { ok: false, title: 'للطلاب بس', text: 'تسجيل الحضور بالكود للطلاب.', retry: false }
  const jar = await cookies()
  let device = jar.get('device')?.value ?? ''
  if (!DEVICE.test(device)) {
    device = randomBytes(18).toString('base64url')
    jar.set('device', device, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 400 * 24 * 3600 })
  }
  const { data, error } = await sb.rpc('scan_attendance', { code: String(code ?? '').slice(0, 200), device })
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, title: 'الحضور متسجلش', text: 'في مشكلة في الاتصال. جرّب تاني.', retry: true }
  }
  const r = data as { result?: string; group?: string; at?: string; status?: string }
  const group = r.group ? ` (${r.group})` : ''
  const when = r.at ? new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' }).format(new Date(r.at)) : ''
  const how = r.status === 'late' ? 'متأخر' : 'حاضر'
  revalidatePath('/my-attendance')
  switch (r.result) {
    case 'ok':
      return { ok: true, title: 'اتسجل حضورك', text: `${how}${group}${when ? ' — الساعة ' + when : ''}`, retry: false }
    case 'already':
      return { ok: true, title: 'انت مسجّل خلاص', text: `حضورك في الحصة دي اتسجل قبل كده${group}${when ? ' الساعة ' + when : ''}.`, retry: false }
    case 'expired':
      return { ok: false, title: 'الكود ده قديم', text: 'الكود بيتغيّر كل كام ثانية. امسح الكود اللي على الشاشة دلوقتي، مش صورة منه.', retry: true }
    case 'closed':
      return { ok: false, title: 'الحصة اتقفلت', text: `تسجيل الحضور بالكود خلص${group}. كلّم المدرس.`, retry: false }
    case 'not_in_group':
      return { ok: false, title: 'مش مجموعتك', text: `انت مش في المجموعة دي${group}. لو ده غلط كلّم الإدارة.`, retry: false }
    case 'device':
      return { ok: false, title: 'الموبايل ده سجّل لطالب تاني', text: 'كل طالب يسجّل حضوره من موبايله هو. لو موبايلك مش معاك، المدرس يسجّلك بنفسه.', retry: false }
    default:
      return { ok: false, title: 'ده مش كود الحضور', text: 'امسح الكود اللي المدرس فاتحه على الشاشة في الحصة.', retry: true }
  }
}
