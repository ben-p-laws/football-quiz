// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/fpl-draft/rules.test.ts
export {}
// FPL Draft rules (Daily Run, Task 2): the server can import these without any component
import { readFileSync } from 'node:fs'
const M = './rules.ts'
const H = '../geo/halfway.ts'
const { pickRounds, allowedPositions, countByPosition } = (await import(M)) as typeof import('./rules')
const { mulberry32 } = (await import(H)) as typeof import('../geo/halfway')
type P = import('./rules').FplPlayer
const players = (JSON.parse(readFileSync(new URL('../../public/data/fpl-players.json', import.meta.url), 'utf8')) as { players: P[] }).players

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

const a = pickRounds(players, mulberry32(1))
const b = pickRounds(players, mulberry32(1))
ok(a.length === 11, '11 rounds')
ok(new Set(a.map(r => r.team)).size === 11, '11 distinct teams')
ok(JSON.stringify(a) === JSON.stringify(b), 'same seed, same rounds')
ok(JSON.stringify(a) !== JSON.stringify(pickRounds(players, mulberry32(2))), 'different seed, different rounds')
ok(pickRounds(players).length === 11, 'default Math.random still works')

const mk = (position: P['position'], i: number): P => ({ id: `${position}${i}`, name: `${position}${i}`, team: 't', season: 's', position, fpl_points: 1 })
const all = (v: boolean) => JSON.stringify(allowedPositions([])) === JSON.stringify({ GKP: v, DEF: v, MID: v, FWD: v })
ok(all(true), 'empty squad: all four positions allowed')
ok(allowedPositions([mk('GKP', 0)]).GKP === false, 'after 1 GKP, GKP is closed')
const squad = [mk('GKP', 0), ...[1, 2, 3, 4, 5].map(i => mk('DEF', i)), ...[1, 2, 3, 4].map(i => mk('MID', i))]
const al = allowedPositions(squad)
ok(squad.length === 10 && !al.GKP && !al.DEF && !al.MID && al.FWD, '1-5-4 after 10 picks: only FWD')
ok(JSON.stringify(countByPosition(squad)) === JSON.stringify({ GKP: 1, DEF: 5, MID: 4, FWD: 0 }), 'countByPosition')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
