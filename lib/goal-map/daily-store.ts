// Goal Map daily (spec 2026-12-31): each guess is saved before its answer goes back, so a reload resumes
// and a replay can't change the score. The store is the goal_map_daily_entries table in production.
import { dayPoints, judge, publicMap, type GuessResult, type MapPublic } from './play'
import type { GoalMapData } from './types'

export type Row = { date: string; device_id: string; player_name: string | null; guesses: string[][]; points: number; finished: boolean }
export type Store = { get(date: string, device: string): Promise<Row | null>; put(row: Row): Promise<void> }
export type DailyMap = { map: MapPublic; guesses: string[]; result?: GuessResult }
export type DailyState = { slot: number; maps: DailyMap[]; points: number; finished: boolean }

const emptyRow = (date: string, device: string): Row =>
  ({ date, device_id: device, player_name: null, guesses: [[], [], [], [], []], points: 0, finished: false })

// The result of the last guess on a map, replayed from its saved guesses
function lastResult(id: number, guesses: string[], data: GoalMapData): GuessResult | undefined {
  if (!guesses.length) return undefined
  const r = judge(id, guesses.slice(0, -1), guesses[guesses.length - 1], data)
  return 'status' in r ? r : undefined
}
const mapDone = (r?: GuessResult) => !!r && r.status !== 'wrong'

/** The next map to play: the first whose guesses haven't finished it (5 when the day is done). */
function nextSlot(ids: number[], guesses: string[][], data: GoalMapData): number {
  const i = ids.findIndex((id, k) => !mapDone(lastResult(id, guesses[k] ?? [], data)))
  return i === -1 ? ids.length : i
}

export function dailyState(row: Row | null, ids: number[], data: GoalMapData): DailyState {
  const guesses = row?.guesses ?? [[], [], [], [], []]
  const maps = ids.map((id, k) => {
    const g = guesses[k] ?? []
    const result = lastResult(id, g, data)
    return result ? { map: publicMap(id, data), guesses: g, result } : { map: publicMap(id, data), guesses: g }
  })
  const slot = nextSlot(ids, guesses, data)
  return { slot, maps, points: dayPoints(ids, guesses, data), finished: slot === ids.length }
}

export async function dailyGuess(store: Store, date: string, device: string, slot: number, club: string, data: GoalMapData, ids: number[]): Promise<GuessResult | { error: string }> {
  const row = (await store.get(date, device)) ?? emptyRow(date, device)
  if (row.finished) return { error: 'finished' }
  if (slot !== nextSlot(ids, row.guesses, data)) return { error: 'wrong-map' }
  const result = judge(ids[slot], row.guesses[slot] ?? [], club, data)
  if ('error' in result) return result
  const guesses = row.guesses.map((g, k) => (k === slot ? [...g, club] : g))
  const next: Row = { ...row, guesses, points: dayPoints(ids, guesses, data), finished: nextSlot(ids, guesses, data) === ids.length }
  await store.put(next)
  return result
}
