// Builds the signed-waiver PDF from a template + the signer's answers.
// Shared by submit-waiver (signer's PDF) and countersign-waiver (final PDF
// with staff signatures). Plain JS with a bare 'pdf-lib' import (mapped in
// each function's deno.json) so it also runs in Node for local testing.
//
// Fonts: pdf-lib's built-in Helvetica only covers WinAnsi characters. EVERY
// string drawn goes through safe(), so an emoji, a narrow no-break space from
// Intl date formatting (U+202F -- see Dec 14 2026 fix), or a future template
// edit can't crash the build.

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { displayValue } from './waivers/format.js'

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

/** Make any text printable in Helvetica (WinAnsi). */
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
 * @param {import('./waivers/types.js').WaiverTemplate} args.template
 * @param {Record<string, string|boolean>} args.form      validated `clean` data
 * @param {Uint8Array} args.signaturePng                  the signer's drawn signature
 * @param {string} args.submissionId
 * @param {Date}   args.signedAt
 * @param {string|null} args.ip
 * @param {string|null} args.userAgent
 * @param {Record<string, {png: Uint8Array, name: string, signedAt: Date, ip?: string|null}>} [args.countersignatures]
 *        Staff signatures by role. Missing roles print as "awaiting signature".
 * @returns {Promise<Uint8Array>}
 */
