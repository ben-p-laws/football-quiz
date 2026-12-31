// Daily Run store: the daily_game_entries table, reached only through the server's secret key.
// Server only (serverDb is 'server-only'). The table is locked to the anon key, so no functions are needed.
import { serverDb } from '@/lib/supabase-server'
import type { Entry, Store } from './play'

const TABLE = 'daily_game_entries'

export const supabaseStore: Store = {
  async get(game, date, device) {
    const { data, error } = await serverDb().from(TABLE)
      .select('game,date,device_id,player_name,picks,score,finished')
      .eq('game', game).eq('date', date).eq('device_id', device).maybeSingle()
    if (error) throw new Error(error.message)
    return (data as Entry | null) ?? null
  },
  async put(e) {
    const { error } = await serverDb().from(TABLE).upsert({
      game: e.game, date: e.date, device_id: e.device_id, player_name: e.player_name,
      picks: e.picks, score: e.score, finished: e.finished, updated_at: new Date().toISOString(),
    }, { onConflict: 'game,date,device_id' })
    if (error) throw new Error(error.message)
  },
  async board(game, date, lowerIsBetter) {
    const { data, error } = await serverDb().from(TABLE)
      .select('player_name,score,device_id')
      .eq('game', game).eq('date', date).eq('finished', true).not('player_name', 'is', null).not('score', 'is', null)
      .order('score', { ascending: lowerIsBetter }).order('created_at', { ascending: true }).limit(20)
    if (error) throw new Error(error.message)
    return (data ?? []) as { player_name: string; score: number; device_id: string }[]
  },
}
