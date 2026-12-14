// supabase/functions/countersign-waiver/index.ts
//
// Admin-only. Adds one staff countersignature (Luxe rep, PP rep, Kevin or
// Theresa) to a Luxe Equine waiver that is 'awaiting_countersignature'.
// Any admin may sign as any role (decision 4A); each role signs once
// (unique constraint, migration 161039). When the last role is signed, this
// function builds the FINAL PDF -- the signer's document plus every staff
// signature -- fingerprints it, marks the waiver complete, and emails the
// signer their completed copy.
//
// verify_jwt = false (config.toml), same as create-user: the function checks
// the caller's session and admin role itself.

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'
import { getTemplateVersion } from '../_shared/waivers/index.js'
import { buildWaiverPdf, formatEastern } from '../_shared/waiverPdf.js'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const BUCKET = 'waivers'
const MAX_SIGNATURE_BYTES = 400_000
const NOTIFY_TO = Deno.env.get('WAIVER_NOTIFY_EMAIL') ?? 'Howdy@paddyspastures.com'
const LUXE_NOTIFY_TO = Deno.env.get('LUXE_NOTIFY_EMAIL') ?? null

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

function clientIp(req: Request): string | null {
  const raw = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(raw) || (raw.includes(':') && /^[0-9a-f:]+$/i.test(raw)) ? raw : null
}

