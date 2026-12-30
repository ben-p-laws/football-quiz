// Run: node --experimental-strip-types --no-warnings lib/golf/chip.test.ts
export {}
// Chip-on (spec 2026-12-30): one question, target 30–60, 10 chips each ±10; a miss counts 20 to the tiebreak
const C = './chip.ts'
const { CHIP_ROUNDS, CHIP_ZONE, CHIP_MISS, chipTarget, chipSeed, scoreChip, chipTotals, chipRanks, sortChipRows, validChipEntry } =
  (await import(C)) as typeof import('./chip')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(CHIP_ROUNDS===10 && CHIP_ZONE===10 && CHIP_MISS===20,'10 chips, ±10, a miss counts 20')
const ts=new Set<number>(); for(let d=1;d<=28;d++) for(const m of ['01','02','03']) ts.add(chipTarget(`2027-${m}-${String(d).padStart(2,'0')}`))
ok([...ts].every(t=>Number.isInteger(t)&&t>=30&&t<=60),'targets are whole numbers 30–60')
ok(ts.has(30)&&ts.has(60)&&ts.size>15,'the whole range comes up')
ok(chipTarget('2026-12-30')===chipTarget('2026-12-30'),'same target for everyone')
ok(chipSeed('2026-12-30')!==chipSeed('2026-12-31'),'a new seed each day')
ok(JSON.stringify(scoreChip(45,45))==='{"distance":0,"made":true}','exact is made')
ok(scoreChip(55,45).made && scoreChip(35,45).made,'edge of the zone is made, either side')
ok(!scoreChip(56,45).made && !scoreChip(34,45).made,'one past the zone misses')
const t=chipTotals([{distance:3,made:true},{distance:10,made:true},{distance:0,made:true},{distance:22,made:false}])
ok(t.made===3 && t.totalDistance===33,'made chips count their distance, a miss counts 20')
const all=chipTotals(Array.from({length:10},()=>({distance:40,made:false})))
ok(all.made===0 && all.totalDistance===200,'ten misses: 0 made, 200')
const rows=[{made:4,total_distance:20},{made:6,total_distance:40},{made:4,total_distance:12},{made:4,total_distance:20}]
ok(chipRanks(rows).join()==='3,1,2,3','more chips first, then less distance, ties share')
ok(sortChipRows(rows).map(r=>r.made+':'+r.total_distance).join()==='6:40,4:12,4:20,4:20','sorted best first')
ok(validChipEntry(10,0) && validChipEntry(0,200) && validChipEntry(10,100) && validChipEntry(3,140) && validChipEntry(3,170),'valid entries')
ok(!validChipEntry(11,0) && !validChipEntry(-1,0) && !validChipEntry(3,139) && !validChipEntry(3,171) && !validChipEntry(0,199) && !validChipEntry(2.5,3),'impossible entries rejected')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
