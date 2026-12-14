import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import CountersignPanel from './CountersignPanel'
import { ALL_VERSIONS } from '../supabase/functions/_shared/waivers/index.js'
import { displayValue } from '../supabase/functions/_shared/waivers/format.js'

// Admin-only list of signed waivers. RLS (migration 161039) allows only admins
// to read waiver_submissions and the files in the private 'waivers' bucket;
// this component is also only rendered for admins, but the database is what
// actually enforces it.
//
// PDFs open through short-lived signed URLs, same as medical records.

const SELECT = 'id, template_id, template_version, status, signer_name, signer_email, signer_phone, ' +
  'form_data, signed_at, pdf_path, final_pdf_path'

const formatDate = (iso) => new Date(iso).toLocaleString('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
})

const templateFor = (row) => ALL_VERSIONS[`${row.template_id}@${row.template_version}`] ?? null

export default function SignedWaivers() {
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState(null)       // null = not loaded yet
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [pendingOnly, setPendingOnly] = useState(false)
  const [countersigning, setCountersigning] = useState(null)   // row id with the countersign panel open

  useEffect(() => {
    if (!open) return
    let active = true
    supabase.from('waiver_submissions').select(SELECT)
      .order('signed_at', { ascending: false }).limit(500)
      .then(({ data, error }) => {
        if (!active) return
        if (error) setError('Could not load waivers: ' + error.message)
        else { setRows(data); setError('') }
      })
    return () => { active = false }
  }, [open, reloadKey])

  const filtered = useMemo(() => {
    if (!rows) return []
    const base = pendingOnly ? rows.filter((r) => r.status === 'awaiting_countersignature') : rows
    const q = search.trim().toLowerCase()
    if (!q) return base
    return base.filter((r) =>
      [r.signer_name, r.signer_email, r.signer_phone, templateFor(r)?.shortName]
        .some((v) => v?.toLowerCase().includes(q)))
  }, [rows, search, pendingOnly])

  const pendingCount = rows?.filter((r) => r.status === 'awaiting_countersignature').length ?? 0

  async function openPdf(row) {
    // Open the tab synchronously (inside the click) so phones don't block it as
    // a popup, then point it at the signed URL once we have one.
    const tab = window.open('', '_blank')
    const { data, error } = await supabase.storage.from('waivers')
      .createSignedUrl(row.final_pdf_path ?? row.pdf_path, 300)
    if (error) {
      tab?.close()
      setError('Could not open the PDF: ' + error.message)
      return
    }
    if (tab) tab.location.href = data.signedUrl
    else window.location.assign(data.signedUrl)
  }

  return (
    <section className="card signed-waivers no-print">
      <div className="signed-waivers-header">
        <h3>Signed Waivers</h3>
        <div className="signed-waivers-actions">
          {open && <button type="button" className="btn-secondary btn-small" onClick={() => setReloadKey((k) => k + 1)}>Refresh</button>}
          <button type="button" className="btn-secondary btn-small" onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      {open && (
        <>
          <input type="search" className="search-input" placeholder="Search name, email, phone or waiver"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          {pendingCount > 0 && (
            <label className="signed-waivers-filter">
              <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />
              Only show waivers needing countersignature ({pendingCount})
            </label>
          )}
          {error && <p className="form-error">{error}</p>}
          {rows === null && !error && <p className="text-muted">Loading...</p>}
          {rows && filtered.length === 0 && (
            <p className="text-muted">{rows.length ? 'No waivers match that search.' : 'No waivers signed yet.'}</p>
          )}

          <ul className="signed-waivers-list">
            {filtered.map((row) => {
              const t = templateFor(row)
              const isOpen = expanded === row.id
              return (
                <li key={row.id} className="signed-waiver-row">
                  <div className="signed-waiver-main">
                    <div>
                      <strong>{row.signer_name}</strong>
                      <div className="text-muted signed-waiver-meta">
                        {t?.shortName ?? row.template_id} · {formatDate(row.signed_at)}
                        {row.status === 'awaiting_countersignature' && (
                          <span className="waiver-badge">Needs countersignature</span>
                        )}
                      </div>
                    </div>
                    <div className="signed-waiver-buttons">
                      {row.status === 'awaiting_countersignature' && t && (
                        <button type="button" className="btn btn-small"
                          onClick={() => setCountersigning(countersigning === row.id ? null : row.id)}
                          aria-expanded={countersigning === row.id}>
                          {countersigning === row.id ? 'Close' : 'Countersign'}
                        </button>
                      )}
                      <button type="button" className="btn-secondary btn-small"
                        onClick={() => setExpanded(isOpen ? null : row.id)} aria-expanded={isOpen}>
                        {isOpen ? 'Less' : 'Details'}
                      </button>
                      <button type="button" className="btn btn-small" onClick={() => openPdf(row)}>PDF</button>
                    </div>
                  </div>
                  {countersigning === row.id && t && (
                    <CountersignPanel row={row} template={t}
                      onChanged={() => { setCountersigning(null); setReloadKey((k) => k + 1) }} />
                  )}
                  {isOpen && (
                    <dl className="signed-waiver-details">
                      {(t?.fields ?? []).map((f) => (
                        <div key={f.key}>
                          <dt>{f.label}</dt>
                          <dd>{displayValue(f, row.form_data?.[f.key]) || '-'}</dd>
                        </div>
                      ))}
                      <div><dt>Waiver version</dt><dd>{row.template_version}</dd></div>
                      <div><dt>Reference</dt><dd>{row.id}</dd></div>
                    </dl>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
