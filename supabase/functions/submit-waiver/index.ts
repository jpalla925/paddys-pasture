// supabase/functions/submit-waiver/index.ts
//
// Public endpoint behind app.paddyspastures.com/waiver. No login: anyone with
// the QR code can sign. Because it's public, this function -- not the browser --
// is responsible for everything that makes a signature trustworthy:
//
//   1. Spam: hidden honeypot field + per-IP rate limit.
//   2. Validation: same rules as the page (_shared/waivers/validate.js), plus
//      unknown fields are dropped and the template version must be current.
//   3. Evidence: time, IP and device are taken from the request here, never
//      from anything the browser claims.
//   4. The PDF is built here, fingerprinted (SHA-256), and stored in the private
//      'waivers' bucket. The DB row is insert-only (see migration 161039).
//   5. The signer is emailed their copy; the barn is notified.
//
// verify_jwt = false (config.toml): visitors have no session.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'
import { getCurrentTemplate } from '../_shared/waivers/index.js'
import { validateSubmission } from '../_shared/waivers/validate.js'
import { buildWaiverPdf, formatEastern } from '../_shared/waiverPdf.js'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const MAX_BODY_BYTES = 1_500_000        // form + one signature image
const MAX_SIGNATURE_BYTES = 400_000
const RATE_LIMIT_PER_HOUR = 20          // per IP; a barn event on shared Wi-Fi stays well under this
const BUCKET = 'waivers'
// Where "new waiver signed" notices go. Optional secret; defaults to the barn inbox.
const NOTIFY_TO = Deno.env.get('WAIVER_NOTIFY_EMAIL') ?? 'Howdy@paddyspastures.com'
// Optional: the on-site trainer's address, copied on Luxe Equine waivers.
const LUXE_NOTIFY_TO = Deno.env.get('LUXE_NOTIFY_EMAIL') ?? null

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/** First address in X-Forwarded-For, only if it parses as an IP (the column is inet). */
function clientIp(req: Request): string | null {
  const raw = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''
  const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/
  const ipv6 = /^[0-9a-f:]+$/i
  return ipv4.test(raw) || (raw.includes(':') && ipv6.test(raw)) ? raw : null
}

