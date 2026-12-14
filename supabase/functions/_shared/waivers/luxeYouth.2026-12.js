// Luxe Equine LLC — Boarding Stable Visitor Equine Activity Agreement (YOUTH)
// Source: "Luxe_Equine_Youth_Waiver_for_DocHub_1.pdf". Pages 1-2 come from
// luxeCommon.js. Text VERBATIM except the pending e-signing paragraph.
//
// The natural guardian signs every client line:
//   page 2: participant acknowledging the equine warning (see note below);
//           adult participant or signing natural guardian
//   page 3: natural guardian (youth addendum)
//   page 4: parent/guardian (photo permission); parent in individual capacity
// Staff countersign page 2 (Luxe rep) and page 3 (all four roles).
//
// NOTE (open question for Theresa): the paper form has a "Participant
// signature acknowledging the equine warning" line. Here the guardian signs it
// on the child's behalf. If she wants the child to sign that line themselves,
// it needs a second signature box.

import {
  LUXE_HEADER, LUXE_COUNTERSIGNATURES, LUXE_PAGE1_SECTIONS, luxePage2Sections,
  PHOTO_PERMISSION_FIELD, PHOTO_PERMISSION_TAIL, dobCheck,
} from './luxeCommon.js'
import { ageOn } from './format.js'

