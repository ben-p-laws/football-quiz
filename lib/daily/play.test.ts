// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/daily/play.test.ts
export {}
// Daily play (plan 2026-12-31, Task 4): one pick at a time, saved before the next card, replays refused
const E = './engines.ts', P = './play.ts', R = '../minimise-rank.ts'
const { ENGINES } = (await import(E)) as typeof import('./engines')
const { view, playPick } = (await import(P)) as typeof import('./play')
type Entry = import('./play').Entry

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }
const isErr = (r: unknown): r is { error: string } => !!r && 'error' in (r as object)

const date = '2027-01-05', dev = 'testdevice01'

// view(null): card 0, index 0
{
  const v = view(null, 'club', date)
  ok(v.index === 0 && v.total === 8 && !v.finished && v.score === null, 'view(null) fresh')
  ok(JSON.stringify(v.card) === JSON.stringify(ENGINES.club.card(date, 0)), 'view(null) shows card 0')
}
// first pick on null creates an entry with 1 pick; replay of index 0 is stale
{
  const cat = ((await import(R)) as typeof import('../minimise-rank')).CLUB_CATS
  const r = playPick(null, 'club', date, dev, 0, { category: cat[0] })
  ok(!isErr(r) && (r as Entry).picks.length === 1 && !(r as Entry).finished && (r as Entry).device_id === dev, 'first pick creates entry')
  const again = playPick(r as Entry, 'club', date, dev, 0, { category: cat[1] })
  ok(isErr(again) && again.error === 'stale' && (r as Entry).picks.length === 1, 'replay index 0 is stale')
  const skip = playPick(r as Entry, 'club', date, dev, 5, { category: cat[1] })
  ok(isErr(skip) && skip.error === 'stale', 'skipping ahead is stale')
  const bad = playPick(r as Entry, 'club', date, dev, 1, { category: 'nope' })
  ok(isErr(bad) && bad.error === 'bad-category', 'engine error passes through')
  // play to the end
  let e = r as Entry
  for (let i = 1; i < 8; i++) { const n = playPick(e, 'club', date, dev, i, { category: cat[i] }); if (isErr(n)) { ok(false, `pick ${i}: ${n.error}`); break } e = n }
  ok(e.picks.length === 8 && e.finished, 'finished after total picks')
  ok(e.score === ENGINES.club.score(date, e.picks), 'score is the engine score')
  const v = view(e, 'club', date)
  ok(v.finished && v.card === null && v.index === 8 && v.score === e.score, 'finished view has no card')
  const after = playPick(e, 'club', date, dev, 8, { category: cat[0] })
  ok(isErr(after) && after.error === 'finished', 'pick after finishing is refused')
  const mid = view(r as Entry, 'club', date)
  ok(mid.index === 1 && JSON.stringify(mid.card) === JSON.stringify(ENGINES.club.card(date, 1)), 'view mid shows next card')
}
console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
