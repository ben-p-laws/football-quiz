import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { isNameAllowed, allowedRows } from '@/lib/name-filter'
import { validateHoles, tallyHoles, weekStartLondon, daysLeftInWeek, isRateLimited } from '@/lib/golf/weekly'

export const dynamic = 'force-dynamic'

function getClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

type WeeklyRow = {
  device_id: string; week_start: string; username: string
  points: number; holes: number; eagles: number; birdies: number; pars: number; updated_at: string
}

// GET ?deviceId=xxx → this week's top 10, your row, position and field size
export async function GET(req: Request) {
  const deviceId = new URL(req.url).searchParams.get('deviceId')
  const now = new Date()
  const weekStart = weekStartLondon(now)
  const db = getClient()

  const { data: topRows, error } = await db
    .from('golf_weekly')
    .select('username, points, holes')
    .eq('week_start', weekStart)
    .order('points', { ascending: false })
    .order('updated_at', { ascending: true })
    .limit(30)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { count: field } = await db
    .from('golf_weekly')
    .select('*', { count: 'exact', head: true })
    .eq('week_start', weekStart)

  let me: { points: number; holes: number; eagles: number; birdies: number; pars: number; position: number } | null = null
  if (deviceId) {
    const { data: row } = await db
      .from('golf_weekly')
      .select('points, holes, eagles, birdies, pars')
      .eq('week_start', weekStart)
      .eq('device_id', deviceId)
      .maybeSingle()
    if (row) {
      const { count: ahead } = await db
        .from('golf_weekly')
        .select('*', { count: 'exact', head: true })
        .eq('week_start', weekStart)
        .gt('points', row.points)
      me = { ...row, position: (ahead ?? 0) + 1 }
    }
  }

  return NextResponse.json({
    weekStart,
    daysLeft: daysLeftInWeek(now),
    top: allowedRows(topRows, 'username').slice(0, 10),
    me,
    field: field ?? 0,
  })
}

// POST { deviceId, username, holes:[{par,strokes}] } → adds this game's Stableford points to the week
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const deviceId = body?.deviceId, username = body?.username
  if (!deviceId || !username) return NextResponse.json({ error: 'missing' }, { status: 400 })
  if (!isNameAllowed(String(username))) return NextResponse.json({ error: 'name' }, { status: 400 })
  const holes = validateHoles(body?.holes)
  if (!holes) return NextResponse.json({ error: 'invalid' }, { status: 400 })

  const now = new Date()
  const weekStart = weekStartLondon(now)
  const db = getClient()

  const { data: row, error: readErr } = await db
    .from('golf_weekly')
    .select('*')
    .eq('device_id', String(deviceId))
    .eq('week_start', weekStart)
    .maybeSingle<WeeklyRow>()
  if (readErr) return NextResponse.json({ error: readErr.message }, { status: 500 })
  if (isRateLimited(row ? new Date(row.updated_at) : null, now, holes.length))
    return NextResponse.json({ error: 'rate' }, { status: 429 })

  // Read-modify-write: a rare lost update under concurrent posts from one device is acceptable (spec)
  const t = tallyHoles(holes)
  const next = {
    device_id: String(deviceId),
    week_start: weekStart,
    username: String(username),
    points: (row?.points ?? 0) + t.points,
    holes: (row?.holes ?? 0) + t.holes,
    eagles: (row?.eagles ?? 0) + t.eagles,
    birdies: (row?.birdies ?? 0) + t.birdies,
    pars: (row?.pars ?? 0) + t.pars,
    updated_at: now.toISOString(),
  }
  const { error } = await db.from('golf_weekly').upsert(next, { onConflict: 'device_id,week_start' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true, points: next.points })
}
