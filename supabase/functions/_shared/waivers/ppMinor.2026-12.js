// Paddy's Pastures — Minor Participant / Visitor Inherent-Risk Release
// Source: "Paddys_Pasutures_Child_Liability_Waver_12_26.pdf" (Dec 2026).
// Legal text below is VERBATIM from that PDF. See README.md before editing.
//
// Differences from the paper form (layout only, no legal text changed):
//   * Age is worked out from the date of birth instead of typed separately.
//   * Email added (required) so the guardian receives their signed copy.
//   * The paper form asks for the guardian's phone twice; the app asks once.

import { ageOn, isFutureDate, parseIsoDate } from './format.js'

/** @type {import('./types.js').WaiverTemplate} */
export const ppMinor_2026_12 = {
  id: 'pp_minor',
  version: '2026-12',
  title: "Paddy's Pastures",
  subtitle: 'Minor Participant / Visitor Inherent-Risk Release',
  orgLine: 'Kevin and Theresa Dermody • 9247 & 9219 Delft Road, Sarasota, FL 34240',
  shortName: 'Minor Release',
  audience: 'Riders and visitors under 18. Signed by a parent or natural guardian.',

  sections: [
    {
      heading: 'Notice to the Minor Child’s Natural Guardian',
      style: 'warning',
      paragraphs: [
        'READ THIS FORM COMPLETELY AND CAREFULLY. YOU ARE AGREEING ' +
        'TO LET YOUR MINOR CHILD ENGAGE IN A POTENTIALLY DANGEROUS ' +
        'ACTIVITY. YOU ARE AGREEING THAT, EVEN IF PADDY’S PASTURES USES ' +
        'REASONABLE CARE IN PROVIDING THIS ACTIVITY, THERE IS A CHANCE ' +
        'YOUR CHILD MAY BE SERIOUSLY INJURED OR KILLED BY PARTICIPATING ' +
        'IN THIS ACTIVITY BECAUSE THERE ARE CERTAIN DANGERS INHERENT IN ' +
        'THE ACTIVITY WHICH CANNOT BE AVOIDED OR ELIMINATED. BY SIGNING ' +
        'THIS FORM YOU ARE GIVING UP YOUR CHILD’S RIGHT AND YOUR RIGHT ' +
        'TO RECOVER FROM PADDY’S PASTURES IN A LAWSUIT FOR ANY ' +
        'PERSONAL INJURY, INCLUDING DEATH, TO YOUR CHILD OR ANY ' +
        'PROPERTY DAMAGE THAT RESULTS FROM THE RISKS THAT ARE A ' +
        'NATURAL PART OF THE ACTIVITY. YOU HAVE THE RIGHT TO REFUSE TO ' +
        'SIGN THIS FORM, AND PADDY’S PASTURES HAS THE RIGHT TO REFUSE ' +
        'TO LET YOUR CHILD PARTICIPATE IF YOU DO NOT SIGN THIS FORM.',
      ],
    },
    {
      heading: 'Consent and Limited Release',
      paragraphs: [
        'I certify that I am this child’s natural guardian with authority to sign. I permit the child to visit or participate in equine activities at ' +
        'Paddy’s Pastures, including being around, handling, or riding horses as authorized. On the child’s behalf, I release Paddy’s ' +
        'Pastures, its owners Kevin and Theresa Dermody, and their employees and agents only for claims arising from inherent risks of the ' +
        'activity, and only to the extent permitted by Fla. Stat. §744.301(3). I understand this does not release claims outside those statutory ' +
        'limits. I authorize the facility to summon emergency medical assistance for the child; I remain responsible for medical expenses.',
      ],
    },
    {
      heading: 'Florida Equine Activities Warning — Fla. Stat. §773.04(2)',
      style: 'warning',
      paragraphs: [
        'WARNING — Under Florida law, an equine activity sponsor or equine professional is not liable for an injury to, or the death ' +
        'of, a participant in equine activities resulting from the inherent risks of equine activities.',
      ],
    },
  ],

  fieldsHeading: 'Minor and Guardian Information',
  fields: [
    { key: 'minor_name',              label: 'Minor’s Name',            type: 'text',  required: true },
    { key: 'minor_dob',               label: 'Date of Birth',           type: 'date',  required: true },
    { key: 'minor_age',               label: 'Age',                     type: 'text',  derived: true },
    { key: 'guardian_name',           label: 'Natural Guardian’s Name', type: 'text',  required: true, autoComplete: 'name' },
    { key: 'guardian_phone',          label: 'Phone',                   type: 'tel',   required: true, autoComplete: 'tel' },
    { key: 'email',                   label: 'Email',                   type: 'email', required: true, autoComplete: 'email' },
    { key: 'address',                 label: 'Address',                 type: 'text',  required: true, autoComplete: 'street-address' },
    { key: 'emergency_contact_name',  label: 'Emergency Contact (if different)', type: 'text' },
    { key: 'emergency_contact_phone', label: 'Emergency Contact Phone', type: 'tel' },
  ],

  /** Age is computed from the date of birth on the day of signing (Eastern time). */
  derive(clean, now) {
    const age = ageOn(clean.minor_dob, now)
    return { minor_age: age === null ? '' : String(age) }
  },

  check(clean, now) {
    const errors = {}
    if (parseIsoDate(clean.minor_dob)) {
      const age = ageOn(clean.minor_dob, now)
      if (isFutureDate(clean.minor_dob, now)) errors.minor_dob = 'Date of birth can’t be in the future.'
      else if (age >= 18) errors.minor_dob = 'This form is for riders under 18. Adults sign the Adult Liability Waiver.'
    }
    if (clean.emergency_contact_name && !clean.emergency_contact_phone) {
      errors.emergency_contact_phone = 'Add a phone number for the emergency contact.'
    }
    return errors
  },

  acknowledgments: [
    { key: 'ack_read_consent',
      text: 'I have read and understand this form and consent to the minor’s participation.' },
  ],

  signer: { nameKey: 'guardian_name', emailKey: 'email', phoneKey: 'guardian_phone' },
  signatures: [
    { key: 'guardian', label: 'Natural Guardian Signature' },
  ],
  countersignatures: [],
}
