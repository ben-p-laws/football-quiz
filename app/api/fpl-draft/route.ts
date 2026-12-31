import { serverDb } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// FPL Draft's leaderboard: one best score per device. Moved off the browser so no database key is sent to it.
const COLS = 'id, device_id, name, best_score, updated_at'

async function top(limit: number) {
  const { data, error } = await serverDb().from('fpl_draft_leaderboard').select(COLS).order('best_score', { ascending: false }).limit(limit)
  if (error) throw error
  return data ?? []
}

export async function GET(req: NextRequest) {
  try {
    const limit = req.nextUrl.searchParams.get('limit') === '50' ? 50 : 10
    return NextResponse.json({ rows: await top(limit) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}

// Saves a score, keeping the device's best: a lower score than the stored one changes nothing
export async function POST(req: Request) {
  try {
    const { device_id, name, score } = await req.json()
    const n = typeof name === 'string' ? name.trim() : ''
    if (typeof device_id !== 'string' || !device_id || device_id.length > 64) return NextResponse.json({ error: 'Bad device' }, { status: 400 })
    if (!n || n.length > 20) return NextResponse.json({ error: 'Bad name' }, { status: 400 })
    if (!Number.isInteger(score) || score < 0 || score > 100000) return NextResponse.json({ error: 'Bad score' }, { status: 400 })
    const db = serverDb()
    const { data: existing, error: readErr } = await db.from('fpl_draft_leaderboard').select('best_score').eq('device_id', device_id).maybeSingle()
    if (readErr) throw readErr
    if (!existing || score > existing.best_score) {
      const { error } = await db.from('fpl_draft_leaderboard')
        .upsert({ device_id, name: n, best_score: score, updated_at: new Date().toISOString() }, { onConflict: 'device_id' })
      if (error) throw error
    }
    return NextResponse.json({ rows: await top(10) })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
