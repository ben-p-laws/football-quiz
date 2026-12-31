import { serverDb } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// PL Grid's daily boards and score saves (moved off the browser so no database key is sent to it)
const DATE = /^\d{4}-\d{2}-\d{2}$/
const SEL = 'player_name, score, correct, rarity_score, popularity_score'
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get('date') ?? ''
  if (!DATE.test(date)) return NextResponse.json({ error: 'Bad date' }, { status: 400 })
  const q = () => serverDb().from('pl_grid_leaderboard').select(SEL).eq('puzzle_date', date)
  const [r, p, c] = await Promise.all([
    q().not('rarity_score', 'is', null).order('rarity_score', { ascending: true }).limit(20),
    q().not('popularity_score', 'is', null).order('popularity_score', { ascending: true }).limit(20),
    q().order('score', { ascending: true }).limit(20),
  ])
  return NextResponse.json(
    { rarity: r.data ?? [], popularity: p.data ?? [], combined: c.data ?? [] },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(req: Request) {
  try {
    const { puzzle_date, player_name, score, rarity_score, popularity_score, correct } = await req.json()
    const name = typeof player_name === 'string' ? player_name.trim() : ''
    if (!name || name.length > 20) return NextResponse.json({ error: 'Bad name' }, { status: 400 })
    if (typeof puzzle_date !== 'string' || !DATE.test(puzzle_date)) return NextResponse.json({ error: 'Bad date' }, { status: 400 })
    if (!num(score) || !Number.isInteger(correct) || correct < 0 || correct > 9
      || (rarity_score !== null && !num(rarity_score)) || (popularity_score !== null && !num(popularity_score))) {
      return NextResponse.json({ error: 'Bad score' }, { status: 400 })
    }
    const { error } = await serverDb().from('pl_grid_leaderboard')
      .insert({ puzzle_date, player_name: name, score, rarity_score, popularity_score, correct })
    if (error) throw error
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
