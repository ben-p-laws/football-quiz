// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/goal-map/shade.test.ts
export {}
// Goal Map shading (plan 2026-12-31, Task 6): 5 levels on a square-root scale, dots for shapeless countries
import { readFileSync } from 'node:fs'
const S = './shade.ts'
const { shadeLevel, markerCountries, frame } = (await import(S)) as typeof import('./shade')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(shadeLevel(0, 30) === 0, 'nothing is level 0')
ok(shadeLevel(30, 30) === 5, 'the top country is level 5')
ok(shadeLevel(1, 30) >= 1, 'one is still lit')
ok(shadeLevel(1, 30) < shadeLevel(3, 30) && shadeLevel(3, 30) < shadeLevel(30, 30), '1 < 3 < 30 of 30')
ok(shadeLevel(1, 1) === 5, 'a single country map is level 5')
const mk = markerCountries(['GIB', 'BER', 'ENG', 'BRA', 'KVX'])
ok(mk.includes('GIB') && mk.includes('KVX') && !mk.includes('BER') && !mk.includes('ENG') && !mk.includes('BRA'), 'tiny countries get a marker')
const eu = frame(['ENG', 'FRA', 'ESP']), wide = frame(['ENG', 'BRA', 'AUS'])
ok(eu.scale > wide.scale, 'a European map zooms in further than a worldwide one')
ok(frame(['AUS', 'NZL']).center[0] > 100, 'Australia and New Zealand framed in the east')
// The frame fits the canvas it is drawn on: a wide short canvas is limited by height, a tall one by width
{
  const span = ['ENG', 'BRA', 'NGA']
  const phone = frame(span, 800, 680), wideBox = frame(span, 1400, 400), tallBox = frame(span, 800, 1200)
  ok(wideBox.scale < phone.scale, 'a short wide canvas zooms out so north–south still fits')
  ok(frame(['ENG', 'FRA', 'ESP'], 1600, 680).scale >= frame(['ENG', 'FRA', 'ESP'], 800, 680).scale, 'a wider canvas never zooms out')
  ok(tallBox.scale >= phone.scale && tallBox.scale <= frame(span, 800, 1e6).scale, 'a taller canvas zooms in no further than the width allows')
}
// Every country in the data can be framed and named
const data = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8')) as import('./types').GoalMapData
const C = './countries.ts'
const { countryCentroid, countryName, countryIso, NO_SHAPE } = (await import(C)) as typeof import('./countries')
const codes = [...new Set(data.maps.flatMap(m => Object.keys(m.countries)))]
const uk = ['ENG', 'SCO', 'WAL', 'NIR']
ok(codes.every(c => !!countryCentroid(c)), 'every nationality has a centre point')
ok(codes.every(c => countryName(c) !== c), 'every nationality has a name')
ok(codes.every(c => uk.includes(c) || NO_SHAPE.has(c) || !!countryIso(c)), 'every shaped nationality has an ISO code')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
