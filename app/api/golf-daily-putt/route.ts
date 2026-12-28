import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { isNameAllowed, allowedRows } from '@/lib/name-filter'
import { validPuttEntry, sortPuttRows } from '@/lib/golf/putt'

export const dynamic = 'force-dynamic'

// Putting gauntlet (spec 2026-12-23). Targets and questions come from the date seed in the
// browser; this route keeps the board: most points (putt n is worth n), then least total distance.
// The points column was added after launch: until it exists, reads and writes go on without it.
function getClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
}
const DATE = /^\d{4}-\d{2}-\d{2}$/

type Entry = { player_name: string; made: number; points?: number | null; total_distance: number }
async function board(date: string) {
  const db = getClient()
  const withPoints = await db.from('golf_daily_putt_entries').select('player_name, made, points, total_distance').eq('date', date)
  const data: Entry[] | null = withPoints.error
    ? (await db.from('golf_daily_putt_entries').select('player_name, made, total_distance').eq('date', date)).data
    : withPoints.data
  return sortPuttRows(allowedRows(data, 'player_name') as Entry[])
}

// GET ?date=YYYY-MM-DD → { date, leaderboard }
export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get('date') ?? new Date().toISOString().slice(0, 10)
  if (!DATE.test(date)) return NextResponse.json({ error: 'Bad date' }, { status: 400 })
  return NextResponse.json({ date, leaderboard: await board(date) })
}

// POST { date, playerName, deviceId, made, points, totalDistance }
export async function POST(req: Request) {
  const { date, playerName, deviceId, made, points, totalDistance } = await req.json()
  if (!date || !playerName || !deviceId || !DATE.test(String(date))) return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  if (!isNameAllowed(String(playerName))) return NextResponse.json({ error: 'name' }, { status: 400 })
  if (!validPuttEntry(made, totalDistance, points)) return NextResponse.json({ error: 'Bad score' }, { status: 400 })

  const db = getClient()
  const { data: existing } = await db.from('golf_daily_putt_entries')
    .select('id').eq('date', date).eq('device_id', String(deviceId)).maybeSingle()
  if (existing) return NextResponse.json({ error: 'Already played today' }, { status: 409 })

  const row = { date, player_name: String(playerName), device_id: String(deviceId), made, total_distance: totalDistance }
  let { error } = await db.from('golf_daily_putt_entries').insert({ ...row, points })
  // No points column yet (Postgres 42703 / PostgREST PGRST204): save without it
  if (error && (error.code === '42703' || error.code === 'PGRST204')) ({ error } = await db.from('golf_daily_putt_entries').insert(row))
  if (error) return NextResponse.json({ error: error.message }, { status: error.code === '23505' ? 409 : 500 })
  return NextResponse.json({ leaderboard: await board(date) })
}
