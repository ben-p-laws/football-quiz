// Run: node --experimental-strip-types --no-warnings lib/golf/putt.test.ts
export {}
// Putting gauntlet: 10 putts, one pick each, target 10–20, safe zone ±10 down to ±1,
// a miss fails the hole and counts 10 towards the tiebreak (spec 2026-12-23).
const P = './putt.ts'
const { PUTT_ROUNDS, PUTT_MISS, PUTT_MAX_POINTS, PUTT_PL_COUNT, puttLeagues, puttPoints, puttZone, puttTarget, puttSeed, scorePutt, puttTotals, puttRanks, validPuttEntry } =
  (await import(P)) as typeof import('./putt')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(PUTT_ROUNDS===10 && PUTT_MISS===10,'10 putts, a miss counts 10')
ok(puttZone(0)===10 && puttZone(1)===9 && puttZone(9)===1,'zone ±10 on putt 1 down to ±1 on putt 10')
const ts=Array.from({length:10},(_,i)=>puttTarget('2026-12-23',i))
ok(ts.every(t=>Number.isInteger(t)&&t>=10&&t<=20),'targets are whole numbers 10–20')
ok(new Set(ts).size>1,'targets vary across the day')
ok(puttTarget('2026-12-23',3)===puttTarget('2026-12-23',3),'same target for everyone')
let all=new Set<number>(); for(let d=1;d<=28;d++) for(let i=0;i<10;i++) all.add(puttTarget(`2027-02-${String(d).padStart(2,'0')}`,i))
ok(all.has(10)&&all.has(20),'both ends of the range come up')
ok(puttSeed('2026-12-23',0)!==puttSeed('2026-12-23',1),'per-putt seeds differ')
ok(JSON.stringify(scorePutt(15,15,9))==='{"distance":0,"made":true}','exact is made')
ok(JSON.stringify(scorePutt(24,14,0))==='{"distance":10,"made":true}','edge of the zone is made')
ok(JSON.stringify(scorePutt(25,14,0))==='{"distance":11,"made":false}','one past the zone misses')
ok(JSON.stringify(scorePutt(13,14,9))==='{"distance":1,"made":true}','±1 on the last putt')
ok(scorePutt(12,14,9).made===false,'2 off on the last putt misses')
const t=puttTotals([{distance:0,made:true},{distance:3,made:true},{distance:40,made:false},{distance:11,made:false}])
ok(t.made===2 && t.totalDistance===23,'misses count 10, made putts their distance')
// Points (2026-12-26): putt 1 is worth 1, putt 2 worth 2 … putt 10 worth 10; 55 for all ten
ok(puttPoints(0)===1 && puttPoints(4)===5 && puttPoints(9)===10,'each level is worth one more point')
ok(PUTT_MAX_POINTS===55,'55 points for all ten')
ok(t.points===3,'points are the levels made: putts 1 and 2 make 3')
const late=puttTotals([{distance:20,made:false},{distance:20,made:false},{distance:0,made:true}])
ok(late.points===3 && late.made===1,'making putt 3 alone is worth 3')
const all10=puttTotals(Array.from({length:10},()=>({distance:0,made:true})))
ok(all10.points===55 && all10.made===10,'all ten made scores 55')
const r=puttRanks([{made:3,points:20,total_distance:50},{made:5,points:15,total_distance:30},{made:3,points:20,total_distance:40},{made:3,points:20,total_distance:50}])
ok(r.join()==='2,4,1,2','more points rank first, then lower distance, full ties share')
ok(puttRanks([{made:4,total_distance:30},{made:2,points:9,total_distance:10}]).join()==='2,1','older rows with no points rank by putts made')
ok(validPuttEntry(10,0,55) && validPuttEntry(0,100,0) && validPuttEntry(1,90,10) && validPuttEntry(3,50,6),'valid entries')
ok(!validPuttEntry(11,0,55) && !validPuttEntry(-1,5,0) && !validPuttEntry(5,101,30) && !validPuttEntry(5.5,3,20) && !validPuttEntry(5,2.5,20),'out of range or fractions rejected')
ok(!validPuttEntry(1,90,11) && !validPuttEntry(3,50,5) && !validPuttEntry(3,50,28) && !validPuttEntry(2,60,56),'points that the putts made can\'t add up to are rejected')

// One league per putt, 7 of 10 in the Premier League (league 0), the rest one other league each
ok(PUTT_PL_COUNT===7,'7 PL putts')
let plOk=true, otherOk=true, varied=new Set<string>()
for(let d=1;d<=28;d++){ const ls=puttLeagues(`2027-03-${String(d).padStart(2,'0')}`)
  if(ls.length!==10||ls.filter(l=>l===0).length!==7) plOk=false
  if(ls.some(l=>!Number.isInteger(l)||l<0||l>4)) otherOk=false
  varied.add(ls.join()) }
ok(plOk,'every day: 10 putts, exactly 7 PL')
ok(otherOk,'every league is one of the five')
ok(varied.size>5,'which putts are non-PL varies by day')
ok(puttLeagues('2026-12-24').join()===puttLeagues('2026-12-24').join(),'same for everyone')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
