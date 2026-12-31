// Daily Run engines: the server deals one card at a time, checks each pick and scores it.
// Server only (reads the FPL data file with fs). Never import from browser code.
//
// Stored picks, one per card dealt so far:
//   club: id = club id,                   category = chosen category
//   p10:  id = player id,                 category = chosen category key
//   fpl:  id = the round's card key `team|season`, playerId = chosen player
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { CLUB_CATS, dealClubs, rankClubs, scoreBoard } from '@/lib/minimise-rank'
import { CLUBS } from '@/lib/minimise-clubs'
import { PLAYERS, CATEGORIES } from '@/lib/perfect10-players'
import { allowedPositions, pickRounds, type FplPlayer, type TeamSeason } from '@/lib/fpl-draft/rules'
import { mulberry32, dateToSeed } from '@/lib/geo/halfway'

export type DailyGame = 'club' | 'p10' | 'fpl'
export const DAILY_GAMES: DailyGame[] = ['club', 'p10', 'fpl']

export type Card = { id: string; name: string } | TeamSeason
export type Pick = { category: string } | { playerId: string }
export type Stored = { id: string; category?: string; playerId?: string }[]

export interface Engine {
  total: number
  lowerIsBetter: boolean
  card(date: string, i: number): Card
  apply(date: string, picks: Stored, pick: Pick): Stored | { error: string }
  score(date: string, picks: Stored): number
}

const rng = (date: string, salt: number) => mulberry32(dateToSeed(date) ^ salt)

function checkRoom(total: number, picks: Stored): { error: string } | null {
  return picks.length >= total ? { error: 'game-over' } : null
}

// ── Ultimate Club ──────────────────────────────────────────────────────
const CLUB_RANKS = rankClubs(CLUBS)
const CLUB_IDS = CLUBS.map(c => c.id)
const CLUB_NAME = new Map(CLUBS.map(c => [c.id, c.name]))
const clubDeck = (date: string) => dealClubs(CLUB_IDS, CLUB_CATS.length, rng(date, 0x434c5542))

const club: Engine = {
  total: CLUB_CATS.length,
  lowerIsBetter: true,
  card(date, i) {
    if (!(i >= 0 && i < this.total)) throw new Error('no such card')
    const id = clubDeck(date)[i]
    return { id, name: CLUB_NAME.get(id) ?? id }
  },
  apply(date, picks, pick) {
    const full = checkRoom(this.total, picks)
    if (full) return full
    const category = 'category' in pick ? pick.category : undefined
    if (typeof category !== 'string' || !(CLUB_CATS as string[]).includes(category)) return { error: 'bad-category' }
    if (picks.some(p => p.category === category)) return { error: 'category-used' }
    return [...picks, { id: clubDeck(date)[picks.length], category }]
  },
  score(_date, picks) {
    const s = scoreBoard(picks, CLUB_RANKS)
    if (s !== null) return s
    // an unfinished or malformed board: sum what is there
    return picks.reduce((t, p) => t + (CLUB_RANKS[p.id]?.[p.category as keyof typeof CLUB_RANKS[string]] ?? 0), 0)
  },
}

// ── Perfect Player ─────────────────────────────────────────────────────
function p10Deck(date: string): string[] {
  const rand = rng(date, 0x50313030)
  const a = PLAYERS.map(p => p.id)
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a.slice(0, CATEGORIES.length)
}
const P10_BY_ID = new Map(PLAYERS.map(p => [p.id, p]))

const p10: Engine = {
  total: CATEGORIES.length,
  lowerIsBetter: false,
  card(date, i) {
    if (!(i >= 0 && i < this.total)) throw new Error('no such card')
    const id = p10Deck(date)[i]
    return { id, name: P10_BY_ID.get(id)!.name }
  },
  apply(date, picks, pick) {
    const full = checkRoom(this.total, picks)
    if (full) return full
    const category = 'category' in pick ? pick.category : undefined
    if (typeof category !== 'string' || !CATEGORIES.some(c => c.key === category)) return { error: 'bad-category' }
    if (picks.some(p => p.category === category)) return { error: 'category-used' }
    return [...picks, { id: p10Deck(date)[picks.length], category }]
  },
  score(_date, picks) {
    return picks.reduce((t, p) => {
      const pl = P10_BY_ID.get(p.id)
      return t + (pl ? ((pl as unknown as Record<string, number>)[p.category ?? ''] ?? 0) : 0)
    }, 0)
  },
}

// ── FPL Draft ──────────────────────────────────────────────────────────
let fplCache: { players: FplPlayer[]; byId: Map<string, FplPlayer> } | null = null
function fplData() {
  if (!fplCache) {
    const raw = JSON.parse(readFileSync(path.join(process.cwd(), 'public/data/fpl-players.json'), 'utf8')) as { players: FplPlayer[] }
    fplCache = { players: raw.players, byId: new Map(raw.players.map(p => [p.id, p])) }
  }
  return fplCache
}
const fplRounds = (date: string) => pickRounds(fplData().players, rng(date, 0x46504c44))
const fplKey = (c: TeamSeason) => `${c.team}|${c.season}`

const fpl: Engine = {
  total: 11,
  lowerIsBetter: false,
  card(date, i) {
    if (!(i >= 0 && i < this.total)) throw new Error('no such card')
    const r = fplRounds(date)[i]
    if (!r) throw new Error('no such card')
    return r
  },
  apply(date, picks, pick) {
    const full = checkRoom(this.total, picks)
    if (full) return full
    const playerId = 'playerId' in pick ? pick.playerId : undefined
    const { byId } = fplData()
    const player = typeof playerId === 'string' ? byId.get(playerId) : undefined
    if (!player) return { error: 'bad-player' }
    const round = fplRounds(date)[picks.length]
    if (!round || player.team !== round.team || player.season !== round.season) return { error: 'wrong-team' }
    const prev = picks.map(p => byId.get(p.playerId ?? '')).filter((p): p is FplPlayer => !!p)
    if (!allowedPositions(prev)[player.position]) return { error: 'position-full' }
    if (prev.some(p => p.name.toLowerCase() === player.name.toLowerCase())) return { error: 'name-used' }
    return [...picks, { id: fplKey(round), playerId: player.id }]
  },
  score(_date, picks) {
    const { byId } = fplData()
    return picks.reduce((t, p) => t + (byId.get(p.playerId ?? '')?.fpl_points ?? 0), 0)
  },
}

export const ENGINES: Record<DailyGame, Engine> = { club, p10, fpl }
