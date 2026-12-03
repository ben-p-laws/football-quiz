import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { isNameAllowed, allowedRows } from '@/lib/name-filter'

export const dynamic = 'force-dynamic'

function getClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// GET ?limit=50 → top players by handicap index
// GET ?deviceId=xxx → single player's entry
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const deviceId = searchParams.get('deviceId')
  const clubCode = searchParams.get('clubCode')
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '50'), 100)
  const db = getClient()

  if (deviceId) {
    const { data: entry } = await db
      .from('golf_handicap')
      .select('username, handicap_index, tier, total_rounds, rounds')
      .eq('device_id', deviceId)
      .maybeSingle()
    if (!entry) return NextResponse.json({ entry: null, rank: null })
    // Rank = number of players with higher handicap_index (better) + 1
    const { count } = await db
      .from('golf_handicap')
      .select('*', { count: 'exact', head: true })
      .gt('handicap_index', entry.handicap_index)
    return NextResponse.json({ entry, rank: (count ?? 0) + 1 })
  }

  let clubDeviceIds: string[] | null = null
  if (clubCode) {
    const { data: club } = await db.from('golf_clubs').select('id').eq('code', clubCode).maybeSingle()
    if (club) {
      const { data: members } = await db.from('golf_club_members').select('device_id').eq('club_id', club.id)
      clubDeviceIds = (members ?? []).map((m: { device_id: string }) => m.device_id)
    }
  }

  let q = db
    .from('golf_handicap')
    .select('username, handicap_index, tier, total_rounds')
    .order('handicap_index', { ascending: false })
    .limit(limit + 20)
  if (clubDeviceIds !== null) q = q.in('device_id', clubDeviceIds)
  const { data } = await q

  return NextResponse.json({ leaderboard: allowedRows(data, 'username').slice(0, limit) })
}

// POST { deviceId, username, handicapIndex, tier, totalRounds, rounds? }
export async function POST(req: Request) {
  const { deviceId, username, handicapIndex, tier, totalRounds, rounds, streak } = await req.json()
  if (!deviceId || !username) return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  if (!isNameAllowed(String(username))) return NextResponse.json({ error: 'name' }, { status: 400 })

  const db = getClient()
  const payload: Record<string, unknown> = {
    device_id: deviceId,
    username,
    handicap_index: handicapIndex,
    tier,
    total_rounds: totalRounds,
    updated_at: new Date().toISOString(),
  }
  if (rounds !== undefined) payload.rounds = rounds
  if (streak !== undefined) payload.streak = streak

  const { error } = await db.from('golf_handicap').upsert(payload, { onConflict: 'device_id' })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
