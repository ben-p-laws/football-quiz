// Weekly Stableford board, London-time days and the daily streak (spec 2026-12-10-golf-leaderboards).
// Shared by app/api/golf-weekly and the Football Golf client; no React or Next imports.

export type HoleScore = { par: number; strokes: number }
export type WeeklyTally = { points: number; holes: number; eagles: number; birdies: number; pars: number }

/** Eagle or better 4, birdie 3, par 2, bogey 1, double bogey or worse 0. */
export function stablefordPoints(par: number, strokes: number): number {
  return Math.max(0, Math.min(4, 2 + par - strokes))
}

/** Sums points; eagles counts eagle or better. */
export function tallyHoles(holes: HoleScore[]): WeeklyTally {
  const t: WeeklyTally = { points: 0, holes: 0, eagles: 0, birdies: 0, pars: 0 }
  for (const h of holes) {
    const diff = h.strokes - h.par
    t.points += stablefordPoints(h.par, h.strokes)
    t.holes++
    if (diff <= -2) t.eagles++
    else if (diff === -1) t.birdies++
    else if (diff === 0) t.pars++
  }
  return t
}

/** 1-18 holes, each with an integer par 3-5 and integer strokes >= 1; otherwise null. */
export function validateHoles(holes: unknown): HoleScore[] | null {
  if (!Array.isArray(holes) || holes.length < 1 || holes.length > 18) return null
  const out: HoleScore[] = []
  for (const h of holes) {
    const par = (h as HoleScore)?.par, strokes = (h as HoleScore)?.strokes
    if (!Number.isInteger(par) || par < 3 || par > 5) return null
    if (!Number.isInteger(strokes) || strokes < 1) return null
    out.push({ par, strokes })
  }
  return out
}

const londonFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' })

/** YYYY-MM-DD of d in Europe/London. */
export function londonDate(d: Date): string {
  return londonFmt.format(d)
}

function addDays(ymd: string, n: number): string {
  const t = Date.parse(ymd + 'T00:00:00Z') + n * 864e5
  return new Date(t).toISOString().slice(0, 10)
}
/** 0 = Monday ... 6 = Sunday, for a YYYY-MM-DD date. */
function weekdayMon0(ymd: string): number {
  return (new Date(ymd + 'T00:00:00Z').getUTCDay() + 6) % 7
}

/** The Monday (YYYY-MM-DD) of d's London week. */
export function weekStartLondon(d: Date): string {
  const day = londonDate(d)
  return addDays(day, -weekdayMon0(day))
}

/** Days left including today: 7 on Monday, 1 on Sunday. */
export function daysLeftInWeek(d: Date): number {
  return 7 - weekdayMon0(londonDate(d))
}

/** Consecutive played days ending today, or yesterday if today isn't played yet. No upper limit. */
export function streakFrom(days: Iterable<string>, today: string): number {
  const set = new Set(days)
  let day = set.has(today) ? today : addDays(today, -1)
  let n = 0
  while (set.has(day)) { n++; day = addDays(day, -1) }
  return n
}

/** Whole days since the last played day, minus one day of grace; 0 if nothing played. */
export function missedDays(days: Iterable<string>, today: string): number {
  let last = ''
  for (const d of days) if (d <= today && d > last) last = d
  if (!last) return 0
  const diff = Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(last + 'T00:00:00Z')) / 864e5)
  return Math.max(0, diff - 1)
}

/** Index points a handicap loses per missed day (after one day of grace). */
export const DECAY_RATE = 0.15

/**
 * A handicap as the board should show it today. The stored index already has decay up to the row's
 * last update (sent from the player's browser), but nothing updates it while they stay away, so
 * keep decaying from that day. With a streak at the update they had played that day or the day
 * before: the day of grace is still to come. With no streak the grace is already used.
 */
export function boardIndex(stored: number, updatedAt: string, streak: number | null, today: string): number {
  const from = londonDate(new Date(updatedAt))
  const days = Math.max(0, Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 864e5))
  const missed = streak && streak > 0 ? Math.max(0, days - 1) : days
  return Math.round((stored - missed * DECAY_RATE) * 10) / 10
}

/** About 120 holes an hour: each post needs 30 s per hole since the row's last update. */
export function isRateLimited(lastUpdate: Date | null, now: Date, holeCount: number): boolean {
  if (!lastUpdate) return false
  return now.getTime() - lastUpdate.getTime() < holeCount * 30_000
}

/**
 * The holes of a finished game to record, from index `from` on. A hole with no score (an H2H hole
 * conceded on the "can't beat that" path) falls back to the per-hole strokes, if given.
 */
export function holesToRecord(
  scores: (number | null)[], pars: (number | undefined)[], from: number,
  fallback?: ({ me: number } | undefined)[],
): HoleScore[] {
  const out: HoleScore[] = []
  for (let i = from; i < scores.length; i++) {
    const st = scores[i] ?? fallback?.[i]?.me, par = pars[i]
    if (typeof st === 'number' && typeof par === 'number') out.push({ par, strokes: st })
  }
  return out
}
