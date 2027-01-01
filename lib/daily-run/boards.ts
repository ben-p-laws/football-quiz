// Today's leaderboard for each Daily 8 game, in one shape, for the popout's Board view.
// Each game has its own board endpoint and score format; rows come back best first.
import type { RunStepId } from './steps'
import { deviceId } from './device'

export type BoardRow = { name: string; value: string; me: boolean }

type Raw = Record<string, unknown>
const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0)

/** Pure: one game's raw rows → display rows. `myName` marks your row where the board has no device flag. */
export function toRows(id: RunStepId, raw: Raw[], myName: string | null): BoardRow[] {
  const mine = myName?.trim().toLowerCase() || null
  const byName = (r: Raw) => !!mine && String(r.player_name ?? '').trim().toLowerCase() === mine
  return raw.slice(0, 10).map(r => {
    const name = String(r.player_name ?? '')
    switch (id) {
      case 'pin': return { name, value: r.is_oob ? 'OOB' : `${num(r.distance_from_pin)} yds`, me: byName(r) }
      case 'drive': return { name, value: `${num(r.distance)} yds`, me: byName(r) }
      case 'putt': return { name, value: `${num(r.made)}/10 · ${num(r.points)} pts`, me: byName(r) }
      case 'chip': return { name, value: `${num(r.made)}/10`, me: byName(r) }
      case 'goalmap': return { name, value: `${num(r.points)} pts`, me: byName(r) }
      case 'fpl': return { name, value: `${num(r.score)} pts`, me: r.me === true }
      default: return { name, value: String(num(r.score)), me: r.me === true }   // club (lower wins), p10
    }
  })
}

const NAME_KEY: Partial<Record<RunStepId, string>> = {
  pin: 'golf_username', drive: 'golf_username', putt: 'golf_username', chip: 'golf_username', goalmap: 'topbins_goal_map_username',
}

/** Fetch and shape today's board. Golf boards are keyed by the UTC date, like the golf game itself. */
export async function fetchBoard(id: RunStepId): Promise<BoardRow[]> {
  const utc = new Date().toISOString().slice(0, 10)
  const url = {
    pin: `/api/golf-daily?date=${utc}`, drive: `/api/golf-daily-drive?date=${utc}`,
    putt: `/api/golf-daily-putt?date=${utc}`, chip: `/api/golf-daily-chip?date=${utc}`,
    goalmap: '/api/goal-map?mode=board',
    club: `/api/daily/club?board=1&device=${deviceId()}`, p10: `/api/daily/p10?board=1&device=${deviceId()}`,
    fpl: `/api/daily/fpl?board=1&device=${deviceId()}`,
  }[id]
  const r = await fetch(url)
  if (!r.ok) throw new Error(`board ${r.status}`)
  const j = await r.json() as { leaderboard?: Raw[]; board?: Raw[] }
  const key = NAME_KEY[id]
  return toRows(id, j.leaderboard ?? j.board ?? [], key ? localStorage.getItem(key) : null)
}
