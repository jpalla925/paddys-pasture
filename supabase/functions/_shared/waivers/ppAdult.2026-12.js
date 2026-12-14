// Paddy's Pastures — Adult Liability Waiver & Release
// Source: "Paddys_Pastures_Adult_Liability_Waivers_12_26.pdf" (Dec 2026).
// Legal text below is VERBATIM from that PDF. See README.md before editing.

/** @type {import('./types.js').WaiverTemplate} */
export const ppAdult_2026_12 = {
  id: 'pp_adult',
  version: '2026-12',
  title: "Paddy's Pastures",
  subtitle: 'Adult Liability Waiver & Release | Boarders • Riders • Visitors',
  orgLine: 'Kevin and Theresa Dermody • 9247 & 9219 Delft Road, Sarasota, FL 34240',
  shortName: 'Adult Liability Waiver',
  audience: 'Adults 18 or older: boarders, riders and visitors',

  intro:
    'This agreement is for adults age 18 or older, including horse owners, boarders, riders, non-riding visitors, ' +
    'guests, and other persons entering Paddy’s Pastures. “Paddy’s Pastures” and its owners, Kevin and ' +
    'Theresa Dermody, together with their employees, agents, and representatives, are called the “Released ' +
    'Parties.”',

  sections: [
    {
      heading: '1. Acknowledgment and Assumption of Risks',
      paragraphs: [
        'I understand that horses, livestock, and farm activities involve risks of serious injury, death, and property ' +
        'damage. Risks include unpredictable behavior, kicking, biting, trampling, falls, uneven ground, weather, ' +
        'vehicles, gates, fences, equipment, and the acts of other people or animals. I voluntarily assume the ' +
        'inherent risks of my presence and activities, whether or not I ride, including boarding, visiting, feeding, ' +
        'leading, grooming, handling, loading, unloading, training, and riding horses on the premises or on organized ' +
        'rides associated with Paddy’s Pastures.',
      ],
    },
    {
      heading: '2. Release of Liability, Including Ordinary Negligence',
      paragraphs: [
        'In consideration of being permitted to enter or use the premises or participate in activities, I release the ' +
        'Released Parties from claims for injury, death, or property damage arising from my presence or ' +
        'participation, INCLUDING CLAIMS CAUSED BY THE ORDINARY NEGLIGENCE OF THE RELEASED ' +
        'PARTIES, to the fullest extent permitted by Florida law. This release does not extend to claims that cannot ' +
        'legally be waived.',
      ],
    },
    {
      heading: '3. Indemnification',
      paragraphs: [
        'To the fullest extent permitted by law, I agree to indemnify and hold harmless the Released Parties against ' +
        'third-party claims and reasonable legal expenses to the extent caused by my negligent or wrongful acts or ' +
        'omissions, or animals or equipment under my control. This obligation does not extend to the Released ' +
        'Parties’ own fault.',
      ],
    },
    {
      heading: '4. Vehicles, Trailers, Tack, and Personal Property',
      paragraphs: [
        'I understand that vehicles, trailers, tack, tools, equipment, and personal belongings brought onto or left at ' +
        'Paddy’s Pastures are at risk of loss, damage, or theft, including from horses, livestock, people, falling ' +
        'objects, fire, storms, floods, and other events. The Released Parties do not guarantee their security or ' +
        'condition and do not provide insurance for them. Section 2 governs any release of liability for property ' +
        'damage.',
      ],
    },
    {
      heading: '5. Horse Boarding and Stored Property',
      paragraphs: [
        'I understand that horses and property kept at the facility may be injured, damaged, lost, or stolen. This ' +
        'waiver does not replace a separate boarding, training, or storage agreement, which controls the parties’ ' +
        'specific contractual care, custody, payment, emergency, and veterinary responsibilities. Neither this waiver ' +
        'nor the equine-liability law eliminates obligations that cannot lawfully be released.',
      ],
    },
    {
      heading: '6. Helmets and Safety',
      paragraphs: [
        'I understand that a properly fitted riding helmet reduces head-injury risk. I will follow applicable laws and ' +
        'facility safety rules. Florida law requires helmets for children under 16 riding on certain public roads, trails, ' +
        'parks, and publicly controlled property, subject to statutory exceptions (Fla. Stat. §773.06). Adults who ride ' +
        'without helmets acknowledge the additional risk.',
      ],
    },
    {
      heading: '7. Medical and Veterinary Emergencies',
      paragraphs: [
        'In an emergency, I authorize the Released Parties to contact emergency responders and assist in obtaining ' +
        'reasonably necessary medical care. I am responsible for my medical expenses. Responsibility for veterinary ' +
        'care is determined by horse ownership and any applicable boarding, training, or other authorized ' +
        'agreement.',
      ],
    },
    {
      heading: '8. Insurance Responsibility',
      paragraphs: [
        'Paddy’s Pastures does not provide my personal health, accident, disability, or property coverage. I am ' +
        'responsible for deciding what insurance is appropriate for me, my horses, vehicles, trailers, and belongings.',
      ],
    },
    {
      heading: '9. Electronic Signatures',
      paragraphs: [
        'If I sign electronically, I consent to electronic records and intend my electronic signature to have the same ' +
        'effect as a handwritten signature under applicable Florida law.',
      ],
    },
    {
      heading: '10. Minor Participants',
      paragraphs: [
        'This adult waiver is not a release of a minor’s claims. A natural guardian must complete the separate Minor ' +
        'Participant / Visitor Release before a minor participates in covered activities.',
      ],
    },
    {
      heading: '11. Governing Law and Venue',
      paragraphs: [
        'Florida law governs this agreement. To the extent permitted by law, legal actions arising from it shall be ' +
        'brought in a court of competent jurisdiction in Sarasota County, Florida.',
      ],
    },
    {
      heading: '12. Florida Equine Activities Warning — Fla. Stat. §773.04(2)',
      style: 'warning',
      paragraphs: [
        'WARNING',
        'Under Florida law, an equine activity sponsor or equine professional is not liable for an injury to, or ' +
        'the death of, a participant in equine activities resulting from the inherent risks of equine activities.',
      ],
    },
  ],

  // "Participant Information and Acknowledgments" block from page 2.
  fieldsHeading: 'Participant Information and Acknowledgments',
  fields: [
    { key: 'full_name',               label: 'Full Name',               type: 'text',  required: true, autoComplete: 'name' },
    { key: 'phone',                   label: 'Phone',                   type: 'tel',   required: true, autoComplete: 'tel' },
    // Not marked required on the paper form; required here because the signer's
    // copy of the signed PDF is emailed to this address.
    { key: 'email',                   label: 'Email',                   type: 'email', required: true, autoComplete: 'email' },
    { key: 'street',                  label: 'Street',                  type: 'text',  required: true, autoComplete: 'address-line1' },
    { key: 'city',                    label: 'City',                    type: 'text',  required: true, autoComplete: 'address-level2' },
    { key: 'state',                   label: 'State',                   type: 'text',  required: true, autoComplete: 'address-level1', maxLength: 30 },
    { key: 'zip',                     label: 'ZIP',                     type: 'text',  required: true, autoComplete: 'postal-code', pattern: '^\\d{5}(-\\d{4})?$' },
    { key: 'emergency_contact_name',  label: 'Emergency Contact',       type: 'text',  required: true },
    { key: 'emergency_contact_phone', label: 'Emergency Contact Phone', type: 'tel',   required: true },
  ],

  // The two ☐ checkboxes on the form. Both must be ticked to sign.
  acknowledgments: [
    { key: 'ack_read_release',
      text: 'I have read and understand this waiver, including its release of ordinary negligence and property provisions.' },
    { key: 'ack_risks',
      text: 'I acknowledge the risks of equine activities and my presence as a boarder, rider, or visitor.' },
  ],

  // Which form fields identify the signer (copied into waiver_submissions columns).
  signer: { nameKey: 'full_name', emailKey: 'email', phoneKey: 'phone' },

  // One signature line on this form: "Signature ____ Date ____".
  // The date is the server's signed_at, not something the signer types.
  signatures: [
    { key: 'participant', label: 'Signature' },
  ],

  // Paddy's Pastures forms need no staff countersignature.
  countersignatures: [],
}
