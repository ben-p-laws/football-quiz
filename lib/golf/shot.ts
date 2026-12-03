// Football Golf shot rules for the 3D mode (game-designer 014).
// Copied, not moved, from components/FootballGolf.tsx (getClub, CLUB_RANGES, submitShot's checks,
// calcNewBallState, finish strokes). The 2D game does not import this file.
// No imports with path aliases, so `node --experimental-strip-types lib/golf/shot.test.ts` can load it.

export type ClubType = 'driver' | 'iron' | 'wedge' | 'putter'
export type Hazard = { start: number; end: number }
export type Bunker = { start: number; end: number; side?: 'left' | 'right' }
/** A hole in the 2D game's terms: yards from the tee. The 3D scene is built from this; scoring never reads 3D. */
export type GolfHole = { number: number; par: number; distance: number; hazards: Hazard[]; bunkers: Bunker[] }

export function getClub(remaining: number): ClubType {
  if (remaining > 260) return 'driver'
  if (remaining > 70) return 'iron'
  if (remaining > 20) return 'wedge'
  return 'putter'
}
export const CLUB_RANGES: Record<ClubType, [number, number]> = { driver: [250, 300], iron: [120, 999], wedge: [20, 999], putter: [0, 999] }
export const CLUB_LABEL: Record<ClubType, string> = { driver: 'Driver', iron: 'Iron', wedge: 'Wedge', putter: 'Putter' }
export const clubMax = (remaining: number) => CLUB_RANGES[remaining > 0 ? getClub(remaining) : 'driver'][1]

export type ShotResult = {
  total: number; breakdown: { name: string; value: number }[]
  isOOB: boolean; isHoled: boolean; isGimme: boolean; isInBunker: boolean; penaltyReason: string
  /** Set when OOB was a water hazard: the yards left after the drop. */
  waterDropRemaining?: number
  /** Why the ball is OOB, for the 3D flight: club max (ball never flies), water, or past the flag. */
  oobKind?: 'club-max' | 'water' | 'past'
}

/** The 2D game's submitShot checks, in its order (solo, non-island holes). */
export function scoreShot(opts: { breakdown: { name: string; value: number }[]; remaining: number; pastPin: boolean; hole: GolfHole }): ShotResult {
  const { breakdown, remaining, pastPin, hole } = opts
  const total = breakdown.reduce((s, b) => s + b.value, 0)
  const club = remaining > 0 ? getClub(remaining) : 'driver'
  const max = CLUB_RANGES[club][1]
  let isOOB = false, penaltyReason = '', oobKind: ShotResult['oobKind']
  let waterDropRemaining: number | undefined
  if (total > max) { isOOB = true; oobKind = 'club-max'; penaltyReason = `Exceeded ${CLUB_LABEL[club]} max of ${max} yds` }
  // Water: approach side only (not when playing back from past the pin)
  if (!isOOB && !pastPin && hole.hazards.length) {
    const newPos = hole.distance - remaining + total
    const hit = hole.hazards.find(h => newPos >= h.start && newPos <= h.end)
    if (hit) {
      isOOB = true; oobKind = 'water'
      const dropYards = hit.start - 1
      waterDropRemaining = hole.distance - dropYards
      penaltyReason = `Water hazard! Drop at ${dropYards} yds from tee (+1 stroke)`
    }
  }
  const overshoot = total - remaining
  if (!isOOB && overshoot > 50) { isOOB = true; oobKind = 'past'; penaltyReason = `${overshoot} yds past the flag — out of bounds!` }
  const isHoled = !isOOB && total === remaining
  const isGimme = !isOOB && !isHoled && Math.abs(overshoot) <= 5
  const posNow = hole.distance - remaining, posNew = posNow + total
  const wasInBunker = !pastPin && hole.bunkers.some(b => posNow >= b.start && posNow <= b.end)
  const isInBunker = !isOOB && !isHoled && !isGimme && !pastPin && !wasInBunker && hole.bunkers.some(b => posNew >= b.start && posNew <= b.end)
  return { total, breakdown, isOOB, isHoled, isGimme, isInBunker, penaltyReason, waterDropRemaining, oobKind }
}

/** The 2D game's calcNewBallState. */
export function calcNewBallState(r: ShotResult, remaining: number, pastPin: boolean): { remaining: number; pastPin: boolean } {
  if (r.isOOB) return { remaining: r.waterDropRemaining ?? remaining, pastPin }
  if (r.isHoled || r.isGimme) return { remaining: 0, pastPin: false }
  const overshoot = r.total - remaining
  if (overshoot > 0) return { remaining: overshoot, pastPin: !pastPin }
  return { remaining: remaining - r.total, pastPin }
}

/** Strokes after this shot: +1 penalty when OOB. A gimme adds the conceded tap-in when the hole is finished. */
export function strokesAfter(strokes: number, r: ShotResult): number { return strokes + 1 + (r.isOOB ? 1 : 0) }
export function finishStrokes(strokes: number, r: ShotResult): number { return strokesAfter(strokes, r) + (r.isGimme ? 1 : 0) }

export function scoreName(diff: number): string {
  const m: Record<number, string> = { [-3]: 'Albatross', [-2]: 'Eagle', [-1]: 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double Bogey', 3: 'Triple Bogey' }
  return m[diff] ?? (diff < 0 ? 'Albatross' : `+${diff}`)
}
