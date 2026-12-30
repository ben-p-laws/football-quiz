// Run: node --experimental-strip-types --no-warnings lib/minimise-clubs.test.ts
export {}
// Minimise clubs (spec 2026-12-30): 100 approved clubs, every one with all 8 figures
const M = './minimise-clubs.ts'
const { CLUBS, CLUB_DATA_AS_OF } = (await import(M)) as typeof import('./minimise-clubs')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

const CATS = ['trophies', 'founded', 'capacity', 'attendance_pct', 'fee_paid', 'fee_received', 'instagram', 'altitude'] as const

ok(CLUBS.length === 100, `100 clubs (got ${CLUBS.length})`)
ok(new Set(CLUBS.map(c => c.id)).size === CLUBS.length, 'ids are unique')
ok(new Set(CLUBS.map(c => c.name)).size === CLUBS.length, 'names are unique')
ok(CLUBS.some(c => c.id === 'sunderland'), 'Sunderland is in')
ok(!CLUBS.some(c => c.id === 'coventry-city'), 'Coventry (cut) is out')
for (const c of CLUBS) {
  for (const k of CATS) ok(Number.isFinite(c[k]) && c[k] >= 0, `${c.name}: ${k} is a number ≥ 0`)
  ok(c.founded >= 1850 && c.founded <= 2025, `${c.name}: founded ${c.founded} in 1850–2025`)
  // Can pass 100%: Lens average more fans than the town has people
  ok(c.attendance_pct > 0 && c.attendance_pct < 200, `${c.name}: attendance % ${c.attendance_pct} in (0,200)`)
  ok(c.capacity >= 5000 && c.capacity <= 120000, `${c.name}: capacity ${c.capacity} plausible`)
  ok(c.altitude <= 3000, `${c.name}: altitude ${c.altitude}m plausible`)
  ok(c.instagram >= 10000, `${c.name}: instagram ${c.instagram} plausible`)
}
// Every club has its crest in public/minimise-crests (the game shows it on the card and in the lane)
const { existsSync } = await import('node:fs')
for (const c of CLUBS) ok(existsSync(new URL(`../public/minimise-crests/${c.id}.png`, import.meta.url)), `${c.name}: crest file`)
ok(typeof CLUB_DATA_AS_OF.instagram === 'string' && CLUB_DATA_AS_OF.instagram.length > 0, 'Instagram snapshot is dated')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
