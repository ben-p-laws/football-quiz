import { NextResponse } from 'next/server'
import { isNameAllowed, allowedRows } from '@/lib/name-filter'
import { dailyMapIds, londonToday, nameDateOk, practiceMapId } from '@/lib/goal-map/deal'
import { publicMap } from '@/lib/goal-map/play'
import { dailyState } from '@/lib/goal-map/daily-store'
import { DATA, DEVICE, db, supabaseStore } from '@/lib/goal-map/server'

export const dynamic = 'force-dynamic'

// Goal Map (spec 2026-12-31). Maps go out as season, stat, shading and the season's 20 clubs: never the answer.
// GET ?mode=daily&device=…        → { date, state }   (today's 5, with any saved guesses: a reload resumes)
// GET ?mode=practice&exclude=1,2  → { map }
// GET ?mode=board[&date=…]        → { date, leaderboard }
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const mode = q.get('mode')
  if (mode === 'practice') {
    const exclude = (q.get('exclude') ?? '').split(',').map(Number).filter(n => Number.isInteger(n)).slice(0, 50)
    // never today's daily maps: practice must not show (or judge) today's answers
    const skip = [...exclude, ...dailyMapIds(londonToday(), DATA)]
    return NextResponse.json({ map: publicMap(practiceMapId(DATA, Math.random, skip), DATA) })
  }
  if (mode === 'daily') {
    const device = q.get('device') ?? ''
    if (!DEVICE.test(device)) return NextResponse.json({ error: 'Bad device' }, { status: 400 })
    const date = londonToday()
    let row = null
    try { row = await supabaseStore.get(date, device) } catch { /* table missing or offline: play on from a fresh state */ }
    return NextResponse.json({ date, state: dailyState(row, dailyMapIds(date, DATA), DATA) })
  }
  if (mode === 'board') {
    const date = q.get('date') ?? londonToday()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'Bad date' }, { status: 400 })
    const { data } = await db().rpc('goal_map_board', { p_date: date })
    const rows = allowedRows(data as { player_name: string; points: number }[] | null, 'player_name')
    return NextResponse.json({ date, leaderboard: rows.map(r => ({ player_name: r.player_name, points: r.points })) })
  }
  return NextResponse.json({ error: 'Bad mode' }, { status: 400 })
}

// POST { device, name, date } → puts the name on that day's finished daily, for the board.
// The date is the day the player played: just after midnight it may be yesterday.
export async function POST(req: Request) {
  const { device, name, date } = await req.json().catch(() => ({}))
  const username = typeof name === 'string' ? name.trim() : ''
  if (typeof device !== 'string' || !DEVICE.test(device)) return NextResponse.json({ error: 'Bad device' }, { status: 400 })
  if (!nameDateOk(date, londonToday())) return NextResponse.json({ error: 'Bad date' }, { status: 400 })
  if (!username || username.length > 20 || !isNameAllowed(username)) return NextResponse.json({ error: 'name' }, { status: 400 })
  const { data, error } = await db().rpc('goal_map_name', { p_date: date, p_device: device, p_name: username })
  if (error) return NextResponse.json({ error: 'Save failed' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Not finished' }, { status: 400 })
  return NextResponse.json({ ok: true })
}
