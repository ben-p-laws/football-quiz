// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/goal-map/deal.test.ts
export {}
// Goal Map dealing (plan 2026-12-31, Task 3): 5 daily maps per London date, 5 clubs, 3+ stats
import { readFileSync } from 'node:fs'
const M = './deal.ts'
const { dailyMapIds, practiceMapId, londonToday, practiceAllowed, isToday, nameDateOk } = (await import(M)) as typeof import('./deal')
const data = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8')) as import('./types').GoalMapData

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(JSON.stringify(dailyMapIds('2027-01-01', data)) === JSON.stringify(dailyMapIds('2027-01-01', data)), 'same date, same 5 maps')
let differs = 0
const start = Date.UTC(2027, 0, 1)
for (let i = 0; i < 30; i++) {
  const d = new Date(start + i * 864e5).toISOString().slice(0, 10)
  const ids = dailyMapIds(d, data)
  ok(ids.length === 5 && new Set(ids).size === 5, `${d}: 5 maps`)
  ok(new Set(ids.map(id => data.maps[id].club)).size === 5, `${d}: 5 different clubs`)
  ok(new Set(ids.map(id => data.maps[id].stat)).size >= 3, `${d}: 3+ stats`)
  ok(ids.every(id => id >= 0 && id < data.maps.length), `${d}: ids in range`)
  if (i && JSON.stringify(ids) !== JSON.stringify(dailyMapIds(new Date(start + (i - 1) * 864e5).toISOString().slice(0, 10), data))) differs++
}
ok(differs >= 28, `days differ (${differs}/29)`)
ok(londonToday(new Date('2026-07-01T23:30:00Z')) === '2026-07-02', 'london date at 00:30 BST')
ok(londonToday(new Date('2026-12-31T23:30:00Z')) === '2026-12-31', 'london date at 23:30 GMT')
const ex = [0, 1, 2, 3]
let seq = 0
const rand = () => [0, 0.0001, 0.001, 0.5][seq++ % 4]
for (let i = 0; i < 8; i++) ok(!ex.includes(practiceMapId(data, rand, ex)), 'practice skips excluded maps')

// Review fixes: practice never reaches today's daily maps; guesses only count on the day they were dealt
{
  const today = '2027-01-05', ids = dailyMapIds(today, data)
  ok(ids.every(id => !practiceAllowed(id, today, data)), "practice refuses today's daily maps")
  ok(practiceAllowed(ids[0], '2027-01-06', data) || dailyMapIds('2027-01-06', data).includes(ids[0]), 'yesterday’s maps are fine for practice')
  ok(isToday('2027-01-05', today) && !isToday('2027-01-04', today) && !isToday(undefined, today), 'a guess must carry today’s date')
  ok(nameDateOk('2027-01-05', today) && nameDateOk('2027-01-04', today) && !nameDateOk('2027-01-03', today) && !nameDateOk('x', today), 'name save allowed for today or yesterday')
}

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
