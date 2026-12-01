'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import qrcode from 'qrcode-generator'
import { liveQr, type Live } from '@/app/actions/qr'

/** Seconds each code lasts. The database (attendance_step_fresh) takes the current one and the 3 before it. */
const STEP = 5

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const time = (iso: string) =>
  new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' }).format(new Date(iso))

/** "A1.<class>.<step>.<signature>", signed the way the database checks it (attendance_code_ok). */
async function sign(key: CryptoKey, sid: string, step: number) {
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${sid}.${step}`))
  return `A1.${sid}.${step}.${hex(mac).slice(0, 20)}`
}

/** The code as a QR picture: dark squares on white whatever the theme, with the quiet border scanners need. */
function Qr({ text }: { text: string }) {
  const d = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    const n = q.getModuleCount()
    let path = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`
    return { n, path }
  }, [text])
  return (
    <svg className="qr" viewBox={`-4 -4 ${d.n + 8} ${d.n + 8}`} shapeRendering="crispEdges" role="img" aria-label="كود الحضور">
      <rect x="-4" y="-4" width={d.n + 8} height={d.n + 8} fill="#fff" />
      <path d={d.path} fill="#000" />
    </svg>
  )
}

export function QrScreen({ sid, secret, group, first }: { sid: string; secret: string; group: string; first: Live }) {
  const [live, setLive] = useState(first)
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(STEP)
  const [problem, setProblem] = useState('')
  const offset = useRef(0) // the server's clock minus this device's
  const box = useRef<HTMLDivElement>(null)
  const router = useRouter()

  // Follow the server's clock: a teacher's laptop a minute off would otherwise show codes the database refuses.
  useEffect(() => {
    offset.current = first.now - Date.now()
  }, [first.now])

  // A new code every STEP seconds, while the class is open.
  useEffect(() => {
    if (live.closed || live.stale) return
    let key: CryptoKey | null = null, shown = -1, stop = false
    const tick = async () => {
      if (stop) return
      // signing needs a secure page (https); a page opened by a bare address on the local network is not one
      if (!globalThis.crypto?.subtle) return setProblem('المتصفح ده مش بيقدر يعمل الكود. افتح المنصة من Chrome أو Safari بعنوانها الأصلي (https).')
      const now = Date.now() + offset.current
      const step = Math.floor(now / 1000 / STEP)
      setLeft(Math.ceil(STEP - ((now / 1000) % STEP)))
      if (step === shown) return
      key ??= await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      shown = step
      const c = await sign(key, sid, step)
      if (!stop) setCode(c)
    }
    tick()
    const t = setInterval(tick, 250)
    return () => { stop = true; clearInterval(t) }
  }, [live.closed, live.stale, secret, sid])

  // Who has scanned, every few seconds, and the server's clock again with it.
  useEffect(() => {
    if (live.closed) return
    let stop = false
    const t = setInterval(async () => {
      const sent = Date.now()
      try {
        const next = await liveQr(sid)
        if (stop) return
        if (!next) return router.refresh() // the class was taken back (its day deleted): the page says so
        offset.current = next.now - (sent + Date.now()) / 2
        setLive(next)
        if (next.closed) router.refresh()
      } catch {
        // a dropped connection: the code keeps changing, and the list catches up on the next try
      }
    }, 3000)
    return () => { stop = true; clearInterval(t) }
  }, [live.closed, sid, router])

  // Keep the screen on while it is being scanned (phones and laptops that allow it).
  useEffect(() => {
    if (live.closed || live.stale || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null, done = false
    // a lock granted after leaving is let go at once
    const take = () => navigator.wakeLock.request('screen').then((l) => { if (done) l.release().catch(() => {}); else lock = l }, () => {})
    take()
    const again = () => document.visibilityState === 'visible' && take()
    document.addEventListener('visibilitychange', again)
    return () => { done = true; document.removeEventListener('visibilitychange', again); lock?.release().catch(() => {}) }
  }, [live.closed, live.stale])

  const total = live.scanned.length + live.missing.length
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())?.catch(() => {})

  return (
    <div className="qrscreen" ref={box}>
      {live.closed ? (
        <div className="panel qrdone">
          <span className="mark big">✓</span>
          <h2>الحصة خلصت</h2>
          <p className="muted">مسح الكود {live.scanned.length} من {total}. اللي ممسحش ومكانش متسجل له حاجة اتكتب غياب، وتقدر تعدّل أي حد من صفحة الحضور.</p>
        </div>
      ) : live.stale ? (
        <div className="panel qrdone">
          <span className="mark big">!</span>
          <h2>الكود ده خلص</h2>
          <p className="muted">الحصة دي لسه متقفلتش، والكود مبقاش ينفع يتمسح. أنهي الحصة من تحت عشان اللي ممسحش يتسجل غياب.</p>
        </div>
      ) : (
        <div className="qrcard">
          {problem ? <p className="panel error">{problem}</p> : code ? <Qr text={code} /> : <div className="qr wait" />}
          <div className="qrtimer" aria-hidden="true"><span style={{ width: `${(left / STEP) * 100}%` }} /></div>
          <p className="qrhow">
            <b>{group}</b> — افتح المنصة على موبايلك ← <b>سجّل حضورك</b> ← وجّه الكاميرا للكود
          </p>
          <p className="muted small">الكود بيتغيّر كل {STEP} ثواني، فصورته مبتنفعش برّه الحصة.</p>
        </div>
      )}

      <div className="panel qrlist">
        <div className="row">
          <h2>سجّلوا <span id="qr-count">{live.scanned.length}</span> من {total}</h2>
          {!live.closed && !live.stale && <button type="button" className="btn sm ghost2" onClick={full}>ملء الشاشة</button>}
        </div>
        <p className="muted small">قارن العدد ده بالموجودين في القاعة. «موبايل جديد» يعني الطالب ده مسح قبل كده من موبايل تاني: اتأكد إنه موجود.</p>
        {live.scanned.length ? (
          <ul className="list" id="qr-scanned">
            {live.scanned.map((s) => (
              <li key={s.id}>
                <b>{s.name}</b>
                <span className="actions">
                  {s.newDevice && <span className="chip warn" title="الطالب ده مسح قبل كده من موبايل تاني">موبايل جديد</span>}
                  <span className="muted small">{time(s.at)}</span>
                  <span className={'chip ' + (s.status === 'late' ? 'warn' : 'ok')}>{s.status === 'late' ? 'متأخر' : 'حاضر'}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">لسه محدش سجّل.</p>
        )}
        {live.missing.length > 0 && (
          <details className="add">
            <summary>{live.closed ? 'ممسحوش الكود' : 'لسه مسجلوش'} ({live.missing.length})</summary>
            <ul className="list">
              {live.missing.map((s) => (
                <li key={s.id}>
                  {s.name}
                  {s.status && <span className={'chip ' + (s.status === 'absent' ? 'bad' : s.status === 'late' ? 'warn' : 'ok')}>{s.status === 'absent' ? 'غايب' : s.status === 'late' ? 'متأخر' : 'حاضر'}</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  )
}
