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
 * The page has no clean sheets: a keeper's split rows get them only when certain (total 0, or one non-PL club,
 * where it's the total minus their PL clean sheets); otherwise gk_clean_sheets = null (reported).
 * --write saves the deleted combined rows to a JSON backup in the input folder first.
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
// FBref names Ligue 1 by its pre-2002 name on old seasons; the table uses one name throughout
const COMP_NAME = { 'fr Division 1': 'fr Ligue 1' }
// FBref's short club names on this page -> the names the table already uses
const TEAM_NAME = { Frankfurt: 'Eintracht Frankfurt', 'Dep. La Coruña': 'Dep La Coruña', 'Paris SG': 'Paris Saint-Germain' }
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

const inputs = process.argv.slice(2).filter(a => !a.startsWith('--'))
if (!inputs.length) { console.error('Give one or more saved FBref Big-5 pages or a folder of them.'); process.exit(1) }
const files = inputs.flatMap(p => statSync(p).isDirectory()
  ? readdirSync(p).filter(f => /Big 5 European Leagues Stats.*\.html?$/i.test(f)).map(f => join(p, f))
  : [p])

const decode = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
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

const tokens = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s-]/g, '').split(/[\s-]+/).filter(Boolean)
const natOf = s => String(s ?? '').trim().split(/\s+/).pop()
// Same person under another spelling: one name's words all appear in the other (Baba Rahman / Abdul Rahman Baba),
// or the same surname (Yeremi Pino / Yéremy Pino).
const similarName = (a, b) => {
  const ta = tokens(a), tb = tokens(b)
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta]
  return short.every(t => long.includes(t)) || ta.at(-1) === tb.at(-1)
}
const total = (rs, k) => rs.reduce((s, r) => s + (num(r[k]) ?? 0), 0)

// Every set of rows whose games and goals add up to the combined row exactly.
function exactSubsets(rows, m) {
  const out = []
  for (let mask = 1; mask < 1 << rows.length; mask++) {
    const sub = rows.filter((_, i) => mask & (1 << i))
    if (total(sub, 'games') === m.games && total(sub, 'goals') === m.goals) out.push(sub)
  }
  return out
}

// Find the page rows that make up a combined DB row. Accept only one unambiguous exact match.
// Two players can share a name and nationality (Adriano, Diego, Naldo), so rows are narrowed by age
// and then by which combination of clubs adds up exactly.
function findParts(m, byName) {
  const nat = natOf(m.nationality)
  const natOk = r => !nat || natOf(r.nationality) === nat
  const ageOk = r => m.age == null || num(String(r.age).split('-')[0]) == null || Math.abs(num(String(r.age).split('-')[0]) - m.age) <= 1
  const pools = [
    [[m.name_display, byName.get(m.name_display) ?? []]].map(([n, rs]) => [n, rs.filter(natOk)]),
    [...byName].filter(([n]) => n !== m.name_display && similarName(n, m.name_display)).map(([n, rs]) => [n, rs.filter(natOk)]),
    [[m.name_display, byName.get(m.name_display) ?? []]],
    [...byName].filter(([n]) => n !== m.name_display && similarName(n, m.name_display)),
  ]
  for (const [i, pool] of pools.entries()) {
    const hits = []
    for (const [name, rs] of pool) {
      if (!rs.length || rs.length > 10) continue
      const aged = rs.filter(ageOk)
      for (const sub of exactSubsets(aged.length ? aged : rs, m)) hits.push({ name, sub })
    }
    if (hits.length === 1) {
      const { name, sub } = hits[0]
      const notes = []
      if (name !== m.name_display) notes.push(`matched as ${name}`)
      if (i >= 2) notes.push(`nationality on FBref is ${natOf(sub[0].nationality)}, db has ${nat}`)
      return { parts: sub, note: notes.join('; ') }
    }
    if (hits.length > 1) return null
  }
  // FBref sometimes revises a goal after our import (cf. assists): same name + nationality, games exact, goals off by one
  const rs = (byName.get(m.name_display) ?? []).filter(natOk)
  if (rs.length && total(rs, 'games') === m.games && Math.abs(total(rs, 'goals') - m.goals) === 1)
    return { parts: rs, note: `goals revised on FBref: db ${m.goals}, page ${total(rs, 'goals')}` }
  return null
}

