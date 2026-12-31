// Run: node --experimental-strip-types --no-warnings lib/world-map.test.ts
export {}
// Shared world-map helpers (Goal Map plan 2026-12-31, Task 1)
const M = './world-map.ts'
const { fmtNat, ISO_TO_FIFA, normNat, computeProjection, UK_NATIONS, WORLD_GEO_URL } = (await import(M)) as typeof import('./world-map')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(fmtNat('eng ENG') === 'ENG', 'fmtNat eng ENG')
ok(fmtNat('br BRA') === 'BRA', 'fmtNat br BRA')
ok(ISO_TO_FIFA['076'] === 'BRA', 'ISO 076 is Brazil')
ok(normNat('RSA') === 'ZAF', 'RSA normalises to ZAF')
ok(computeProjection(['ENG', 'BRA']).scale < computeProjection(['ENG', 'FRA']).scale, 'wider spread zooms out')
ok(JSON.stringify(computeProjection([])) === JSON.stringify({ center: [0, 20], scale: 160 }), 'empty gives world view')
ok(UK_NATIONS.has('WAL') && UK_NATIONS.size === 4, 'four home nations')
ok(WORLD_GEO_URL.includes('countries-50m'), 'world atlas 50m')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
