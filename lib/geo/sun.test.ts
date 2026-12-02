// Run: node --experimental-strip-types --no-warnings lib/geo/sun.test.ts
// Reference sunrises (UTC) from the First Light build brief, all within 2 minutes.
// Loaded by path so Node can run this file directly without a TS loader.
const SUN = './sun.ts'
const { sunriseUtc, dayLengthMinutes, subsolarPoint } = (await import(SUN)) as typeof import('./sun')

const cases: [string, number, number, string, string][] = [
  ['London', 51.5074, -0.1278, '2026-12-21', '2026-12-21T08:04'],
  ['Reykjavik', 64.1466, -21.9426, '2026-12-21', '2026-12-21T11:22'],
  ['Sydney', -33.8688, 151.2093, '2026-12-21', '2026-12-20T18:41'],
  ['Quito', -0.1807, -78.4678, '2026-12-21', '2026-12-21T11:06'],
]
let fail = 0
for (const [name, lat, lng, date, want] of cases) {
  const got = sunriseUtc(lat, lng, date)
  const diff = got ? Math.abs(got.getTime() - new Date(want + ':00Z').getTime()) / 60000 : Infinity
  const ok = diff <= 2
  if (!ok) fail++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${got?.toISOString().slice(0, 16)} want ${want} (${diff.toFixed(1)} min)`)
}
// Polar night: Tromsø has no sunrise on 21 December.
const tromso = sunriseUtc(69.6492, 18.9553, '2026-12-21')
console.log(`${tromso === null ? 'ok  ' : 'FAIL'} Tromsø polar night -> ${tromso}`); if (tromso !== null) fail++
// Day length in London on the solstice is about 7h50.
const dl = dayLengthMinutes(51.5074, -0.1278, '2026-12-21') as number
console.log(`${Math.abs(dl - 470) < 5 ? 'ok  ' : 'FAIL'} London day length ${dl.toFixed(0)} min`); if (Math.abs(dl - 470) >= 5) fail++
// Subsolar point at 12:00 UTC on the June solstice is near 23.4N, ~0E.
const ss = subsolarPoint(Date.UTC(2026, 5, 21, 12))
const ssOk = Math.abs(ss.lat - 23.44) < 0.1 && Math.abs(ss.lng) < 1
console.log(`${ssOk ? 'ok  ' : 'FAIL'} subsolar ${ss.lat.toFixed(2)},${ss.lng.toFixed(2)}`); if (!ssOk) fail++
if (fail) { console.error(`${fail} failed`); process.exit(1) }
console.log('all passed')
export {}
