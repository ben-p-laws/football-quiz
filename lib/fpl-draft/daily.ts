// FPL Draft daily: rebuild the squad and rounds from the server's stored picks ({ id: 'team|season', playerId }).
import type { FplPlayer, TeamSeason } from './rules'

export type DailyPick = { id: string; playerId?: string }

/** The XI so far, in pick order (picks whose player isn't in the data are skipped). */
export function squadFromPicks(picks: DailyPick[], byId: Map<string, FplPlayer>): FplPlayer[] {
  return picks.map(p => byId.get(p.playerId ?? '')).filter((p): p is FplPlayer => !!p)
}

/** The rounds already played, from each pick's `team|season` key (split on the last bar). */
export function roundsFromPicks(picks: DailyPick[]): TeamSeason[] {
  return picks.map(p => {
    const i = p.id.lastIndexOf('|')
    return i < 0 ? { team: p.id, season: '' } : { team: p.id.slice(0, i), season: p.id.slice(i + 1) }
  })
}

/** True when `next` is at least as far on as `cur`: a later day, or the same day with as many picks. A late GET never rolls the view back. */
export function isFresher(cur: { date: string; index: number } | null, next: { date: string; index: number }): boolean {
  if (!cur) return true
  if (next.date !== cur.date) return next.date > cur.date
  return next.index >= cur.index
}
