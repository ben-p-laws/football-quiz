// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/daily-run/boards.test.ts
export {}
const B = './boards.ts'
const { toRows } = (await import(B)) as typeof import('./boards')

let pass = 0, fail = 0
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.error('FAIL', m) } }

ok(toRows('pin', [{ player_name: 'Ben', distance_from_pin: 137, is_oob: false }, { player_name: 'Ged', is_oob: true }], 'ben')
  .map(r => `${r.name}:${r.value}:${r.me}`).join() === 'Ben:137 yds:true,Ged:OOB:false', 'pin yards, OOB, me by name (any case)')
ok(toRows('drive', [{ player_name: 'Mesut', distance: 178 }], null)[0].value === '178 yds', 'drive yards')
ok(toRows('putt', [{ player_name: 'Ged', made: 6, points: 34 }], null)[0].value === '6/10 · 34 pts', 'putt made and points')
ok(toRows('chip', [{ player_name: 'Ged', made: 4 }], null)[0].value === '4/10', 'chip made')
ok(toRows('goalmap', [{ player_name: 'Ben', points: 8 }], 'Ben')[0].value === '8 pts', 'goal map points')
ok(toRows('club', [{ player_name: 'Ben', score: 234, me: true }], 'Someone')[0].me === true, 'server boards use the me flag')
ok(toRows('club', [{ player_name: 'Ben', score: 234, me: false }], 'Ben')[0].me === false, 'server boards ignore the name')
ok(toRows('fpl', [{ player_name: 'Ben', score: 1335 }], null)[0].value === '1335 pts', 'fpl points')
ok(toRows('p10', Array.from({ length: 14 }, (_, i) => ({ player_name: `P${i}`, score: 900 - i })), null).length === 10, 'top 10 only')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