export async function buildWaiverPdf({
  template, form, signaturePng, submissionId, signedAt, ip, userAgent, countersignatures = {},
}) {
  const doc = await PDFDocument.create()
  const signerName = safe(form[template.signer.nameKey])
  const allCountersigned = template.countersignatures.length > 0 &&
    template.countersignatures.every(c => countersignatures[c.role])
  doc.setTitle(safe(`${template.title} - ${template.shortName} - ${signerName}`))
  doc.setSubject(`Waiver submission ${submissionId}`)
  doc.setAuthor(signerName)
  doc.setCreator("Paddy's Gate")
  doc.setProducer("Paddy's Gate")
  doc.setCreationDate(signedAt)
  doc.setModificationDate(new Date())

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

  const label = (str, x, size = 9, font = bold, color = MUTED) =>
    page.drawText(safe(str), { x, y: y - size, size, font, color })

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

  // Embedded once, drawn on every line the signer signed.
  const sigImage = await doc.embedPng(signaturePng)
  const csImages = {}
  for (const [role, cs] of Object.entries(countersignatures)) csImages[role] = await doc.embedPng(cs.png)

  /** One signature line: label, image (or blank), rule, name + date underneath. */
  const signatureLine = ({ title, image, name, dateText, maxH = 54, maxW = 220 }) => {
    const h = image ? Math.min(maxH, image.height * Math.min(maxW / image.width, maxH / image.height)) : 0
    ensure(Math.max(h, 30) + 46)
    y -= 6
    label(title, M)
    y -= 13
    if (image) {
      const scale = Math.min(maxW / image.width, maxH / image.height, 1)
      page.drawImage(image, { x: M, y: y - image.height * scale, width: image.width * scale, height: image.height * scale })
      y -= image.height * scale + 2
    } else {
      y -= 30
    }
    page.drawLine({ start: { x: M, y }, end: { x: M + 280, y }, thickness: 0.8, color: INK })
    y -= 11
    label(name || '', M, 9, regular, image ? INK : MUTED)
    label(dateText || '', M + 300, 9, regular, image ? INK : MUTED)
    y -= 16
  }

  const signerLine = (slotKey, titleOverride) => {
    const slot = template.signatures.find(s => s.key === slotKey)
    if (!slot) return
    const signed = !slot.adopt || form[`sig_${slot.key}`] === true
    signatureLine({
      title: titleOverride ?? slot.label,
      image: signed ? sigImage : null,
      name: signed ? signerName : 'Not signed',
      dateText: signed ? `Date: ${formatEastern(signedAt)}` : '',
    })
  }

  const countersignLine = (role) => {
    const def = template.countersignatures.find(c => c.role === role)
    const cs = countersignatures[role]
    signatureLine({
      title: def?.label ?? role,
      image: cs ? csImages[role] : null,
      name: cs ? safe(cs.name) : 'Awaiting signature',
      dateText: cs ? `Date: ${formatEastern(cs.signedAt)}` : '',
    })
  }

  const answers = (fields) => {
    const labelW = 150
    for (const field of fields) {
      const value = safe(displayValue(field, form[field.key])) || '-'
      const lines = wrap(value, regular, 10, CONTENT_W - labelW)
      const labelLines = wrap(field.label, bold, 9, labelW - 10)
      ensure(Math.max(lines.length, labelLines.length) * 13.5)
      const top = y
      labelLines.forEach((l, i) => page.drawText(l, { x: M, y: top - 10 - i * 12, size: 9, font: bold, color: MUTED }))
      for (const line of lines) {
        page.drawText(line, { x: M + labelW, y: y - 10, size: 10, font: regular, color: INK })
        y -= 13.5
      }
      y = Math.min(y, top - labelLines.length * 12 - 1.5) - 2
    }
  }

  const answersBlock = () => {
    ensure(60)
    y -= 4
    rule(12)
    text(template.fieldsHeading.toUpperCase(), { font: bold, size: 10, color: GREEN, after: 6 })
    answers(template.fields)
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
    y -= 6
  }

  // ---------------------------------------------------------------- header
  newPage()
  text(template.title.toUpperCase(), { font: bold, size: 16, color: GREEN, center: true, after: 2 })
  text(template.subtitle.toUpperCase(), { font: bold, size: 10, center: true, after: 2 })
  text(template.orgLine, { size: 9, color: MUTED, center: true, after: 8 })
  rule(12)

  if (template.fieldsPosition === 'top') answersBlock()
  if (template.intro) text(template.intro, { after: 10 })

  // ---------------------------------------------------------------- body
  const placedSlots = new Set()
  for (const section of template.sections) {
    if (section.style === 'part') {
      newPage()   // each addendum starts on its own page, like the paper form
      text(template.title.toUpperCase(), { font: bold, size: 9, color: MUTED, center: true, after: 2 })
      text(section.heading.toUpperCase(), { font: bold, size: 14, color: GREEN, center: true, after: 10 })
      rule(12)
    } else if (section.style === 'warning') {
      const size = 10
      const lineH = size * 1.35
      const pad = 8
      const lines = []
      if (section.heading) lines.push({ font: bold, str: section.heading.toUpperCase() })
      section.paragraphs.forEach((p, i) => {
        // "WARNING" and all-caps statutory notices print bold, as on the paper forms.
        const font = p === 'WARNING' || (p.length > 20 && p === p.toUpperCase()) ? bold : regular
        for (const str of wrap(p, font, size, CONTENT_W - 2 * pad)) lines.push({ font, str })
        if (i < section.paragraphs.length - 1 && p !== 'WARNING') lines.push({ font: regular, str: '' })
      })
      const boxH = lines.length * lineH + 2 * pad
      ensure(boxH + 8)
      page.drawRectangle({ x: M, y: y - boxH, width: CONTENT_W, height: boxH, borderColor: INK, borderWidth: 1.2 })
      let ly = y - pad
      for (const { font, str } of lines) {
        if (str) page.drawText(str, { x: M + pad, y: ly - size, size, font, color: INK })
        ly -= lineH
      }
      y -= boxH + 12
    } else if (section.style === 'bullets') {
      for (const p of section.paragraphs) {
        const lines = wrap(p, regular, 10, CONTENT_W - 14)
        ensure(lines.length * 13.5)
        page.drawText('•', { x: M + 2, y: y - 10, size: 10, font: regular, color: INK })
        for (const line of lines) {
          page.drawText(line, { x: M + 14, y: y - 10, size: 10, font: regular, color: INK })
          y -= 13.5
        }
        y -= 2
      }
      y -= 4
    } else {
      if (section.heading) {
        ensure(14 * 3) // keep a heading with at least two lines of its text
        text(section.heading.toUpperCase(), { font: bold, size: 10, color: GREEN, after: 2 })
      }
      for (const p of section.paragraphs) text(p, { after: 6 })
      y -= 2
    }

    if (section.showFields?.length) {
      answers(template.fields.filter(f => section.showFields.includes(f.key)))
      y -= 4
    }
    for (const key of section.signatureSlots ?? []) {
      signerLine(key)
      placedSlots.add(key)
    }
    for (const role of section.countersignSlots ?? []) countersignLine(role)
  }

  if (template.fieldsPosition !== 'top') answersBlock()

  // Signature lines not placed inline (single-signature forms): at the end.
  for (const slot of template.signatures) {
    if (!placedSlots.has(slot.key)) signerLine(slot.key)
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
  for (const c of template.countersignatures) {
    const cs = countersignatures[c.role]
    audit.push([
      `Countersigned: ${c.label}`,
      cs ? `${cs.name}, ${formatEastern(cs.signedAt)}${cs.ip ? `, IP ${cs.ip}` : ''}` : 'awaiting signature',
    ])
  }
  for (const [lbl, value] of audit) {
    const lines = wrap(value, regular, 8, CONTENT_W - 150)
    const lblLines = wrap(lbl, bold, 8, 140)
    ensure(Math.max(lines.length, lblLines.length) * 11)
    const top = y
    lblLines.forEach((l, i) => page.drawText(l, { x: M, y: top - 8 - i * 11, size: 8, font: bold, color: MUTED }))
    for (const line of lines) {
      page.drawText(line, { x: M + 150, y: y - 8, size: 8, font: regular, color: INK })
      y -= 11
    }
    y = Math.min(y, top - lblLines.length * 11)
  }
  y -= 4
  const adoptNote = template.signatures.some(s => s.adopt)
    ? ' The signer drew one signature and placed it on each signature line by tapping it.'
    : ''
  const csNote = template.countersignatures.length === 0 ? ''
    : allCountersigned ? ' Staff countersignatures were added in Paddy\'s Gate by signed-in administrators.'
    : ' This copy is awaiting staff countersignatures.'
  text(
    "Signed electronically through Paddy's Gate (app.paddyspastures.com). The signer reviewed the full text above, " +
    'completed each required item, and drew the signature shown.' + adoptNote + ' Date, time, IP address and device ' +
    'were recorded by the server at the moment of signing. A SHA-256 fingerprint of this file is stored with the ' +
    'submission record.' + csNote,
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
