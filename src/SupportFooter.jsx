import { SUPPORT_EMAIL, BARN_PHONE, BARN_PHONE_TEL, supportMailto } from './support'

// "Having trouble?" line at the bottom of every signed-in screen (rendered
// once in RequireAuth, so first-login setup gets it too) and on the login card.
// role is optional: the login screen and the "could not load your account"
// screen don't know it yet.
export default function SupportFooter({ role }) {
  return (
    <footer className="support-footer no-print">
      Having trouble?{' '}
      <a href={supportMailto({ role })} title={SUPPORT_EMAIL}>Email support</a>
      {' · '}
      Call the barn: <a href={BARN_PHONE_TEL}>{BARN_PHONE}</a>
    </footer>
  )
}