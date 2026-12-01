// Files the staff take away: a grade sheet, and students' solutions, as PDF (and the grades as a spreadsheet).
// Pages are drawn on a canvas by the browser, which writes Arabic right; lib/pdf.ts puts them in a PDF.
// Browser only, except toCsv.

import { A4, fit, jpegInfo, pdfParts, type PdfPage } from './pdf'

const K = 2.5 // canvas pixels per point: about 180 dots per inch, sharp enough to print and to read on a phone
const M = 36 // page margin, in points
const FONT = '"IBM Plex Sans Arabic", "Noto Naskh Arabic", "Segoe UI", Tahoma, sans-serif'
const C = { ink: '#16211d', muted: '#5b6a64', line: '#dbe3df', soft: '#f2f5f3', board: '#1d5a4a', ok: '#2c7a4c', warn: '#a86a12', bad: '#c2362c' }
export type Tone = 'ok' | 'warn' | 'bad' | ''

const font = (size: number, weight = 400) => `${weight} ${size}px ${FONT}`

/** The app's font is on the page already; make sure it has arrived before drawing with it. */
async function fontsReady() {
  try {
    await Promise.all([document.fonts.load(font(12)), document.fonts.load(font(12, 600))])
  } catch {
    // the phone's own Arabic font will do
  }
}

function sheet(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.round(w * K)
  c.height = Math.round(h * K)
  const g = c.getContext('2d')!
  g.scale(K, K)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  g.direction = 'rtl'
  g.textBaseline = 'middle'
  return { c, g }
}

const jpeg = (c: HTMLCanvasElement, q = 0.9) =>
  new Promise<Uint8Array>((ok, fail) =>
    c.toBlob((b) => (b ? b.arrayBuffer().then((a) => ok(new Uint8Array(a)), fail) : fail(new Error('toBlob'))), 'image/jpeg', q))

/** Text cut with "…" to fit a width. */
function clip(g: CanvasRenderingContext2D, s: string, w: number) {
  if (g.measureText(s).width <= w) return s
  let t = s
  while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1)
  return t + '…'
}

/** Text at a point: x is its right edge ('start' in right-to-left), its centre, or its left edge. */
function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, o: { size?: number; weight?: number; color?: string; align?: 'start' | 'center' | 'end'; max?: number } = {}) {
  g.font = font(o.size ?? 10, o.weight)
  g.fillStyle = o.color ?? C.ink
  g.textAlign = o.align === 'center' ? 'center' : o.align === 'end' ? 'left' : 'right'
  g.fillText(o.max ? clip(g, s, o.max) : s, x, y)
}

export type Column = { title: string; width: number; align?: 'start' | 'center' } // width 0: what is left
export type Row = { cells: string[]; tones?: Tone[] }
export type Table = { title: string; lines: string[]; columns: Column[]; rows: Row[]; footer: string }

/** A table over as many A4 pages as it needs: the title and notes on the first, the column heads on every one. */
export async function tablePages(t: Table): Promise<PdfPage[]> {
  await fontsReady()
  const W = A4.width - 2 * M
  const fixed = t.columns.reduce((a, c) => a + c.width, 0)
  const widths = t.columns.map((c) => c.width || Math.max(80, W - fixed))
  const HEAD = 22, ROW = 19, FOOT = 26
  const top1 = M + 30 + t.lines.length * 15 + 12 // below the title and notes
  const topN = M + 26
  const fits = (top: number) => Math.floor((A4.height - M - FOOT - top - HEAD) / ROW)
  const chunks: Row[][] = []
  for (let i = 0, top = top1; i < t.rows.length || !chunks.length; top = topN) {
    chunks.push(t.rows.slice(i, i + fits(top)))
    i += fits(top)
  }

  const pages: PdfPage[] = []
  for (const [p, rows] of chunks.entries()) {
    const { c, g } = sheet(A4.width, A4.height)
    let y = M
    if (p === 0) {
      text(g, t.title, A4.width - M, y + 10, { size: 17, weight: 600, max: W })
      y += 30
      for (const l of t.lines) { text(g, l, A4.width - M, y + 6, { size: 10, color: C.muted, max: W }); y += 15 }
      y += 12
    } else {
      text(g, t.title, A4.width - M, y + 8, { size: 11, weight: 600, color: C.muted, max: W })
      y += 26
    }
    // column heads, then the rows, right to left
    g.fillStyle = C.board
    g.fillRect(M, y, W, HEAD)
    const cell = (s: string, i: number, yy: number, o: Parameters<typeof text>[4]) => {
      const right = A4.width - M - widths.slice(0, i).reduce((a, b) => a + b, 0)
      const w = widths[i]
      if (t.columns[i].align === 'center') text(g, s, right - w / 2, yy, { ...o, align: 'center', max: w - 6 })
      else text(g, s, right - 6, yy, { ...o, max: w - 12 })
    }
    t.columns.forEach((col, i) => cell(col.title, i, y + HEAD / 2, { size: 9, weight: 600, color: '#fff' }))
    y += HEAD
    rows.forEach((r, k) => {
      if (k % 2) { g.fillStyle = C.soft; g.fillRect(M, y, W, ROW) }
      r.cells.forEach((s, i) => {
        const tone = r.tones?.[i]
        cell(s, i, y + ROW / 2, { size: 9.5, weight: tone ? 600 : 400, color: tone ? C[tone] : C.ink })
      })
      g.strokeStyle = C.line
      g.lineWidth = 0.5
      g.beginPath(); g.moveTo(M, y + ROW); g.lineTo(M + W, y + ROW); g.stroke()
      y += ROW
    })
    if (!rows.length) text(g, 'مفيش حاجة هنا.', A4.width - M - 6, y + ROW / 2, { size: 10, color: C.muted })
    // the page's foot
    text(g, t.footer, A4.width - M, A4.height - M + 4, { size: 8, color: C.muted, max: W - 90 })
    text(g, `صفحة ${p + 1} من ${chunks.length}`, M, A4.height - M + 4, { size: 8, color: C.muted, align: 'end' })
    pages.push({ ...A4, images: [{ jpeg: await jpeg(c), x: 0, y: 0, w: A4.width, h: A4.height }] })
  }
  return pages
}

