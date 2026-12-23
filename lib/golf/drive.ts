// Longest drive, the daily that replaced the 3-hole shootout (spec 2026-12-23):
// one shot, three picks, the combined stat is the drive, highest wins, ties share a rank.

// Its own seed stream, so today's drive question differs from today's pin questions
export function driveSeed(date: string): number {
  return parseInt(date.replace(/-/g, ''), 10) * 10 + 7
}

// No ceiling in play; the cap only stops nonsense reaching the board
export function validDrive(d: number): boolean {
  return typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 1_000_000
}

// Board positions for distances already sorted high to low: equal distances share a rank (1, 2, 2, 4)
export function driveRanks(distances: number[]): number[] {
  return distances.map((d, i) => (i > 0 && distances[i - 1] === d ? -1 : i + 1))
    .reduce<number[]>((acc, r, i) => { acc.push(r === -1 ? acc[i - 1] : r); return acc }, [])
}
