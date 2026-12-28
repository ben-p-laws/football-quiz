// Putting gauntlet (spec 2026-12-23): 10 putts a day, one pick each, a target from 10 to 20 and a
// safe zone of ±10 on putt 1 shrinking to ±1 on putt 10. A miss fails the hole and counts 10.

export const PUTT_ROUNDS = 10
export const PUTT_MISS = 10
export const PUTT_MIN = 10
export const PUTT_MAX = 20

export type PuttShot = { distance: number; made: boolean }

// i is 0-based: putt 1 is ±10, putt 10 is ±1
export function puttZone(i: number): number {
  return PUTT_MAX - PUTT_MIN - i
}

export function puttSeed(date: string, i: number): number {
  return parseInt(date.replace(/-/g, ''), 10) * 100 + 50 + i
}

// mulberry32, the generator the other daily routes use, one draw per putt
function draw(seed: number): number {
  let s = seed | 0
  s = s + 0x6D2B79F5 | 0
  let t = Math.imul(s ^ s >>> 15, 1 | s)
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}

export function puttTarget(date: string, i: number): number {
  return PUTT_MIN + Math.floor(draw(puttSeed(date, i)) * (PUTT_MAX - PUTT_MIN + 1))
}

export function scorePutt(value: number, target: number, i: number): PuttShot {
  const distance = Math.abs(value - target)
  return { distance, made: distance <= puttZone(i) }
}

// Points (2026-12-26): each level is worth one more than the last, putt 1 = 1 … putt 10 = 10, 55 in all
export const puttPoints = (i: number) => i + 1
export const PUTT_MAX_POINTS = PUTT_ROUNDS * (PUTT_ROUNDS + 1) / 2

// shots in putt order, so a shot's place gives its level
export function puttTotals(shots: PuttShot[]): { made: number; points: number; totalDistance: number } {
  return {
    made: shots.filter(s => s.made).length,
    points: shots.reduce((t, s, i) => t + (s.made ? puttPoints(i) : 0), 0),
    totalDistance: shots.reduce((t, s) => t + (s.made ? s.distance : PUTT_MISS), 0),
  }
}

// points is missing on rows saved before points existed; those rank by putts made
type Row = { made: number; points?: number | null; total_distance: number }
const score = (r: Row) => r.points ?? r.made
const better = (a: Row, b: Row) => score(a) !== score(b) ? score(b) - score(a) : a.total_distance - b.total_distance

// Positions for any order of rows: more points first, then less distance; identical scores share a rank
export function puttRanks(rows: Row[]): number[] {
  return rows.map(r => 1 + rows.filter(o => better(o, r) < 0).length)
}

export function sortPuttRows<T extends Row>(rows: T[]): T[] {
  return [...rows].sort(better)
}

// points must be reachable with that many putts made: at least the lowest levels, at most the highest
export function validPuttEntry(made: number, totalDistance: number, points: number): boolean {
  if (![made, totalDistance, points].every(Number.isInteger)) return false
  if (made < 0 || made > PUTT_ROUNDS || totalDistance < 0 || totalDistance > PUTT_ROUNDS * PUTT_MISS) return false
  const least = made * (made + 1) / 2, most = made * (2 * PUTT_ROUNDS - made + 1) / 2
  return points >= least && points <= most
}

// Each putt asks about one league only: 7 of the 10 the Premier League (league 0 in TOP5_LEAGUES),
// the other 3 a random one of the other four. Which putts are which is seeded by the date.
export const PUTT_PL_COUNT = 7
const PUTT_LEAGUE_COUNT = 5
export function puttLeagues(date: string): number[] {
  const base = parseInt(date.replace(/-/g, ''), 10) * 100 + 77
  const order = Array.from({ length: PUTT_ROUNDS }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(draw(base + i) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]]
  }
  const other = new Set(order.slice(PUTT_PL_COUNT))
  return order.map((_, i) => other.has(i) ? 1 + Math.floor(draw(base + 40 + i) * (PUTT_LEAGUE_COUNT - 1)) : 0)
}