function decodePngDataUrl(dataUrl: unknown): Uint8Array | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return null
  const b64 = dataUrl.slice('data:image/png;base64,'.length)
  if (b64.length > MAX_SIGNATURE_BYTES * 1.4) return null
  let bytes: Uint8Array
  try { bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)) } catch { return null }
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length < 500 || bytes.length > MAX_SIGNATURE_BYTES) return null
  return magic.every((b, i) => bytes[i] === b) ? bytes : null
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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    // 1. Signed in, and an admin? (same pattern as create-user)
    const authHeader = req.headers.get('Authorization') ?? ''
    const callerClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: { user: caller } } = await callerClient.auth.getUser()
    if (!caller) return json({ error: 'Not signed in' }, 401)
    const { data: callerProfile } = await callerClient
      .from('profiles').select('role').eq('id', caller.id).single()
    if (callerProfile?.role !== 'admin') return json({ error: 'Only admins can countersign waivers' }, 403)

    // 2. Input
    const body = await req.json().catch(() => null)
    const submissionId = String(body?.submission_id ?? '')
    const role = String(body?.role ?? '')
    const signedName = String(body?.signed_name ?? '').trim()
    if (!UUID_RE.test(submissionId)) return json({ error: 'Invalid waiver.' }, 400)
    if (signedName.length < 2 || signedName.length > 120) return json({ error: 'Enter the name of the person signing.', fields: { signed_name: 'Name is required.' } }, 422)
    const png = decodePngDataUrl(body?.signature_png)
    if (!png) return json({ error: 'Please draw your signature.', fields: { signature: 'Signature is required.' } }, 422)

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SERVICE_ROLE_KEY')!)

    // 3. The waiver, and which roles are still open
    const { data: sub, error: subError } = await admin
      .from('waiver_submissions').select('*').eq('id', submissionId).maybeSingle()
    if (subError) throw subError
    if (!sub) return json({ error: 'Waiver not found.' }, 404)
    if (sub.status !== 'awaiting_countersignature') return json({ error: 'This waiver is already complete.' }, 409)

    const template = getTemplateVersion(sub.template_id, sub.template_version)
    if (!template) throw new Error(`No template for ${sub.template_id}@${sub.template_version}`)
    if (!template.countersignatures.some((c: { role: string }) => c.role === role)) {
      return json({ error: 'That signature line is not on this waiver.' }, 400)
    }

    // 4. Store the signature image, then the row. The unique (submission, role)
    //    constraint is what really stops two admins signing the same line.
    const sigPath = `${template.id}/${sub.id}/countersign-${role}.png`
    const up = await admin.storage.from(BUCKET).upload(sigPath, png, { contentType: 'image/png', upsert: false })
    if (up.error) {
      // An image already there means this line was signed (or a previous try half-finished).
      const { data: existing } = await admin.from('waiver_countersignatures')
        .select('id').eq('submission_id', sub.id).eq('signer_role', role).maybeSingle()
      if (existing) return json({ error: 'That line has already been signed.' }, 409)
      throw up.error
    }
    const { error: insError } = await admin.from('waiver_countersignatures').insert({
      submission_id: sub.id,
      signer_role: role,
      signed_by: caller.id,
      signed_name: signedName,
      signature_path: sigPath,
      signer_ip: clientIp(req),
      signer_user_agent: (req.headers.get('user-agent') ?? '').slice(0, 500) || null,
    })
    if (insError) {
      await admin.storage.from(BUCKET).remove([sigPath])
      if (insError.code === '23505') return json({ error: 'That line has already been signed.' }, 409)
      throw insError
    }

    // 5. All roles signed? Build the final PDF and complete the waiver.
    const { data: rows, error: rowsError } = await admin.from('waiver_countersignatures')
      .select('signer_role, signed_name, signed_at, signer_ip, signature_path').eq('submission_id', sub.id)
    if (rowsError) throw rowsError
    const signedRoles = (rows ?? []).map(r => r.signer_role)
    const remaining = template.countersignatures.filter((c: { role: string }) => !signedRoles.includes(c.role))
    if (remaining.length > 0) {
      return json({ ok: true, completed: false, signed_roles: signedRoles })
    }

    const download = async (path: string) => {
      const { data, error } = await admin.storage.from(BUCKET).download(path)
      if (error) throw error
      return new Uint8Array(await data.arrayBuffer())
    }
    const countersignatures: Record<string, { png: Uint8Array, name: string, signedAt: Date, ip: string | null }> = {}
    for (const r of rows!) {
      countersignatures[r.signer_role] = {
        png: await download(r.signature_path), name: r.signed_name, signedAt: new Date(r.signed_at), ip: r.signer_ip,
      }
    }
    const finalPdf = await buildWaiverPdf({
      template,
      form: sub.form_data,
      signaturePng: await download(sub.signature_path),
      submissionId: sub.id,
      signedAt: new Date(sub.signed_at),
      ip: sub.signer_ip,
      userAgent: sub.signer_user_agent,
      countersignatures,
    })
    const finalSha = await sha256Hex(finalPdf)
    const finalPath = `${template.id}/${sub.id}/final.pdf`
    const upFinal = await admin.storage.from(BUCKET).upload(finalPath, finalPdf, { contentType: 'application/pdf', upsert: false })
    if (upFinal.error) {
      // Two admins finishing at the same moment: the other request already did this.
      const { data: again } = await admin.from('waiver_submissions').select('status').eq('id', sub.id).single()
      if (again?.status === 'complete') return json({ ok: true, completed: true, signed_roles: signedRoles })
      throw upFinal.error
    }
    const completedAt = new Date()
    const { error: updError } = await admin.from('waiver_submissions').update({
      status: 'complete',
      final_pdf_path: finalPath,
      final_pdf_sha256: finalSha,
      completed_at: completedAt.toISOString(),
    }).eq('id', sub.id).eq('status', 'awaiting_countersignature')
    if (updError) throw updError

    // 6. Emails (logged, never fatal: the waiver is complete either way).
    const docName = `${template.title} ${template.shortName}`
    const signerName = sub.signer_name as string
    const fileName = `${template.shortName.replace(/[^A-Za-z0-9]+/g, '-')}-${signerName.replace(/[^A-Za-z0-9]+/g, '-')}-completed.pdf`
    if (sub.signer_email) {
      try {
        await sendEmail({
          to: sub.signer_email,
          subject: `Completed copy: ${docName}`,
          html: `
            <div style="font-family: sans-serif; color: #22302a; max-width: 500px;">
              <h2 style="color: #2F4A3D;">Your agreement is complete</h2>
              <p>Hi ${escapeHtml(signerName)}, the barn has countersigned your <strong>${escapeHtml(docName)}</strong>.
              The completed copy is attached. Please keep it for your records.</p>
              <p style="color:#666; font-size: 13px;">Completed ${escapeHtml(formatEastern(completedAt))}<br/>Reference: ${sub.id}</p>
            </div>`,
          attachments: [{ filename: fileName, content: toBase64(finalPdf) }],
        })
      } catch (e) {
        console.error('countersign-waiver: signer email failed', sub.id, e)
      }
    }
    for (const to of [NOTIFY_TO, ...(LUXE_NOTIFY_TO ? [LUXE_NOTIFY_TO] : [])]) {
      try {
        await sendEmail({
          to,
          subject: `Waiver complete: ${template.shortName} - ${signerName}`,
          html: `<div style="font-family: sans-serif; color: #22302a; max-width: 500px;">
            <p>All staff signatures are in. <strong>${escapeHtml(signerName)}</strong>'s ${escapeHtml(docName)} is complete.</p>
            <p style="color:#666; font-size: 13px;">The completed PDF is in Paddy's Gate under Signed Waivers. Reference: ${sub.id}</p>
          </div>`,
          attachments: [{ filename: fileName, content: toBase64(finalPdf) }],
        })
      } catch (e) {
        console.error('countersign-waiver: notify email failed', sub.id, e)
      }
    }

    return json({ ok: true, completed: true, signed_roles: signedRoles })
  } catch (err) {
    console.error('countersign-waiver error:', err)
    return json({ error: 'Something went wrong saving the signature. Please try again.' }, 500)
  }
})
