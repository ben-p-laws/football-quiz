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

async function fetchLeaderboard(holes: number) {
  const { data, error } = await getClient()
    .from('golf_leaderboard')
    .select('username,holes,strokes,vs_par,created_at')
    .eq('holes', holes)
    .order('vs_par', { ascending: true })
    .order('strokes', { ascending: true })
    .limit(500)
  if (error) throw new Error(error.message)
  const seen = new Set<string>()
  const deduped = allowedRows(data, 'username').filter(row => {
    if (seen.has(row.username)) return false
    seen.add(row.username)
    return true
  })
  return deduped.slice(0, 20)
}

// GET ?holes=9
export async function GET(req: Request) {
  const holes = Number(new URL(req.url).searchParams.get('holes') ?? 9)
  try {
    return NextResponse.json({ leaderboard: await fetchLeaderboard(holes) })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

// POST { username, holes, strokes, vs_par }
export async function POST(req: Request) {
  const { username, holes, strokes, vs_par } = await req.json()
  if (!username || !holes) return NextResponse.json({ error: 'Missing params' }, { status: 400 })
  if (!isNameAllowed(String(username))) return NextResponse.json({ error: 'name' }, { status: 400 })
  // Reject rounds whose numbers can't belong to that hole count (e.g. an 18-hole round filed as 3 holes).
  // Every hole is par 3 to 5 and takes at least one stroke.
  const par = strokes - vs_par
  if (![3, 6, 9, 18].includes(holes) || !Number.isInteger(strokes) || !Number.isInteger(vs_par)
      || strokes < holes || par < holes * 3 || par > holes * 5)
    return NextResponse.json({ error: 'Invalid round' }, { status: 400 })
  try {
    const { error } = await getClient().from('golf_leaderboard').insert({ username, holes, strokes, vs_par })
    if (error) throw new Error(error.message)
    return NextResponse.json({ leaderboard: await fetchLeaderboard(holes) })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
