import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { isNameAllowed, allowedRows } from '@/lib/name-filter'
import { boardIndex, londonDate } from '@/lib/golf/weekly'

export const dynamic = 'force-dynamic'

function getClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

type Row = { device_id: string; username: string; handicap_index: number; tier: string; total_rounds: number; rounds?: unknown; streak: number | null; updated_at: string }

// Every row with its index decayed to today, best first. Decay is worked out in the player's
// browser, so a player who stops visiting would otherwise keep their last index for ever.
async function decayedBoard(db: ReturnType<typeof getClient>, withRounds = false) {
  const { data } = await db
    .from('golf_handicap')
    .select('device_id, username, handicap_index, tier, total_rounds, streak, updated_at' + (withRounds ? ', rounds' : ''))
    .limit(5000)
  const today = londonDate(new Date())
  return ((data ?? []) as unknown as Row[])
    .map(r => ({ ...r, handicap_index: boardIndex(r.handicap_index, r.updated_at, r.streak, today) }))
    .sort((a, b) => b.handicap_index - a.handicap_index)
}

// GET ?limit=50 → top players by handicap index
// GET ?deviceId=xxx → single player's entry
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const deviceId = searchParams.get('deviceId')
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '50'), 100)
  const db = getClient()
  const board = await decayedBoard(db, !!deviceId)

  if (deviceId) {
    const me = board.find(r => r.device_id === deviceId)
    if (!me) return NextResponse.json({ entry: null, rank: null })
    // Rank = players with a better (higher) index today + 1
    const rank = board.filter(r => r.handicap_index > me.handicap_index).length + 1
    const { username, handicap_index, tier, total_rounds, rounds } = me
    return NextResponse.json({ entry: { username, handicap_index, tier, total_rounds, rounds }, rank })
  }

  // ?me=deviceId marks the caller's own row (a flag only; device ids never leave the server)
  const meId = searchParams.get('me')
  const rows = board.map(({ device_id, username, handicap_index, tier, total_rounds }) => ({ username, handicap_index, tier, total_rounds, ...(meId && device_id === meId ? { you: true } : {}) }))
  return NextResponse.json({ leaderboard: allowedRows(rows, 'username').slice(0, limit) })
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
