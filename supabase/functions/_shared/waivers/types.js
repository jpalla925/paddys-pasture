// JSDoc types for waiver templates. No runtime code.

/**
 * @typedef {Object} WaiverSection
 * @property {string}   heading
 * @property {string[]} paragraphs
 * @property {'warning'|'part'|'bullets'} [style]  warning = boxed; part = new addendum/page heading; bullets = list.
 * @property {string[]} [signatureSlots]   Signer's signature lines placed after this section (keys from template.signatures).
 * @property {string[]} [countersignSlots] Staff signature lines placed after this section (roles).
 * @property {string[]} [showFields]       Field keys whose answers are printed after this section in the PDF.
 * @property {boolean}  [pendingApproval]  Marks wording that is not yet approved.
 */

/**
 * @typedef {Object} WaiverField
 * @property {string}  key            Key in waiver_submissions.form_data. Never rename within a version.
 * @property {string}  label
 * @property {'text'|'email'|'tel'|'date'|'choice'} type
 * @property {boolean} [required]
 * @property {string}  [autoComplete]
 * @property {number}  [maxLength]    Defaults to 200.
 * @property {string}  [pattern]      Regex source, checked on both client and server.
 * @property {{value:string,label:string}[]} [options]  For type 'choice'.
 * @property {boolean} [derived]    Computed by template.derive(), never typed by the signer.
 */

/**
 * @typedef {Object} WaiverTemplate
 * @property {string} id                 Must match the check constraint on waiver_submissions.template_id.
 * @property {string} version
 * @property {string} title
 * @property {string} subtitle
 * @property {string} orgLine
 * @property {string} shortName          Used in emails and the admin list.
 * @property {string} audience           One line shown on the /waiver picker.
 * @property {string} [intro]
 * @property {WaiverSection[]} sections
 * @property {string} fieldsHeading
 * @property {WaiverField[]} fields
 * @property {{key:string,text:string}[]} acknowledgments   All required.
 * @property {{nameKey:string,emailKey:string,phoneKey:string}} signer
 * @property {{key:string,label:string,adopt?:boolean}[]} signatures  Places the signer signs. adopt: the signer
 *           taps each line to place their drawn signature there (multi-signature forms).
 * @property {boolean} [pendingApproval]   Hidden from the picker; DRAFT banner on the page.
 * @property {'top'|'bottom'} [fieldsPosition]  Where the PDF prints the answers (default bottom).
 * @property {{role:'luxe_rep'|'pp_rep'|'kevin'|'theresa',label:string}[]} countersignatures
 * @property {(clean:Object, now:Date) => Object} [derive]   Values for derived fields.
 * @property {(clean:Object, now:Date) => Object} [check]    Extra rules; returns { fieldKey: message }.
 */

export {}
