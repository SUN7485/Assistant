import { describe, expect, it } from 'vitest'
import { fileName, fit, jpegInfo, makePdf, textString } from '../lib/pdf'

// Two tiny real JPEGs: 12×8 in colour, 5×9 in grey.
const colour = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgKKKK+eP2E//Z', 'base64'))
const grey = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/wAALCAAJAAUBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/ACiv/9k=', 'base64'))
const text = (b: Uint8Array) => Buffer.from(b).toString('latin1')

describe('jpegInfo', () => {
  it('reads the size and colours from the frame header', () => {
    expect(jpegInfo(colour)).toEqual({ width: 12, height: 8, components: 3 })
    expect(jpegInfo(grey)).toEqual({ width: 5, height: 9, components: 1 })
  })
  it('says no to what is not a JPEG', () => {
    expect(jpegInfo(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull()
    expect(jpegInfo(new Uint8Array(0))).toBeNull()
    expect(jpegInfo(colour.slice(0, 30))).toBeNull() // cut off before its frame header
  })
})

describe('makePdf', () => {
  const pdf = makePdf(
    [
      { width: 595.28, height: 841.89, images: [{ jpeg: colour, x: 10, y: 20, w: 120, h: 80 }] },
      { width: 300, height: 400, images: [{ jpeg: grey, x: 0, y: 0, w: 50, h: 90 }, { jpeg: colour, x: 0, y: 100, w: 12, h: 8 }] },
    ],
    'درجات الواجب',
  )
  const s = text(pdf)

  it('every entry of the cross-reference table points at its object', () => {
    const xref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(s)![1])
    expect(s.slice(xref, xref + 4)).toBe('xref')
    const [, size] = /^xref\n0 (\d+)\n/.exec(s.slice(xref))!
    const entries = s.slice(xref).split('\n').slice(3, 2 + Number(size))
    expect(entries).toHaveLength(Number(size) - 1)
    entries.forEach((e, i) => expect(s.startsWith(`${i + 1} 0 obj\n`, Number(e.slice(0, 10))), `object ${i + 1}`).toBe(true))
    expect(s).toContain(`/Size ${size} `)
  })
  it('has the pages, in order, with each image placed from the top-left', () => {
    expect(s).toContain('/Count 2')
    expect(s).toContain('/MediaBox [0 0 595.28 841.89]')
    expect(s).toContain('q 120 0 0 80 10 741.89 cm /Im1 Do Q') // 841.89 - 20 - 80
    expect(s).toContain('/Width 5 /Height 9 /ColorSpace /DeviceGray')
    expect(s).toContain('/Width 12 /Height 8 /ColorSpace /DeviceRGB')
  })
  it('carries the photos unchanged and the title in Arabic', () => {
    expect(s).toContain(text(colour))
    expect(s).toContain('/Title ' + textString('درجات الواجب'))
    expect(textString('دA')).toBe('<FEFF062F0041>')
  })
  it('refuses a picture that is not a JPEG', () => {
    expect(() => makePdf([{ width: 10, height: 10, images: [{ jpeg: new Uint8Array(20), x: 0, y: 0, w: 1, h: 1 }] }])).toThrow()
  })
})

describe('fit', () => {
  it('fills the box as far as it goes, centred, without stretching', () => {
    expect(fit(200, 100, { x: 0, y: 0, w: 100, h: 100 })).toEqual({ x: 0, y: 25, w: 100, h: 50 })
    expect(fit(100, 400, { x: 10, y: 10, w: 100, h: 100 })).toEqual({ x: 47.5, y: 10, w: 25, h: 100 })
  })
})

describe('fileName', () => {
  it('keeps Arabic and drops what file systems refuse', () => {
    expect(fileName('درجات: واجب 3/4 — "تالتة"')).toBe('درجات واجب 3 4 — تالتة')
  })
})

describe('toCsv', () => {
  it('opens in Excel with Arabic intact and commas, quotes and lines kept inside their cells', async () => {
    const { toCsv } = await import('../lib/sheets')
    expect(toCsv([['الطالب', 'صح'], ['أحمد, "الصغير"', 7], ['سطر\nتاني', 0]])).toBe('﻿الطالب,صح\r\n"أحمد, ""الصغير""",7\r\n"سطر\nتاني",0\r\n')
  })
})

describe('toCsv and formulas', () => {
  it('keeps a cell that looks like a formula as text, and numbers as numbers', async () => {
    const { toCsv } = await import('../lib/sheets')
    expect(toCsv([['=HYPERLINK("x")', -3], ['+20', '@a']])).toBe('﻿"\'=HYPERLINK(""x"")",-3\r\n\'+20,\'@a\r\n')
  })
})
