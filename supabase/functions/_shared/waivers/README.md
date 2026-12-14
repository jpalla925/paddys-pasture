# Waiver templates

Single source of truth for every waiver the app can collect. Both sides import
these files:

- the `/waiver` React page (renders the text and the form), and
- the `submit-waiver` Edge Function (validates the submission and builds the PDF).

They live under `supabase/functions/_shared/` rather than `src/` because Edge
Functions can only bundle files from inside `supabase/functions/`, while Vite can
import from anywhere in the repo. (Migration 161039's comment says `src/waivers`;
this is where they actually ended up.)

Plain `.js` + JSDoc, no TypeScript syntax, so Vite and Deno both read them as-is.
No imports from npm or `Deno.*` in here — keep these files pure data + pure functions.

## Versioning rules

- The legal text in a template is copied **verbatim** from the approved PDF.
  Don't reword it in code — get the change approved, then publish a new version.
- **Never edit a version that has been signed.** Copy the file, bump `version`
  (e.g. `2026-12` -> `2027-03`), make the change, and point `index.js` at the new
  file. Old submissions keep their `template_version`, so the admin view can
  always show exactly what someone agreed to.
- Field `key`s are what land in `waiver_submissions.form_data`. Don't rename a key
  inside an existing version.

## Templates

| id          | file                  | status          |
|-------------|-----------------------|-----------------|
| pp_adult    | ppAdult.2026-12.js    | built           |
| pp_minor    | ppMinor.2026-12.js    | built           |
| pp_boarding | ppBoarding.2026-12.js | built           |
| luxe_adult  | luxeAdult.2026-12.js  | built           |
| luxe_youth  | luxeYouth.2026-12.js  | built           |

## Pending approval

`pendingApproval: true` hides a template from the `/waiver` picker and shows a
DRAFT banner on its page (the direct link still works, for testing). Use it for
any new form or new version whose wording isn't approved yet; remove the flag
to publish. (The Luxe forms' e-signing wording was approved Dec 14, 2026.)
