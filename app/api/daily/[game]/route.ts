import { NextResponse } from 'next/server'
import { isNameAllowed, allowedRows } from '@/lib/name-filter'
import { londonToday } from '@/lib/goal-map/deal'
import { DAILY_GAMES, ENGINES, type DailyGame, type Pick } from '@/lib/daily/engines'
import { playPick, view } from '@/lib/daily/play'
import { supabaseStore } from '@/lib/daily/store'

export const dynamic = 'force-dynamic'

// Daily Run (plan 2026-12-31). The server deals one card at a time and saves each pick as it is made.
// GET  ?device=…            → { date, ...view }, plus { board, name } when finished
// GET  ?board=1[&device=…]  → { date, board }
// POST { device, date, index, pick } → { date, ...view }   (409 'stale' returns the current view)
// POST { device, date, name }        → saves the name on a finished entry
// Board rows are { player_name, score, me }: device ids are the attempt credential and never leave the server.
const DEVICE = /^[a-z0-9-]{8,64}$/i
type Ctx = { params: Promise<{ game: string }> }

async function boardFor(game: DailyGame, date: string, device: string) {
  const rows = await supabaseStore.board(game, date, ENGINES[game].lowerIsBetter)
  const shown = allowedRows(rows, 'player_name')
  return shown.map(r => ({ player_name: r.player_name, score: r.score, me: !!device && r.device_id === device }))
}

export async function GET(req: Request, { params }: Ctx) {
  const { game } = await params
  if (!(DAILY_GAMES as string[]).includes(game)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const g = game as DailyGame
  const q = new URL(req.url).searchParams
  const device = q.get('device') ?? ''
  const date = londonToday()
  try {
    if (q.get('board')) {
      if (device && !DEVICE.test(device)) return NextResponse.json({ error: 'Bad device' }, { status: 400 })
      return NextResponse.json({ date, board: await boardFor(g, date, device) })
    }
    if (!DEVICE.test(device)) return NextResponse.json({ error: 'Bad device' }, { status: 400 })
    const entry = await supabaseStore.get(g, date, device)
    const v = view(entry, g, date)
    if (!v.finished) return NextResponse.json({ date, ...v })
    return NextResponse.json({ date, ...v, name: entry?.player_name ?? null, board: await boardFor(g, date, device) })
  } catch {
    return NextResponse.json({ error: 'Daily store unavailable' }, { status: 500 })
  }
}

export async function POST(req: Request, { params }: Ctx) {
  const { game } = await params
  if (!(DAILY_GAMES as string[]).includes(game)) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const g = game as DailyGame
  const body = await req.json().catch(() => null)
  if (!body || typeof body.device !== 'string' || !DEVICE.test(body.device)) return NextResponse.json({ error: 'Bad device' }, { status: 400 })
  const date = londonToday()
  if (body.date !== date) return NextResponse.json({ error: 'new-day' }, { status: 409 })
  const device: string = body.device
  try {
    const entry = await supabaseStore.get(g, date, device)
    if (typeof body.name === 'string') {
      const name = body.name.trim()
      if (!entry?.finished) return NextResponse.json({ error: 'Not finished' }, { status: 400 })
      if (!name || name.length > 20 || !isNameAllowed(name)) return NextResponse.json({ error: 'name' }, { status: 400 })
      await supabaseStore.put({ ...entry, player_name: name })
      return NextResponse.json({ ok: true })
    }
    if (!Number.isInteger(body.index) || !body.pick || typeof body.pick !== 'object') return NextResponse.json({ error: 'Bad pick' }, { status: 400 })
    const r = playPick(entry, g, date, device, body.index, body.pick as Pick)
    if ('error' in r) {
      if (r.error === 'stale') return NextResponse.json({ error: 'stale', date, ...view(entry, g, date) }, { status: 409 })
      return NextResponse.json({ error: r.error }, { status: 400 })
    }
    await supabaseStore.put(r)
    return NextResponse.json({ date, ...view(r, g, date) })
  } catch {
    return NextResponse.json({ error: 'Save failed' }, { status: 500 })
  }
}
