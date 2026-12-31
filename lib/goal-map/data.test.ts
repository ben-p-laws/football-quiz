// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/goal-map/data.test.ts
export {}
// Goal Map data (plan 2026-12-31, Task 2): seasons, the 6-country floor, 2025/26 hand splits, club names
import { readFileSync, existsSync } from 'node:fs'
const T = './types.ts', C = './clubs.ts'
const { MIN_COUNTRIES } = (await import(T)) as typeof import('./types')
const { CLUB_CREST, CLUB_SHORT } = (await import(C)) as typeof import('./clubs')
type D = import('./types').GoalMapData
const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data: D = existsSync(new URL('./data.json', import.meta.url)) ? read('./data.json') : { seasons: {}, maps: [] }
const splits = read('../../data/goal-map-splits.json')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

const want: string[] = []
for (let y = 2005; y <= 2025; y++) want.push(`${y}-${y + 1}`)
ok(JSON.stringify(Object.keys(data.seasons).sort()) === JSON.stringify(want), 'seasons are 2005-2006 to 2025-2026')
for (const [s, clubs] of Object.entries(data.seasons)) {
  ok(clubs.length === 20, `${s}: 20 clubs (got ${clubs.length})`)
  ok(!clubs.includes('2 Teams'), `${s}: no "2 Teams" club`)
}
ok(data.maps.length > 1500, `plenty of maps (got ${data.maps.length})`)
ok(data.maps.every(m => Object.keys(m.countries).length >= MIN_COUNTRIES), `every map lights ${MIN_COUNTRIES}+ countries`)
ok(data.maps.every(m => data.seasons[m.season]?.includes(m.club)), 'every map club is in its season')
ok(data.maps.every(m => Object.values(m.countries).every(c => c.total > 0 && c.players > 0 && c.top.length <= 3)), 'cells are positive, top up to 3')

const find = (season: string, club: string, stat: string) => data.maps.find(m => m.season === season && m.club === club && m.stat === stat)
const ars = find('2023-2024', 'Arsenal', 'goals')
ok(ars?.countries.ENG?.total === 32, `Arsenal 23/24 England goals 32 (got ${ars?.countries.ENG?.total})`)
ok(ars?.countries.BRA?.total === 14 && ars?.countries.BRA?.players === 3, 'Arsenal 23/24 Brazil 14 goals from 3 players')
const bou = find('2025-2026', 'Bournemouth', 'goals')
ok(!!bou && bou.countries.GHA?.top.some(t => t.name === 'Antoine Semenyo' && t.value === 10), 'Semenyo: 10 goals for Bournemouth 25/26')
const city = find('2025-2026', 'Manchester City', 'goals')
ok(!!city && city.countries.GHA?.top.some(t => t.name === 'Antoine Semenyo' && t.value === 7), 'Semenyo: 7 goals for Man City 25/26')

// Splits add up to the combined rows they replace, and every combined row has one
const combined: Record<string, number[]> = {
  'Antoine Semenyo': [37, 17, 4, 7], 'Eberechi Eze': [33, 7, 2, 1], 'Jørgen Strand Larsen': [36, 4, 1, 4], 'Marc Guéhi': [35, 3, 3, 6],
  'Brennan Johnson': [34, 2, 1, 6], 'Douglas Luiz': [21, 1, 0, 3], 'Evann Guessand': [21, 1, 2, 0], 'James Ward-Prowse': [18, 0, 1, 1],
  'Facundo Buonanotte': [4, 0, 0, 1], 'Adama Traoré': [24, 0, 0, 1], 'Igor': [4, 0, 0, 0], 'Harvey Elliott': [5, 0, 0, 0],
  'Stefan Ortega': [3, 0, 0, 0], 'Marc Guiu': [10, 0, 1, 1], 'Tyrique George': [15, 0, 0, 2], 'Oscar Bobb': [23, 0, 1, 1],
}
for (const [name, tot] of Object.entries(combined)) {
  const rows = splits.players.filter((p: { name: string }) => p.name === name)
  ok(rows.length === 2, `${name}: split across 2 clubs`)
  const sum = (k: string) => rows.reduce((a: number, r: Record<string, number>) => a + r[k], 0)
  ok(JSON.stringify([sum('games'), sum('goals'), sum('assists'), sum('cards_yellow')]) === JSON.stringify(tot), `${name}: split adds up`)
}

const allClubs = new Set(Object.values(data.seasons).flat())
for (const c of allClubs) ok(!!CLUB_CREST[c] && !!CLUB_SHORT[c], `${c}: crest id and short name`)
for (const id of Object.values(CLUB_CREST)) ok(existsSync(new URL(`../../public/minimise-crests/${id}.png`, import.meta.url)), `crest file ${id}`)

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
