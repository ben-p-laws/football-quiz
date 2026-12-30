import { createClient } from '@supabase/supabase-js'
import { weekStartLondon } from '@/lib/golf/weekly'
import { NextResponse } from 'next/server'
import { CLUBS } from '@/lib/minimise-clubs'
import { rankClubs, scoreBoard } from '@/lib/minimise-rank'

export const dynamic = 'force-dynamic'

// The clubs game shares minimise_scores with the old players game. Clubs rows carry a club id in each slot;
// player-era rows (and the social-video route's empty slots) don't, so they stay stored but off these boards.
const RANKS = rankClubs(CLUBS)
const CLUB_ROWS = 'player_slots->0->>id'

function getClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

type ScoreRow = { username: string; score: number; created_at: string }

// Each player's best score, lowest first, top 20
function bestPerUser(rows: ScoreRow[]) {
  const best: Record<string, ScoreRow> = {}
  for (const r of rows) if (!best[r.username] || r.score < best[r.username].score) best[r.username] = r
  return Object.values(best).sort((a, b) => a.score - b.score).slice(0, 20)
}

// 'YYYY-MM-DD' (a London date) → the UTC instant of its London midnight (handles BST)
function londonMidnightUtc(day: string) {
  const guess = Date.parse(day + 'T00:00:00Z')
  const londonHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(guess))
  return new Date(guess - londonHour * 3600e3).toISOString()
}

export async function GET() {
  try {
    // Same week as Football Golf's weekly board: Monday 00:00 London time
    const weekStart = weekStartLondon(new Date())
    const weekFrom = londonMidnightUtc(weekStart)
    const [{ data: allData }, { data: weekData }] = await Promise.all([
      getClient().from('minimise_scores').select('username, score, created_at')
        .not(CLUB_ROWS, 'is', null).order('score', { ascending: true }).limit(100),
      getClient().from('minimise_scores').select('username, score, created_at')
        .not(CLUB_ROWS, 'is', null).gte('created_at', weekFrom).order('score', { ascending: true }).limit(100),
    ])
    return NextResponse.json(
      { leaderboard: bestPerUser(allData || []), weekly: bestPerUser(weekData || []), weekStart },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { username, score, player_slots } = await req.json()
    const name = typeof username === 'string' ? username.trim() : ''
    if (!name || name.length > 20) return NextResponse.json({ error: 'Bad name' }, { status: 400 })
    // The score is what the 8 clubs really earn, not what the client says
    const real = scoreBoard(player_slots, RANKS)
    if (real === null || real !== score) return NextResponse.json({ error: 'Bad board' }, { status: 400 })
    const slots = (player_slots as { category: string; id: string }[]).map(({ category, id }) => ({ category, id, rank: RANKS[id][category as keyof typeof RANKS[string]] }))
    const { error } = await getClient().from('minimise_scores').insert({ username: name, score: real, player_slots: slots })
    if (error) throw error
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
