import { NextResponse } from 'next/server'
import { dailyMapIds, isToday, londonToday, practiceAllowed } from '@/lib/goal-map/deal'
import { judge } from '@/lib/goal-map/play'
import { dailyGuess } from '@/lib/goal-map/daily-store'
import { DATA, DEVICE, supabaseStore } from '@/lib/goal-map/server'

export const dynamic = 'force-dynamic'

// Goal Map guesses (spec 2026-12-31).
// { mode: 'daily', device, date, slot, club } → saved before the result comes back; refused after midnight
// { mode: 'practice', id, prior, club }  → judged only, nothing saved
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body.club !== 'string') return NextResponse.json({ error: 'Bad guess' }, { status: 400 })
  if (body.mode === 'practice') {
    const prior = Array.isArray(body.prior) ? body.prior.filter((p: unknown) => typeof p === 'string').slice(0, 2) : []
    if (!Number.isInteger(body.id) || !practiceAllowed(body.id, londonToday(), DATA)) return NextResponse.json({ error: 'Bad map' }, { status: 400 })
    const r = judge(body.id, prior, body.club, DATA)
    return NextResponse.json(r, { status: 'error' in r ? 400 : 200 })
  }
  if (body.mode === 'daily') {
    if (typeof body.device !== 'string' || !DEVICE.test(body.device) || !Number.isInteger(body.slot)) return NextResponse.json({ error: 'Bad guess' }, { status: 400 })
    const date = londonToday()
    if (!isToday(body.date, date)) return NextResponse.json({ error: 'new-day' }, { status: 409 })
    try {
      const r = await dailyGuess(supabaseStore, date, body.device, body.slot, body.club, DATA, dailyMapIds(date, DATA))
      return NextResponse.json(r, { status: 'error' in r ? 400 : 200 })
    } catch {
      return NextResponse.json({ error: 'Save failed' }, { status: 500 })
    }
  }
  return NextResponse.json({ error: 'Bad mode' }, { status: 400 })
}
