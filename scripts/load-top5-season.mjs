#!/usr/bin/env node
/**
 * Load one season of La Liga, Serie A, Bundesliga and Ligue 1 into top_5_leagues_player_seasons
 * from a saved FBref Big-5 season page (PL rows on the page are skipped: the PL comes from
 * player_seasons, refreshed by scripts/update-data.mjs).
 *
 * Made for the season in progress: save a fresh copy of the page, run this again, and it replaces
 * that season's rows. The page lists each player once per club, so a player who moves club or
 * league mid-season gets one row per club.
 *
 * Usage:
 *   node scripts/load-top5-season.mjs "<saved page>.html"                    # dry run: report only
 *   node scripts/load-top5-season.mjs "<saved page>.html" --write            # insert (season must be empty)
 *   node scripts/load-top5-season.mjs "<saved page>.html" --write --replace  # delete the season's rows, then insert
 *
 * Names are matched to the spelling already in the database where FBref now spells them differently
 * (same nationality, see similarName), so careers don't split in two.
 *
 * Clean sheets are not on the players page: save the season's goalkeeper page too, into a keepers/
 * folder beside it (https://fbref.com/en/comps/Big5/<season>/keepers/players/<season>-Big-5-European-Leagues-Stats).
 * --write refuses to run without it unless you pass --no-keepers.
 *
 * Needs SUPABASE_URL and SUPABASE_SERVICE_KEY in .env
 */

import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { existsSync, readFileSync, readdirSync } from 'fs'
import { basename, dirname, join } from 'path'

dotenv.config({ path: '.env', quiet: true })
const WRITE = process.argv.includes('--write'), REPLACE = process.argv.includes('--replace')
const TABLE = 'top_5_leagues_player_seasons'
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)

const COMPS = new Set(['es La Liga', 'it Serie A', 'de Bundesliga', 'fr Ligue 1'])
const COMP_NAME = { 'fr Division 1': 'fr Ligue 1' }
// FBref's short club names on this page -> the names the table already uses
const TEAM_NAME = { Frankfurt: 'Eintracht Frankfurt', 'Dep. La Coruña': 'Dep La Coruña', 'Dep. A Coruña': 'Dep La Coruña', 'Paris SG': 'Paris Saint-Germain' }

const file = process.argv.slice(2).find(a => !a.startsWith('--'))
if (!file) { console.error('Give a saved FBref Big-5 season page.'); process.exit(1) }
const season = basename(file).match(/(\d{4}-\d{4})/)?.[1]
if (!season) { console.error('No season (e.g. 2026-2027) in the file name.'); process.exit(1) }

const decode = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
const num = s => { const n = Number(String(s ?? '').replace(/,/g, '')); return s !== '' && s != null && Number.isFinite(n) ? n : null }
const natOf = s => String(s ?? '').trim().split(/\s+/).pop()
const tokens = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s-]/g, '').split(/[\s-]+/).filter(Boolean)
// Same person under another spelling: the shorter name (2+ words) has its last word exactly in the longer
// one (ignoring accents), and each other word matches one of the longer name's words: equal, a short form
// (Javi/Javier) or one letter apart (Yeremi/Yéremy). Surname alone is not enough (Mario / Luka Vušković),
// and surnames must match exactly (Fernández / Hernández).
const wordsMatch = (x, y) => x === y || (Math.min(x.length, y.length) >= 3 && (x.startsWith(y) || y.startsWith(x)))
  || (x.length === y.length && x.length >= 5 && [...x].filter((ch, i) => ch !== y[i]).length === 1)
const similarName = (a, b) => {
  const ta = tokens(a), tb = tokens(b)
  if (ta.join(' ') === tb.join(' ')) return true
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta]
  return short.length >= 2 && long.includes(short.at(-1)) && short.slice(0, -1).every(t => long.some(u => wordsMatch(t, u)))
}

// Rows of one FBref table (by id) from a saved page, Big-5 non-PL leagues only
function parseTable(path, id) {
  const html = readFileSync(path, 'utf8')
  const start = html.indexOf(`id="${id}"`)
  if (start < 0) { console.error(`No ${id} table in ${path}`); process.exit(1) }
  const table = html.slice(start, html.indexOf('</table>', start))
  const out = []
  for (const [, tr] of table.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)) {
    const c = {}
    for (const [, k, v] of tr.matchAll(/data-stat="([^"]+)"[^>]*>(.*?)<\/t[dh]>/gs)) c[k] = decode(v.replace(/<[^>]+>/g, '').trim())
    if (!c.player || c.player === 'Player' || !c.comp_level) continue
    c.comp_level = COMP_NAME[c.comp_level] ?? c.comp_level
    if (COMPS.has(c.comp_level)) out.push(c)
  }
  return out
}
const page = parseTable(file, 'stats_standard')

// Clean sheets come from the season's goalkeeper page, saved in a keepers/ folder beside the players page
const keepersDir = join(dirname(file), 'keepers')
const keepersFile = existsSync(keepersDir)
  ? readdirSync(keepersDir).find(f => f.startsWith(season) && /Goalkeeper Stats.*\.html?$/i.test(f)) : undefined