const { data: maxRow, error: maxErr } = await db.from(TABLE).select('id').order('id', { ascending: false }).limit(1)
if (maxErr) throw maxErr
let nextId = (maxRow[0]?.id ?? 0) + 1

const report = { seasons: [], inserts: [], deletes: [], mismatches: [], notFound: [], renamed: [], keepers: [], backup: [] }

for (const file of files) {
  const season = basename(file).match(/(\d{4}-\d{4})/)?.[1]
  if (!season) { console.warn(`skip ${file}: no season in file name`); continue }
  const page = parsePage(readFileSync(file, 'utf8'))
  const multi = await fetchMulti(season)
  const byName = new Map()
  for (const r of page) (byName.get(r.player) ?? byName.set(r.player, []).get(r.player)).push(r)

  let split = 0
  for (const m of multi) {
    if (m.games === 0) continue // played no league games: nothing to split, row adds nothing
    const found = findParts(m, byName)
    if (!found) {
      const same = byName.get(m.name_display) ?? []
      if (same.length) report.mismatches.push(`${season} ${m.name_display}: db ${m.games}g/${m.goals}gl, no exact combination in ${same.map(p => `${p.team} ${p.games}g/${p.goals}gl`).join(', ')}`)
      else report.notFound.push(`${season} ${m.name_display}`)
      continue
    }
    const parts = found.parts
    if (found.note) report.renamed.push(`${season} ${m.name_display}: ${found.note}`)
    for (const r of parts) {
      if (r.comp_level.startsWith('eng ')) continue
      const games = num(r.games), starts = num(r.games_starts)
      report.inserts.push({
        id: nextId++,
        name_display: m.name_display,
        year_id: season,
        teams_played_for: TEAM_NAME[r.team] ?? r.team,
        comp_name_abbr: COMP_NAME[r.comp_level] ?? r.comp_level,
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
    // Clean sheets aren't on this page. Derive them where the answer is certain:
    // total 0 -> 0 everywhere; one non-PL club -> total minus the PL clean sheets already in player_seasons.
    const mine = report.inserts.filter(r => r.name_display === m.name_display && r.year_id === season)
    if (m.gk_clean_sheets === 0) mine.forEach(r => { r.gk_clean_sheets = 0 })
    else if (m.gk_clean_sheets > 0 && mine.length === 1) {
      const { data: pl, error } = await db.from('player_seasons').select('gk_clean_sheets').eq('name_display', m.name_display).eq('year_id', season)
      if (error) throw error
      mine[0].gk_clean_sheets = m.gk_clean_sheets - pl.reduce((s, r) => s + (r.gk_clean_sheets ?? 0), 0)
    } else if (m.gk_clean_sheets > 0 && mine.length > 1)
      report.keepers.push(`${season} ${m.name_display} (${m.gk_clean_sheets} CS across ${mine.map(r => r.teams_played_for).join(' + ')}; left null)`)
    report.deletes.push({ id: m.id, name_display: m.name_display, year_id: season, comp_name_abbr: m.comp_name_abbr })
    report.backup.push(m)
    split++
  }
  report.seasons.push(`${season}: ${split}/${multi.length} combined rows split (${page.length} page rows)`)
}

const preview = join(tmpdir(), 'split-multicomp-preview.json')
writeFileSync(preview, JSON.stringify({ ...report, backup: undefined }, null, 2))
console.log(report.seasons.join('\n'))
console.log(`\n${report.inserts.length} rows to insert, ${report.deletes.length} combined rows to delete`)
for (const k of ['mismatches', 'notFound', 'renamed', 'keepers']) if (report[k].length) console.log(`\n${k} (${report[k].length}):\n  ` + report[k].join('\n  '))
console.log(`\npreview: ${preview}`)

if (WRITE && report.deletes.length) {
  // Keep the combined rows we delete, so the split can be checked or undone later
  const backup = join(inputs.find(p => statSync(p).isDirectory()) ?? tmpdir(), `combined-rows-backup-${new Date().toISOString().slice(0, 10)}.json`)
  writeFileSync(backup, JSON.stringify(report.backup, null, 2))
  console.log(`backup of combined rows: ${backup}`)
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
