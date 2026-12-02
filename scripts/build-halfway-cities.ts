/**
 * Builds lib/geo/halfway-cities.json for the Halfway game (/geo/halfway).
 *
 * Source: GeoNames (CC BY 4.0), https://download.geonames.org/export/dump/
 *   - cities15000.zip  (unzip to cities15000.txt)
 *   - countryInfo.txt
 * (SimpleMaps, named in the build brief, blocks scripted downloads; GeoNames
 * has the same fields under the same licence.)
 *
 * Run: node --experimental-strip-types scripts/build-halfway-cities.ts <dir with both files>
 *
 * Fields: name, ascii (only when it differs), country, iso2, lat, lng, pop, cap (capital).
 * Keeps populated places with population >= 100,000, drops city sections
 * (PPLX) and historical/abandoned places, and dedupes same-name entries in
 * the same country that sit within 30 km of each other.
 */

import fs from 'fs'
import path from 'path'

type Out = {
  name: string
  ascii?: string // only when it differs from name
  country: string
  iso2: string
  lat: number
  lng: number
  pop: number
  cap?: true
}

const dir = process.argv[2]
if (!dir) {
  console.error('Usage: node --experimental-strip-types scripts/build-halfway-cities.ts <geonames dir>')
  process.exit(1)
}

const MIN_POP = 100_000
const SKIP_CODES = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH'])

const countryNames: Record<string, string> = {}
for (const line of fs.readFileSync(path.join(dir, 'countryInfo.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue
  const f = line.split('\t')
  countryNames[f[0]] = f[4]
}

function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = Math.PI / 180
  const dLat = (bLat - aLat) * r
  const dLng = (bLng - aLng) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

const rows: Out[] = []
for (const line of fs.readFileSync(path.join(dir, 'cities15000.txt'), 'utf8').split('\n')) {
  if (!line) continue
  const f = line.split('\t')
  const pop = Number(f[14])
  const code = f[7]
  if (f[6] !== 'P' || SKIP_CODES.has(code) || !(pop >= MIN_POP)) continue
  const iso2 = f[8]
  const country = countryNames[iso2]
  if (!country) continue
  const row: Out = {
    name: f[1],
    country,
    iso2,
    lat: Math.round(Number(f[4]) * 1000) / 1000,
    lng: Math.round(Number(f[5]) * 1000) / 1000,
    pop,
  }
  if (f[2] && f[2] !== f[1]) row.ascii = f[2]
  if (code === 'PPLC') row.cap = true
  rows.push(row)
}

rows.sort((a, b) => b.pop - a.pop)
const kept: Out[] = []
for (const c of rows) {
  const dup = kept.some(k =>
    k.iso2 === c.iso2 && (k.ascii ?? k.name).toLowerCase() === (c.ascii ?? c.name).toLowerCase() && km(k.lat, k.lng, c.lat, c.lng) < 30)
  if (!dup) kept.push(c)
}

const outPath = path.join(process.cwd(), 'lib/geo/halfway-cities.json')
fs.writeFileSync(outPath, JSON.stringify(kept) + '\n')
console.log(`Wrote ${kept.length} cities (of ${rows.length} rows) to ${outPath}`)
