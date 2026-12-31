// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/daily-run/done.test.ts
export {}
// Daily Run: which steps count as played today
const D = './done.ts'
const { doneFrom, GOLF_KEYS } = (await import(D)) as typeof import('./done')
type Id = import('./steps').RunStepId

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }
const sig = (s: Set<Id>) => [...s].sort().join()
const utc = new Date().toISOString().slice(0, 10)
const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10)

ok(GOLF_KEYS.map(([id, k]) => `${id}:${k}`).join() === 'pin:golf_daily_,drive:golf_daily_drive_,putt:golf_daily_putt_,chip:golf_daily_chip_', 'golf keys')
ok(doneFrom({ golfKeys: [], goalmapFinished: false, daily: {} }).size === 0, 'nothing played')
ok(sig(doneFrom({ golfKeys: [`golf_daily_${utc}`, `golf_daily_putt_${utc}`], goalmapFinished: false, daily: {} })) === 'pin,putt', 'golf from today\'s keys')
ok(doneFrom({ golfKeys: [`golf_daily_${yesterday}`, `golf_daily_chip_${yesterday}`], goalmapFinished: false, daily: {} }).size === 0, 'yesterday\'s golf keys do not count')
ok(doneFrom({ golfKeys: [`golf_daily_round_${utc}`], goalmapFinished: false, daily: {} }).size === 0, 'the 3-hole shootout is not a run step')
ok(sig(doneFrom({ golfKeys: [], goalmapFinished: true, daily: {} })) === 'goalmap', 'goal map')
ok(sig(doneFrom({ golfKeys: [], goalmapFinished: false, daily: { club: true, p10: false, fpl: true } })) === 'club,fpl', 'server dailies')
const all = doneFrom({ golfKeys: GOLF_KEYS.map(([, k]) => k + utc), goalmapFinished: true, daily: { club: true, p10: true, fpl: true } })
ok(all.size === 8, 'all eight')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
