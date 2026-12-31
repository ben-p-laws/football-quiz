// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/daily-run/top.test.ts
export {}
// Today's board on a daily finish screen: top 5 plus your row
const T = './top.ts'
const { dailyTop } = (await import(T)) as typeof import('./top')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }
const row = (n: string, score: number, me = false) => ({ player_name: n, score, me })
const sig = (t: ReturnType<typeof dailyTop>) => t.map(e => `${e.pos}:${e.name}:${e.score}${e.mine ? '*' : ''}`).join(' ')

// Higher is better (Perfect Player)
const hi = [row('a', 950), row('b', 900), row('c', 880), row('d', 850), row('e', 800), row('f', 790), row('g', 700)]
ok(sig(dailyTop([], 870, false)) === '1:This game:870*', 'empty board shows this game first')
ok(sig(dailyTop(hi, 890, false)) === '1:a:950 2:b:900 3:This game:890* 4:c:880 5:d:850', 'unsaved game slots in and pushes the rest down')
ok(sig(dailyTop(hi, 600, false)) === '1:a:950 2:b:900 3:c:880 4:d:850 5:e:800 8:This game:600*', 'unsaved game below the top 5 goes after it with its place')
ok(sig(dailyTop(hi, 990, false)) === '1:This game:990* 2:a:950 3:b:900 4:c:880 5:d:850', 'unsaved best game goes first')
ok(sig(dailyTop(hi, 900, false)) === '1:a:950 2:This game:900* 3:b:900 4:c:880 5:d:850', 'a tie ranks level-first, as in Ultimate Club')

// Saved: your own row is marked, and shown under the top 5 when you are lower
const mine = hi.map((r, i) => i === 6 ? { ...r, me: true } : r)
ok(sig(dailyTop(mine, 700, false)) === '1:a:950 2:b:900 3:c:880 4:d:850 5:e:800 7:g:700*', 'your row under the top 5')
const top2 = hi.map((r, i) => i === 1 ? { ...r, me: true } : r)
ok(sig(dailyTop(top2, 900, false)) === '1:a:950 2:b:900* 3:c:880 4:d:850 5:e:800', 'your row inside the top 5, no extra row')

// Lower is better (Ultimate Club)
const lo = [row('a', 10), row('b', 14), row('c', 20)]
ok(sig(dailyTop(lo, 12, true)) === '1:a:10 2:This game:12* 3:b:14 4:c:20', 'lower is better')
ok(dailyTop(hi, 600, false).length === 6, 'never more than 6 rows')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
