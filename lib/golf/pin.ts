// Closest to the pin: five par 3s a day, your best three count, out of bounds = 100 yds (spec 2026-12-22).
// Shared by the daily route and the game so both score the same way.

export const PIN_HOLES = 5
export const PIN_COUNTED = 3
export const PIN_OOB_YDS = 100
// Today's board already holds one-shot entries, so the five-shot format starts the next day.
// If this ships later, move it to the day after it goes live.
export const PIN5_FROM = '2026-12-23'

export function pinFormat(date: string): 'single' | 'five' {
  return date >= PIN5_FROM ? 'five' : 'single'
}

// A shot counts its distance from the pin, at most 100 yds, so stopping short is never worse than the water
export function shotYards(distance: number | null, isOob: boolean): number {
  return isOob || distance == null ? PIN_OOB_YDS : Math.min(distance, PIN_OOB_YDS)
}

// Indexes of the shots that count: the lowest three, earliest first on a tie
export function countedShots(yards: number[]): number[] {
  return yards.map((y, i) => ({ y, i }))
    .sort((a, b) => a.y - b.y || a.i - b.i)
    .slice(0, PIN_COUNTED)
    .map(x => x.i)
    .sort((a, b) => a - b)
}

export function pinTotal(yards: number[]): number {
  return countedShots(yards).reduce((t, i) => t + yards[i], 0)
}

// A distinct, repeatable seed per hole of the day
export function pinHoleSeed(date: string, hole: number): number {
  return parseInt(date.replace(/-/g, ''), 10) * 10 + hole + 1
}
