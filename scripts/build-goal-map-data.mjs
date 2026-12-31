// Builds lib/goal-map/data.json from Supabase player_seasons (read only) and data/goal-map-splits.json.
// Run by hand: node scripts/build-goal-map-data.mjs   (spec docs/superpowers/specs/2026-12-31-goal-map-design.md)
import { readFileSync, writeFileSync } from 'node:fs'

const env = Object.fromEntries(readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')
  .filter(l => l.includes('=') && !l.startsWith('#')).map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')] }))
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const FIRST = 2005, LAST = 2025, MIN_COUNTRIES = 6
const STATS = { goals: 'goals', apps: 'games', assists: 'assists', yellows: 'cards_yellow' }
const NAT_NORM = { RSA: 'ZAF', TOG: 'TGO' } // as lib/world-map.ts normNat
const fmtNat = raw => { const p = raw.trim().split(/\s+/); for (let i = p.length - 1; i >= 0; i--) if (/^[A-Z]{2,4}$/.test(p[i])) return p[i]; return raw }
const nat = raw => { const n = fmtNat(raw); return NAT_NORM[n] ?? n }

const seasons = []
for (let y = FIRST; y <= LAST; y++) seasons.push(`${y}-${y + 1}`)
const rows = []
for (const s of seasons) {
  for (let from = 0; ; from += 1000) {
    const q = `${URL_}/rest/v1/player_seasons?select=name_display,year_id,teams_played_for,nationality,games,goals,assists,cards_yellow&year_id=eq.${s}&order=name_display&offset=${from}&limit=1000`
    const res = await fetch(q, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })
    if (!res.ok) throw new Error(`${s}: ${res.status}`)
    const page = await res.json()
    rows.push(...page)
    if (page.length < 1000) break
  }
}

const splits = JSON.parse(readFileSync(new URL('../data/goal-map-splits.json', import.meta.url), 'utf8'))
const splitNames = new Set(splits.players.map(p => p.name))
const combined = rows.filter(r => r.teams_played_for === '2 Teams')
for (const r of combined) if (r.year_id !== splits.season || !splitNames.has(r.name_display)) throw new Error(`No split for ${r.name_display} ${r.year_id}`)
const used = [
  ...rows.filter(r => r.teams_played_for !== '2 Teams'),
  ...splits.players.map(p => ({ name_display: p.name, year_id: splits.season, teams_played_for: p.club, nationality: p.nationality, games: p.games, goals: p.goals, assists: p.assists, cards_yellow: p.cards_yellow })),
].filter(r => r.teams_played_for && (r.games ?? 0) > 0 && r.nationality)

const clubs = {}, cells = {}
for (const r of used) {
  ;(clubs[r.year_id] ??= new Set()).add(r.teams_played_for)
  for (const [stat, col] of Object.entries(STATS)) {
    const v = r[col] ?? 0
    if (!v) continue
    const key = `${r.year_id}|${r.teams_played_for}|${stat}`, n = nat(r.nationality)
    const c = ((cells[key] ??= {})[n] ??= { total: 0, players: 0, top: [] })
    c.total += v; c.players += 1; c.top.push({ name: r.name_display, value: v })
  }
}
const maps = []
for (const key of Object.keys(cells).sort()) {
  const countries = cells[key]
  if (Object.keys(countries).length < MIN_COUNTRIES) continue
  const [season, club, stat] = key.split('|')
  const sorted = {}
  for (const n of Object.keys(countries).sort()) {
    const c = countries[n]
    sorted[n] = { total: c.total, players: c.players, top: c.top.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).slice(0, 3) }
  }
  maps.push({ season, club, stat, countries: sorted })
}
const out = { seasons: Object.fromEntries(Object.keys(clubs).sort().map(s => [s, [...clubs[s]].sort()])), maps }
writeFileSync(new URL('../lib/goal-map/data.json', import.meta.url), JSON.stringify(out))
const per = {}; for (const m of maps) per[m.stat] = (per[m.stat] ?? 0) + 1
console.log(`${rows.length} rows read, ${combined.length} combined rows split, ${maps.length} maps`, per)
