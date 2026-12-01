'use client'
import { useEffect, useRef, useState } from 'react'
import { scanAttendance, type Scan } from '@/app/actions/qr'

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
declare global {
  interface Window { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }
}

/**
 * The live camera only: there is no way to pick a saved picture, so the code has to be in front of the phone now.
 * Android reads QR codes itself (BarcodeDetector); elsewhere, iPhones included, jsQR reads the camera's frames.
 */
export function Scanner() {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const run = useRef(0) // each opening of the camera; an older reading loop stops when it is no longer the current one
  const [state, setState] = useState<'idle' | 'starting' | 'looking' | 'sending' | 'done'>('idle')
  const [result, setResult] = useState<Scan | null>(null)
  const [hint, setHint] = useState('')

  const stop = () => {
    run.current++
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  useEffect(() => stop, [])

  async function start() {
    setResult(null)
    setHint('')
    setState('starting')
    const id = run.current
    let got: MediaStream
    try {
      got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    } catch (e) {
      if (run.current !== id) return // the page was left meanwhile
      setState('done')
      const denied = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
      setResult({
        ok: false,
        title: denied ? 'الكاميرا مقفولة' : 'الكاميرا مش شغالة',
        text: denied
          ? 'اسمح للمنصة تستخدم الكاميرا: من علامة القفل جنب العنوان، أو من إعدادات الموبايل للمتصفح، وبعدين جرّب تاني.'
          : 'مفيش كاميرا شغالة على الجهاز ده. سجّل من موبايلك، أو المدرس يسجّلك بنفسه.',
        retry: true,
      })
      return
    }
    const v = video.current
    // left the page (or cancelled) while the phone asked about the camera: let the camera go at once
    if (run.current !== id || !v) return got.getTracks().forEach((t) => t.stop())
    stream.current = got
    v.srcObject = got
    await v.play().catch(() => {})
    setState('looking')
    look(v, run.current)
  }

  // Read frames until a code of ours turns up, then send it once.
  async function look(v: HTMLVideoElement, id: number) {
    // some Androids have the detector but not for QR codes: then jsQR reads the frames
    const B = window.BarcodeDetector
    const native = B && (await B.getSupportedFormats?.().catch((): string[] => []))?.includes('qr_code') ? new B({ formats: ['qr_code'] }) : null
    const jsQR = native ? null : (await import('jsqr')).default
    const canvas = document.createElement('canvas')
    const g = canvas.getContext('2d', { willReadFrequently: true })!
    let other = 0
    while (stream.current && run.current === id) {
      let text = ''
      if (v.readyState >= 2 && v.videoWidth) {
        try {
          if (native) text = (await native.detect(v))[0]?.rawValue ?? ''
          else {
            const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
            canvas.width = Math.round(v.videoWidth * k)
            canvas.height = Math.round(v.videoHeight * k)
            g.drawImage(v, 0, 0, canvas.width, canvas.height)
            text = jsQR!(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' })?.data ?? ''
          }
        } catch {
          // a frame that could not be read; the next one will do
        }
      }
      if (run.current !== id) return // cancelled while this frame was being read
      if (text.startsWith('A1.')) return send(text)
      if (text && ++other > 3) setHint('ده كود تاني. وجّه الكاميرا لكود الحضور اللي على شاشة المدرس.')
      await new Promise((r) => setTimeout(r, native ? 120 : 180))
    }
  }

  async function send(code: string) {
    stop()
    setState('sending')
    try {
      setResult(await scanAttendance(code))
    } catch {
      setResult({ ok: false, title: 'الحضور متسجلش', text: 'في مشكلة في الاتصال. اتأكد إن النت شغال وجرّب تاني.', retry: true })
    }
    setState('done')
  }

  return (
    <div className="scanner">
      <div className={'camera' + (state === 'looking' || state === 'starting' ? ' on' : '')}>
        <video ref={video} playsInline muted aria-label="الكاميرا" />
        <span className="aim" aria-hidden="true" />
      </div>
      {state === 'idle' && (
        <button type="button" className="btn big" onClick={start}>افتح الكاميرا وامسح الكود</button>
      )}
      {state === 'starting' && <p className="muted">بنفتح الكاميرا…</p>}
      {state === 'looking' && (
        <>
          <p className="muted">وجّه الكاميرا لكود الحضور اللي على شاشة المدرس.</p>
          {hint && <p className="chip warn">{hint}</p>}
          <button type="button" className="btn sm ghost2" onClick={() => { stop(); setState('idle') }}>إلغاء</button>
        </>
      )}
      {state === 'sending' && <p className="muted">بنسجّل حضورك…</p>}
      {state === 'done' && result && (
        <div className={'panel scanres ' + (result.ok ? 'ok' : 'bad')} id="scan-result" role="status">
          <span className="mark big">{result.ok ? '✓' : '!'}</span>
          <h2>{result.title}</h2>
          <p>{result.text}</p>
          {result.retry && <button type="button" className="btn" onClick={start}>امسح تاني</button>}
        </div>
      )}
    </div>
  )
}
