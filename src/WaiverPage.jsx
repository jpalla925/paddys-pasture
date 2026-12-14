import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import SignaturePad from './SignaturePad'
import { BARN_PHONE, BARN_PHONE_TEL } from './support'
import { CURRENT_TEMPLATES, getCurrentTemplate } from '../supabase/functions/_shared/waivers/index.js'
import { validateSubmission } from '../supabase/functions/_shared/waivers/validate.js'

// Public waiver signing: /waiver and /waiver/:templateId (no login).
//
// The QR codes point here. This page only collects and checks input for a
// good experience; the submit-waiver Edge Function re-validates everything,
// records time / IP / device itself, builds the PDF and stores it. The page
// can't read or write any table directly (migration 161039).
//
// Waiver text comes from supabase/functions/_shared/waivers/ -- the same files
// the Edge Function uses, so the page and the PDF can't drift apart.

const SUBMIT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/submit-waiver`
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export default function WaiverPage() {
  const { templateId } = useParams()

  useEffect(() => {
    const previous = document.title
    document.title = "Sign a waiver - Paddy's Pastures"
    return () => { document.title = previous }
  }, [])

  if (!templateId) return <WaiverPicker />

  const template = getCurrentTemplate(templateId)
  if (!template) {
    return (
      <div className="container">
        <div className="card form-narrow">
          <h3>Waiver not found</h3>
          <p className="text-muted">That link doesn't match a current waiver.</p>
          <Link to="/waiver" className="btn btn-block waiver-link-btn">See all waivers</Link>
        </div>
      </div>
    )
  }
  // key: switching waivers starts a fresh form
  return <WaiverForm key={template.id} template={template} />
}

function WaiverPicker() {
  const templates = Object.values(CURRENT_TEMPLATES)
  // Only one waiver so far: skip the extra tap.
  if (templates.length === 1) return <Navigate to={`/waiver/${templates[0].id}`} replace />

  return (
    <div className="container waiver-page">
      <h2 className="waiver-picker-title">Which waiver do you need?</h2>
      <div className="waiver-picker">
        {templates.map((t) => (
          <Link key={t.id} to={`/waiver/${t.id}`} className="card waiver-picker-card">
            <strong>{t.shortName}</strong>
            <span className="text-muted">{t.audience}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

function blankValues(template) {
  const v = {}
  for (const f of template.fields) if (!f.derived) v[f.key] = ''
  for (const a of template.acknowledgments) v[a.key] = false
  return v
}

function WaiverForm({ template }) {
  const [values, setValues] = useState(() => blankValues(template))
  const [signature, setSignature] = useState(null)
  const [website, setWebsite] = useState('')       // honeypot -- real people never see it
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [stale, setStale] = useState(false)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)      // { submission_id, emailed_copy } once signed

  const onSignature = useCallback((dataUrl) => {
    setSignature(dataUrl)
    if (dataUrl) setErrors((e) => ({ ...e, signature: undefined }))
  }, [])

  const setValue = (key, value) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  function focusFirstError(errs) {
    const order = [
      ...template.fields.map((f) => f.key),
      ...template.acknowledgments.map((a) => a.key),
      'signature',
    ]
    const first = order.find((k) => errs[k])
    const el = first && document.getElementById(`wf-${first}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      if (typeof el.focus === 'function') el.focus({ preventScroll: true })
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')

    const { errors: errs } = validateSubmission(template, values)
    if (!signature) errs.signature = 'Please draw your signature.'
    if (Object.keys(errs).length) {
      setErrors(errs)
      setFormError('Please fix the highlighted items.')
      focusFirstError(errs)
      return
    }

    setSending(true)
    try {
      const resp = await fetch(SUBMIT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: ANON_KEY,
          Authorization: `Bearer ${ANON_KEY}`,
        },
        body: JSON.stringify({
          template_id: template.id,
          template_version: template.version,
          form: values,
          signature_png: signature,
          website,
        }),
      })
      const data = await resp.json().catch(() => ({}))

      if (resp.ok && data.ok) {
        setResult(data)
        window.scrollTo({ top: 0 })
        return
      }
      if (resp.status === 409 && data.code === 'stale_version') setStale(true)
      if (data.fields) {
        setErrors(data.fields)
        focusFirstError(data.fields)
      }
      setFormError(data.error || 'Something went wrong. Please try again.')
    } catch {
      setFormError("Couldn't reach the barn's server. Check your signal and try again.")
    } finally {
      setSending(false)
    }
  }

  if (result) {
    const name = values[template.signer.nameKey]
    const email = values[template.signer.emailKey]
    return (
      <div className="container waiver-page">
        <div className="card form-narrow waiver-done">
          <div className="waiver-done-check" aria-hidden="true">✓</div>
          <h3>Thank you, {name.split(' ')[0]}!</h3>
          <p>Your <strong>{template.shortName}</strong> is signed.</p>
          {result.emailed_copy
            ? <p className="text-muted">A copy has been emailed to {email}.</p>
            : <p className="text-muted">We couldn't email your copy just now. Your waiver is saved. Ask barn staff if you'd like a copy.</p>}
          <p className="text-muted"><small>Reference: {result.submission_id?.slice(0, 8).toUpperCase()}</small></p>
          <button type="button" className="btn btn-block" onClick={() => window.location.assign(window.location.pathname)}>
            Sign another waiver
          </button>
        </div>
      </div>
    )
  }

  const err = (key) => errors[key]
  // Live preview of derived fields (e.g. age from date of birth). The server
  // recomputes these itself when the waiver is signed.
  const derived = typeof template.derive === 'function' ? template.derive(values, new Date()) : {}

  return (
    <div className="container waiver-page">
      <form onSubmit={handleSubmit} noValidate>
        {/* ---------------- the document ---------------- */}
        <article className="card waiver-doc">
          <header className="waiver-doc-header">
            <h1>{template.title}</h1>
            <p className="waiver-doc-subtitle">{template.subtitle}</p>
            <p className="text-muted waiver-doc-org">{template.orgLine}</p>
          </header>
          {template.intro && <p>{template.intro}</p>}
          {template.sections.map((s) => (
            <section key={s.heading} className={s.style === 'warning' ? 'waiver-warning' : 'waiver-section'}>
              <h2>{s.heading}</h2>
              {s.paragraphs.map((p, i) => (
                <p key={i} className={s.style === 'warning' && p === 'WARNING' ? 'waiver-warning-label' : undefined}>{p}</p>
              ))}
            </section>
          ))}
        </article>

        {/* ---------------- the signer's details ---------------- */}
        <section className="card waiver-fields">
          <h2>{template.fieldsHeading}</h2>
          {template.fields.map((f) => f.derived ? (
            <div key={f.key} className="waiver-field waiver-derived">
              <span className="field-label">{f.label}</span>
              <span className="waiver-derived-value">{derived[f.key] || '-'}</span>
            </div>
          ) : (
            <div key={f.key} className="waiver-field">
              <label className="field-label" htmlFor={`wf-${f.key}`}>
                {f.label}{f.required && <span className="waiver-required" aria-hidden="true"> *</span>}
              </label>
              {f.type === 'choice' ? (
                <div id={`wf-${f.key}`} role="radiogroup" tabIndex={-1} className="waiver-choices"
                  aria-invalid={!!err(f.key)} aria-describedby={err(f.key) ? `wf-${f.key}-err` : undefined}>
                  {(f.options ?? []).map((o) => (
                    <label key={o.value} className={`consent-row waiver-choice ${err(f.key) ? 'waiver-ack--invalid' : ''}`}>
                      <input type="radio" name={f.key} value={o.value} checked={values[f.key] === o.value}
                        onChange={() => setValue(f.key, o.value)} />
                      <span>{o.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input id={`wf-${f.key}`} type={f.type} value={values[f.key]} required={f.required}
                  autoComplete={f.autoComplete ?? 'off'} maxLength={f.maxLength ?? 200}
                  inputMode={f.type === 'tel' ? 'tel' : f.key === 'zip' ? 'numeric' : undefined}
                  aria-invalid={!!err(f.key)} aria-describedby={err(f.key) ? `wf-${f.key}-err` : undefined}
                  className={err(f.key) ? 'input-invalid' : undefined}
                  onChange={(e) => setValue(f.key, e.target.value)} />
              )}
              {err(f.key) && <p id={`wf-${f.key}-err`} className="waiver-field-error">{err(f.key)}</p>}
            </div>
          ))}

          {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
          <div className="waiver-hp" aria-hidden="true">
            <label htmlFor="wf-website">Website</label>
            <input id="wf-website" type="text" tabIndex={-1} autoComplete="off"
              value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>

          {template.acknowledgments.map((a) => (
            <div key={a.key}>
              <label className={`consent-row waiver-ack ${err(a.key) ? 'waiver-ack--invalid' : ''}`}>
                <input id={`wf-${a.key}`} type="checkbox" checked={values[a.key]}
                  aria-invalid={!!err(a.key)}
                  onChange={(e) => setValue(a.key, e.target.checked)} />
                <span>{a.text}</span>
              </label>
              {err(a.key) && <p className="waiver-field-error">{err(a.key)}</p>}
            </div>
          ))}
        </section>

        {/* ---------------- signature ---------------- */}
        <section className="card waiver-sign">
          <h2>{template.signatures[0].label}</h2>
          <p id="wf-sign-note" className="text-muted waiver-sign-note">
            By drawing your signature and tapping <strong>Sign waiver</strong>, you are signing this
            document electronically (see Section 9). Today's date and time are added automatically.
          </p>
          <div id="wf-signature" tabIndex={-1}>
            <SignaturePad onChange={onSignature} disabled={sending} invalid={!!err('signature')} describedBy="wf-sign-note" />
          </div>
          {err('signature') && <p className="waiver-field-error">{err('signature')}</p>}

          <button type="submit" className="btn btn-block waiver-submit" disabled={sending}>
            {sending ? 'Signing...' : 'Sign waiver'}
          </button>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          {stale && (
            <button type="button" className="btn-secondary btn-block waiver-reload" onClick={() => window.location.reload()}>
              Reload the latest version
            </button>
          )}
          <p className="text-muted waiver-help">
            <small>Trouble signing? Call the barn: <a href={BARN_PHONE_TEL}>{BARN_PHONE}</a></small>
          </p>
        </section>
      </form>
    </div>
  )
}
