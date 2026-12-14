// JSDoc types for waiver templates. No runtime code.

/**
 * @typedef {Object} WaiverSection
 * @property {string}   heading
 * @property {string[]} paragraphs
 * @property {'warning'} [style]   Rendered as a boxed statutory warning.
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
 * @property {{key:string,label:string}[]} signatures       Places the signer signs.
 * @property {{role:'luxe_rep'|'pp_rep'|'kevin'|'theresa',label:string}[]} countersignatures
 * @property {(clean:Object, now:Date) => Object} [derive]   Values for derived fields.
 * @property {(clean:Object, now:Date) => Object} [check]    Extra rules; returns { fieldKey: message }.
 */

export {}
