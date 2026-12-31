// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/goal-map/daily-store.test.ts
export {}
// Goal Map daily (plan 2026-12-31, Task 5): guesses saved before answers, resume on reload, one go a day
import { readFileSync } from 'node:fs'
const S = './daily-store.ts', D = './deal.ts', P = './play.ts'
const { dailyGuess, dailyState } = (await import(S)) as typeof import('./daily-store')
const { dailyMapIds, practiceMapId } = (await import(D)) as typeof import('./deal')
const { publicMap, dayPoints } = (await import(P)) as typeof import('./play')
type Row = import('./daily-store').Row
const data = JSON.parse(readFileSync(new URL('./data.json', import.meta.url), 'utf8')) as import('./types').GoalMapData

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

function fakeStore() {
  const rows = new Map<string, Row>()
  let puts = 0
  return {
    rows, get puts() { return puts },
    get: async (date: string, device: string) => { const r = rows.get(`${date}|${device}`); return r ? structuredClone(r) : null },
    put: async (row: Row) => { puts++; rows.set(`${row.date}|${row.device_id}`, structuredClone(row)) },
  }
}
const date = '2027-01-05', ids = dailyMapIds(date, data)
const club = (i: number) => data.maps[ids[i]].club
const wrongFor = (i: number, n = 0) => data.seasons[data.maps[ids[i]].season].filter(c => c !== club(i))[n]

// resumes after reload: a wrong first guess on map 1, then a fresh state shows it with the clue
{
  const st = fakeStore()
  const r = await dailyGuess(st, date, 'dev1', 0, wrongFor(0), data, ids)
  ok('status' in r && r.status === 'wrong', 'first wrong guess judged')
  const s = dailyState(await st.get(date, 'dev1'), ids, data)
  ok(s.slot === 0 && s.maps[0].guesses.length === 1 && !!s.maps[0].result && 'clue' in s.maps[0].result!, 'resumes after reload')
}
// a guess on a later map while one is open is refused and nothing saved
{
  const st = fakeStore()
  const r = await dailyGuess(st, date, 'dev2', 1, club(1), data, ids)
  ok('error' in r, 'out-of-order slot refused')
  ok(st.puts === 0, 'nothing saved for a refused guess')
  const bad = await dailyGuess(st, date, 'dev2', 0, 'Real Madrid', data, ids)
  ok('error' in bad && st.puts === 0, 'non-club refused, nothing saved')
}
// a full day: points match dayPoints, finished, then further guesses refused
{
  const st = fakeStore()
  const plan = [[club(0)], [wrongFor(1), club(1)], [wrongFor(2), wrongFor(2, 1)], [club(3)], [wrongFor(4), club(4)]]
  for (let i = 0; i < 5; i++) for (const g of plan[i]) await dailyGuess(st, date, 'dev3', i, g, data, ids)
  const row = (await st.get(date, 'dev3'))!
  ok(row.finished && row.points === dayPoints(ids, plan, data) && row.points === 8, `day finished with 8 points (got ${row.points})`)
  const after = await dailyGuess(st, date, 'dev3', 4, club(4), data, ids)
  ok('error' in after, 'guess after finishing refused')
  const s = dailyState(row, ids, data)
  ok(s.finished && s.points === 8 && s.maps.every(m => !!m.result), 'finished state shows all results')
}
// no club in map payload: the current daily map and a practice map name no answer
{
  const s = dailyState(null, ids, data)
  const cur = s.maps[0]
  ok(JSON.stringify(Object.keys(cur.map).sort()) === JSON.stringify(['clubs', 'id', 'season', 'shade', 'stat']) && !cur.result, 'no club in map payload (daily)')
  ok(s.maps.slice(1).every(m => !m.result), 'unplayed maps carry no result')
  const p = publicMap(practiceMapId(data), data)
  ok(JSON.stringify(Object.keys(p).sort()) === JSON.stringify(['clubs', 'id', 'season', 'shade', 'stat']), 'no club in map payload (practice)')
}

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