function decodePngDataUrl(dataUrl: unknown): Uint8Array | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return null
  const b64 = dataUrl.slice('data:image/png;base64,'.length)
  if (b64.length > MAX_SIGNATURE_BYTES * 1.4) return null
  let bytes: Uint8Array
  try {
    bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0))
  } catch {
    return null
  }
  // PNG magic number: 89 50 4E 47 0D 0A 1A 0A. A drawn signature is never tiny.
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length < 500 || bytes.length > MAX_SIGNATURE_BYTES) return null
  if (!magic.every((b, i) => bytes[i] === b)) return null
  return bytes
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function toBase64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
      return json({ error: 'Submission is too large.' }, 413)
    }
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') return json({ error: 'Invalid request.' }, 400)

    // 1a. Honeypot. Humans never see the "website" field; bots fill everything in.
    //     Pretend it worked so the bot has nothing to learn from.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      console.warn('submit-waiver: honeypot tripped')
      return json({ ok: true })
    }

    // 2. Template and version. A page left open across a wording change must reload.
    const template = getCurrentTemplate(String(body.template_id ?? ''))
    if (!template) return json({ error: 'Unknown waiver.' }, 400)
    if (body.template_version !== template.version) {
      return json({ error: 'This waiver was updated. Please reload the page and sign again.', code: 'stale_version' }, 409)
    }

    // The server's clock is the signing time; derived fields (a minor's age)
    // are computed against it, never taken from the browser.
    const signedAt = new Date()
    const { ok, errors, clean } = validateSubmission(template, body.form, signedAt)
    if (!ok) return json({ error: 'Please fix the highlighted fields.', fields: errors }, 422)

    const signaturePng = decodePngDataUrl(body.signature_png)
    if (!signaturePng) return json({ error: 'Please draw your signature.', fields: { signature: 'Signature is required.' } }, 422)

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SERVICE_ROLE_KEY')!)

    // 3. Evidence, from the request -- not from the browser's payload.
    const ip = clientIp(req)
    const userAgent = (req.headers.get('user-agent') ?? '').slice(0, 500) || null

    // 1b. Rate limit per IP, counted from the submissions table itself.
    if (ip) {
      const since = new Date(signedAt.getTime() - 60 * 60 * 1000).toISOString()
      const { count, error: countError } = await admin
        .from('waiver_submissions')
        .select('id', { count: 'exact', head: true })
        .eq('signer_ip', ip)
        .gte('signed_at', since)
      if (countError) throw countError
      if ((count ?? 0) >= RATE_LIMIT_PER_HOUR) {
        return json({ error: 'Too many waivers from this network. Please try again later or ask barn staff.' }, 429)
      }
    }

    // 4. Build the PDF, fingerprint it, store files, then the row.
    const id = crypto.randomUUID()
    const pdf = await buildWaiverPdf({ template, form: clean, signaturePng, submissionId: id, signedAt, ip, userAgent })
    const pdfSha256 = await sha256Hex(pdf)

    const folder = `${template.id}/${id}`
    const signaturePath = `${folder}/signer-signature.png`
    const pdfPath = `${folder}/signed.pdf`

    const up1 = await admin.storage.from(BUCKET).upload(signaturePath, signaturePng, { contentType: 'image/png', upsert: false })
    if (up1.error) throw up1.error
    const up2 = await admin.storage.from(BUCKET).upload(pdfPath, pdf, { contentType: 'application/pdf', upsert: false })
    if (up2.error) {
      await admin.storage.from(BUCKET).remove([signaturePath])
      throw up2.error
    }

    const needsCountersign = template.countersignatures.length > 0
    const signerName = String(clean[template.signer.nameKey])
    const signerEmail = String(clean[template.signer.emailKey] || '') || null
    const signerPhone = String(clean[template.signer.phoneKey] || '') || null

    const { error: insertError } = await admin.from('waiver_submissions').insert({
      id,
      template_id: template.id,
      template_version: template.version,
      status: needsCountersign ? 'awaiting_countersignature' : 'complete',
      signer_name: signerName,
      signer_email: signerEmail,
      signer_phone: signerPhone,
      form_data: clean,
      signed_at: signedAt.toISOString(),
      signer_ip: ip,
      signer_user_agent: userAgent,
      signature_path: signaturePath,
      pdf_path: pdfPath,
      pdf_sha256: pdfSha256,
      // A Paddy's Pastures form is final as signed; Luxe forms finalize after countersigning.
      final_pdf_path: needsCountersign ? null : pdfPath,
      final_pdf_sha256: needsCountersign ? null : pdfSha256,
      completed_at: needsCountersign ? null : signedAt.toISOString(),
    })
    if (insertError) {
      await admin.storage.from(BUCKET).remove([signaturePath, pdfPath])
      throw insertError
    }

    // 5. Emails. The waiver is already safely stored, so an email failure is
    //    logged but doesn't fail the request (the signer shouldn't re-sign).
    const when = formatEastern(signedAt)
    const docName = `${template.title} ${template.shortName}`
    const fileName = `${template.shortName.replace(/[^A-Za-z0-9]+/g, '-')}-${signerName.replace(/[^A-Za-z0-9]+/g, '-')}.pdf`
    let emailedCopy = false

    if (signerEmail) {
      try {
        await sendEmail({
          to: signerEmail,
          subject: `Your signed copy: ${docName}`,
          html: `
            <div style="font-family: sans-serif; color: #22302a; max-width: 500px;">
              <h2 style="color: #2F4A3D;">Thanks for signing, ${escapeHtml(signerName)}</h2>
              <p>Your signed copy of the <strong>${escapeHtml(docName)}</strong> is attached.
              Please keep it for your records.</p>
              ${needsCountersign ? '<p>Barn staff will add their countersignatures next. You\'ll get the completed copy by email when that\'s done.</p>' : ''}
              <p style="color:#666; font-size: 13px;">Signed ${escapeHtml(when)}<br/>
              Reference: ${id}</p>
              <p style="color:#666; font-size: 13px;">Questions? Reply to this email or call the barn.</p>
            </div>`,
          attachments: [{ filename: fileName, content: toBase64(pdf) }],
        })
        emailedCopy = true
      } catch (e) {
        console.error('submit-waiver: signer copy email failed', id, e)
      }
    }

    const notifyList = [NOTIFY_TO, ...(template.id.startsWith('luxe_') && LUXE_NOTIFY_TO ? [LUXE_NOTIFY_TO] : [])]
    for (const to of notifyList) {
      try {
        await sendEmail({
          to,
          subject: `Waiver signed: ${template.shortName} - ${signerName}`,
          html: `
            <div style="font-family: sans-serif; color: #22302a; max-width: 500px;">
              <p><strong>${escapeHtml(signerName)}</strong> signed the <strong>${escapeHtml(docName)}</strong>.</p>
              <p>${escapeHtml(when)}<br/>
              ${signerPhone ? `Phone: ${escapeHtml(signerPhone)}<br/>` : ''}
              ${signerEmail ? `Email: ${escapeHtml(signerEmail)}<br/>` : ''}
              Reference: ${id}</p>
              ${needsCountersign ? '<p><strong>This waiver needs staff countersignatures in Paddy\'s Gate.</strong></p>' : ''}
              <p style="color:#666; font-size: 13px;">The signed PDF is in Paddy's Gate under Signed Waivers.</p>
            </div>`,
        })
      } catch (e) {
        console.error('submit-waiver: barn notification email failed', id, e)
      }
    }

    return json({ ok: true, submission_id: id, emailed_copy: emailedCopy })
  } catch (err) {
    console.error('submit-waiver error:', err)
    return json({ error: 'Something went wrong saving your waiver. Please try again or ask barn staff.' }, 500)
  }
})
