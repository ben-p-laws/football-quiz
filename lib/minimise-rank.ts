// Minimise with clubs (spec docs/superpowers/specs/2026-12-30-minimise-clubs-design.md):
// every club ranked in every category, #1 the most/biggest/highest (oldest for founded),
// ties sharing the rank of the first in their group.

export type ClubCat = 'trophies' | 'founded' | 'capacity' | 'attendance_pct' | 'fee_paid' | 'fee_received' | 'instagram' | 'altitude'
export type Club = { id: string; name: string; country: string } & Record<ClubCat, number>
export type ClubRanks = Record<ClubCat, number>

// Lane order in the game
export const CLUB_CATS: ClubCat[] = ['trophies', 'founded', 'capacity', 'attendance_pct', 'fee_paid', 'fee_received', 'instagram', 'altitude']

// Lower is better only for the founding year (oldest first)
const LOW_FIRST: Partial<Record<ClubCat, true>> = { founded: true }

export function rankClubs(clubs: Club[]): Record<string, ClubRanks> {
  const out: Record<string, ClubRanks> = {}
  for (const c of clubs) out[c.id] = {} as ClubRanks
  for (const cat of CLUB_CATS) {
    const sorted = [...clubs].sort((a, b) => LOW_FIRST[cat] ? a[cat] - b[cat] : b[cat] - a[cat])
    sorted.forEach((c, i) => {
      // A tie takes the rank of the first club with the same value
      out[c.id][cat] = i > 0 && sorted[i - 1][cat] === c[cat] ? out[sorted[i - 1].id][cat] : i + 1
    })
  }
  return out
}

// The category a club ranks best in; a tie goes to the earliest lane
export function bestCat(ranks: ClubRanks): { cat: ClubCat; rank: number } {
  let best = { cat: CLUB_CATS[0], rank: ranks[CLUB_CATS[0]] }
  for (const cat of CLUB_CATS) if (ranks[cat] < best.rank) best = { cat, rank: ranks[cat] }
  return best
}

// n distinct ids, picked at random
export function dealClubs(ids: string[], n: number, rand: () => number = Math.random): string[] {
  const a = [...ids]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a.slice(0, n)
}

// Colour band for a rank out of 100
export function rankBand(rank: number): '1' | '2' | '3' | '4' | '5' {
  return rank <= 10 ? '1' : rank <= 25 ? '2' : rank <= 50 ? '3' : rank <= 75 ? '4' : '5'
}

// The lowest total these clubs could score, each in a different category, and the category for each club
// that gets it (shown at game over). Exact: a search over which categories are taken (8 clubs × 256 sets).
export function bestPlacement(clubs: ClubRanks[]): { total: number; cats: ClubCat[] } {
  const n = CLUB_CATS.length, full = 1 << n
  const steps: { cost: number[]; from: number[]; cat: number[] }[] = []
  let cost = new Array<number>(full).fill(Infinity); cost[0] = 0
  for (const club of clubs) {
    const next = { cost: new Array<number>(full).fill(Infinity), from: new Array<number>(full).fill(-1), cat: new Array<number>(full).fill(-1) }
    for (let mask = 0; mask < full; mask++) {
      if (cost[mask] === Infinity) continue
      for (let c = 0; c < n; c++) {
        if (mask & (1 << c)) continue
        const m = mask | (1 << c), v = cost[mask] + club[CLUB_CATS[c]]
        if (v < next.cost[m]) { next.cost[m] = v; next.from[m] = mask; next.cat[m] = c }
      }
    }
    steps.push(next); cost = next.cost
  }
  let mask = 0, total = Infinity
  for (let m = 0; m < full; m++) if (cost[m] < total) { total = cost[m]; mask = m }
  const cats: ClubCat[] = []
  for (let i = steps.length - 1; i >= 0; i--) { cats[i] = CLUB_CATS[steps[i].cat[mask]]; mask = steps[i].from[mask] }
  return { total: clubs.length ? total : 0, cats }
}

export const bestPossible = (clubs: ClubRanks[]) => bestPlacement(clubs).total

// Server check for a saved game: exactly 8 different clubs, one in each category. Returns the score
// those clubs really earn, or null if the board isn't a real game, so the leaderboard never trusts the client's total.
export function scoreBoard(board: unknown, ranks: Record<string, ClubRanks>): number | null {
  if (!Array.isArray(board) || board.length !== CLUB_CATS.length) return null
  const cats = new Set<string>(), ids = new Set<string>()
  let total = 0
  for (const slot of board) {
    const { category, id } = (slot ?? {}) as { category?: unknown; id?: unknown }
    if (typeof category !== 'string' || typeof id !== 'string') return null
    if (!(CLUB_CATS as string[]).includes(category) || !ranks[id] || cats.has(category) || ids.has(id)) return null
    cats.add(category); ids.add(id)
    total += ranks[id][category as ClubCat]
  }
  return total
}

// Lobby preview: for each category a random club from its top 10, no club twice. `pinned` fixes a club to a
// category whatever its rank there. Tries random orders until one
// fits (the top-10 lists are wide, so the first try almost always does).
export function lobbyPicks(ranks: Record<string, ClubRanks>, rand = Math.random, pinned: Partial<Record<ClubCat, string>> = {}): { cat: ClubCat; id: string; rank: number }[] {
  const ids = Object.keys(ranks)
  for (let attempt = 0; attempt < 50; attempt++) {
    const used = new Set<string>(Object.values(pinned)), picks: { cat: ClubCat; id: string; rank: number }[] = []
    for (const cat of CLUB_CATS) {
      const fixed = pinned[cat]
      if (fixed && ranks[fixed]) { picks.push({ cat, id: fixed, rank: ranks[fixed][cat] }); continue }
      const pool = ids.filter(id => ranks[id][cat] <= 10 && !used.has(id))
      if (!pool.length) break
      const id = pool[Math.floor(rand() * pool.length)]
      used.add(id); picks.push({ cat, id, rank: ranks[id][cat] })
    }
    if (picks.length === CLUB_CATS.length) return picks
  }
  return []
}
