// Client-side storage for the weekly board and streak (spec 2026-12-10-golf-leaderboards):
// the days a counted game was finished, and holes waiting to be posted (no name yet, rate-limited or offline).
// Storage is passed in so this runs under plain Node tests.
import type { HoleScore } from './weekly'

export type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void }

const PLAYED_KEY = 'golf_played_days'
const PENDING_KEY = 'golf_weekly_pending'
const CHUNK = 18

function readArr<T>(kv: KV, k: string): T[] {
  try { const v = JSON.parse(kv.getItem(k) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}

/** Records a played day (YYYY-MM-DD, London), once. */
export function markPlayed(kv: KV, day: string): void {
  const days = readArr<string>(kv, PLAYED_KEY)
  if (!days.includes(day)) kv.setItem(PLAYED_KEY, JSON.stringify([...days, day]))
}

export function playedDays(kv: KV): string[] {
  return readArr<string>(kv, PLAYED_KEY)
}

export function queueHoles(kv: KV, holes: HoleScore[]): void {
  kv.setItem(PENDING_KEY, JSON.stringify([...readArr<HoleScore>(kv, PENDING_KEY), ...holes]))
}

/**
 * Posts queued holes in chunks of 18. 200 or 400 removes the chunk (posted, or invalid and never
 * postable); 429, other errors or a network failure stop and keep the rest for the next flush.
 */
export async function flushPending(kv: KV, post: (holes: HoleScore[]) => Promise<number>, name: string): Promise<void> {
  if (!name.trim()) return
  let queue = readArr<HoleScore>(kv, PENDING_KEY)
  while (queue.length) {
    const chunk = queue.slice(0, CHUNK)
    let status = 0
    try { status = await post(chunk) } catch { return }
    if (status !== 200 && status !== 400) return
    queue = queue.slice(chunk.length)
    kv.setItem(PENDING_KEY, JSON.stringify(queue))
  }
}

const MARK_KEY = 'golf_weekly_recorded'

/** How many holes of this match were already recorded (survives a reload; one match is kept). */
export function recordedMark(kv: KV, key: string): number {
  try { const m = JSON.parse(kv.getItem(MARK_KEY) ?? 'null'); return m && m.key === key && typeof m.through === 'number' ? m.through : 0 } catch { return 0 }
}

export function setRecordedMark(kv: KV, key: string, through: number): void {
  kv.setItem(MARK_KEY, JSON.stringify({ key, through }))
}
