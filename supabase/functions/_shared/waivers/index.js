// Registry of the CURRENT version of each waiver template.
// To publish a new version: add the new file, point the entry here at it,
// and add it to ALL_VERSIONS so older submissions can still be rendered.

import { ppAdult_2026_12 } from './ppAdult.2026-12.js'
import { ppMinor_2026_12 } from './ppMinor.2026-12.js'
import { ppBoarding_2026_12 } from './ppBoarding.2026-12.js'
import { luxeAdult_2026_12 } from './luxeAdult.2026-12.js'
import { luxeYouth_2026_12 } from './luxeYouth.2026-12.js'

/** Templates offered on /waiver right now, in picker order. */
export const CURRENT_TEMPLATES = {
  pp_adult: ppAdult_2026_12,
  pp_minor: ppMinor_2026_12,
  pp_boarding: ppBoarding_2026_12,
  luxe_adult: luxeAdult_2026_12,
  luxe_youth: luxeYouth_2026_12,
}

/** Every version ever published, keyed "id@version" (for the admin view / re-rendering). */
export const ALL_VERSIONS = {
  'pp_adult@2026-12': ppAdult_2026_12,
  'pp_minor@2026-12': ppMinor_2026_12,
  'pp_boarding@2026-12': ppBoarding_2026_12,
  'luxe_adult@2026-12': luxeAdult_2026_12,
  'luxe_youth@2026-12': luxeYouth_2026_12,
}

/** @returns {import('./types.js').WaiverTemplate | null} */
export function getCurrentTemplate(id) {
  return Object.prototype.hasOwnProperty.call(CURRENT_TEMPLATES, id) ? CURRENT_TEMPLATES[id] : null
}

/** @returns {import('./types.js').WaiverTemplate | null} */
export function getTemplateVersion(id, version) {
  const k = `${id}@${version}`
  return Object.prototype.hasOwnProperty.call(ALL_VERSIONS, k) ? ALL_VERSIONS[k] : null
}
