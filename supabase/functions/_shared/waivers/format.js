// Display helpers shared by the /waiver page, the PDF and the admin list.
// Pure functions, no imports -- safe in both Vite and Deno.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December']

/** "2015-03-04" -> { y, m, d } if it's a real calendar date, else null. */
export function parseIsoDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''))
  if (!m) return null
  const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3])
  const check = new Date(Date.UTC(y, mo - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null
  return { y, m: mo, d }
}

/** Today's calendar date at the barn (Eastern time), as { y, m, d }. */
export function easternToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(now)
  const get = (t) => Number(parts.find((p) => p.type === t).value)
  return { y: get('year'), m: get('month'), d: get('day') }
}

/** Whole years between a date of birth and `now` (Eastern), or null. */
export function ageOn(dobIso, now = new Date()) {
  const dob = parseIsoDate(dobIso)
  if (!dob) return null
  const t = easternToday(now)
  let age = t.y - dob.y
  if (t.m < dob.m || (t.m === dob.m && t.d < dob.d)) age -= 1
  return age
}

/** True if the date is after today (Eastern). */
export function isFutureDate(iso, now = new Date()) {
  const d = parseIsoDate(iso)
  if (!d) return false
  const t = easternToday(now)
  return d.y * 10000 + d.m * 100 + d.d > t.y * 10000 + t.m * 100 + t.d
}

/** "2015-03-04" -> "March 4, 2015" */
export function formatDateOnly(iso) {
  const d = parseIsoDate(iso)
  return d ? `${MONTHS[d.m - 1]} ${d.d}, ${d.y}` : String(iso ?? '')
}

/** How a stored form_data value should read to a person. */
export function displayValue(field, value) {
  if (value === undefined || value === null || value === '') return ''
  if (field.type === 'choice') return (field.options ?? []).find((o) => o.value === value)?.label ?? String(value)
  if (field.type === 'date') return formatDateOnly(value)
  return String(value)
}
