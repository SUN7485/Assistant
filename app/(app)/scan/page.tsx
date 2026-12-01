import { need, isStudent } from '@/lib/me'
import { Scanner } from '@/components/Scanner'

export default async function Scan() {
  await need(isStudent)
  return (
    <>
      <h1 className="h">سجّل حضورك</h1>
      <section className="panel">
        <p className="muted small">في أول الحصة المدرس بيفتح كود على الشاشة. امسحه من هنا بموبايلك وانت في القاعة، والحضور بيتسجل باسمك وبالساعة.</p>
        <Scanner />
      </section>
    </>
  )
}
