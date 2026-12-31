// Daily Run play logic: pure functions over an entry. The route saves what these return.
import { ENGINES, type Card, type DailyGame, type Pick, type Stored } from './engines'

export type Entry = { game: DailyGame; date: string; device_id: string; player_name: string | null; picks: Stored; score: number | null; finished: boolean }
export type BoardRow = { player_name: string; score: number; device_id: string }
export interface Store {
  get(game: DailyGame, date: string, device: string): Promise<Entry | null>
  put(e: Entry): Promise<void>
  board(game: DailyGame, date: string, lowerIsBetter: boolean): Promise<BoardRow[]>
}
export type View = { picks: Stored; card: Card | null; index: number; total: number; finished: boolean; score: number | null }

export function view(e: Entry | null, game: DailyGame, date: string): View {
  const eng = ENGINES[game]
  const picks = e?.picks ?? []
  const finished = !!e?.finished || picks.length >= eng.total
  return {
    picks, total: eng.total, index: picks.length, finished,
    card: finished ? null : eng.card(date, picks.length),
    score: finished ? (e?.score ?? eng.score(date, picks)) : null,
  }
}

/** Apply the pick for card `index`. A replay or skip is 'stale' (the client resyncs); engine errors pass through. */
export function playPick(e: Entry | null, game: DailyGame, date: string, device: string, index: number, pick: Pick): Entry | { error: string } {
  const eng = ENGINES[game]
  const base: Entry = e ?? { game, date, device_id: device, player_name: null, picks: [], score: null, finished: false }
  if (base.finished) return { error: 'finished' }
  if (index !== base.picks.length) return { error: 'stale' }
  const next = eng.apply(date, base.picks, pick)
  if (!Array.isArray(next)) return next
  const finished = next.length >= eng.total
  return { ...base, picks: next, finished, score: finished ? eng.score(date, next) : null }
}
