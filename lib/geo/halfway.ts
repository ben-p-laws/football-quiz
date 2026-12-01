// Halfway: name the city closest to the great-circle midpoint of two cities.
// Pure functions only. City data: lib/geo/halfway-cities.json (GeoNames, CC BY 4.0).

export type HCity = {
  name: string
  ascii?: string
  country: string
  iso2: string
  lat: number
  lng: number
  pop: number
  cap?: true
}

export type LatLng = { lat: number; lng: number }

export type Pair = { a: number; b: number; trap?: boolean } // indices into the city pool

const R = 6371
const rad = Math.PI / 180

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function greatCircleMidpoint(a: LatLng, b: LatLng): LatLng {
  const lat1 = a.lat * rad, lat2 = b.lat * rad
  const dLng = (b.lng - a.lng) * rad
  const bx = Math.cos(lat2) * Math.cos(dLng)
  const by = Math.cos(lat2) * Math.sin(dLng)
  const lat = Math.atan2(Math.sin(lat1) + Math.sin(lat2), Math.sqrt((Math.cos(lat1) + bx) ** 2 + by ** 2))
  const lng = a.lng * rad + Math.atan2(by, Math.cos(lat1) + bx)
  return { lat: lat / rad, lng: ((lng / rad + 540) % 360) - 180 }
}

/** Initial bearing from a to b, degrees 0-360 (0 = north). */
export function bearing(a: LatLng, b: LatLng): number {
  const lat1 = a.lat * rad, lat2 = b.lat * rad
  const dLng = (b.lng - a.lng) * rad
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  return (Math.atan2(y, x) / rad + 360) % 360
}

const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖']
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
export function compass(deg: number): { arrow: string; dir: string } {
  const i = Math.round(deg / 45) % 8
  return { arrow: ARROWS[i], dir: DIRS[i] }
}

export function closestCity(point: LatLng, pool: HCity[]): { index: number; km: number } {
  let best = -1, bestKm = Infinity
  for (let i = 0; i < pool.length; i++) {
    const d = haversineKm(point, pool[i])
    if (d < bestKm) { bestKm = d; best = i }
  }
  return { index: best, km: bestKm }
}

/** Midpoint of the straight line on a flat (equirectangular) map, the "wrong" answer. */
export function flatMidpoint(a: LatLng, b: LatLng): LatLng {
  let lng2 = b.lng
  if (lng2 - a.lng > 180) lng2 -= 360
  if (a.lng - lng2 > 180) lng2 += 360
  return { lat: (a.lat + b.lat) / 2, lng: ((((a.lng + lng2) / 2) + 540) % 360) - 180 }
}

// ── Search ─────────────────────────────────────────────────────────────
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[’'`.]/g, '').replace(/[-‐]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/(^| )st /g, '$1saint ')
}

export type SearchIndex = { keys: string[][] } // per city: normalized name + ascii

export function buildSearchIndex(pool: HCity[]): SearchIndex {
  return {
    keys: pool.map(c => {
      const k = [normalize(c.name)]
      if (c.ascii) { const a = normalize(c.ascii); if (!k.includes(a)) k.push(a) }
      return k
    }),
  }
}

/** Best matches for typed text: exact, then prefix, then word prefix; bigger cities first. */
export function searchCities(q: string, pool: HCity[], idx: SearchIndex, limit = 6): number[] {
  const n = normalize(q)
  if (!n) return []
  const hits: { i: number; rank: number }[] = []
  for (let i = 0; i < pool.length; i++) {
    let rank = -1
    for (const k of idx.keys[i]) {
      if (k === n) rank = Math.max(rank, 3)
      else if (k.startsWith(n)) rank = Math.max(rank, 2)
      else if (k.includes(' ' + n)) rank = Math.max(rank, 1)
    }
    if (rank >= 0) hits.push({ i, rank })
  }
  hits.sort((x, y) => y.rank - x.rank || pool[y.i].pop - pool[x.i].pop)
  return hits.slice(0, limit).map(h => h.i)
}

// ── Daily pairs ────────────────────────────────────────────────────────
export function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function dateToSeed(date: string): number {
  return parseInt(date.replace(/-/g, ''), 10)
}

