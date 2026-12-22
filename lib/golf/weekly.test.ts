// Run: node --experimental-strip-types --no-warnings lib/golf/weekly.test.ts
// Weekly Stableford scoring, Europe/London week boundaries, streak and rate limit (spec 2026-12-10).
const W = './weekly.ts'
const { stablefordPoints, tallyHoles, validateHoles, londonDate, weekStartLondon, daysLeftInWeek, streakFrom, missedDays, isRateLimited } =
  (await import(W)) as typeof import('./weekly')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(stablefordPoints(4,2)===4 && stablefordPoints(5,2)===4,'eagle or better = 4')
ok(stablefordPoints(4,3)===3 && stablefordPoints(4,4)===2 && stablefordPoints(4,5)===1,'birdie/par/bogey')
ok(stablefordPoints(4,6)===0 && stablefordPoints(3,9)===0,'double bogey or worse = 0')
const t=tallyHoles([{par:4,strokes:2},{par:3,strokes:2},{par:5,strokes:5},{par:4,strokes:7}])
ok(t.points===9 && t.holes===4 && t.eagles===1 && t.birdies===1 && t.pars===1,'tally')
ok(validateHoles([{par:4,strokes:3}])!==null,'valid')
ok(validateHoles([{par:6,strokes:3}])===null && validateHoles([{par:2,strokes:3}])===null,'par 3-5')
ok(validateHoles([{par:4,strokes:0}])===null && validateHoles([{par:4,strokes:2.5}])===null,'strokes int >=1')
ok(validateHoles([])===null && validateHoles(Array(19).fill({par:4,strokes:4}))===null && validateHoles('x')===null,'1-18 holes')
// GMT: Sun 2026-12-13 23:30Z vs Mon 2026-12-14 00:30Z
ok(weekStartLondon(new Date('2026-12-13T23:30:00Z'))==='2026-12-07','GMT sunday night')
ok(weekStartLondon(new Date('2026-12-14T00:30:00Z'))==='2026-12-14','GMT monday')
// BST (UTC+1): Mon 2026-06-15 00:30 London = 2026-06-14T23:30Z
ok(weekStartLondon(new Date('2026-06-14T23:30:00Z'))==='2026-06-15','BST monday 00:30 london')
ok(londonDate(new Date('2026-06-14T23:30:00Z'))==='2026-06-15','london date in BST')
ok(daysLeftInWeek(new Date('2026-12-14T12:00:00Z'))===7 && daysLeftInWeek(new Date('2026-12-13T12:00:00Z'))===1,'days left')
ok(streakFrom(['2026-12-08','2026-12-09'],'2026-12-10')===2,'not played today yet keeps streak')
ok(streakFrom(['2026-12-08','2026-12-09','2026-12-10'],'2026-12-10')===3,'played today')
ok(streakFrom(['2026-12-07','2026-12-08'],'2026-12-10')===0,'one whole missed day ends it')
const long=Array.from({length:400},(_,i)=>new Date(Date.UTC(2026,11,10)-i*864e5).toISOString().slice(0,10))
ok(streakFrom(long,'2026-12-10')===400,'no 365 cap')
ok(missedDays(['2026-12-09'],'2026-12-10')===0 && missedDays(['2026-12-07'],'2026-12-10')===2 && missedDays([],'2026-12-10')===0,'missed days with 1-day grace')
const now=new Date('2026-12-10T12:00:00Z')
ok(isRateLimited(new Date(now.getTime()-60e3),now,9) && !isRateLimited(new Date(now.getTime()-300e3),now,9) && !isRateLimited(null,now,18),'rate limit 30s/hole')

// Recording a finished game (review fixes): conceded H2H holes come from the per-hole strokes; start after holes already recorded
{ const { holesToRecord } = (await import(W)) as typeof import('./weekly')
  const r=holesToRecord([4,null,5],[4,4,3],0,[undefined,{me:5},undefined])
  ok(JSON.stringify(r)===JSON.stringify([{par:4,strokes:4},{par:4,strokes:5},{par:3,strokes:5}]),'conceded hole recorded from per-hole strokes')
  ok(holesToRecord([4,4,3,3],[4,4,3,4],3).length===1 && holesToRecord([4,4,3,3],[4,4,3,4],3)[0].par===4,'starts after holes already recorded')
  ok(holesToRecord([null],[4],0).length===0,'hole with no strokes skipped') }

// Handicap decay on the board: stored index keeps losing 0.15 a day after the row's last update
{ const { boardIndex } = (await import(W)) as typeof import('./weekly')
  ok(boardIndex(4.1,'2026-12-10T20:00:00Z',1,'2026-12-10')===4.1,'no decay on the day of the update')
  ok(boardIndex(4.1,'2026-12-10T20:00:00Z',1,'2026-12-11')===4.1,'one day of grace after a played day')
  ok(boardIndex(4.1,'2026-12-10T20:00:00Z',1,'2026-12-15')===3.5,'played then 4 missed days = -0.6')
  ok(boardIndex(4.1,'2026-12-10T20:00:00Z',0,'2026-12-11')===4,'grace already used when the streak was 0')
  ok(boardIndex(4.1,'2026-10-25T12:00:00Z',1,'2026-12-15')===-3.4,'51 days away = 50 missed days')
  ok(boardIndex(2,'2026-07-10T23:30:00Z',1,'2026-07-12')===2,'update just after London midnight counts as that day')
  ok(boardIndex(1.2,'2026-12-12T10:00:00Z',null,'2026-12-12')===1.2,'old rows with no streak') }

console.log(`${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)

export {}
