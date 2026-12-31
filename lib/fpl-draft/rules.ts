// FPL Draft rules: plain module so the server can deal and check daily games.
export type FplPlayer = {
  id: string
  name: string
  team: string
  season: string
  position: 'GKP' | 'DEF' | 'MID' | 'FWD'
  fpl_points: number
}
export type Position = FplPlayer['position']
export type Formation = readonly [number, number, number, number] // GKP, DEF, MID, FWD
export type TeamSeason = { team: string; season: string }

export const FORMATIONS: Formation[] = [
  [1, 3, 4, 3],
  [1, 3, 5, 2],
  [1, 4, 4, 2],
  [1, 4, 5, 1],
  [1, 4, 3, 3],
  [1, 5, 4, 1],
  [1, 5, 3, 2],
]

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function countByPosition(players: FplPlayer[]): Record<Position, number> {
  const c: Record<Position, number> = { GKP: 0, DEF: 0, MID: 0, FWD: 0 }
  for (const p of players) c[p.position]++
  return c
}

/**
 * Given the current picks, return which positions are still allowed for the
 * next pick. A position is allowed iff some formation still fits the picks
 * plus one more player in that position.
 */
export function allowedPositions(picks: FplPlayer[]): Record<Position, boolean> {
  const counts = countByPosition(picks)
  const remainingTotal = 11 - picks.length
  const out: Record<Position, boolean> = { GKP: false, DEF: false, MID: false, FWD: false }
  if (remainingTotal <= 0) return out

  for (const pos of ['GKP', 'DEF', 'MID', 'FWD'] as Position[]) {
    const tentative: Record<Position, number> = { ...counts, [pos]: counts[pos] + 1 }
    const fits = FORMATIONS.some(([g, d, m, f]) =>
      tentative.GKP <= g &&
      tentative.DEF <= d &&
      tentative.MID <= m &&
      tentative.FWD <= f
    )
    if (fits) out[pos] = true
  }
  return out
}

/** 11 team/season rounds, no club twice (different seasons of one club excluded). */
export function pickRounds(allPlayers: FplPlayer[], rand: () => number = Math.random): TeamSeason[] {
  const seen = new Set<string>()
  const combos: TeamSeason[] = []
  for (const p of allPlayers) {
    const key = `${p.team}|${p.season}`
    if (seen.has(key)) continue
    seen.add(key)
    combos.push({ team: p.team, season: p.season })
  }
  const shuffled = shuffle(combos, rand)
  const seenTeam = new Set<string>()
  const result: TeamSeason[] = []
  for (const combo of shuffled) {
    if (seenTeam.has(combo.team)) continue
    seenTeam.add(combo.team)
    result.push(combo)
    if (result.length >= 11) break
  }
  return result
}
