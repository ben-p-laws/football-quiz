// Goal Map guessing and scoring (spec 2026-12-31): two guesses, 3 / 1 / 0, a clue after a miss
import { fmtNat } from '@/lib/world-map'
import type { GoalMapData, Stat } from './types'

export type MapPublic = { id: number; season: string; stat: Stat; shade: Record<string, number> /* FIFA code -> total */; clubs: string[] /* that season's 20, sorted */ }
export type Clue = Record<string, { total: number; players: number }>
export type Reveal = { club: string; top: { name: string; nat: string; value: number }[] /* up to 5 */ }
export type GuessResult =
  | { status: 'right'; points: 3 | 1; reveal: Reveal }
  | { status: 'wrong'; clue: Clue }
  | { status: 'out'; points: 0; reveal: Reveal }
export type GuessError = { error: 'not-a-club' | 'finished' | 'no-map' | 'repeat' }

export function publicMap(id: number, data: GoalMapData): MapPublic {
  const m = data.maps[id]
  const shade: Record<string, number> = {}
  for (const [n, c] of Object.entries(m.countries)) shade[n] = c.total
  return { id, season: m.season, stat: m.stat, shade, clubs: [...data.seasons[m.season]].sort() }
}

export function clueFor(id: number, data: GoalMapData): Clue {
  const clue: Clue = {}
  for (const [n, c] of Object.entries(data.maps[id].countries)) clue[n] = { total: c.total, players: c.players }
  return clue
}

export function revealFor(id: number, data: GoalMapData): Reveal {
  const m = data.maps[id]
  const top = Object.entries(m.countries).flatMap(([n, c]) => c.top.map(t => ({ name: t.name, nat: fmtNat(n), value: t.value })))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).slice(0, 5)
  return { club: m.club, top }
}

const finished = (club: string, prior: string[]) => prior.includes(club) || prior.length >= 2

/** Judge one guess, given the guesses already made on this map. */
export function judge(id: number, prior: string[], guess: string, data: GoalMapData): GuessResult | GuessError {
  const m = data.maps[id]
  if (!m) return { error: 'no-map' }
  if (finished(m.club, prior)) return { error: 'finished' }
  if (!data.seasons[m.season].includes(guess)) return { error: 'not-a-club' }
  if (prior.includes(guess)) return { error: 'repeat' }
  if (guess === m.club) return { status: 'right', points: prior.length === 0 ? 3 : 1, reveal: revealFor(id, data) }
  if (prior.length === 0) return { status: 'wrong', clue: clueFor(id, data) }
  return { status: 'out', points: 0, reveal: revealFor(id, data) }
}

export function mapPoints(id: number, guesses: string[], data: GoalMapData): 0 | 1 | 3 {
  const club = data.maps[id]?.club
  if (guesses[0] === club) return 3
  if (guesses[1] === club) return 1
  return 0
}

export const dayPoints = (ids: number[], guesses: string[][], data: GoalMapData): number =>
  ids.reduce((sum, id, i) => sum + mapPoints(id, guesses[i] ?? [], data), 0)
