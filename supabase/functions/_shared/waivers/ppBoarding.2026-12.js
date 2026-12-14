// Paddy's Pastures — Horse Boarding Agreement
// Source: "Paddys_Pastures___One-Page_Boarding_Agreement_November_2026.pdf".
// Legal text below is VERBATIM from that PDF, with two changes Jimmy approved
// (Dec 14, 2026):
//   * Theresa's number corrected from 941-422-5648 to the barn's 941-442-5648.
//   * Two passages the PDF printed at the bottom of the page are restored to
//     their places: the Full Board description (Section 1) and the
//     month-to-month term (Section 3).
// See README.md before editing.

/** @type {import('./types.js').WaiverTemplate} */
export const ppBoarding_2026_12 = {
  id: 'pp_boarding',
  version: '2026-12',
  title: "Paddy's Pastures",
  subtitle: 'Horse Boarding Agreement',
  orgLine: '9247 Delft Road, Sarasota, FL 34240 | Kevin: 941-685-5876 | Theresa: 941-442-5648',
  shortName: 'Boarding Agreement',
  audience: 'Boarders: monthly boarding terms for your horse.',

  sections: [
    {
      heading: '1. Boarding Services',
      paragraphs: [
        'FULL BOARD — $550/month. Includes a stall, daily stall cleaning, shavings as needed, grain and hay feeding, water, and daily ' +
        'turnout. Weather-related turnout follows the horse owner’s preference when safely practical; Paddy’s Pastures may restrict turnout ' +
        'when necessary for safety.',
        'PASTURE BOARD — $275/month. Horses live outdoors full-time with access to grazing pastures, shade, and water, and freedom ' +
        'to walk and run at their leisure. Grain feeding, stalls, and individual care are not included.',
      ],
    },
    {
      heading: '2. Payment',
      paragraphs: [
        'Boarding fees are due on the 1st of each month. Cash, check or Zelle to tmbd0188@gmail.com. All financial matters, including ' +
        'payments, billing questions, and outstanding balances, must be directed to Kevin at 941-685-5876. Boarder remains responsible for ' +
        'unpaid charges. Paddy’s Pastures retains its rights under applicable Florida law.',
      ],
    },
    {
      heading: '3. Term and Termination',
      paragraphs: [
        'Boarding is month-to-month. Either party may terminate with 30 days’ written notice. Boarder is responsible for charges during the ' +
        'notice period.',
      ],
    },
    {
      heading: '4. Health and Emergencies',
      paragraphs: [
        'Boarder is responsible for veterinary, farrier, dental, vaccination, and other medical expenses and must provide a current negative ' +
        'Coggins test. In an emergency, Paddy’s Pastures will try to contact Boarder. If Boarder cannot be reached, Paddy’s Pastures may ' +
        'arrange reasonably necessary emergency veterinary care at Boarder’s expense.',
      ],
    },
    {
      heading: '5. Paddy’s Gate Communications',
      paragraphs: [
        'Paddy’s Gate is the required texting communication system for all nonfinancial boarding matters, including barn notices, horse-related ' +
        'updates, and routine requests. Boarders must register and keep contact information current. All financial communications go directly ' +
        'through Kevin; urgent emergencies may be handled by phone.',
      ],
    },
    {
      heading: '6. Safety and Liability',
      paragraphs: [
        'Boarders and guests must follow barn safety rules and complete the appropriate separate Liability Waiver & Release. Horses and farm ' +
        'activities involve inherent risks. Paddy’s Pastures does not provide insurance for horses or personal belongings. Nothing here waives ' +
        'liability that cannot legally be waived.',
      ],
    },
    {
      heading: '7. Florida Equine Activity Warning',
      style: 'warning',
      paragraphs: [
        'WARNING: Under Florida law, an equine activity sponsor or equine professional is not liable for an injury to, or the death of, ' +
        'a participant in equine activities resulting from the inherent risks of equine activities.',
      ],
    },
  ],

  fieldsHeading: 'Boarder Information',
  fields: [
    { key: 'boarder_name', label: 'Boarder',             type: 'text',  required: true, autoComplete: 'name' },
    { key: 'phone',        label: 'Phone',               type: 'tel',   required: true, autoComplete: 'tel' },
    { key: 'email',        label: 'Email',               type: 'email', required: true, autoComplete: 'email' },
    { key: 'address',      label: 'Address',             type: 'text',  required: true, autoComplete: 'address-line1' },
    { key: 'city',         label: 'City',                type: 'text',  required: true, autoComplete: 'address-level2' },
    { key: 'zip',          label: 'Zip',                 type: 'text',  required: true, autoComplete: 'postal-code', pattern: '^\\d{5}(-\\d{4})?$' },
    { key: 'horse_names',  label: 'Horse Name(s)',       type: 'text',  required: true },
    { key: 'start_date',   label: 'Boarding Start Date', type: 'date',  required: true },
    // The ☐ Full Board / ☐ Pasture Board boxes from Section 1.
    { key: 'board_type',   label: 'Boarding Service',    type: 'choice', required: true,
      options: [
        { value: 'full',    label: 'Full Board — $550/month' },
        { value: 'pasture', label: 'Pasture Board — $275/month' },
      ] },
  ],

  // "BOARDER ACKNOWLEDGMENT" statement, as a tick box so agreement is explicit.
  acknowledgments: [
    { key: 'ack_agree',
      text: 'I have read, understand, and agree to the terms of this Boarding Agreement.' },
  ],

  signer: { nameKey: 'boarder_name', emailKey: 'email', phoneKey: 'phone' },
  signatures: [
    { key: 'boarder', label: 'Boarder Signature' },
  ],
  countersignatures: [],
}
