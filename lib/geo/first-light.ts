// First Light: order five cities by today's sunrise (UTC). Pure functions only.
// City data: lib/geo/halfway-cities.json (shared with Halfway).
import { type HCity, endpointPool, mulberry32, dateToSeed } from './halfway'
import { sunriseUtc } from './sun'

export type FLCity = { i: number; rise: number } // pool index, sunrise ms (UTC)
export type FLSet = { level: 'Easy' | 'Medium' | 'Hard'; cities: FLCity[] } // cities in shown order (A-E)

const AF = 'AO BF BI BJ BW CD CF CG CI CM DJ DZ EG ER ET GA GH GM GN GW KE LR LS LY MA MG ML MR MW MZ NA NE NG RW SD SL SN SO SS TD TG TN TZ UG ZA ZM ZW'
const EU = 'AL AM AT AZ BA BE BG BY CH CZ DE DK EE ES FI FR GB GE GR HR HU IE IS IT LT LU LV MD ME MK NL NO PL PT RO RS RU SE SI SK UA XK'
const AS = 'AE AF BD BH BN BT CN HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE'
const NA = 'BS BZ CA CR CU DO GT HN HT JM MX NI PA PR SV TT US'
const SA = 'AR BO BR CL CO EC GY PE PY SR UY VE'
const OC = 'AU FJ NZ PG'
const CONT = new Map<string, string>()
for (const [name, list] of [['Africa', AF], ['Europe', EU], ['Asia', AS], ['N. America', NA], ['S. America', SA], ['Oceania', OC]] as const)
  for (const c of list.split(' ')) CONT.set(c, name)
export function continentOf(c: HCity): string { return CONT.get(c.iso2) ?? 'Other' }

export const SETS_PER_DAY = 3
export const SET_SIZE = 5
export const MAX_PER_SET = SET_SIZE + 1
export const EPOCH = '2026-12-01' // First Light #1

export function puzzleNumber(date: string): number {
  return Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(EPOCH + 'T00:00:00Z')) / 86400000) + 1
}

/** Candidate cities for a date: well-known cities with a sunrise that day. */
export function candidates(pool: HCity[], date: string): FLCity[] {
  const out: FLCity[] = []
  for (const i of endpointPool(pool)) {
    const r = sunriseUtc(pool[i].lat, pool[i].lng, date)
    if (r) out.push({ i, rise: r.getTime() })
  }
  return out
}

/** Correct order (pool indices), first sunrise first. */
export function answerOrder(set: FLSet): number[] {
  return [...set.cities].sort((a, b) => a.rise - b.rise).map(c => c.i)
}

/** East-first longitude order, what a player guessing from the map alone would say. */
export function longitudeOrder(pool: HCity[], set: FLSet): number[] {
  return [...set.cities].sort((a, b) => pool[b.i].lng - pool[a.i].lng).map(c => c.i)
}

export function positionsDiffer(a: number[], b: number[]): number {
  return a.reduce((n, x, k) => n + (x !== b[k] ? 1 : 0), 0)
}

function minGapMin(cs: FLCity[]): number {
  const r = cs.map(c => c.rise).sort((a, b) => a - b)
  let g = Infinity
  for (let k = 1; k < r.length; k++) g = Math.min(g, (r[k] - r[k - 1]) / 60000)
  return g
}

function pick<T>(arr: T[], rand: () => number): T { return arr[Math.floor(rand() * arr.length)] }

function draw(pool: HCity[], from: FLCity[], rand: () => number, ok: (s: FLCity[]) => boolean, used: Set<number>, tries = 500): FLCity[] | null {
  if (from.length < SET_SIZE) return null
  for (let t = 0; t < tries; t++) {
    const s: FLCity[] = []
    const countries = new Map<string, number>()
    for (let g = 0; g < 40 && s.length < SET_SIZE; g++) {
      const c = pick(from, rand)
      const iso = pool[c.i].iso2
      if (used.has(c.i) || s.includes(c) || (countries.get(iso) ?? 0) >= 2) continue
      countries.set(iso, (countries.get(iso) ?? 0) + 1)
      s.push(c)
    }
    if (s.length === SET_SIZE && ok(s)) return s
  }
  return null
}

