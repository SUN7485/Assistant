'use client'
import { useEffect, useRef, useState } from 'react'
import { solutionLinks } from '@/app/actions/files'
import { fileName } from '@/lib/pdf'
import { pdfFile, solutionPages, tablePages, toCsv, type Row, type Solution, type Tone } from '@/lib/sheets'

const now = () => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' }).format(new Date())
const FOOT = () => `مساعد المدرس · اتعمل ${now()}`

/** A file made in the browser: being made, then ready to save or share. */
function useFile() {
  const [busy, setBusy] = useState('')
  const [ready, setReady] = useState<{ file: File; url: string } | null>(null)
  const [err, setErr] = useState('')
  const made = useRef('')
  useEffect(() => () => { if (made.current) URL.revokeObjectURL(made.current) }, [])

  async function make(what: string, build: (say: (s: string) => void) => Promise<File | null>) {
    if (made.current) URL.revokeObjectURL(made.current)
    made.current = ''
    setReady(null)
    setErr('')
    setBusy(what)
    try {
      const file = await build(setBusy)
      if (file) {
        made.current = URL.createObjectURL(file)
        setReady({ file, url: made.current })
      }
    } catch {
      setErr('الملف متعملش. اتأكد إن النت شغال وجرّب تاني.')
    }
    setBusy('')
  }
  const share = ready && typeof navigator !== 'undefined' && navigator.canShare?.({ files: [ready.file] })
  const view = (
    <>
      {busy && <p className="muted" role="status">{busy}</p>}
      {err && <p className="error">{err}</p>}
      {ready && (
        <div className="ready" id="download-ready">
          <a className="btn" href={ready.url} download={ready.file.name}>حمّل الملف ↓</a>
          {share && <button type="button" className="btn ghost2" onClick={() => navigator.share({ files: [ready.file] }).catch(() => {})}>ابعته (واتساب وغيره)</button>}
          <span className="muted small">{ready.file.name} · {Math.max(1, Math.round(ready.file.size / 1024))} ك.ب</span>
        </div>
      )}
    </>
  )
  return { make, busy: !!busy, view }
}

const progress = (say: (s: string) => void) => (done: number, total: number) => say(`بنجهّز الصفحات… ${done} من ${total}`)

export type GradeRow = {
  name: string
  status: 'graded' | 'waiting' | 'missing'
  sent?: string
  g?: { correct: number; wrong: number; unclear: number; blank: number; pct: number }
}

const STATUS: Record<GradeRow['status'], [string, Tone]> = { graded: ['اتصحح', 'ok'], waiting: ['مستني تصحيح', 'warn'], missing: ['مبعتش', 'bad'] }

