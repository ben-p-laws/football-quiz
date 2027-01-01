// Which Daily Run steps this device has already played today. Each game keeps its own record:
// golf in localStorage under the UTC date, Goal Map and the three server dailies on the server.
import type { RunStepId } from './steps'
import { deviceId } from './device'

export const GOLF_KEYS: readonly [RunStepId, string][] = [
  ['pin', 'golf_daily_'], ['drive', 'golf_daily_drive_'], ['putt', 'golf_daily_putt_'], ['chip', 'golf_daily_chip_'],
]
const GOAL_MAP_DEVICE = 'goal_map_device_id'
const SERVER_DAILIES = ['club', 'p10', 'fpl'] as const
type ServerDaily = typeof SERVER_DAILIES[number]

/** Pure: golfKeys are today's golf storage keys that hold a result. */
export function doneFrom({ golfKeys, goalmapFinished, daily }: {
  golfKeys: readonly string[]; goalmapFinished: boolean; daily: Partial<Record<ServerDaily, boolean>>
}): Set<RunStepId> {
  const done = new Set<RunStepId>()
  const keys = new Set(golfKeys)
  const utc = new Date().toISOString().slice(0, 10)
  for (const [id, prefix] of GOLF_KEYS) if (keys.has(prefix + utc)) done.add(id)
  if (goalmapFinished) done.add('goalmap')
  for (const g of SERVER_DAILIES) if (daily[g]) done.add(g)
  return done
}

async function finished(url: string, pick: (j: unknown) => unknown): Promise<boolean> {
  try {
    const r = await fetch(url)
    if (!r.ok) return false
    return pick(await r.json()) === true
  } catch { return false }
}

// The home row and the popout both ask on load: share one answer for a few seconds instead of asking twice
let recent: { at: number; p: Promise<Set<RunStepId>> } | null = null

/** Steps played today on this device. A failed request counts that step as not done. */
export function stepsDoneToday(): Promise<Set<RunStepId>> {
  if (!recent || Date.now() - recent.at > 4000) recent = { at: Date.now(), p: fetchDone() }
  return recent.p.then(d => new Set(d))   // a copy each time: callers add to it
}

async function fetchDone(): Promise<Set<RunStepId>> {
  const utc = new Date().toISOString().slice(0, 10)
  const golfKeys = GOLF_KEYS.map(([, p]) => p + utc).filter(k => localStorage.getItem(k) != null)
  const gm = localStorage.getItem(GOAL_MAP_DEVICE)
  const dev = deviceId()
  const [goalmapFinished, club, p10, fpl] = await Promise.all([
    gm ? finished(`/api/goal-map?mode=daily&device=${encodeURIComponent(gm)}`, j => (j as { state?: { finished?: boolean } }).state?.finished) : Promise.resolve(false),
    ...SERVER_DAILIES.map(g => finished(`/api/daily/${g}?device=${dev}`, j => (j as { finished?: boolean }).finished)),
  ])
  return doneFrom({ golfKeys, goalmapFinished, daily: { club, p10, fpl } })
}
