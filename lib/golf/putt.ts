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

export function puttTotals(shots: PuttShot[]): { made: number; totalDistance: number } {
  return {
    made: shots.filter(s => s.made).length,
    totalDistance: shots.reduce((t, s) => t + (s.made ? s.distance : PUTT_MISS), 0),
  }
}

type Row = { made: number; total_distance: number }
const better = (a: Row, b: Row) => a.made !== b.made ? b.made - a.made : a.total_distance - b.total_distance

// Positions for any order of rows: more made first, then less distance; identical scores share a rank
export function puttRanks(rows: Row[]): number[] {
  return rows.map(r => 1 + rows.filter(o => better(o, r) < 0).length)
}

export function sortPuttRows<T extends Row>(rows: T[]): T[] {
  return [...rows].sort(better)
}

export function validPuttEntry(made: number, totalDistance: number): boolean {
  return Number.isInteger(made) && Number.isInteger(totalDistance)
    && made >= 0 && made <= PUTT_ROUNDS && totalDistance >= 0 && totalDistance <= PUTT_ROUNDS * PUTT_MISS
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
