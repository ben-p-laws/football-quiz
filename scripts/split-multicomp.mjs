#!/usr/bin/env node
/**
 * Split "2 Comps" / "3 Comps" rows in top_5_leagues_player_seasons into one row per league.
 *
 * Those rows are players who moved between Big-5 leagues mid-season; the euro golf route skips them,
 * so those games/goals counted for no league. FBref's Big-5 season page lists each player once per
 * squad + competition, which gives the real split.
 *
 * Input: FBref pages saved from a browser (Cmd+S, "Webpage, HTML Only"), e.g.
 *   https://fbref.com/en/comps/Big5/2025-2026/stats/players/2025-2026-Big-5-European-Leagues-Stats
 * The season is read from the file name ("2025-2026 Big 5 European Leagues Stats ...html").
 *
 * Usage:
 *   node scripts/split-multicomp.mjs <file-or-folder>...          # dry run: report + preview JSON, touches nothing
 *   node scripts/split-multicomp.mjs <file-or-folder>... --write  # insert per-league rows, delete the combined rows
 *
 * Premier League parts are not inserted: PL stats come from player_seasons.
 * A combined row is only replaced when the page rows add up to its games and goals exactly.
 * The page has no clean sheets, so a keeper's split rows have gk_clean_sheets = null (reported).
 *
 * Needs SUPABASE_URL and SUPABASE_SERVICE_KEY in .env
 */

import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { basename, join } from 'path'

dotenv.config({ path: '.env', quiet: true })
const WRITE = process.argv.includes('--write')
const TABLE = 'top_5_leagues_player_seasons'
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

const inputs = process.argv.slice(2).filter(a => !a.startsWith('--'))
if (!inputs.length) { console.error('Give one or more saved FBref Big-5 pages or a folder of them.'); process.exit(1) }
const files = inputs.flatMap(p => statSync(p).isDirectory()
  ? readdirSync(p).filter(f => /Big 5 European Leagues Stats.*\.html?$/i.test(f)).map(f => join(p, f))
  : [p])

const decode = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
const surname = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/).pop()
const num = s => { const n = Number(String(s ?? '').replace(/,/g, '')); return Number.isFinite(n) && s !== '' ? n : null }

function parsePage(html) {
  // The table may sit inside an HTML comment on some saves; search the raw text either way.
  const start = html.indexOf('id="stats_standard"')
  if (start < 0) throw new Error('no stats_standard table')
  const table = html.slice(start, html.indexOf('</table>', start))
  const rows = []
  for (const [, tr] of table.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)) {
    const c = {}
    for (const [, k, v] of tr.matchAll(/data-stat="([^"]+)"[^>]*>(.*?)<\/t[dh]>/gs)) c[k] = decode(v.replace(/<[^>]+>/g, '').trim())
    if (!c.player || c.player === 'Player' || !c.comp_level) continue
    rows.push(c)
  }
  return rows
}

async function fetchMulti(season) {
  const { data, error } = await db.from(TABLE).select('*').eq('year_id', season).like('comp_name_abbr', '%Comps%')
  if (error) throw error
  return data
}

const { data: maxRow, error: maxErr } = await db.from(TABLE).select('id').order('id', { ascending: false }).limit(1)
if (maxErr) throw maxErr
let nextId = (maxRow[0]?.id ?? 0) + 1

const report = { seasons: [], inserts: [], deletes: [], mismatches: [], notFound: [], renamed: [], keepers: [] }

