// Run: node --experimental-strip-types --no-warnings lib/golf/weeklyClient.test.ts
// Played days and the pending-holes queue for the weekly board (spec 2026-12-10).
const C = './weeklyClient.ts'
const { markPlayed, playedDays, queueHoles, flushPending, recordedMark, setRecordedMark } = (await import(C)) as typeof import('./weeklyClient')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }
function mem() { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
const pending = (kv: ReturnType<typeof mem>) => JSON.parse(kv.getItem('golf_weekly_pending') ?? '[]').length as number
const holes = (n: number) => Array.from({ length: n }, () => ({ par: 4, strokes: 4 }))

{ const kv = mem(); const d = '2026-12-10'
  markPlayed(kv, d); markPlayed(kv, d)
  ok(playedDays(kv).length === 1 && playedDays(kv)[0] === '2026-12-10', 'markPlayed dedupes a day') }

{ const kv = mem(); let calls = 0
  queueHoles(kv, holes(5))
  await flushPending(kv, async () => { calls++; return 200 }, '')
  ok(calls === 0 && pending(kv) === 5, 'no name: nothing posted, queue kept') }

{ const kv = mem(); const sizes: number[] = []
  queueHoles(kv, holes(9)); queueHoles(kv, holes(12))
  await flushPending(kv, async h => { sizes.push(h.length); return 200 }, 'Ben')
  ok(sizes.join(',') === '18,3' && pending(kv) === 0, 'posts in chunks of 18 and empties the queue') }

{ const kv = mem(); let calls = 0
  queueHoles(kv, holes(21))
  await flushPending(kv, async () => { calls++; return 429 }, 'Ben')
  ok(calls === 1 && pending(kv) === 21, '429 stops and keeps the queue') }

{ const kv = mem()
  queueHoles(kv, holes(3))
  await flushPending(kv, async () => 400, 'Ben')
  ok(pending(kv) === 0, '400 drops the invalid chunk') }

{ const kv = mem()
  queueHoles(kv, holes(3))
  await flushPending(kv, async () => { throw new Error('offline') }, 'Ben')
  ok(pending(kv) === 3, 'network error keeps the queue') }

{ const kv = mem()
  ok(recordedMark(kv,'h2h:ABC')===0,'no mark: 0')
  setRecordedMark(kv,'h2h:ABC',18)
  ok(recordedMark(kv,'h2h:ABC')===18,'mark survives (reload of the same match)')
  ok(recordedMark(kv,'h2h:XYZ')===0,'another match starts at 0') }

console.log(`${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)

export {}