/** Pairs where the flat map misleads: the true midpoint is 1,500+ km from the screen midpoint. */
export const TRAP_PAIRS: [string, string, string, string][] = [
  // [cityA, iso2A, cityB, iso2B]; each checked: closest pool city within 600 km of the midpoint
  ['London', 'GB', 'Tokyo', 'JP'],
  ['Madrid', 'ES', 'Seoul', 'KR'],
  ['Paris', 'FR', 'Seoul', 'KR'],
  ['New York City', 'US', 'Singapore', 'SG'],
  ['Bangkok', 'TH', 'Ottawa', 'CA'],
  ['Rio de Janeiro', 'BR', 'Seoul', 'KR'],
  ['Beijing', 'CN', 'Buenos Aires', 'AR'],
  ['Shanghai', 'CN', 'Brasília', 'BR'],
  ['Washington', 'US', 'Chennai', 'IN'],
  ['Rome', 'IT', 'Beijing', 'CN'],
  ['London', 'GB', 'Beijing', 'CN'],
  ['Dubai', 'AE', 'New York City', 'US'],
  ['Rome', 'IT', 'Tokyo', 'JP'],
  ['Istanbul', 'TR', 'Tokyo', 'JP'],
  ['Lisbon', 'PT', 'Beijing', 'CN'],
  ['New York City', 'US', 'Mumbai', 'IN'],
  ['Paris', 'FR', 'Tokyo', 'JP'],
  ['London', 'GB', 'Seoul', 'KR'],
  ['Madrid', 'ES', 'Tokyo', 'JP'],
  ['São Paulo', 'BR', 'Tokyo', 'JP'],
]

// Distance bands for pairs 1-4 (km), easy to hard. Pair 5 is a trap.
export const BANDS: [number, number][] = [[1500, 3000], [3000, 5500], [5500, 8000], [8000, 13000]]
export const MAX_ANSWER_KM = 600

export function findCity(pool: HCity[], name: string, iso2: string): number {
  let best = -1
  for (let i = 0; i < pool.length; i++) {
    const c = pool[i]
    if (c.iso2 === iso2 && (c.name === name || c.ascii === name) && (best < 0 || c.pop > pool[best].pop)) best = i
  }
  return best
}

export function endpointPool(pool: HCity[]): number[] {
  const out: number[] = []
  // Well-known cities: capitals (300k+) and very large cities. China's city
  // populations are prefecture totals, so it needs a higher bar to stay recognisable.
  for (let i = 0; i < pool.length; i++) {
    const c = pool[i]
    if (c.name === 'Wuzhong') continue // a district of Suzhou in the source data
    if ((c.cap && c.pop >= 300_000) || c.pop >= (c.iso2 === 'CN' ? 7_000_000 : 3_000_000)) out.push(i)
  }
  return out
}

function fairPair(pool: HCity[], a: number, b: number, band: [number, number]): boolean {
  const ca = pool[a], cb = pool[b]
  if (ca.iso2 === cb.iso2) return false
  const d = haversineKm(ca, cb)
  if (d < band[0] || d > band[1]) return false
  return closestCity(greatCircleMidpoint(ca, cb), pool).km <= MAX_ANSWER_KM
}

export function randomPair(pool: HCity[], ends: number[], band: [number, number], rand: () => number, avoid: Set<number>): Pair {
  for (let tries = 0; tries < 4000; tries++) {
    const a = ends[Math.floor(rand() * ends.length)]
    const b = ends[Math.floor(rand() * ends.length)]
    if (a === b || avoid.has(a) || avoid.has(b)) continue
    if (fairPair(pool, a, b, band)) return { a, b }
  }
  return { a: findCity(pool, 'London', 'GB'), b: findCity(pool, 'Rome', 'IT') }
}

export function trapPair(pool: HCity[], k: number): Pair {
  const [n1, i1, n2, i2] = TRAP_PAIRS[k % TRAP_PAIRS.length]
  return { a: findCity(pool, n1, i1), b: findCity(pool, n2, i2), trap: true }
}

export function dailyPairs(pool: HCity[], date: string): Pair[] {
  const rand = mulberry32(dateToSeed(date))
  const ends = endpointPool(pool)
  const used = new Set<number>()
  const pairs: Pair[] = []
  for (const band of BANDS) {
    const p = randomPair(pool, ends, band, rand, used)
    used.add(p.a); used.add(p.b)
    pairs.push(p)
  }
  pairs.push(trapPair(pool, Math.floor(rand() * TRAP_PAIRS.length)))
  return pairs
}

// ── Scoring and share ─────────────────────────────────────────────────
export const MAX_GUESSES = 3

export function emojiFor(km: number, exact: boolean): string {
  if (exact) return '🎯'
  if (km < 300) return '🟩'
  if (km < 1000) return '🟨'
  return '🟥'
}

export function cityKey(c: HCity): string {
  return `${c.name}|${c.iso2}|${c.lat}|${c.lng}`
}

export function formatKm(km: number): string {
  return `${Math.round(km).toLocaleString('en-GB')} km`
}
