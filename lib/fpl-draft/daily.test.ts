// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/fpl-draft/daily.test.ts
export {}
const M = './daily.ts'
const { squadFromPicks, roundsFromPicks, isFresher } = (await import(M)) as typeof import('./daily')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

type P = import('./rules').FplPlayer
const pl = (id: string, name: string, team: string, season: string, position: P['position'], fpl_points: number): P => ({ id, name, team, season, position, fpl_points })
const players = [pl('a', 'Petr Cech', 'Arsenal', '2016-17', 'GKP', 134), pl('b', 'Kane', 'Spurs', '2017-18', 'FWD', 217)]
const byId = new Map(players.map(p => [p.id, p]))

const picks = [{ id: 'Arsenal|2016-17', playerId: 'a' }, { id: 'Spurs|2017-18', playerId: 'b' }]
ok(squadFromPicks(picks, byId).map(p => p.name).join() === 'Petr Cech,Kane', 'squad in pick order')
ok(squadFromPicks([{ id: 'X|1', playerId: 'zz' }, { id: 'Y|2' }], byId).length === 0, 'unknown or missing players skipped')
ok(squadFromPicks([], byId).length === 0, 'empty picks')

const r = roundsFromPicks(picks)
ok(r[0].team === 'Arsenal' && r[0].season === '2016-17' && r[1].team === 'Spurs', 'rounds from keys')
ok(roundsFromPicks([{ id: 'A|B|2020-21' }])[0].team === 'A|B', 'split on the last bar')
ok(roundsFromPicks([{ id: 'NoBar' }])[0].season === '', 'key without a bar')

ok(isFresher(null, { date: '2026-12-31', index: 0 }), 'nothing loaded yet')
ok(isFresher({ date: '2026-12-31', index: 3 }, { date: '2026-12-31', index: 3 }), 'same index (name saved) accepted')
ok(isFresher({ date: '2026-12-31', index: 3 }, { date: '2026-12-31', index: 4 }), 'further on accepted')
ok(!isFresher({ date: '2026-12-31', index: 4 }, { date: '2026-12-31', index: 3 }), 'late reply with fewer picks refused')
ok(isFresher({ date: '2026-12-31', index: 11 }, { date: '2027-01-01', index: 0 }), 'a new day always wins')
ok(!isFresher({ date: '2027-01-01', index: 0 }, { date: '2026-12-31', index: 11 }), 'yesterday never comes back')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
