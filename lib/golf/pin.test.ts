// Run: node --experimental-strip-types --no-warnings lib/golf/pin.test.ts
export {}
// Closest to the pin, 5 par 3s, best 3 count, out of bounds = 100 yds (spec 2026-12-22).
const P = './pin.ts'
const { PIN_HOLES, PIN_COUNTED, PIN_OOB_YDS, pinFormat, shotYards, countedShots, pinTotal, pinHoleSeed } =
  (await import(P)) as typeof import('./pin')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(PIN_HOLES===5 && PIN_COUNTED===3 && PIN_OOB_YDS===100,'5 holes, best 3, 100 yd penalty')
ok(pinFormat('2026-12-22')==='single','today keeps the one-shot board (entries already on it)')
ok(pinFormat('2026-12-23')==='five' && pinFormat('2027-03-01')==='five','five shots from the day after')
ok(shotYards(12,false)===12,'on the green: its distance')
ok(shotYards(0,false)===0,'holed: 0')
ok(shotYards(163,false)===100 && shotYards(101,false)===100,'short of the green counts at most 100')
ok(shotYards(40,true)===100 && shotYards(null,true)===100 && shotYards(null,false)===100,'OOB or no distance: 100')
ok(pinTotal([4,7,12,30,100])===23,'sum of the best three')
ok(pinTotal([100,100,100,100,5])===205,'penalties count when fewer than three land')
ok(pinTotal([0,0,0,9,9])===0,'three holed = 0')
const c=countedShots([30,4,100,12,7])
ok(c.length===3 && c.includes(1) && c.includes(3) && c.includes(4),'indexes of the best three')
const tie=countedShots([5,5,5,5,9])
ok(tie.length===3 && tie.join()==='0,1,2','ties: earliest shots count')
ok(pinHoleSeed('2026-12-23',0)!==pinHoleSeed('2026-12-23',1) && pinHoleSeed('2026-12-23',2)===pinHoleSeed('2026-12-23',2),'per-hole seeds differ, same day repeats')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
