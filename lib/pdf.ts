// A PDF of pictures, written by hand: each page shows one or more JPEG images.
// Safe in the browser and in tests (no Node or DOM APIs).
//
// The pages are drawn by the browser first (lib/sheets.ts), because the browser lays out Arabic correctly and
// PDF libraries mostly do not; students' photos go in as the JPEGs they already are, without being compressed again.

/** What a JPEG says about itself: its size in pixels and how many colour components it has (1 grey, 3 colour). */
export function jpegInfo(b: Uint8Array): { width: number; height: number; components: number } | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null
    const m = b[i + 1]
    if (m === 0xff) { i++; continue } // fill byte
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue } // markers with no length
    // start of frame: every SOFn but DHT (c4), JPG (c8) and DAC (cc)
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8], components: b[i + 9] }
    }
    if (m === 0xda || m === 0xd9) return null // image data began, or the file ended, before a frame
    i += 2 + ((b[i + 2] << 8) | b[i + 3])
  }
  return null
}

/** An image placed on a page, in points (1/72 inch) from the page's top-left corner. */
export type Placed = { jpeg: Uint8Array; x: number; y: number; w: number; h: number }
export type PdfPage = { width: number; height: number; images: Placed[] }

/** A4 in points. */
export const A4 = { width: 595.28, height: 841.89 }

const enc = new TextEncoder()
const n2 = (n: number) => (Math.round(n * 100) / 100).toString()
/** A PDF text string that can carry Arabic: UTF-16BE in hex after a byte-order mark (a JS string is already UTF-16). */
export const textString = (s: string) =>
  '<FEFF' + Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase() + '>'

/** The PDF file, as bytes. Throws if an image is not a JPEG it can place. */
export function makePdf(pages: PdfPage[], title = ''): Uint8Array {
  const parts = pdfParts(pages, title)
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0))
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}

/**
 * The PDF file in pieces, in order. A File or Blob is made straight from them, so the photos are not
 * copied once more into one big array first (a class's worth of photos is a lot for a phone).
 */
export function pdfParts(pages: PdfPage[], title = ''): Uint8Array[] {
  const chunks: Uint8Array[] = []
  const offsets: number[] = [] // byte offset of each object, by object number - 1
  let length = 0
  const put = (x: string | Uint8Array) => {
    const b = typeof x === 'string' ? enc.encode(x) : x
    chunks.push(b)
    length += b.length
  }
  const obj = (n: number, body: string | (() => void)) => {
    offsets[n - 1] = length
    put(`${n} 0 obj\n`)
    if (typeof body === 'string') put(body)
    else body()
    put('\nendobj\n')
  }

  // Object numbers: 1 catalog, 2 page tree, 3 info, then for each page: the page, its drawing, its images.
  const numbers: { page: number; content: number; images: number[] }[] = []
  let next = 4
  for (const p of pages) {
    numbers.push({ page: next, content: next + 1, images: p.images.map((_, i) => next + 2 + i) })
    next += 2 + p.images.length
  }

  put('%PDF-1.4\n')
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])) // a comment of high bytes: tells tools the file holds binary data
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, `<< /Type /Pages /Kids [${numbers.map((x) => `${x.page} 0 R`).join(' ')}] /Count ${pages.length} >>`)
  obj(3, `<< /Producer (Assistant) ${title ? `/Title ${textString(title)} ` : ''}>>`)

  pages.forEach((p, k) => {
    const no = numbers[k]
    const names = p.images.map((_, i) => `/Im${i + 1} ${no.images[i]} 0 R`).join(' ')
    obj(no.page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(p.width)} ${n2(p.height)}] /Resources << /XObject << ${names} >> >> /Contents ${no.content} 0 R >>`)
    // PDF measures from the bottom-left; the pages are laid out from the top-left
    const draw = p.images.map((im, i) => `q ${n2(im.w)} 0 0 ${n2(im.h)} ${n2(im.x)} ${n2(p.height - im.y - im.h)} cm /Im${i + 1} Do Q`).join('\n')
    obj(no.content, `<< /Length ${enc.encode(draw).length} >>\nstream\n${draw}\nendstream`)
    p.images.forEach((im, i) => {
      const info = jpegInfo(im.jpeg)
      if (!info || (info.components !== 1 && info.components !== 3)) throw new Error('not a JPEG this can place')
      obj(no.images[i], () => {
        put(`<< /Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} /ColorSpace /${info.components === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n`)
        put(im.jpeg)
        put('\nendstream')
      })
    })
  })

  const xref = length
  put(`xref\n0 ${next}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`)
  put(`trailer\n<< /Size ${next} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)

  return chunks
}

/** Where an image of w×h goes to fill a box as far as it can without being cut or stretched, centred. */
export function fit(w: number, h: number, box: { x: number; y: number; w: number; h: number }) {
  const k = Math.min(box.w / w, box.h / h)
  return { x: box.x + (box.w - w * k) / 2, y: box.y + (box.h - h * k) / 2, w: w * k, h: h * k }
}

/** A file name without the characters phones and computers refuse. */
export const fileName = (s: string) => s.replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
