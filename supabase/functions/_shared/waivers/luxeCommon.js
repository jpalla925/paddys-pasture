// Text shared by the two Luxe Equine waivers (adult and youth). Pages 1-2 of
// both PDFs are identical, so they're written once here.
// Source PDFs: "Luxe_Equine_Adult_Waiver_for_dochub_1.pdf" and
// "Luxe_Equine_Youth_Waiver_for_DocHub_1.pdf". Text is VERBATIM except the
// "Electronic signing" paragraph -- see ESIGN_PARAGRAPH below.

import { ageOn, isFutureDate, parseIsoDate } from './format.js'

export const LUXE_HEADER = {
  title: 'Luxe Equine LLC',
  subtitle: 'Boarding Stable Visitor Equine Activity Agreement',
  orgLine: '9247 Delft Road, Sarasota, FL 34240',
}

// The four staff signatures on the addendum. Any admin can sign as any role
// (decision 4A, Dec 14, 2026); each role signs once per waiver.
export const LUXE_COUNTERSIGNATURES = [
  { role: 'luxe_rep', label: 'Luxe Equine LLC representative' },
  { role: 'pp_rep',   label: 'Paddy’s Pastures representative' },
  { role: 'kevin',    label: 'Kevin Dermody' },
  { role: 'theresa',  label: 'Theresa Dermody' },
]

// PENDING APPROVAL. The PDF says "Electronic signing through DocHub. If I sign
// electronically, I agree to receive and sign this agreement and its addendum
// through DocHub. ..." -- untrue once it's signed in Paddy's Gate. Proposed
// wording below only swaps the system's name. Until Theresa (or her attorney)
// approves it, both Luxe templates are marked pendingApproval: hidden from the
// /waiver picker and shown with a DRAFT banner.
export const ESIGN_HEADING = 'Electronic signing through Paddy’s Gate.'
export const ESIGN_PARAGRAPH =
  'If I sign electronically, I agree to receive and sign this agreement and its ' +
  'addendum through Paddy’s Gate, the Paddy’s Pastures online signing system. I intend my electronic signatures to have the same effect as handwritten signatures. I ' +
  'may request a paper copy.'

/** Page 1, items 1-7. */
export const LUXE_PAGE1_SECTIONS = [
  { heading: '1. Purpose of Agreement.', paragraphs: [
    'The participant wishes to visit the stable and ride or handle horses on the premises.',
  ] },
  { heading: '2. Safe Behavior around Horses.', paragraphs: [
    'To help prevent injuries and/or death, the participant agrees to follow the ' +
    'stable’s instructions regarding horse behavior and handling and to follow all barn rules.',
  ] },
  { heading: '3. Safe Riding Attire.', paragraphs: [
    'The participant agrees to wear heeled boots, long pants, a long-sleeved shirt and riding ' +
    'gloves when visiting the stable and an ASTM/SEI-certified equestrian helmet securely fastened under the chin while ' +
    'riding. The participant is responsible for bringing the required safety attire. Luxe Equine LLC and Paddy’s Pastures ' +
    'have no duty to supply it except as required by law.',
  ] },
  { heading: '4. Horse and Trail Risks.', paragraphs: [
    'Horses can bolt, spook, buck, rear, bite, kick, or pull back. An arena, round pen, pasture, ' +
    'or trail can have holes, rocks, uneven footing, or obstacles. Traffic, wildlife, and other horses can startle a horse. ' +
    'Falls and collisions can cause serious injury or death.',
  ] },
  { heading: '5. Who the Addendum Covers.', paragraphs: [
    'The released parties are Luxe Equine LLC, Paddy’s Pastures, Kevin Dermody, ' +
    'and Theresa Dermody, as provided in the applicable addendum. The addendum states the scope of the release.',
    'Florida law governs this agreement. Venue for actions under this agreement is Sarasota County, Florida.',
  ] },
  { heading: '6. Entire Agreement and Severability.', paragraphs: [
    'This form and the applicable addendum make up the agreement. Any ' +
    'changes must be in writing and signed by the parties. If a provision is unenforceable, the other provisions remain in ' +
    'effect to the extent they can operate independently.',
  ] },
  { heading: '7. Attorney’s Fees and Defense Costs.', paragraphs: [
    'In a legal action arising from this agreement, the prevailing party may ' +
    'recover reasonable attorney’s fees and court costs as permitted by Florida law. Any obligation to defend and ' +
    'indemnify under this agreement includes reasonable attorney’s fees and costs of defending covered third-party ' +
    'claims.',
  ] },
]

/** Page 2 up to the signature lines. Slot keys are filled in per template. */
export function luxePage2Sections({ warningSlots }) {
  return [
    { heading: 'Health and safe participation.', paragraphs: [
      'To the best of my knowledge, the participant has no physical or mental condition ' +
      'that would prevent safe participation, except as I have disclosed to Luxe Equine LLC before the activity. I will let ' +
      'Luxe Equine LLC know before riding if a condition or change may affect safe participation or require an ' +
      'accommodation.',
    ] },
    { heading: ESIGN_HEADING, paragraphs: [ESIGN_PARAGRAPH], pendingApproval: true },
    { heading: '', style: 'warning', paragraphs: [
      'WARNING',
      'Under Florida law, an equine activity sponsor or equine professional is not liable for an injury to, or the death of, a ' +
      'participant in equine activities resulting from the inherent risks of equine activities.',
      'Section 773.04, Florida Statutes',
    ],
      signatureSlots: warningSlots,
      countersignSlots: ['luxe_rep'],
    },
    { heading: '24-Hour Lesson Cancellation Policy', paragraphs: [
      'To provide the highest level of care for our horses and instructors, we require 24 hours’ notice for all lesson ' +
      'cancellations or rescheduling.',
    ] },
    { heading: '', style: 'bullets', paragraphs: [
      'Cancellations made less than 24 hours before the scheduled lesson will be charged in full',
      'No-shows will be charged in full',
      'Lessons canceled with proper notice may be rescheduled or credited at instructor discretion',
      'Weather-related cancellations will be evaluated on a case-by-case basis',
    ] },
    { heading: '', paragraphs: [
      'Thank you for respecting our time, our horses, and our program.',
    ] },
  ]
}

export const PHOTO_PERMISSION_FIELD = {
  key: 'photo_permission', label: 'Photo and video permission', type: 'choice', required: true,
  options: [
    { value: 'yes', label: 'I give permission for the uses described above.' },
    { value: 'no',  label: 'I decline permission.' },
  ],
}

export const PHOTO_PERMISSION_TAIL =
  'This choice does not affect lesson participation. A blank choice gives no permission. Permission can be withdrawn ' +
  'for future use by notifying Luxe Equine LLC and Paddy’s Pastures in writing.'

/** Shared date-of-birth rules. adult=true: must be 18+; adult=false: must be under 18. */
export function dobCheck(dob, now, adult) {
  if (!parseIsoDate(dob)) return null
  if (isFutureDate(dob, now)) return 'Date of birth can’t be in the future.'
  const age = ageOn(dob, now)
  if (adult && age < 18) return 'Riders under 18 need the Luxe Equine Youth form, signed by a parent or guardian.'
  if (!adult && age >= 18) return 'This form is for riders under 18. Adults sign the Luxe Equine Adult form.'
  return null
}
