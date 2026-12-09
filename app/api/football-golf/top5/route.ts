import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { fmtNat } from '@/lib/golf-names'
import { TOP5_LEAGUES, type Top5Data } from '@/lib/golf-top5'

export const dynamic = 'force-dynamic'

// Season rows for the Top 5 Leagues golf mode: PL from player_seasons, the other four from
// top_5_leagues_player_seasons. The client works out every question from these rows, so the
// response is compact: per player a flat list of 8 numbers per season row (see Top5Data).

const TEAM_NORM: Record<string, string> = {
  'Manchester Utd': 'Manchester United',
  'QPR':            'Queens Park Rangers',
  'Sheffield Weds': 'Sheffield Wednesday',
  'Brighton':       'Brighton & Hove Albion',
  'West Brom':      'West Bromwich Albion',
  'Milan':          'AC Milan',
  'Inter':          'Inter Milan',
  'Dortmund':       'Borussia Dortmund',
  'Leverkusen':     'Bayer Leverkusen',
  'Gladbach':       'Borussia Mönchengladbach',
}
const normTeam = (t: string) => TEAM_NORM[t] ?? t

// FBref's competition names in top_5_leagues_player_seasons -> index into TOP5_LEAGUES
const COMP_INDEX: Record<string, number> = {
  'es La Liga': TOP5_LEAGUES.findIndex(l => l.id === 'laliga'),
  'it Serie A': TOP5_LEAGUES.findIndex(l => l.id === 'seriea'),
  'de Bundesliga': TOP5_LEAGUES.findIndex(l => l.id === 'bundesliga'),
  'fr Ligue 1': TOP5_LEAGUES.findIndex(l => l.id === 'ligue1'),
}
const PL_INDEX = TOP5_LEAGUES.findIndex(l => l.id === 'pl')

const COLS = 'name_display,year_id,games,goals,assists,gk_clean_sheets,cards_yellow,nationality,teams_played_for'

type DbRow = Record<string, unknown>

// Supabase serves at most 1000 rows a request. Reading ~100 pages one after another took ~48s on a
// cold server, so count first and read the pages in parallel (ordered by id so pages don't overlap).
const PAGE = 1000, CONCURRENCY = 16
async function fetchAll(table: string, columns: string, skipComp?: string): Promise<DbRow[]> {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  let head = db.from(table).select('id', { count: 'exact', head: true })
  if (skipComp) head = head.neq('comp_name_abbr', skipComp)
  const { count, error: countErr } = await head
  if (countErr) throw new Error(`${table} count failed: ${countErr.message}`)
  if (!count) throw new Error(`${table} returned no rows`)
  const pages: DbRow[][] = []
  let next = 0
  const worker = async () => {
    while (next * PAGE < count) {
      const p = next++
      let q = db.from(table).select(columns)
      if (skipComp) q = q.neq('comp_name_abbr', skipComp)
      const { data, error } = await q.order('id').range(p * PAGE, p * PAGE + PAGE - 1)
      if (error) throw new Error(`${table} read failed at offset ${p * PAGE}: ${error.message}`)
      pages[p] = data as unknown as DbRow[]
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  return pages.flat()
}

async function build(): Promise<Top5Data> {
  const [plRows, top5Rows] = await Promise.all([
    fetchAll('player_seasons', COLS),
    // PL rows in this table duplicate player_seasons, so don't fetch them
    fetchAll('top_5_leagues_player_seasons', COLS + ',comp_name_abbr', 'eng Premier League'),
  ])
  const names: string[] = [], clubs: string[] = [], rows: number[][] = []
  const nameIdx = new Map<string, number>(), clubIdx = new Map<string, number>()
  const natFreq: Record<string, number>[] = []

  const add = (r: DbRow, comp: number) => {
    const name = String(r.name_display ?? '').trim()
    const start = parseInt(String(r.year_id ?? '').slice(0, 4))
    if (!name || !start) return
    let i = nameIdx.get(name)
    if (i === undefined) { i = names.length; nameIdx.set(name, i); names.push(name); rows.push([]); natFreq.push({}) }
    if (r.nationality) { const n = fmtNat(String(r.nationality)); natFreq[i][n] = (natFreq[i][n] ?? 0) + 1 }
    // A row covering two clubs in the same league ("2 Teams") counts for the league, not for a club
    const teams = String(r.teams_played_for ?? '').split(',').map(t => t.trim()).filter(t => t && !/^\d+ Teams$/.test(t))
    let club = -1
    if (teams.length === 1) {
      const t = normTeam(teams[0])
      let c = clubIdx.get(t)
      if (c === undefined) { c = clubs.length; clubIdx.set(t, c); clubs.push(t) }
      club = c
    }
    rows[i].push(comp, start, club,
      Number(r.games) || 0, Number(r.goals) || 0, Number(r.assists) || 0,
      Number(r.cards_yellow) || 0, Number(r.gk_clean_sheets) || 0)
  }
  for (const r of plRows) add(r, PL_INDEX)
  for (const r of top5Rows) {
    const comp = COMP_INDEX[String(r.comp_name_abbr ?? '').trim()]
    if (comp !== undefined) add(r, comp)   // PL rows here duplicate player_seasons; "2 Comps" rows are gone
  }
  const nats = natFreq.map(f => Object.entries(f).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '')
  return { names, nats, clubs, rows }
}

// Kept in memory per server instance (the payload is too big for Next's 2 MB data cache). The data
// only changes when a season is reloaded, so browsers keep it an hour and the CDN a day.
const TTL = 6 * 3600 * 1000
let cached: { at: number; data: Promise<Top5Data> } | null = null
function getData(): Promise<Top5Data> {
  if (!cached || Date.now() - cached.at > TTL) {
    const data = build()
    cached = { at: Date.now(), data }
    data.catch(() => { cached = null })   // never keep a failed read
  }
  return cached.data
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  try {
    const data = await getData()
    const headers = { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' }
    if (searchParams.get('names') === '1') return NextResponse.json({ playerNames: [...data.names].sort() }, { headers })
    if (searchParams.get('data') === '1') return NextResponse.json(data, { headers })
    return NextResponse.json({ error: 'Unknown query' }, { status: 400 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[top5 route error]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
