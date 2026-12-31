// Goal Map server pieces shared by the API routes: the data file and the Supabase-backed daily store.
// Server only: imported by app/api/goal-map routes, never by client components (data.json holds the answers)
import { createClient } from '@supabase/supabase-js'
import raw from './data.json'
import type { GoalMapData } from './types'
import type { Row, Store } from './daily-store'

export const DATA = raw as unknown as GoalMapData

export function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
}

// The table is closed to the anon key: these security-definer functions are the only way in, so one
// device's row (and its guesses, which are answers) can be read only by whoever holds that device id.
export const supabaseStore: Store = {
  async get(date, device) {
    const { data, error } = await db().rpc('goal_map_get', { p_date: date, p_device: device })
    if (error) throw new Error(error.message)
    const row = Array.isArray(data) ? data[0] : data
    return (row as Row | null) ?? null
  },
  async put(row) {
    const { error } = await db().rpc('goal_map_put', { p_date: row.date, p_device: row.device_id, p_guesses: row.guesses, p_points: row.points, p_finished: row.finished })
    if (error) throw new Error(error.message)
  },
}

export const DEVICE = /^[a-z0-9]{8,40}$/
