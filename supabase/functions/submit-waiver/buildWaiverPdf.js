// Builds the signed-waiver PDF from a template + the signer's answers.
// Plain JS with a bare 'pdf-lib' import (mapped in deno.json) so the same file
// runs in the Edge Function and in Node for local testing.
//
// Fonts: pdf-lib's built-in Helvetica only covers WinAnsi characters. The
// template text is all WinAnsi-safe (curly quotes, §, •, em dash are fine);
// anything a signer types goes through safe() so an emoji can't crash the build.

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

const PAGE_W = 612   // US Letter, points
const PAGE_H = 792
const M = 54         // 0.75in margins
const FOOTER_SPACE = 28
const CONTENT_W = PAGE_W - 2 * M

const INK = rgb(0.13, 0.19, 0.16)
const MUTED = rgb(0.38, 0.42, 0.40)
const GREEN = rgb(0.18, 0.29, 0.24)
const RULE = rgb(0.75, 0.78, 0.76)

const WINANSI_EXTRAS = new Set('‘’“”–—•…§€™'.split(''))

/** Make user-entered text printable in Helvetica (WinAnsi). */
export function safe(value) {
  return String(value ?? '')
    .normalize('NFKC')
    // Unicode spaces (incl. U+202F, which Intl puts before "PM") -> plain space.
    .replace(/[\u2000-\u200b\u202f\u205f\u3000\r\n\t]+/g, ' ')
    .split('')
    .filter(ch => {
      const c = ch.charCodeAt(0)
      return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WINANSI_EXTRAS.has(ch)
    })
    .join('')
    .trim()
}

export function formatEastern(date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short',
  }).format(date).replace(/[\u00a0\u2000-\u200b\u202f]/g, ' ')
}

/**
 * @param {object} args
 * @param {import('../_shared/waivers/types.js').WaiverTemplate} args.template
 * @param {Record<string, string|boolean>} args.form      validated `clean` data
 * @param {Uint8Array} args.signaturePng
 * @param {string} args.submissionId
 * @param {Date}   args.signedAt
 * @param {string|null} args.ip
 * @param {string|null} args.userAgent
 * @returns {Promise<Uint8Array>}
 */
