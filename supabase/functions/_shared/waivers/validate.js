// Submission validation shared by the /waiver page (instant feedback) and the
// submit-waiver Edge Function (the check that actually counts). Same rules on
// both sides, written once.

const DEFAULT_MAX = 200
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_DIGITS_MIN = 10

/**
 * @param {import('./types.js').WaiverTemplate} template
 * @param {Record<string, unknown>} formData   field values + acknowledgment booleans
 * @returns {{ ok: boolean, errors: Record<string,string>, clean: Record<string, string|boolean> }}
 *   `clean` holds ONLY keys the template defines (trimmed), so unknown keys
 *   sent by a tampered client never reach the database.
 */
export function validateSubmission(template, formData) {
  const errors = {}
  const clean = {}
  const data = formData && typeof formData === 'object' ? formData : {}

  for (const field of template.fields) {
    const raw = data[field.key]
    const value = typeof raw === 'string' ? raw.trim() : ''
    const max = field.maxLength ?? DEFAULT_MAX

    if (!value) {
      if (field.required) errors[field.key] = `${field.label} is required.`
      clean[field.key] = ''
      continue
    }
    if (value.length > max) {
      errors[field.key] = `${field.label} is too long.`
    } else if (field.type === 'email' && !EMAIL_RE.test(value)) {
      errors[field.key] = 'Enter a valid email address.'
    } else if (field.type === 'tel' && value.replace(/\D/g, '').length < PHONE_DIGITS_MIN) {
      errors[field.key] = 'Enter a phone number with area code.'
    } else if (field.pattern && !new RegExp(field.pattern).test(value)) {
      errors[field.key] = `Check the ${field.label}.`
    } else if (field.type === 'choice' && !(field.options ?? []).some(o => o.value === value)) {
      errors[field.key] = `Choose a ${field.label.toLowerCase()}.`
    }
    clean[field.key] = value
  }

  for (const ack of template.acknowledgments) {
    if (data[ack.key] !== true) errors[ack.key] = 'Please tick this box to continue.'
    clean[ack.key] = data[ack.key] === true
  }

  return { ok: Object.keys(errors).length === 0, errors, clean }
}
