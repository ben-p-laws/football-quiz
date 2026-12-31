import { serverDb } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// PL Grid's player search: up to 6 distinct names containing the query
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 40)
  if (q.length < 2) return NextResponse.json({ names: [] })
  const { data, error } = await serverDb().from('player_seasons').select('name_display').ilike('name_display', `%${q}%`).limit(50)
  if (error) {
    console.error(error)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
  const names = [...new Set((data ?? []).map((r: { name_display: string }) => r.name_display))].sort().slice(0, 6)
  return NextResponse.json({ names })
}