/** On a homework's page: its grades by name (PDF or Excel), and its students' solutions in one PDF. */
export function HomeworkDownloads(p: { id: string; title: string; group: string; questions: number; made: string; rows: GradeRow[]; photos: boolean }) {
  const { make, busy, view } = useFile()
  const graded = p.rows.filter((r) => r.g)
  const sent = p.rows.filter((r) => r.status !== 'missing').length
  const waiting = p.rows.filter((r) => r.status === 'waiting').length
  const avg = graded.length ? Math.round(graded.reduce((a, r) => a + r.g!.pct, 0) / graded.length) : null
  const base = `${p.title} - ${p.group}`

  const gradesPdf = () =>
    make('بنجهّز الدرجات…', async () => {
      const rows: Row[] = p.rows.map((r, i) => ({
        cells: [String(i + 1), r.name, ...(r.g ? [r.g.correct, r.g.wrong, r.g.unclear, r.g.blank].map(String) : ['—', '—', '—', '—']), r.g ? `${r.g.pct}%` : '—', STATUS[r.status][0]],
        tones: ['', '', r.g ? 'ok' : '', r.g ? 'bad' : '', r.g?.unclear ? 'warn' : '', '', '', STATUS[r.status][1]],
      }))
      const pages = await tablePages({
        title: `درجات: ${p.title}`,
        lines: [
          `${p.group} · ${p.questions} سؤال · الواجب اتعمل ${p.made}`,
          `بعتوا ${sent} من ${p.rows.length} · اتصحح ${graded.length} · مستني تصحيح ${waiting}${avg == null ? '' : ` · متوسط النسبة ${avg}%`}`,
          'النسبة = الصح من (الصح + الغلط). غير المفهوم والفاضي مش بيدخلوا فيها.',
        ],
        columns: [
          { title: '#', width: 24, align: 'center' }, { title: 'الطالب', width: 0 },
          { title: 'صح', width: 36, align: 'center' }, { title: 'غلط', width: 36, align: 'center' },
          { title: 'غير مفهوم', width: 52, align: 'center' }, { title: 'فاضي', width: 36, align: 'center' },
          { title: 'النسبة', width: 44, align: 'center' }, { title: 'الحالة', width: 74, align: 'center' },
        ],
        rows,
        footer: FOOT(),
      })
      return pdfFile(pages, fileName('درجات ' + base), `درجات ${p.title} — ${p.group}`)
    })

  const gradesCsv = () =>
    make('بنجهّز الملف…', async () => {
      const head = ['الطالب', 'الحالة', 'صح', 'غلط', 'غير مفهوم', 'فاضي', 'النسبة %', 'اتبعت']
      const body = p.rows.map((r) => [r.name, STATUS[r.status][0], ...(r.g ? [r.g.correct, r.g.wrong, r.g.unclear, r.g.blank, r.g.pct] : ['', '', '', '', '']), r.sent ?? ''])
      return new File([toCsv([head, ...body])], fileName('درجات ' + base) + '.csv', { type: 'text/csv' })
    })

  const solutionsPdf = (which: 'all' | 'new') =>
    make('بنجيب الحلول…', async (say) => {
      const list = await solutionLinks(p.id, which)
      if (!list?.length) throw new Error('none')
      const items: Solution[] = list.map((s) => ({ name: s.name, note: `اتبعت ${s.sent}`, urls: s.urls }))
      // first a list of whose solution is on which page, then the pages
      const index = (start: number) => {
        let at = start
        return tablePages({
          title: `حلول: ${p.title}`,
          lines: [`${p.group} · ${p.questions} سؤال · ${which === 'new' ? 'اللي لسه متصححتش' : 'كل الحلول اللي اتبعتت'}: ${list.length} من ${p.rows.length} طالب`],
          columns: [{ title: '#', width: 24, align: 'center' }, { title: 'الطالب', width: 0 }, { title: 'اتبعت', width: 110, align: 'center' }, { title: 'الحالة', width: 80, align: 'center' }, { title: 'الصفحات', width: 50, align: 'center' }, { title: 'من صفحة', width: 54, align: 'center' }],
          rows: list.map((s, i) => {
            const from = at + 1
            at += s.urls.length
            return { cells: [String(i + 1), s.name, s.sent, s.reviewed ? 'اتصحح' : 'مستني تصحيح', String(s.urls.length), String(from)], tones: ['', '', '', s.reviewed ? 'ok' : 'warn', '', ''] }
          }),
          footer: FOOT(),
        })
      }
      const first = await index(0)
      const front = await index(first.length) // same number of pages, now with the right page numbers
      const pages = await solutionPages(items, `${p.title} · ${p.group}`, progress(say))
      say('بنجمّع الملف…')
      return pdfFile([...front, ...pages], fileName((which === 'new' ? 'حلول لسه متصححتش ' : 'حلول ') + base), `حلول ${p.title} — ${p.group}`)
    })

  const nNew = waiting
  return (
    <section className="panel" id="downloads">
      <div>
        <h2>{p.photos ? 'تحميل الدرجات والحلول' : 'تحميل الدرجات'}</h2>
        <p className="muted small">الدرجات بالأسماء جاهزة للطباعة أو للإكسل. والحلول في ملف PDF واحد، كل صفحة مكتوب عليها اسم الطالب، تقدر تطبعه أو تديه لأي برنامج ذكاء اصطناعي يقرأه ويصححه.</p>
      </div>
      <div className="dl">
        <div>
          <b>درجات الواجب</b>
          <span className="muted small">كل طلاب المجموعة ({p.rows.length}): اتصحح {graded.length}، مستني {waiting}، مبعتش {p.rows.length - sent}</span>
        </div>
        <div className="actions">
          <button type="button" className="btn sm" disabled={busy} onClick={gradesPdf}>PDF</button>
          <button type="button" className="btn sm ghost2" disabled={busy} onClick={gradesCsv}>Excel</button>
        </div>
      </div>
      {p.photos && <div className="dl">
        <div>
          <b>حلول الطلاب (صور)</b>
          <span className="muted small">{sent ? `${sent} حل بعتوه` : 'لسه محدش بعت حل'}</span>
        </div>
        <div className="actions">
          <button type="button" className="btn sm" disabled={busy || !sent} onClick={() => solutionsPdf('all')}>كل الحلول PDF</button>
          <button type="button" className="btn sm ghost2" disabled={busy || !nNew} onClick={() => solutionsPdf('new')}>اللي لسه متصححتش ({nNew})</button>
        </div>
      </div>}
      {view}
    </section>
  )
}

/** On a solution's grading page: that one solution as a PDF. */
export function SolutionDownload({ name, homework, sent, urls }: { name: string; homework: string; sent: string; urls: string[] }) {
  const { make, busy, view } = useFile()
  return (
    <div className="dlone">
      <button
        type="button"
        className="btn sm ghost2"
        disabled={busy || !urls.length}
        onClick={() =>
          make('بنجهّز الصفحات…', async (say) =>
            pdfFile(await solutionPages([{ name, note: `اتبعت ${sent}`, urls }], homework, progress(say)), fileName(`حل ${name} - ${homework}`), `حل ${name} — ${homework}`))
        }
      >
        تحميل الحل PDF
      </button>
      {view}
    </div>
  )
}
