// Run: node --experimental-strip-types --no-warnings lib/minimise-rank.test.ts
export {}
// Minimise clubs ranking (spec 2026-12-30): #1 is most/biggest/highest, oldest for founded; ties share the first rank
const R = './minimise-rank.ts', D = './minimise-clubs.ts'
const { CLUB_CATS, rankClubs, bestCat, dealClubs, rankBand, bestPossible, bestPlacement, scoreBoard, lobbyPicks } = (await import(R)) as typeof import('./minimise-rank')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(JSON.stringify(CLUB_CATS) === JSON.stringify(['trophies', 'founded', 'capacity', 'attendance_pct', 'fee_paid', 'fee_received', 'instagram', 'altitude']), 'lane order')

const base = { trophies: 0, founded: 1900, capacity: 0, attendance_pct: 1, fee_paid: 0, fee_received: 0, instagram: 0, altitude: 0 }
const club = (id: string, o: Partial<typeof base>) => ({ id, name: id, country: 'X', ...base, ...o })
const fx = [
  club('a', { capacity: 80000, founded: 1857 }),
  club('b', { capacity: 60000, founded: 1878 }),
  club('c', { capacity: 60000, founded: 1902 }),
  club('d', { capacity: 30000, founded: 1902 }),
]
const r = rankClubs(fx)
ok(['a', 'b', 'c', 'd'].map(i => r[i].capacity).join() === '1,2,2,4', 'capacity: biggest #1, ties share, next skips')
ok(['a', 'b', 'c', 'd'].map(i => r[i].founded).join() === '1,2,3,3', 'founded: oldest #1')
ok(['a', 'b', 'c', 'd'].every(i => r[i].trophies === 1), 'all equal → all #1')

const rest = { capacity: 50, attendance_pct: 50, fee_paid: 50, fee_received: 50, instagram: 50, altitude: 50 }
ok(JSON.stringify(bestCat({ trophies: 3, founded: 3, ...rest })) === '{"cat":"trophies","rank":3}', 'best category: lowest rank, tie → earliest lane')
ok(JSON.stringify(bestCat({ trophies: 9, founded: 4, ...rest })) === '{"cat":"founded","rank":4}', 'best category: lowest rank wins')

const ids = Array.from({ length: 100 }, (_, i) => 'c' + i)
let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
let dealsOk = true
for (let k = 0; k < 200; k++) { const d = dealClubs(ids, 8, rand); if (d.length !== 8 || new Set(d).size !== 8 || d.some(x => !ids.includes(x))) dealsOk = false }
ok(dealsOk, 'deal: always 8 distinct clubs from the list')

ok([1, 10, 11, 25, 26, 50, 51, 75, 76, 100].map(rankBand).join() === '1,1,2,2,3,3,4,4,5,5', 'bands: 1–10, 11–25, 26–50, 51–75, 76–100')

// Best possible score: the lowest total over every way of placing the dealt clubs, one per category
const flat = (v: number) => ({ trophies: v, founded: v, capacity: v, attendance_pct: v, fee_paid: v, fee_received: v, instagram: v, altitude: v })
ok(bestPossible(Array.from({ length: 8 }, () => flat(5))) === 40, 'best possible: all 5s → 40')
// Each club #1 in a different lane, 90 elsewhere
const diag = CLUB_CATS.map((_, i) => Object.fromEntries(CLUB_CATS.map((k, j) => [k, i === j ? 1 : 90])) as ReturnType<typeof flat>)
ok(bestPossible(diag) === 8, 'best possible: one #1 each in different lanes → 8')
// Greedy would put club A in trophies (1) and leave B a 50; best is A→founded (2), B→trophies (3) = 5
const g = [
  { ...flat(99), trophies: 1, founded: 2 },
  { ...flat(99), trophies: 3, founded: 50 },
]
ok(bestPossible(g) === 5, 'best possible beats greedy (2 clubs, 8 lanes)')

// The placement behind the best possible score: one category per club, all different, summing to the best
{
  const p = bestPlacement(g)
  ok(p.total === 5 && p.cats[0] === 'founded' && p.cats[1] === 'trophies', 'bestPlacement: A→founded, B→trophies')
  const p8 = bestPlacement(diag)
  ok(p8.total === 8 && p8.cats.join() === CLUB_CATS.join(), 'bestPlacement: diagonal puts each club in its own #1 lane')
  ok(new Set(p8.cats).size === 8, 'bestPlacement: 8 different categories')
}

// Lobby preview: one random top-10 club per category, never the same club twice
{
  const ranks: Record<string, ReturnType<typeof flat>> = {}
  for (let i = 0; i < 12; i++) ranks['k' + i] = flat(i + 1)   // k0–k9 are top 10 everywhere, k10/k11 aren't
  let fine = true
  for (let t = 0; t < 200; t++) {
    const picks = lobbyPicks(ranks, rand)
    if (picks.length !== 8 || new Set(picks.map(p => p.id)).size !== 8 || picks.some(p => p.rank > 10 || ranks[p.id][p.cat] !== p.rank)) fine = false
    if (picks.map(p => p.cat).join() !== CLUB_CATS.join()) fine = false
  }
  ok(fine, 'lobbyPicks: 8 different clubs, each top 10 in its category, in lane order')
  // A pinned club takes its category every time and never shows up anywhere else
  let pinned = true
  for (let t = 0; t < 200; t++) {
    const picks = lobbyPicks(ranks, rand, { founded: 'k3' })
    if (picks.find(p => p.cat === 'founded')?.id !== 'k3' || picks.filter(p => p.id === 'k3').length !== 1 || new Set(picks.map(p => p.id)).size !== 8) pinned = false
  }
  ok(pinned, 'lobbyPicks: pinned club always in its category, once')
}

// Server check: a saved board must be 8 different clubs in the 8 categories; the score is recomputed from them
{
  const ranks = { a: flat(3), b: flat(4), c: flat(5), d: flat(6), e: flat(7), f: flat(8), g: flat(9), h: flat(10) }
  const ids = Object.keys(ranks)
  const board = CLUB_CATS.map((category, i) => ({ category, id: ids[i] }))
  ok(scoreBoard(board, ranks) === 52, 'scoreBoard: sums the real ranks (3+4+…+10 = 52)')
  ok(scoreBoard(board.slice(0, 7), ranks) === null, 'scoreBoard: 7 slots rejected')
  ok(scoreBoard(board.map((b, i) => i === 1 ? { ...b, id: 'a' } : b), ranks) === null, 'scoreBoard: same club twice rejected')
  ok(scoreBoard(board.map((b, i) => i === 1 ? { ...b, category: 'trophies' } : b), ranks) === null, 'scoreBoard: same category twice rejected')
  ok(scoreBoard(board.map((b, i) => i === 1 ? { ...b, id: 'zz' } : b), ranks) === null, 'scoreBoard: unknown club rejected')
  ok(scoreBoard('nope' as never, ranks) === null, 'scoreBoard: not an array rejected')
}

// Real data, once the data file exists
try {
  const { CLUBS } = (await import(D)) as typeof import('./minimise-clubs')
  const all = rankClubs(CLUBS)
  ok(CLUBS.every(c => CLUB_CATS.every(k => all[c.id][k] >= 1 && all[c.id][k] <= 100)), 'real data: every club ranked 1–100 in all 8')
} catch { console.log('(real-data check skipped: lib/minimise-clubs.ts not there yet)') }

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
