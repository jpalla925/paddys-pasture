import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import SignaturePad from './SignaturePad'

// Admin countersigning for a Luxe Equine waiver (opened from Signed Waivers).
//
// Shows which staff lines are signed, lets the signed-in admin pick an open
// line, type the signer's name, draw a signature and submit. The
// countersign-waiver Edge Function checks the caller is an admin, records the
// signature, and -- when the last line is signed -- builds the final PDF and
// emails the completed copy. This component can't write anything itself
// (RLS: admins can read countersignatures, nobody can insert from the browser).

const DEFAULT_NAMES = { kevin: 'Kevin Dermody', theresa: 'Theresa Dermody' }

const formatDate = (iso) => new Date(iso).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
})

export default function CountersignPanel({ row, template, onChanged }) {
  const [signed, setSigned] = useState(null)        // [{ signer_role, signed_name, signed_at }]
  const [role, setRole] = useState('')
  const [name, setName] = useState('')
  const [signature, setSignature] = useState(null)
  const [padKey, setPadKey] = useState(0)           // bump to clear the pad
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    supabase.from('waiver_countersignatures')
      .select('signer_role, signed_name, signed_at').eq('submission_id', row.id)
      .then(({ data, error }) => {
        if (!active) return
        if (error) { setError('Could not load signatures: ' + error.message); return }
        setSigned(data)
        const open = template.countersignatures.filter((c) => !data.some((d) => d.signer_role === c.role))
        const first = open[0]?.role ?? ''
        setRole(first)
        setName(DEFAULT_NAMES[first] ?? '')
      })
    return () => { active = false }
  }, [row.id, template, reloadKey])

  const onSignature = useCallback((dataUrl) => setSignature(dataUrl), [])

  function chooseRole(r) {
    setRole(r)
    // Pre-fill Kevin/Theresa; keep a typed name for the representative lines.
    if (DEFAULT_NAMES[r]) setName(DEFAULT_NAMES[r])
    else if (Object.values(DEFAULT_NAMES).includes(name)) setName('')
  }

  async function submit(e) {
    e.preventDefault()
    setError(''); setMessage('')
    if (!role) return
    if (name.trim().length < 2) { setError('Enter the name of the person signing.'); return }
    if (!signature) { setError('Please draw the signature.'); return }

    setSending(true)
    const { data, error } = await supabase.functions.invoke('countersign-waiver', {
      body: { submission_id: row.id, role, signed_name: name.trim(), signature_png: signature },
    })
    setSending(false)

    if (error) {
      let msg = error.message
      try { msg = (await error.context.json()).error ?? msg } catch { /* keep generic message */ }
      setError(msg)
      return
    }
    setSignature(null)
    setPadKey((k) => k + 1)
    if (data?.completed) {
      setMessage('All lines are signed. The completed PDF has been emailed to the client.')
      onChanged?.()
    } else {
      setMessage('Signed.')
      setReloadKey((k) => k + 1)
    }
  }

  if (signed === null) return <p className="text-muted">{error || 'Loading signatures...'}</p>

  const open = template.countersignatures.filter((c) => !signed.some((s) => s.signer_role === c.role))

  return (
    <div className="countersign-panel">
      <h4>Staff signatures ({signed.length} of {template.countersignatures.length})</h4>
      <ul className="countersign-list">
        {template.countersignatures.map((c) => {
          const s = signed.find((x) => x.signer_role === c.role)
          return (
            <li key={c.role} className={s ? 'countersign-done' : ''}>
              <span>{s ? '✓' : '○'} {c.label}</span>
              <span className="text-muted">{s ? `${s.signed_name}, ${formatDate(s.signed_at)}` : 'Not signed yet'}</span>
            </li>
          )
        })}
      </ul>

      {open.length > 0 && (
        <form onSubmit={submit} className="countersign-form">
          <label className="field-label" htmlFor={`cs-role-${row.id}`}>Sign as</label>
          <select id={`cs-role-${row.id}`} value={role} onChange={(e) => chooseRole(e.target.value)}>
            {open.map((c) => <option key={c.role} value={c.role}>{c.label}</option>)}
          </select>
          <label className="field-label" htmlFor={`cs-name-${row.id}`}>Name of person signing</label>
          <input id={`cs-name-${row.id}`} type="text" value={name} maxLength={120}
            onChange={(e) => setName(e.target.value)} />
          <SignaturePad key={padKey} onChange={onSignature} disabled={sending} />
          <button type="submit" className="btn btn-block countersign-submit" disabled={sending}>
            {sending ? 'Signing...' : 'Add signature'}
          </button>
        </form>
      )}
      {message && <p className="form-message">{message}</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
