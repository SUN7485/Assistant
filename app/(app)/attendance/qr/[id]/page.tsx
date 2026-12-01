import Link from 'next/link'
import { notFound } from 'next/navigation'
import { can, need } from '@/lib/me'
import { closeQr, liveQr, openQr } from '@/app/actions/qr'
import { QrScreen } from '@/components/QrScreen'
import { Submit } from '@/components/Submit'
import { fDay, isId, today } from '@/lib/util'

/** The class's code on a screen (a projector, a laptop, or the teacher's phone held up), and who has scanned it. */
export default async function QrClass({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { sb } = await need((me) => can(me, 'attendance'))
  if (!isId(id)) notFound()
  const { data: s } = await sb.from('attendance_sessions').select('id, day, secret, late_after, closed_at, group:groups(id, name)').eq('id', id).maybeSingle()
  const live = s && (await liveQr(id))
  if (!s || !live) notFound()
  const back = `/attendance?g=${s.group.id}&d=${s.day}`

  return (
    <>
      <Link className="link back" href={back}>→ رجوع للحضور</Link>
      <div className="head">
        <div>
          <h1 className="h">حضور بالكود</h1>
          <div className="muted">{s.group.name} · {fDay(s.day)} · بعد {s.late_after} دقيقة من الفتح بيتسجل متأخر</div>
        </div>
      </div>
      <QrScreen key={s.id + (s.closed_at ? '-closed' : '')} sid={s.id} secret={s.secret} group={s.group.name} first={live} />
      {s.closed_at ? (
        <div className="actions sep">
          <Link className="btn sm" href={back}>شوف الحضور وعدّله</Link>
          {s.day === today() && (
            <form action={openQr}>
              <input type="hidden" name="group" value={s.group.id} />
              <Submit className="btn sm ghost2">افتح الكود تاني</Submit>
            </form>
          )}
        </div>
      ) : (
        <details className="sure">
          <summary>إنهاء الحصة</summary>
          <p>الكود هيقف، واللي مسجلش حضوره هيتكتب غياب. تقدر تعدّل أي حد بعدها من صفحة الحضور.</p>
          <form action={closeQr}>
            <input type="hidden" name="id" value={id} />
            <Submit className="btn sm danger">أيوه، أنهي الحصة</Submit>
          </form>
        </details>
      )}
    </>
  )
}