/** @type {import('./types.js').WaiverTemplate} */
export const luxeYouth_2026_12 = {
  id: 'luxe_youth',
  version: '2026-12',
  ...LUXE_HEADER,
  shortName: 'Luxe Equine Youth Agreement',
  audience: 'Luxe Equine lessons and riding: under 18, signed by a parent or guardian.',
  pendingApproval: true,
  fieldsPosition: 'top',

  sections: [
    ...LUXE_PAGE1_SECTIONS,
    ...luxePage2Sections({ warningSlots: ['warning_ack', 'participant'] }),

    { heading: 'Youth Addendum', style: 'part', paragraphs: [] },
    { heading: '', paragraphs: [
      'I am the child’s natural guardian with authority to sign. To the extent allowed by section 744.301(3), Florida ' +
      'Statutes, I release the parties named on page 1 from claims on my behalf and my child’s behalf for injury, death, or ' +
      'property damage resulting from the inherent risks of the covered activities.',
    ] },
    { heading: 'Youth emergency-care authorization.', paragraphs: [
      'If my child needs emergency care and I cannot be reached promptly, I ' +
      'authorize Luxe Equine LLC and Paddy’s Pastures staff to call emergency services and arrange transport. I consent ' +
      'to emergency evaluation and treatment that licensed medical professionals deem necessary. Staff should try to ' +
      'contact me as soon as practical without delaying emergency care.',
    ] },
    { heading: 'Notice to the Minor Child’s Natural Guardian', style: 'warning', paragraphs: [
      'READ THIS FORM COMPLETELY AND CAREFULLY. YOU ARE ' +
      'AGREEING TO LET YOUR MINOR CHILD ENGAGE IN A POTENTIALLY ' +
      'DANGEROUS ACTIVITY. YOU ARE AGREEING THAT, EVEN IF LUXE ' +
      'EQUINE LLC, PADDY’S PASTURES, KEVIN DERMODY, AND THERESA ' +
      'DERMODY USES REASONABLE CARE IN PROVIDING THIS ACTIVITY, ' +
      'THERE IS A CHANCE YOUR CHILD MAY BE SERIOUSLY INJURED OR ' +
      'KILLED BY PARTICIPATING IN THIS ACTIVITY BECAUSE THERE ARE ' +
      'CERTAIN DANGERS INHERENT IN THE ACTIVITY WHICH CANNOT BE ' +
      'AVOIDED OR ELIMINATED.',
      'BY SIGNING THIS FORM YOU ARE GIVING UP YOUR CHILD’S RIGHT ' +
      'AND YOUR RIGHT TO RECOVER FROM LUXE EQUINE LLC, PADDY’S ' +
      'PASTURES, KEVIN DERMODY, AND THERESA DERMODY IN A ' +
      'LAWSUIT FOR ANY PERSONAL INJURY, INCLUDING DEATH, TO YOUR ' +
      'CHILD OR ANY PROPERTY DAMAGE THAT RESULTS FROM THE ' +
      'RISKS THAT ARE A NATURAL PART OF THE ACTIVITY.',
      'YOU HAVE THE RIGHT TO REFUSE TO SIGN THIS FORM, AND LUXE ' +
      'EQUINE LLC, PADDY’S PASTURES, KEVIN DERMODY, AND THERESA ' +
      'DERMODY HAS THE RIGHT TO REFUSE TO LET YOUR CHILD ' +
      'PARTICIPATE IF YOU DO NOT SIGN THIS FORM.',
    ],
      signatureSlots: ['guardian_release'],
      countersignSlots: ['luxe_rep', 'pp_rep', 'kevin', 'theresa'],
    },

    { heading: 'Additional Agreements', style: 'part', paragraphs: [] },
    { heading: 'Optional Photo and Video Permission', paragraphs: [
      'If I give permission, Luxe Equine LLC and Paddy’s Pastures may use identifiable photos and videos of my child ' +
      'taken during lessons or related barn activities on their websites and social media and in printed or digital ' +
      'promotional materials. This permission does not include publishing the participant’s name with the images.',
      PHOTO_PERMISSION_TAIL,
    ],
      showFields: ['photo_permission'],
      signatureSlots: ['photo'],
    },
    { heading: 'Parent’s Personal Agreement to Reimburse Legal Fees and Defense Costs', paragraphs: [
      'I sign this paragraph in my individual capacity. If a final judgment determines that a claim brought on behalf of my ' +
      'child is barred by a valid release under section 744.301(3), Florida Statutes, I agree, to the extent permitted by law, ' +
      'to reimburse Luxe Equine LLC, Paddy’s Pastures, Kevin Dermody, and Theresa Dermody for reasonable attorney’s ' +
      'fees and defense costs they incurred defending that claim, in the amount determined by the court. This obligation ' +
      'applies only to the claim the court finds barred and requires no advance payment.',
    ],
      signatureSlots: ['fee_reimbursement'],
    },
  ],

  fieldsHeading: 'Participant and Guardian Information',
  fields: [
    { key: 'participant_name',      label: 'Participant’s full name',   type: 'text', required: true },
    { key: 'participant_dob',       label: 'Date of birth',             type: 'date', required: true },
    { key: 'participant_age',       label: 'Age',                       type: 'text', derived: true },
    { key: 'guardian_name',         label: 'Natural guardian’s name',   type: 'text', required: true, autoComplete: 'name' },
    { key: 'guardian_relationship', label: 'Relationship to participant', type: 'text', required: true, maxLength: 60 },
    { key: 'address',               label: 'Participant’s mailing address (street, city, state and ZIP)', type: 'text', required: true, autoComplete: 'street-address' },
    { key: 'phone',                 label: 'Phone (parent or guardian)', type: 'tel',   required: true, autoComplete: 'tel' },
    { key: 'email',                 label: 'Email (parent or guardian)', type: 'email', required: true, autoComplete: 'email' },
    { key: 'emergency_contact',     label: 'Emergency contact name and phone', type: 'text', required: true },
    PHOTO_PERMISSION_FIELD,
  ],

  derive(clean, now) {
    const age = ageOn(clean.participant_dob, now)
    return { participant_age: age === null ? '' : String(age) }
  },

  check(clean, now) {
    const msg = dobCheck(clean.participant_dob, now, false)
    return msg ? { participant_dob: msg } : {}
  },

  acknowledgments: [],
  signer: { nameKey: 'guardian_name', emailKey: 'email', phoneKey: 'phone' },
  signatures: [
    { key: 'warning_ack',       label: 'Participant signature acknowledging the equine warning (signed by natural guardian)', adopt: true },
    { key: 'participant',       label: 'Adult participant or signing natural guardian', adopt: true },
    { key: 'guardian_release',  label: 'Natural guardian signature', adopt: true },
    { key: 'photo',             label: 'Parent or authorized guardian signature', adopt: true },
    { key: 'fee_reimbursement', label: 'Parent’s signature in individual capacity', adopt: true },
  ],
  countersignatures: LUXE_COUNTERSIGNATURES,
}
