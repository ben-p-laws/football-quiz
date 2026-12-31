import { serverDb } from '@/lib/supabase-server'
import { weekStartIso } from '@/lib/londonWeek'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// Perfect 10's boards and score saves. The page used to reach Supabase from the browser; it goes
// through here so no database key is sent to browsers. Rows come back raw: the page picks each name's best.
export async function GET() {
  const db = serverDb()
  const [all, week] = await Promise.all([
    db.from('perfect10_scores').select('display_name, score').order('score', { ascending: false }).limit(1000),
    db.from('perfect10_scores').select('display_name, score, created_at').gte('created_at', weekStartIso()).order('score', { ascending: false }).limit(1000),
  ])
  if (all.error) {
    console.error(all.error)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
  return NextResponse.json(
    { all: all.data ?? [], weekly: week.error ? null : week.data ?? [] },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(req: Request) {
  try {
    const { display_name, score, assignments } = await req.json()
    const name = typeof display_name === 'string' ? display_name.trim() : ''
    if (!name || name.length > 20) return NextResponse.json({ error: 'Bad name' }, { status: 400 })
    if (!Number.isInteger(score) || score < 0 || score > 1000) return NextResponse.json({ error: 'Bad score' }, { status: 400 })
    if (!Array.isArray(assignments) || assignments.length > 10) return NextResponse.json({ error: 'Bad board' }, { status: 400 })
    const { error } = await serverDb().from('perfect10_scores').insert({ display_name: name, score, assignments })
    if (error) throw error
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
