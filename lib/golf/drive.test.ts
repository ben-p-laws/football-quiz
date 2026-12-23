// Run: node --experimental-strip-types --no-warnings lib/golf/drive.test.ts
export {}
// Longest drive: one shot, 3 picks, highest total wins, ties share a rank (spec 2026-12-23).
const P = './drive.ts'
const { validDrive, driveRanks, driveSeed } = (await import(P)) as typeof import('./drive')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }

ok(validDrive(0) && validDrive(412) && validDrive(5000),'whole numbers from 0 are valid, no upper limit in play')
ok(!validDrive(-1) && !validDrive(12.5) && !validDrive(NaN) && !validDrive('300' as unknown as number),'negatives, fractions, non-numbers rejected')
ok(!validDrive(1_000_001),'absurd totals rejected')
ok(driveRanks([900,850,850,700]).join()==='1,2,2,4','ties share a rank, next rank skips')
ok(driveRanks([500,500,500]).join()==='1,1,1','all tied')
ok(driveRanks([]).length===0,'empty board')
ok(driveSeed('2026-12-23')!==driveSeed('2026-12-24') && driveSeed('2026-12-23')===driveSeed('2026-12-23'),'seed per day')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
