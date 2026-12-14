// Contact details shown to people when something goes wrong.
// One place for these so the support footer, the reply-link page and anything
// added later stay in step. (The static pages in public/ -- /about, /privacy,
// /sms-terms -- are plain HTML and keep their own copies of the barn details.)

export const SUPPORT_EMAIL = 'support@paddyspastures.com'

export const BARN_PHONE = '(941) 442-5648'
export const BARN_PHONE_TEL = 'tel:+1' + BARN_PHONE.replace(/\D/g, '')

// A mailto: link with a subject and a short body, so trouble reports arrive
// with enough context to act on. Only non-sensitive facts go in here: the
// person's role, the page, and the device. Never pass names, horse or
// medical details, or ids -- the email leaves our system once it's sent.
// (No timestamp: the email itself is timestamped when they send it.)
export function supportMailto({ role } = {}) {
  const subject = "Paddy's Gate - trouble report"
  const body = [
    'What happened?',
    '',
    '',
    '',
    '-- Please keep the lines below, they help us find the problem --',
    `Role: ${role || 'not signed in'}`,
    `Page: ${window.location.pathname}`,
    `Screen: ${window.innerWidth} x ${window.innerHeight}`,
    `Device: ${navigator.userAgent}`,
  ].join('\r\n')   // mailto bodies expect CRLF line breaks

  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}