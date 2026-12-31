// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/goal-map/play.test.ts
export {}
// Goal Map guessing and scoring (plan 2026-12-31, Task 4): 3 / 1 / 0, clue after a miss, never the club early
import { readFileSync } from 'node:fs'
const M = './play.ts', C = './clubs.ts'
const { publicMap, judge, mapPoints, dayPoints } = (await import(M)) as typeof import('./play')
const { CLUB_CREST } = (await import(C)) as typeof import('./clubs')
const data = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8')) as import('./types').GoalMapData

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

const id = data.maps.findIndex(m => m.season === '2023-2024' && m.club === 'Arsenal' && m.stat === 'goals')
const m = data.maps[id]
const wrong = data.seasons[m.season].find(c => c !== m.club)!
const wrong2 = data.seasons[m.season].filter(c => c !== m.club)[1]

const pub = publicMap(id, data), json = JSON.stringify(pub)
ok(JSON.stringify(Object.keys(pub).sort()) === JSON.stringify(['clubs', 'id', 'season', 'shade', 'stat']) && !json.includes(CLUB_CREST.Arsenal), 'publicMap has no field naming the club')
ok(pub.season === '2023-2024' && pub.stat === 'goals' && pub.shade.ENG === 32 && pub.clubs.length === 20, 'publicMap has season, stat, shade, 20 clubs')
// The 20 clubs include Arsenal, but the payload as a whole must not single it out: clubs are sorted, and
// 'Arsenal' only appears in that list. Check the list is just the season's clubs, sorted.
ok(JSON.stringify(pub.clubs) === JSON.stringify([...data.seasons[m.season]].sort()), 'clubs are the season list, sorted')

const r1 = judge(id, [], m.club, data)
ok('status' in r1 && r1.status === 'right' && r1.points === 3 && r1.reveal.club === 'Arsenal', 'right first: 3 points')
const w = judge(id, [], wrong, data)
ok('status' in w && w.status === 'wrong' && w.clue.BRA.total === 14 && w.clue.BRA.players === 3, 'wrong first: clue with totals and players')
ok(!JSON.stringify(w).includes('"Arsenal"'), 'wrong first: no club in the response')
const r2 = judge(id, [wrong], m.club, data)
ok('status' in r2 && r2.status === 'right' && r2.points === 1, 'right after clue: 1 point')
const out = judge(id, [wrong], wrong2, data)
ok('status' in out && out.status === 'out' && out.points === 0 && out.reveal.club === 'Arsenal', 'wrong twice: 0 and the reveal')
ok('status' in out && out.status === 'out' && out.reveal.top[0].name === 'Bukayo Saka' && out.reveal.top.length <= 5, 'reveal top players, Saka first')
const same = judge(id, [wrong], wrong, data)
ok('error' in same && same.error === 'repeat', 'the same wrong club again is refused')
const nac = judge(id, [], 'Real Madrid', data)
ok('error' in nac && nac.error === 'not-a-club', 'club not in the season: refused')
const fin = judge(id, [wrong, wrong2], m.club, data)
ok('error' in fin && fin.error === 'finished', 'third guess: refused')
const fin2 = judge(id, [m.club], m.club, data)
ok('error' in fin2 && fin2.error === 'finished', 'guess after a right answer: refused')

ok(mapPoints(id, [m.club], data) === 3 && mapPoints(id, [wrong, m.club], data) === 1 && mapPoints(id, [wrong, wrong2], data) === 0 && mapPoints(id, [], data) === 0, 'mapPoints 3 / 1 / 0')
const ids = [id, id, id, id, id]
ok(dayPoints(ids, ids.map(() => [m.club]), data) === 15, 'perfect day is 15')
ok(dayPoints(ids, [[m.club], [wrong, m.club], [wrong, wrong2], [], [m.club]], data) === 7, 'day sums maps')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