function easySet(pool: HCity[], cands: FLCity[], rand: () => number, used: Set<number>): FLCity[] | null {
  return draw(pool, cands, rand, s => new Set(s.map(c => continentOf(pool[c.i]))).size === SET_SIZE && minGapMin(s) >= 45, used)
}

function mediumSet(pool: HCity[], cands: FLCity[], rand: () => number, used: Set<number>, avoid?: string): { set: FLCity[]; cont: string } | null {
  const conts = ['Europe', 'Asia', 'Africa', 'N. America', 'S. America'].filter(c => c !== avoid)
  for (let k = 0; k < 20; k++) {
    const cont = pick(conts, rand)
    const s = draw(pool, cands.filter(c => continentOf(pool[c.i]) === cont), rand, s => minGapMin(s) >= 15, used, 200)
    if (s) return { set: s, cont }
  }
  return null
}

/** Latitude trap: sunrise order differs from east-first order in 2+ positions. */
function hardSet(pool: HCity[], cands: FLCity[], rand: () => number, used: Set<number>): FLCity[] | null {
  for (let t = 0; t < 500; t++) {
    // Cities in a 40-degree longitude band, so latitude can beat longitude.
    const centre = pick(cands, rand)
    const band = cands.filter(c => Math.abs(((pool[c.i].lng - pool[centre.i].lng + 540) % 360) - 180) <= 20)
    const s = draw(pool, band, rand, s => {
      if (minGapMin(s) < 8) return false
      const set: FLSet = { level: 'Hard', cities: s }
      return positionsDiffer(answerOrder(set), longitudeOrder(pool, set)) >= 2
    }, used, 1)
    if (s) return s
  }
  return null
}

/** Shuffle so the shown order is never already the answer. */
function present(level: FLSet['level'], cs: FLCity[], rand: () => number): FLSet {
  const ans = [...cs].sort((a, b) => a.rise - b.rise).map(c => c.i)
  let shown = [...cs]
  for (let t = 0; t < 20; t++) {
    shown = [...cs]
    for (let k = shown.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [shown[k], shown[j]] = [shown[j], shown[k]] }
    if (positionsDiffer(shown.map(c => c.i), ans) >= 3) break
  }
  return { level, cities: shown }
}

export function dailySets(pool: HCity[], date: string): FLSet[] {
  const rand = mulberry32(dateToSeed(date) ^ 0x5f1e)
  const cands = candidates(pool, date)
  const used = new Set<number>()
  const take = (s: FLCity[]) => { s.forEach(c => used.add(c.i)); return s }
  const easy = take(easySet(pool, cands, rand, used) ?? mediumSet(pool, cands, rand, used)!.set)
  const med = mediumSet(pool, cands, rand, used)!
  take(med.set)
  const hard = take(hardSet(pool, cands, rand, used) ?? mediumSet(pool, cands, rand, used, med.cont)!.set)
  return [present('Easy', easy, rand), present('Medium', med.set, rand), present('Hard', hard, rand)]
}

/** Free play: a fresh set for any date, hard rules first. */
export function randomSet(pool: HCity[], date: string, rand: () => number = Math.random): FLSet {
  const cands = candidates(pool, date)
  const s = hardSet(pool, cands, rand, new Set())
  if (s) return present('Hard', s, rand)
  return present('Medium', mediumSet(pool, cands, rand, new Set())!.set, rand)
}

// ── Scoring and share ─────────────────────────────────────────────────
/** 1 point per city in the right position, +1 if the first city is right. */
export function scoreOrder(order: number[], answer: number[]): { points: number; right: boolean[] } {
  const right = order.map((x, k) => x === answer[k])
  return { points: right.filter(Boolean).length + (right[0] ? 1 : 0), right }
}

export function strip(right: boolean[]): string {
  return right.map(r => (r ? '🟩' : '🟥')).join('')
}

export function formatUtc(ms: number, date: string): string {
  const d = new Date(ms)
  const hm = d.toISOString().slice(11, 16)
  const day = d.toISOString().slice(0, 10)
  if (day === date) return `${hm} UTC`
  return `${hm} UTC ${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}`
}

export function flag(iso2: string): string {
  return iso2.toUpperCase().replace(/./g, ch => String.fromCodePoint(127397 + ch.charCodeAt(0)))
}
