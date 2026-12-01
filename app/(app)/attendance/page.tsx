import Link from 'next/link'
import { can, need } from '@/lib/me'
import { deleteAttendanceDay, saveAttendance } from '@/app/actions/daily'
import { openQr } from '@/app/actions/qr'
import { Submit } from '@/components/Submit'
import { all } from '@/lib/data'
import { byName, fDay, fTime, isDay, today } from '@/lib/util'

const CHOICES = [['present', 'حاضر'], ['late', 'متأخر'], ['absent', 'غايب']] as const

export default async function Attendance({ searchParams }: { searchParams: Promise<{ g?: string; d?: string }> }) {
  const { sb } = await need((me) => can(me, 'attendance'))
  const { g: asked, d } = await searchParams
  const { data: groups } = await sb.from('groups').select('id, name').is('archived_at', null).order('created_at')
  const g = groups?.find((x) => x.id === asked) ?? groups?.[0]
  if (!g) return (<><h1 className="h">الحضور والغياب</h1><p className="empty">مفيش مجموعات لسه.</p></>)
  const day = d && isDay(d) && d <= today() ? d : today()
  const [roster, taken, { data: past }, { data: qr }] = await Promise.all([
    all((a, b) => sb.from('enrollments').select('student:profiles(id, full_name)', { count: 'exact' }).eq('group_id', g.id).order('student_id').range(a, b)),
    all((a, b) => sb.from('attendance').select('student_id, status', { count: 'exact' }).eq('group_id', g.id).eq('day', day).order('student_id').range(a, b)),
    sb.from('attendance').select('day').eq('group_id', g.id).order('day', { ascending: false }).limit(400),
    sb.from('attendance_sessions').select('id, closed_at, opened_at').eq('group_id', g.id).eq('day', day).maybeSingle(),
  ])
  // Who scanned the class's code, and when
  const scans = qr ? await all((a, b) => sb.from('attendance_scans').select('student_id, scanned_at, new_device', { count: 'exact' }).eq('session_id', qr.id).order('student_id').range(a, b)) : []
  const scannedAt = new Map(scans.map((x) => [x.student_id, x]))
  const students = roster.map((r) => r.student).sort(byName)
  const was = new Map(taken.map((r) => [r.student_id, r.status]))
  const days = [...new Set((past ?? []).map((r) => r.day))].slice(0, 6)
  // With a code opened for the class, whoever has nothing recorded did not scan it: absent until changed.
  const unset = qr ? 'absent' : 'present'

  return (
    <>
      <h1 className="h">الحضور والغياب</h1>
      {(groups?.length ?? 0) > 1 && (
        <div className="chips">
          {groups!.map((x) => (
            <Link key={x.id} href={`/attendance?g=${x.id}&d=${day}`} className={'chipbtn' + (x.id === g.id ? ' on' : '')}>{x.name}</Link>
          ))}
        </div>
      )}
      <form className="row" method="get">
        <input type="hidden" name="g" value={g.id} />
        <label className="fld inline"><span>يوم الحصة</span><input type="date" id="d" name="d" defaultValue={day} max={today()} /></label>
        <button className="btn sm ghost2">افتح اليوم ده</button>
      </form>
      {days.length > 0 && (
        <div className="chips small">
          <span className="muted">حصص اتسجلت:</span>
          {days.map((x) => <Link key={x} className={'chipbtn' + (x === day ? ' on' : '')} href={`/attendance?g=${g.id}&d=${x}`}>{fDay(x)}</Link>)}
        </div>
      )}
      {(day === today() || qr) && (
        <section className="panel qrpanel">
          {!qr ? (
            <form action={openQr} className="row">
              <input type="hidden" name="group" value={g.id} />
              <div>
                <h2>حضور بالكود (QR)</h2>
                <p className="muted small">افتح كود على الشاشة، وكل طالب يمسحه من حسابه على موبايله وهو في القاعة. الكود بيتغيّر كل 5 ثواني، فصورته مبتنفعش برّه.</p>
              </div>
              <label className="fld inline"><span>يتسجل متأخر بعد</span>
                <select id="qr-late" name="late" defaultValue="15">{[5, 10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} دقيقة</option>)}</select>
              </label>
              <Submit>افتح كود الحضور</Submit>
            </form>
          ) : (
            <div className="row">
              <div>
                <h2>حضور بالكود (QR)</h2>
                <p className="muted small">
                  اتفتح {fTime(qr.opened_at)} · سجّل {scans.length} من {students.length}
                  {qr.closed_at ? ` · اتقفل ${fTime(qr.closed_at)}` : ' · لسه مفتوح'}
                </p>
              </div>
              <Link className={'btn sm' + (qr.closed_at ? ' ghost2' : '')} href={`/attendance/qr/${qr.id}`}>
                {qr.closed_at ? 'تفاصيل الكود' : day === today() ? 'ارجع لشاشة الكود' : 'أنهي الحصة دي'}
              </Link>
            </div>
          )}
        </section>
      )}
      <form action={saveAttendance} className="panel" key={g.id + day}>
        <input type="hidden" name="group" value={g.id} />
        <input type="hidden" name="day" value={day} />
        {qr && <input type="hidden" name="qr" value="1" />}
        <div className="row">
          <h2>{fDay(day)}</h2>
          <span className="muted small">
            {qr
              ? 'اللي مسحوا الكود متسجلين. اللي هتغيّره بس هو اللي هيتحفظ.'
              : taken.length ? 'الحصة دي متسجلة، وأي تعديل هيتحفظ عليها.' : 'الكل متعلّم حاضر. غيّر الغايب والمتأخر بس.'}
          </span>
        </div>
        {students.length ? (
          <ul className="list roll">
            {students.map((s) => (
              <li key={s.id}>
                <div>
                  <b>{s.full_name}</b>
                  {scannedAt.has(s.id) && (
                    <div className="muted small">
                      مسح الكود {fTime(scannedAt.get(s.id)!.scanned_at)}
                      {scannedAt.get(s.id)!.new_device && <span className="chip warn" title="الطالب ده مسح قبل كده من موبايل تاني">موبايل جديد</span>}
                    </div>
                  )}
                </div>
                {/* what was shown: with a code open, only what the teacher changes is saved, so a student who scans meanwhile is not overwritten */}
                <input type="hidden" name={'o_' + s.id} value={was.get(s.id) ?? unset} />
                <div className="seg" role="radiogroup" aria-label={s.full_name}>
                  {CHOICES.map(([v, label]) => (
                    <label className={'segb ' + v} key={v}>
                      <input type="radio" name={'s_' + s.id} value={v} defaultChecked={(was.get(s.id) ?? unset) === v} />
                      {label}
                    </label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">المجموعة دي مفيهاش طلاب لسه.</p>
        )}
        {!!students.length && <div><Submit>حفظ الحضور</Submit></div>}
      </form>
      {taken.length > 0 && (
        <details className="sure">
          <summary>الحصة اتسجلت في يوم غلط؟</summary>
          <p>هيتمسح حضور {fDay(day)} للمجموعة دي كله، وتسجله تاني في اليوم الصح.</p>
          <form action={deleteAttendanceDay}>
            <input type="hidden" name="group" value={g.id} />
            <input type="hidden" name="day" value={day} />
            <Submit className="btn sm danger">امسح حضور اليوم ده</Submit>
          </form>
        </details>
      )}
    </>
  )
}