/** A photo as a JPEG that a PDF can hold: as it is when it already is one, otherwise drawn and saved as one. */
async function photo(url: string) {
  if (!url) throw new Error('no link')
  const res = await fetch(url)
  if (!res.ok) throw new Error('photo ' + res.status)
  const bytes = new Uint8Array(await res.arrayBuffer())
  const info = jpegInfo(bytes)
  if (info && (info.components === 1 || info.components === 3)) return { jpeg: bytes, w: info.width, h: info.height }
  const bmp = await createImageBitmap(new Blob([bytes]))
  const c = document.createElement('canvas')
  c.width = bmp.width
  c.height = bmp.height
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(bmp, 0, 0)
  bmp.close()
  return { jpeg: await jpeg(c, 0.85), w: c.width, h: c.height }
}

export type Solution = { name: string; note: string; urls: string[] }

/**
 * One page per photo, each with a strip across the top naming the student, the homework and the page,
 * so the pages still say whose they are once taken apart (or handed to an AI to read).
 */
export async function solutionPages(list: Solution[], homework: string, progress: (done: number, total: number) => void): Promise<PdfPage[]> {
  await fontsReady()
  const total = list.reduce((a, s) => a + s.urls.length, 0)
  const STRIP = 46
  const pages: PdfPage[] = []
  let done = 0
  for (const s of list) {
    for (const [i, url] of s.urls.entries()) {
      progress(done, total)
      const { c, g } = sheet(A4.width, STRIP)
      text(g, s.name, A4.width - 18, 17, { size: 13, weight: 600, max: A4.width - 150 })
      text(g, `${homework}${s.note ? ' · ' + s.note : ''}`, A4.width - 18, 34, { size: 8.5, color: C.muted, max: A4.width - 150 })
      text(g, s.urls.length > 1 ? `صفحة ${i + 1} من ${s.urls.length}` : 'صفحة واحدة', 18, 23, { size: 10, weight: 600, color: C.board, align: 'end' })
      g.strokeStyle = C.line
      g.beginPath(); g.moveTo(18, STRIP - 1); g.lineTo(A4.width - 18, STRIP - 1); g.stroke()
      const head = await jpeg(c)
      let image
      try {
        const p = await photo(url)
        image = { jpeg: p.jpeg, ...fit(p.w, p.h, { x: 18, y: STRIP + 10, w: A4.width - 36, h: A4.height - STRIP - 28 }) }
      } catch {
        // a page that could not be fetched says so, rather than the whole file failing
        const { c: e, g: eg } = sheet(A4.width - 36, 60)
        text(eg, 'الصفحة دي متحملتش. افتحها من المنصة.', (A4.width - 36) / 2, 30, { size: 12, color: C.bad, align: 'center' })
        image = { jpeg: await jpeg(e), x: 18, y: STRIP + 20, w: A4.width - 36, h: 60 }
      }
      pages.push({ ...A4, images: [{ jpeg: head, x: 0, y: 0, w: A4.width, h: STRIP }, image] })
      done++
    }
  }
  progress(total, total)
  return pages
}

/** The finished file, ready to save or share. */
export const pdfFile = (pages: PdfPage[], name: string, title: string) =>
  new File(pdfParts(pages, title) as BlobPart[], name + '.pdf', { type: 'application/pdf' })

/** A spreadsheet Excel opens with Arabic intact: comma-separated, with the byte-order mark Excel looks for. */
export function toCsv(rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    // text starting like a formula is kept as text, so a cell can never run as one in Excel
    const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : String(v)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}
