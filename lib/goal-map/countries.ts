// Goal Map countries: Around the World's tables plus the nationalities they lack (spec 2026-12-31).
import { COUNTRY_NAMES, FIFA_TO_ISO } from '@/data/atw-routes'
import { CENTROIDS, normNat } from '@/lib/world-map'

// FIFA code -> [ISO 3166 numeric, name, [lon, lat]]
const EXTRA: Record<string, [number, string, [number, number]]> = {
  ATG: [28, 'Antigua and Barbuda', [-61.8, 17.1]], AUS: [36, 'Australia', [134, -25]], BDI: [108, 'Burundi', [29.9, -3.4]],
  BER: [60, 'Bermuda', [-64.8, 32.3]], BRB: [52, 'Barbados', [-59.6, 13.2]], CGO: [178, 'Congo', [15.2, -0.7]],
  CPV: [132, 'Cape Verde', [-23.6, 15.1]], CTA: [140, 'Central African Republic', [20.9, 6.6]], CUB: [192, 'Cuba', [-79.5, 21.8]],
  CUW: [531, 'Curaçao', [-69, 12.2]], CYP: [196, 'Cyprus', [33.2, 35]], DOM: [214, 'Dominican Republic', [-70.2, 18.7]],
  FRO: [234, 'Faroe Islands', [-6.9, 62]], GIB: [292, 'Gibraltar', [-5.35, 36.14]], GLP: [312, 'Guadeloupe', [-61.6, 16.2]],
  GRN: [308, 'Grenada', [-61.7, 12.1]], HAI: [332, 'Haiti', [-72.3, 19]], IDN: [360, 'Indonesia', [118, -2]],
  JAM: [388, 'Jamaica', [-77.3, 18.1]], KVX: [0, 'Kosovo', [20.9, 42.6]], MSR: [500, 'Montserrat', [-62.2, 16.7]],
  NZL: [554, 'New Zealand', [172, -41]], SEY: [690, 'Seychelles', [55.5, -4.6]], SKN: [659, 'Saint Kitts and Nevis', [-62.75, 17.3]],
  TRI: [780, 'Trinidad and Tobago', [-61.2, 10.7]], CHN: [156, 'China', [104, 35]],
}

// Centre points Around the World's table lacks
const MORE_CENTROIDS: Record<string, [number, number]> = {
  ANG: [17.9, -11.2], GAM: [-15.3, 13.4], GUY: [-58.9, 4.9], SLE: [-11.8, 8.5], SUR: [-56, 4], UKR: [31.2, 48.4], ZAM: [27.8, -13.1],
}
const MORE_NAMES: Record<string, string> = { USA: 'United States' }

/** Nationalities with no shape on the world-atlas 50m map (nor in uk-nations.json): drawn as dots. */
export const NO_SHAPE = new Set<string>(['GIB', 'GLP', 'KVX'])

export const countryName = (code: string): string => MORE_NAMES[code] ?? COUNTRY_NAMES[normNat(code)] ?? EXTRA[code]?.[1] ?? code
export const countryIso = (code: string): string | null => {
  const n = FIFA_TO_ISO[normNat(code)] ?? EXTRA[code]?.[0]
  return n ? String(n).padStart(3, '0') : null
}
export const countryCentroid = (code: string): [number, number] | undefined => CENTROIDS[normNat(code)] ?? MORE_CENTROIDS[code] ?? EXTRA[code]?.[2]
/** ISO numeric (3 digits) -> FIFA code, for countries Goal Map can shade (UK nations are drawn separately). */
export const ISO_TO_CODE: Record<string, string> = (() => {
  const m: Record<string, string> = {}
  for (const [f, iso] of Object.entries(FIFA_TO_ISO)) if (iso !== 826) m[String(iso).padStart(3, '0')] = f
  for (const [f, [iso]] of Object.entries(EXTRA)) if (iso) m[String(iso).padStart(3, '0')] = f
  return m
})()