export async function buildWaiverPdf({ template, form, signaturePng, submissionId, signedAt, ip, userAgent }) {
  const doc = await PDFDocument.create()
  const signerName = safe(form[template.signer.nameKey])
  doc.setTitle(`${template.title} - ${template.shortName} - ${signerName}`)
  doc.setSubject(`Waiver submission ${submissionId}`)
  doc.setAuthor(signerName)
  doc.setCreator("Paddy's Gate")
  doc.setProducer("Paddy's Gate")
  doc.setCreationDate(signedAt)
  doc.setModificationDate(signedAt)

  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  let page
  let y
  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H])
    y = PAGE_H - M
  }
  const ensure = (h) => {
    if (y - h < M + FOOTER_SPACE) newPage()
  }

  const wrap = (text, font, size, maxW) => {
    const lines = []
    let line = ''
    for (const word of safe(text).split(/\s+/).filter(Boolean)) {
      const attempt = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(attempt, size) <= maxW) {
        line = attempt
        continue
      }
      if (line) lines.push(line)
      // A single word wider than the line (a long URL or user agent): hard-break it.
      let w = word
      while (font.widthOfTextAtSize(w, size) > maxW) {
        let i = w.length
        while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--
        lines.push(w.slice(0, i))
        w = w.slice(i)
      }
      line = w
    }
    if (line) lines.push(line)
    return lines
  }

  const text = (str, { font = regular, size = 10, color = INK, indent = 0, after = 6, center = false } = {}) => {
    const lineH = size * 1.35
    for (const line of wrap(str, font, size, CONTENT_W - indent)) {
      ensure(lineH)
      const x = center ? (PAGE_W - font.widthOfTextAtSize(line, size)) / 2 : M + indent
      page.drawText(line, { x, y: y - size, size, font, color })
      y -= lineH
    }
    y -= after
  }

  const rule = (after = 10) => {
    page.drawLine({ start: { x: M, y }, end: { x: PAGE_W - M, y }, thickness: 0.75, color: RULE })
    y -= after
  }

  const checkbox = (x, top, checked) => {
    page.drawRectangle({ x, y: top - 9, width: 9, height: 9, borderColor: INK, borderWidth: 0.8 })
    if (checked) {
      page.drawLine({ start: { x: x + 1.8, y: top - 4.8 }, end: { x: x + 3.8, y: top - 7.2 }, thickness: 1.2, color: INK })
      page.drawLine({ start: { x: x + 3.8, y: top - 7.2 }, end: { x: x + 7.4, y: top - 1.8 }, thickness: 1.2, color: INK })
    }
  }

  // ---------------------------------------------------------------- header
  newPage()
  text(template.title.toUpperCase(), { font: bold, size: 16, color: GREEN, center: true, after: 2 })
  text(template.subtitle.toUpperCase(), { font: bold, size: 10, center: true, after: 2 })
  text(template.orgLine, { size: 9, color: MUTED, center: true, after: 8 })
  rule(12)

  if (template.intro) text(template.intro, { after: 10 })

  // ---------------------------------------------------------------- body
  for (const section of template.sections) {
    if (section.style === 'warning') {
      const size = 10
      const lineH = size * 1.35
      const pad = 8
      const lines = [
        { font: bold, str: section.heading.toUpperCase() },
        ...section.paragraphs.flatMap((p, i) =>
          wrap(p, i === 0 && p === 'WARNING' ? bold : regular, size, CONTENT_W - 2 * pad)
            .map(str => ({ font: i === 0 && p === 'WARNING' ? bold : regular, str }))),
      ]
      const boxH = lines.length * lineH + 2 * pad
      ensure(boxH + 8)
      page.drawRectangle({ x: M, y: y - boxH, width: CONTENT_W, height: boxH, borderColor: INK, borderWidth: 1.2 })
      let ly = y - pad
      for (const { font, str } of lines) {
        page.drawText(str, { x: M + pad, y: ly - size, size, font, color: INK })
        ly -= lineH
      }
      y -= boxH + 12
      continue
    }
    ensure(14 * 3) // keep a heading with at least two lines of its text
    text(section.heading.toUpperCase(), { font: bold, size: 10, color: GREEN, after: 2 })
    for (const p of section.paragraphs) text(p, { after: 6 })
    y -= 2
  }

  // ---------------------------------------------------------------- answers
  ensure(60)
  y -= 4
  rule(12)
  text(template.fieldsHeading.toUpperCase(), { font: bold, size: 10, color: GREEN, after: 6 })

  const labelW = 150
  for (const field of template.fields) {
    let value = safe(form[field.key]) || '-'
    if (field.type === 'choice') {
      value = (field.options ?? []).find(o => o.value === form[field.key])?.label ?? value
    }
    const lines = wrap(value, regular, 10, CONTENT_W - labelW)
    ensure(lines.length * 13.5)
    page.drawText(safe(field.label), { x: M, y: y - 10, size: 9, font: bold, color: MUTED })
    for (const line of lines) {
      page.drawText(line, { x: M + labelW, y: y - 10, size: 10, font: regular, color: INK })
      y -= 13.5
    }
    y -= 2
  }
  y -= 6

  for (const ack of template.acknowledgments) {
    const lines = wrap(ack.text, regular, 10, CONTENT_W - 18)
    ensure(lines.length * 13.5)
    checkbox(M, y - 1, form[ack.key] === true)
    for (const line of lines) {
      page.drawText(line, { x: M + 18, y: y - 10, size: 10, font: regular, color: INK })
      y -= 13.5
    }
    y -= 4
  }

  // ---------------------------------------------------------------- signature
  const sigImage = await doc.embedPng(signaturePng)
  const scale = Math.min(240 / sigImage.width, 70 / sigImage.height, 1)
  const sigW = sigImage.width * scale
  const sigH = sigImage.height * scale
  for (const sig of template.signatures) {
    ensure(sigH + 70)
    y -= 10
    page.drawText(safe(sig.label), { x: M, y: y - 9, size: 9, font: bold, color: MUTED })
    y -= 14
    page.drawImage(sigImage, { x: M, y: y - sigH, width: sigW, height: sigH })
    y -= sigH + 2
    page.drawLine({ start: { x: M, y }, end: { x: M + 280, y }, thickness: 0.8, color: INK })
    y -= 12
    page.drawText(signerName, { x: M, y: y - 9, size: 9, font: regular, color: INK })
    page.drawText(safe(`Date: ${formatEastern(signedAt)}`), { x: M + 300, y: y - 9, size: 9, font: regular, color: INK })
    y -= 22
  }

  // ---------------------------------------------------------------- audit record
  ensure(150)
  y -= 6
  rule(12)
  text('ELECTRONIC SIGNATURE RECORD', { font: bold, size: 9, color: GREEN, after: 4 })
  const audit = [
    ['Document', `${template.title} - ${template.shortName}`],
    ['Template version', `${template.id} @ ${template.version}`],
    ['Submission ID', submissionId],
    ['Signed by', signerName],
    ['Email', safe(form[template.signer.emailKey]) || '-'],
    ['Phone', safe(form[template.signer.phoneKey]) || '-'],
    ['Signed at', `${formatEastern(signedAt)} (${signedAt.toISOString()})`],
    ['IP address', safe(ip) || 'not recorded'],
    ['Device', safe(userAgent).slice(0, 300) || 'not recorded'],
  ]
  for (const [label, value] of audit) {
    const lines = wrap(value, regular, 8, CONTENT_W - 110)
    ensure(lines.length * 11)
    page.drawText(safe(label), { x: M, y: y - 8, size: 8, font: bold, color: MUTED })
    for (const line of lines) {
      page.drawText(line, { x: M + 110, y: y - 8, size: 8, font: regular, color: INK })
      y -= 11
    }
  }
  y -= 4
  text(
    "Signed electronically through Paddy's Gate (app.paddyspastures.com). The signer reviewed the full text above, " +
    'ticked each acknowledgment, and drew the signature shown. Date, time, IP address and device were recorded by ' +
    'the server at the moment of signing. A SHA-256 fingerprint of this file is stored with the submission record.',
    { size: 8, color: MUTED, after: 0 },
  )

  // ---------------------------------------------------------------- footers
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    const footer = safe(`${template.title} - ${template.shortName} (${template.version})   |   ID ${submissionId}   |   Page ${i + 1} of ${pages.length}`)
    const size = 7
    p.drawText(footer, {
      x: (PAGE_W - regular.widthOfTextAtSize(footer, size)) / 2,
      y: M - 20, size, font: regular, color: MUTED,
    })
  })

  return await doc.save()
}