for (const file of files) {
  const season = basename(file).match(/(\d{4}-\d{4})/)?.[1]
  if (!season) { console.warn(`skip ${file}: no season in file name`); continue }
  const page = parsePage(readFileSync(file, 'utf8'))
  const multi = await fetchMulti(season)
  const byName = new Map()
  for (const r of page) (byName.get(r.player) ?? byName.set(r.player, []).get(r.player)).push(r)

  let split = 0
  for (const m of multi) {
    const nat = String(m.nationality ?? '').trim().split(/\s+/).pop()
    const natOk = r => !nat || r.nationality.split(/\s+/).pop() === nat
    let parts = (byName.get(m.name_display) ?? []).filter(natOk)
    let sum = k => parts.reduce((s, r) => s + (num(r[k]) ?? 0), 0)
    if (!parts.length && m.games === 0) continue // played no league games: nothing to split, row adds nothing
    if (!parts.length) {
      // FBref sometimes re-spells a name (Yeremi -> Yéremy): same nationality + surname, totals must match exactly
      const sur = surname(m.name_display)
      const cands = [...byName.entries()].filter(([n, rs]) => surname(n) === sur && rs.some(natOk))
      const hit = cands.map(([, rs]) => rs.filter(natOk))
        .filter(rs => rs.reduce((s, r) => s + num(r.games), 0) === m.games && rs.reduce((s, r) => s + num(r.goals), 0) === m.goals)
      if (hit.length === 1) { parts = hit[0]; report.renamed.push(`${season} ${m.name_display} = ${parts[0].player}`) }
    }
    if (!parts.length) { report.notFound.push(`${season} ${m.name_display}`); continue }
    if (sum('games') !== m.games || sum('goals') !== m.goals) {
      report.mismatches.push(`${season} ${m.name_display}: db ${m.games}g/${m.goals}gl, page ${sum('games')}g/${sum('goals')}gl (${parts.map(p => p.team).join(', ')})`)
      continue
    }
    for (const r of parts) {
      if (r.comp_level.startsWith('eng ')) continue
      const games = num(r.games), starts = num(r.games_starts)
      report.inserts.push({
        id: nextId++,
        name_display: m.name_display,
        year_id: season,
        teams_played_for: r.team,
        comp_name_abbr: r.comp_level,
        age: num(String(r.age).split('-')[0]) ?? m.age,
        nationality: m.nationality,
        pos: r.position || m.pos,
        games, games_starts: starts,
        games_subs: games != null && starts != null ? games - starts : null,
        minutes: num(r.minutes), minutes_90s: num(r.minutes_90s),
        goals: num(r.goals), assists: num(r.assists), goals_assists: num(r.goals_assists),
        goals_pens: num(r.goals_pens), pens_made: num(r.pens_made), pens_att: num(r.pens_att),
        pens_missed: num(r.pens_att) != null && num(r.pens_made) != null ? num(r.pens_att) - num(r.pens_made) : null,
        cards_yellow: num(r.cards_yellow), cards_red: num(r.cards_red),
      })
    }
    if (m.gk_clean_sheets > 0) report.keepers.push(`${season} ${m.name_display} (${m.gk_clean_sheets} CS total)`)
    report.deletes.push({ id: m.id, name_display: m.name_display, year_id: season, comp_name_abbr: m.comp_name_abbr })
    split++
  }
  report.seasons.push(`${season}: ${split}/${multi.length} combined rows split (${page.length} page rows)`)
}

const preview = join(tmpdir(), 'split-multicomp-preview.json')
writeFileSync(preview, JSON.stringify(report, null, 2))
console.log(report.seasons.join('\n'))
console.log(`\n${report.inserts.length} rows to insert, ${report.deletes.length} combined rows to delete`)
for (const k of ['mismatches', 'notFound', 'renamed', 'keepers']) if (report[k].length) console.log(`\n${k} (${report[k].length}):\n  ` + report[k].join('\n  '))
console.log(`\npreview: ${preview}`)

if (WRITE && report.deletes.length) {
  for (let i = 0; i < report.inserts.length; i += 500) {
    const { error } = await db.from(TABLE).insert(report.inserts.slice(i, i + 500))
    if (error) throw error
  }
  for (const d of report.deletes) {
    const { error } = await db.from(TABLE).delete()
      .eq('id', d.id).eq('name_display', d.name_display).eq('year_id', d.year_id).eq('comp_name_abbr', d.comp_name_abbr)
    if (error) throw error
  }
  console.log('written.')
} else if (!WRITE) console.log('dry run: nothing written. Re-run with --write to apply.')
