// Luxe Equine LLC — Boarding Stable Visitor Equine Activity Agreement (ADULT)
// Source: "Luxe_Equine_Adult_Waiver_for_dochub_1.pdf". Pages 1-2 come from
// luxeCommon.js. Text VERBATIM except the pending e-signing paragraph.
//
// Signature lines (the signer draws once, then taps each line to sign it):
//   page 2: participant acknowledging the equine warning; adult participant
//   page 3: adult participant (addendum)
//   page 4: adult participant (photo/video permission)
// Staff countersign page 2 (Luxe rep) and page 3 (all four roles).

import {
  LUXE_HEADER, LUXE_COUNTERSIGNATURES, LUXE_PAGE1_SECTIONS, luxePage2Sections,
  PHOTO_PERMISSION_FIELD, PHOTO_PERMISSION_TAIL, dobCheck,
} from './luxeCommon.js'

/** @type {import('./types.js').WaiverTemplate} */
export const luxeAdult_2026_12 = {
  id: 'luxe_adult',
  version: '2026-12',
  ...LUXE_HEADER,
  shortName: 'Luxe Equine Adult Agreement',
  audience: 'Luxe Equine lessons and riding: adults 18 or older.',
  pendingApproval: true,
  fieldsPosition: 'top',

  sections: [
    ...LUXE_PAGE1_SECTIONS,
    ...luxePage2Sections({ warningSlots: ['warning_ack', 'participant'] }),

    { heading: 'Adult Addendum', style: 'part', paragraphs: [] },
    { heading: 'Release and agreement not to sue.', paragraphs: [
      'I assume the risks of the equine activities described in this agreement, ' +
      'including trail riding when it is part of my activity. To the extent Florida law permits, I release Luxe Equine LLC, ' +
      'Paddy’s Pastures, Kevin Dermody, Theresa Dermody, and their owners, employees, agents, and contractors from ' +
      'my claims for injury or death arising from these activities, including claims caused by their own ordinary negligence. ' +
      'I agree not to sue on a claim covered by this release. It applies to covered claims whether known or unknown when ' +
      'I sign. It excludes gross negligence, reckless or intentional misconduct, and claims Florida law does not permit me ' +
      'to waive.',
    ] },
    { heading: 'Defense and indemnity.', paragraphs: [
      'To the extent Florida law permits, I agree to defend and indemnify the released parties ' +
      'against third-party claims arising from my acts or omissions in connection with these activities, to the extent the ' +
      'claim arises from my own conduct. Item 7 explains which defense costs are included.',
    ] },
    { heading: 'Adult emergency-care authorization.', paragraphs: [
      'If I need emergency care and cannot give directions or consent at the time, ' +
      'I authorize Luxe Equine LLC and Paddy’s Pastures staff to call emergency services and arrange transport. I ' +
      'consent to emergency evaluation and treatment that licensed medical professionals deem necessary. Staff should ' +
      'try to notify my emergency contact as soon as practical without delaying emergency care.',
    ],
      signatureSlots: ['addendum'],
      countersignSlots: ['luxe_rep', 'pp_rep', 'kevin', 'theresa'],
    },

    { heading: 'Optional Photo and Video Permission', style: 'part', paragraphs: [] },
    { heading: '', paragraphs: [
      'If I give permission, Luxe Equine LLC and Paddy’s Pastures may use identifiable photos and videos of me taken ' +
      'during lessons or related barn activities on their websites and social media and in printed or digital promotional ' +
      'materials. This permission does not include publishing the participant’s name with the images.',
      PHOTO_PERMISSION_TAIL,
    ],
      showFields: ['photo_permission'],
      signatureSlots: ['photo'],
    },
  ],

  fieldsHeading: 'Participant Information',
  fields: [
    { key: 'participant_name',  label: 'Participant’s full name', type: 'text', required: true, autoComplete: 'name' },
    { key: 'participant_dob',   label: 'Date of birth',           type: 'date', required: true },
    { key: 'address',           label: 'Participant’s mailing address (street, city, state and ZIP)', type: 'text', required: true, autoComplete: 'street-address' },
    { key: 'phone',             label: 'Participant’s phone',     type: 'tel',   required: true, autoComplete: 'tel' },
    { key: 'email',             label: 'Participant’s email',     type: 'email', required: true, autoComplete: 'email' },
    { key: 'emergency_contact', label: 'Emergency contact name and phone', type: 'text', required: true },
    PHOTO_PERMISSION_FIELD,
  ],

  check(clean, now) {
    const msg = dobCheck(clean.participant_dob, now, true)
    return msg ? { participant_dob: msg } : {}
  },

  acknowledgments: [],
  signer: { nameKey: 'participant_name', emailKey: 'email', phoneKey: 'phone' },
  signatures: [
    { key: 'warning_ack', label: 'Participant signature acknowledging the equine warning', adopt: true },
    { key: 'participant', label: 'Adult participant or signing natural guardian', adopt: true },
    { key: 'addendum',    label: 'Adult participant signature', adopt: true },
    { key: 'photo',       label: 'Adult participant signature', adopt: true },
  ],
  countersignatures: LUXE_COUNTERSIGNATURES,
}
