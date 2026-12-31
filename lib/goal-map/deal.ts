// Goal Map dealing (spec 2026-12-31): the same 5 maps for everyone on a London date, and practice maps
import { mulberry32, dateToSeed } from '@/lib/geo/halfway'
import { londonDate } from '@/lib/golf/weekly'
import type { GoalMapData } from './types'

const SALT = 0x6f4d4150 // keeps Goal Map's daily sequence apart from other dailies seeded by date

export const londonToday = (now: Date = new Date()): string => londonDate(now)

/** Today's 5 map indexes: 5 different clubs, at least 3 different stats. */
export function dailyMapIds(date: string, data: GoalMapData): number[] {
  const rand = mulberry32(dateToSeed(date) ^ SALT)
  const n = data.maps.length
  for (;;) {
    const ids: number[] = [], clubs = new Set<string>()
    for (let tries = 0; ids.length < 5 && tries < 500; tries++) {
      const id = Math.floor(rand() * n), m = data.maps[id]
      if (clubs.has(m.club)) continue
      clubs.add(m.club); ids.push(id)
    }
    if (ids.length === 5 && new Set(ids.map(id => data.maps[id].stat)).size >= 3) return ids
  }
}

/** A random practice map, avoiding the ones just played. */
export function practiceMapId(data: GoalMapData, rand: () => number = Math.random, exclude: number[] = []): number {
  const skip = new Set(exclude)
  for (let i = 0; i < 1000; i++) {
    const id = Math.floor(rand() * data.maps.length)
    if (!skip.has(id)) return id
  }
  return data.maps.findIndex((_, i) => !skip.has(i))
}

/** Practice never judges or deals today's daily maps, so it can't be used to look up today's answers. */
export const practiceAllowed = (id: number, today: string, data: GoalMapData): boolean => !dailyMapIds(today, data).includes(id)

/** A daily guess counts only on the London date its maps were dealt (a guess just after midnight is refused). */
export const isToday = (sent: unknown, today: string): boolean => sent === today

/** A finished day can be named on that date or, just after midnight, the day after. */
export function nameDateOk(sent: unknown, today: string): boolean {
  if (typeof sent !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(sent)) return false
  const y = new Date(`${today}T12:00:00Z`); y.setUTCDate(y.getUTCDate() - 1)
  return sent === today || sent === y.toISOString().slice(0, 10)
}
