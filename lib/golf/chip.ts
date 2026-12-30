// Chip-on challenge (spec 2026-12-30): one question for the whole run, a target from 30 to 60,
// each chip a new player within ±10 of it. Always 10 chips; the score is how many land on the green,
// ties go to total distance with a miss counting 20 (Ben, 2026-12-30).

export const CHIP_ROUNDS = 10
export const CHIP_ZONE = 10
export const CHIP_MIN = 30
export const CHIP_MAX = 60
export const CHIP_MISS = 20

export type ChipShot = { distance: number; made: boolean }

export function chipSeed(date: string): number {
  return parseInt(date.replace(/-/g, ''), 10) * 100 + 77
}

// mulberry32, the generator the other dailies use
function draw(seed: number): number {
  let s = seed | 0
  s = s + 0x6D2B79F5 | 0
  let t = Math.imul(s ^ s >>> 15, 1 | s)
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}

export function chipTarget(date: string): number {
  return CHIP_MIN + Math.floor(draw(chipSeed(date)) * (CHIP_MAX - CHIP_MIN + 1))
}

export function scoreChip(value: number, target: number): ChipShot {
  const distance = Math.abs(value - target)
  return { distance, made: distance <= CHIP_ZONE }
}

export function chipTotals(shots: ChipShot[]): { made: number; totalDistance: number } {
  return {
    made: shots.filter(s => s.made).length,
    totalDistance: shots.reduce((t, s) => t + (s.made ? s.distance : CHIP_MISS), 0),
  }
}

type Row = { made: number; total_distance: number }
const better = (a: Row, b: Row) => a.made !== b.made ? b.made - a.made : a.total_distance - b.total_distance

// More chips first, then less distance; identical scores share a rank
export function chipRanks(rows: Row[]): number[] {
  return rows.map(r => 1 + rows.filter(o => better(o, r) < 0).length)
}

export function sortChipRows<T extends Row>(rows: T[]): T[] {
  return [...rows].sort(better)
}

// Each miss adds exactly 20 and each made chip 0–10
export function validChipEntry(made: number, totalDistance: number): boolean {
  if (!Number.isInteger(made) || !Number.isInteger(totalDistance) || made < 0 || made > CHIP_ROUNDS) return false
  const misses = (CHIP_ROUNDS - made) * CHIP_MISS
  return totalDistance >= misses && totalDistance <= misses + made * CHIP_ZONE
}