const cleanSheets = new Map()   // "player|team|league" -> clean sheets
if (keepersFile) for (const k of parseTable(join(keepersDir, keepersFile), 'stats_keeper'))
  cleanSheets.set(`${k.player}|${k.team}|${k.comp_level}`, num(k.gk_clean_sheets))

async function all(tbl, cols, filter = q => q) {
  const out = []
  for (let o = 0; ; o += 1000) {
    const { data, error } = await filter(db.from(tbl).select(cols)).range(o, o + 999)
    if (error) throw error
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}

// Known spellings: recent seasons in both tables, by nationality
const known = [...await all(TABLE, 'name_display,nationality', q => q.gte('year_id', '2022-2023').neq('year_id', season)),
               ...await all('player_seasons', 'name_display,nationality', q => q.gte('year_id', '2022-2023'))]
const knownNames = new Set(known.map(r => r.name_display))
const knownByNat = new Map()
for (const r of known) { const n = natOf(r.nationality); (knownByNat.get(n) ?? knownByNat.set(n, new Set()).get(n)).add(r.name_display) }
const teams = new Set((await all(TABLE, 'teams_played_for')).map(r => r.teams_played_for))

const renamed = [], newTeams = {}
const resolveName = (name, nat) => {
  if (knownNames.has(name)) return name
  const hits = [...(knownByNat.get(nat) ?? [])].filter(k => similarName(k, name))
  if (hits.length === 1) { renamed.push(`${name} -> ${hits[0]}`); return hits[0] }
  return name   // a new player, or ambiguous: keep FBref's spelling
}

const existing = (await all(TABLE, 'id', q => q.eq('year_id', season))).length
const { data: maxRow, error: maxErr } = await db.from(TABLE).select('id').order('id', { ascending: false }).limit(1)
if (maxErr) throw maxErr
let nextId = (maxRow[0]?.id ?? 0) + 1

const rows = page.map(r => {
  const team = TEAM_NAME[r.team] ?? r.team
  if (!teams.has(team)) newTeams[team] = r.comp_level
  const nat = natOf(r.nationality)
  const games = num(r.games), starts = num(r.games_starts), pk = num(r.pens_made), pka = num(r.pens_att)
  return {
    id: nextId++, name_display: resolveName(r.player, nat), year_id: season,
    teams_played_for: team, comp_name_abbr: r.comp_level,
    age: num(String(r.age).split('-')[0]), nationality: nat || null, pos: r.position || null,
    games, games_starts: starts, games_subs: games != null && starts != null ? games - starts : null,
    minutes: num(r.minutes), minutes_90s: num(r.minutes_90s),
    goals: num(r.goals), assists: num(r.assists), goals_assists: num(r.goals_assists), goals_pens: num(r.goals_pens),
    pens_made: pk, pens_att: pka, pens_missed: pk != null && pka != null ? pka - pk : null,
    cards_yellow: num(r.cards_yellow), cards_red: num(r.cards_red),
    gk_clean_sheets: cleanSheets.get(`${r.player}|${r.team}|${r.comp_level}`) ?? null,
  }
})
const keeperRows = rows.filter(r => r.gk_clean_sheets != null).length
const gkWithout = rows.filter(r => /GK/.test(r.pos ?? '') && r.games > 0 && r.gk_clean_sheets == null)

const byComp = {}
for (const r of rows) byComp[r.comp_name_abbr] = (byComp[r.comp_name_abbr] ?? 0) + 1
console.log(`${season}: ${rows.length} rows from the page`, byComp)
console.log(`rows already in the table for ${season}: ${existing}`)
console.log(keepersFile ? `clean sheets: ${keeperRows} keeper rows from ${keepersFile}` : `clean sheets: NO goalkeeper page in ${keepersDir}`)
if (gkWithout.length) console.log(`goalkeepers with games but no clean sheets (${gkWithout.length}): ${gkWithout.map(r => `${r.name_display} (${r.teams_played_for})`).join(', ')}`)
if (renamed.length) console.log(`\nmatched to existing spelling (${renamed.length}):\n  ` + renamed.join('\n  '))
if (Object.keys(newTeams).length) console.log(`\nclubs not yet in the table (promoted, or a name to map):`, newTeams)

if (!WRITE) { console.log('\ndry run: nothing written. Add --write (and --replace if the season has rows).'); process.exit(0) }
if (!keepersFile && !process.argv.includes('--no-keepers')) {
  console.error(`\nNo ${season} goalkeeper page in ${keepersDir}: save it there (or pass --no-keepers to load without clean sheets).`)
  process.exit(1)
}
if (existing && !REPLACE) { console.error(`\n${season} already has ${existing} rows: add --replace to swap them.`); process.exit(1) }
if (existing) {
  const { error } = await db.from(TABLE).delete().eq('year_id', season)
  if (error) throw error
}
for (let i = 0; i < rows.length; i += 500) {
  const { error } = await db.from(TABLE).insert(rows.slice(i, i + 500))
  if (error) throw error
}
console.log(`written: ${rows.length} rows${existing ? `, replacing ${existing}` : ''}.`)
