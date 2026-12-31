// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/daily/engines.test.ts
export {}
// Daily engines (plan 2026-12-31, Task 3): server-side deals, pick checks and scoring
import { readFileSync } from 'node:fs'
const M = './engines.ts'
const { ENGINES, DAILY_GAMES } = (await import(M)) as typeof import('./engines')
const R = '../minimise-rank.ts', C = '../minimise-clubs.ts', P = '../perfect10-players.ts', RU = '../fpl-draft/rules.ts'
const { CLUB_CATS, rankClubs, bestCat } = (await import(R)) as typeof import('../minimise-rank')
const { CLUBS } = (await import(C)) as typeof import('../minimise-clubs')
const { PLAYERS, CATEGORIES } = (await import(P)) as typeof import('../perfect10-players')
const { allowedPositions } = (await import(RU)) as typeof import('../fpl-draft/rules')
type Stored = import('./engines').Stored
const fpl = (JSON.parse(readFileSync('public/data/fpl-players.json', 'utf8')) as { players: import('../fpl-draft/rules').FplPlayer[] }).players

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }
const deck = (g: 'club' | 'p10' | 'fpl', d: string) => JSON.stringify(Array.from({ length: ENGINES[g].total }, (_, i) => ENGINES[g].card(d, i)))
const isErr = (r: unknown) => !!r && !Array.isArray(r) && 'error' in (r as object)

ok(JSON.stringify(DAILY_GAMES) === '["club","p10","fpl"]', 'DAILY_GAMES')
ok(ENGINES.club.total === 8 && ENGINES.p10.total === 10 && ENGINES.fpl.total === 11, 'totals')
ok(ENGINES.club.lowerIsBetter && !ENGINES.p10.lowerIsBetter && !ENGINES.fpl.lowerIsBetter, 'lowerIsBetter')

for (const g of DAILY_GAMES) {
  const e = ENGINES[g]
  ok(JSON.stringify(e.card('2027-01-01', 0)) === JSON.stringify(e.card('2027-01-01', 0)), `${g}: same first card`)
  ok(JSON.stringify(e.card('2027-01-01', e.total - 1)) === JSON.stringify(e.card('2027-01-01', e.total - 1)), `${g}: same last card`)
  let diff = 0
  for (let d = 2; d < 12; d++) if (deck(g, '2027-01-01') !== deck(g, `2027-01-${String(d).padStart(2, '0')}`)) diff++
  ok(diff === 10, `${g}: different dates, different decks`)
  let threw = false
  try { e.card('2027-01-01', e.total) } catch { threw = true }
  ok(threw, `${g}: card past total throws`)
  ok(isErr(e.apply('2027-01-01', Array.from({ length: e.total }, () => ({ id: 'x', category: 'a', playerId: 'b' })), { category: 'a' })), `${g}: apply after finish errors`)
}

// club: best category per club
{
  const date = '2027-01-03', e = ENGINES.club, ranks = rankClubs(CLUBS)
  let picks: Stored = [], expect = 0
  const used = new Set<string>()
  for (let i = 0; i < 8; i++) {
    const id = (e.card(date, i) as { id: string }).id
    const cat = [...CLUB_CATS].filter(c => !used.has(c)).sort((a, b) => ranks[id][a] - ranks[id][b])[0]
    used.add(cat); expect += ranks[id][cat]
    const r = e.apply(date, picks, { category: cat })
    ok(!isErr(r), 'club: valid pick')
    picks = r as Stored
    if (i === 0) ok(isErr(e.apply(date, picks, { category: cat })), 'club: used category rejected')
  }
  ok(isErr(e.apply(date, [], { category: 'nope' })), 'club: unknown category rejected')
  ok(picks.length === 8 && e.score(date, picks) === expect, 'club: score equals sum of ranks')
  void bestCat
}

// p10
{
  const date = '2027-01-03', e = ENGINES.p10
  let picks: Stored = [], expect = 0
  for (let i = 0; i < 10; i++) {
    const c = e.card(date, i) as { id: string; name: string }
    const pl = PLAYERS.find(p => p.id === c.id)!
    const cat = CATEGORIES[i].key
    expect += pl[cat]
    if (i === 1) ok(isErr(e.apply(date, picks, { category: CATEGORIES[0].key })), 'p10: used category rejected')
    const r = e.apply(date, picks, { category: cat })
    ok(!isErr(r), 'p10: valid pick')
    picks = r as Stored
  }
  ok(new Set(Array.from({ length: 10 }, (_, i) => (e.card(date, i) as { id: string }).id)).size === 10, 'p10: 10 distinct players')
  ok(e.score(date, picks) === expect, 'p10: score is the sum of ratings')
}

// fpl
{
  const date = '2027-01-03', e = ENGINES.fpl
  let picks: Stored = [], expect = 0
  const chosen: import('../fpl-draft/rules').FplPlayer[] = []
  for (let i = 0; i < 11; i++) {
    const c = e.card(date, i) as { team: string; season: string }
    if (i === 0) {
      const wrong = fpl.find(p => p.team !== c.team)!
      ok(isErr(e.apply(date, picks, { playerId: wrong.id })), 'fpl: wrong team rejected')
      ok(isErr(e.apply(date, picks, { playerId: 'nobody' })), 'fpl: unknown player rejected')
    }
    const allowed = allowedPositions(chosen)
    const names = new Set(chosen.map(p => p.name.toLowerCase()))
    const pool = fpl.filter(p => p.team === c.team && p.season === c.season)
    const best = pool.filter(p => allowed[p.position] && !names.has(p.name.toLowerCase())).sort((a, b) => b.fpl_points - a.fpl_points)[0]
    const bad = pool.find(p => !allowed[p.position])
    if (bad) ok(isErr(e.apply(date, picks, { playerId: bad.id })), 'fpl: disallowed position rejected')
    const r = e.apply(date, picks, { playerId: best.id })
    ok(!isErr(r), 'fpl: valid pick')
    picks = r as Stored
    ok(picks[i].id === `${c.team}|${c.season}` && picks[i].playerId === best.id, 'fpl: stored shape')
    chosen.push(best); expect += best.fpl_points
  }
  ok(e.score(date, picks) === expect, 'fpl: score is the sum of points')
}

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
