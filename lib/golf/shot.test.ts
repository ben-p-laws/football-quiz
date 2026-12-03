// Run: node --experimental-strip-types --no-warnings lib/golf/shot.test.ts
// Fixed cases for the 3D mode's copy of the 2D shot rules (game-designer 014), plus the 3D path:
// no rollback at any frame rate, rest on the ball-to-pin line, yards left = |before - yards|.
// Loaded by path so Node can run this file directly without a TS loader.
const SHOT = './shot.ts', PATH = './shotPath.ts', GEN = './holeGen.ts'
const { scoreShot, calcNewBallState, finishStrokes, strokesAfter } = (await import(SHOT)) as typeof import('./shot')
const { aimAtPin, makeShot } = (await import(PATH)) as typeof import('./shotPath')
const { generateHole } = (await import(GEN)) as typeof import('./holeGen')
const { Vector2, Vector3 } = await import('three')

let fail = 0, pass = 0
function ok(cond: boolean, name: string, detail = '') { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${detail}`) } }
const hole = { number: 1, par: 4, distance: 360, hazards: [{ start: 280, end: 310 }], bunkers: [{ start: 230, end: 250 }] }
const one = (v: number) => [{ name: 'A', value: v }]

// gimme at 5
let r = scoreShot({ breakdown: one(95), remaining: 100, pastPin: false, hole })
ok(r.isGimme && !r.isHoled && !r.isOOB, 'gimme 5 short')
r = scoreShot({ breakdown: one(105), remaining: 100, pastPin: false, hole })
ok(r.isGimme, 'gimme 5 past')
r = scoreShot({ breakdown: one(94), remaining: 100, pastPin: false, hole })
ok(!r.isGimme, 'no gimme at 6')
ok(finishStrokes(2, scoreShot({ breakdown: one(97), remaining: 100, pastPin: false, hole })) === 4, 'gimme adds the tap-in')
// exact = holed
r = scoreShot({ breakdown: [{ name: 'A', value: 60 }, { name: 'B', value: 40 }], remaining: 100, pastPin: false, hole })
ok(r.isHoled && r.total === 100, 'holed exact')
// OOB at 51 past, not at 50
r = scoreShot({ breakdown: one(151), remaining: 100, pastPin: false, hole })
ok(r.isOOB && r.oobKind === 'past', 'OOB at 51 past')
ok(calcNewBallState(r, 100, false).remaining === 100, 'OOB ball stays')
ok(strokesAfter(1, r) === 3, 'OOB penalty stroke')
r = scoreShot({ breakdown: one(150), remaining: 100, pastPin: false, hole })
ok(!r.isOOB && calcNewBallState(r, 100, false).remaining === 50 && calcNewBallState(r, 100, false).pastPin, '50 past plays back')
// driver max 300: 301 is over, 300 is fine
r = scoreShot({ breakdown: one(301), remaining: 360, pastPin: false, hole })
ok(r.isOOB && r.oobKind === 'club-max', 'driver 301 over the max')
r = scoreShot({ breakdown: one(300), remaining: 400, pastPin: false, hole: { ...hole, distance: 400, hazards: [] } })
ok(!r.isOOB, 'driver 300 allowed')
// water: lands 290 yds from the tee, drop at 279
r = scoreShot({ breakdown: one(290), remaining: 360, pastPin: false, hole })
ok(r.isOOB && r.oobKind === 'water' && r.waterDropRemaining === 360 - 279, 'water drop', JSON.stringify(r))
// water is approach side only
r = scoreShot({ breakdown: one(20), remaining: 40, pastPin: true, hole })
ok(!r.isOOB, 'no water from past the pin')
// bunker lie: lands 240 yds from the tee
r = scoreShot({ breakdown: one(240), remaining: 360, pastPin: false, hole })
ok(r.isInBunker && !r.isOOB, 'bunker lie')
// already in the bunker: a short shot staying in it is not a new bunker
r = scoreShot({ breakdown: one(5), remaining: 120, pastPin: false, hole })
ok(!r.isInBunker, 'no new bunker from the bunker')

// holeGen: seeded, valid
for (let s = 1; s < 200; s++) {
  const h = generateHole(s)
  const h2 = generateHole(s)
  ok(JSON.stringify(h) === JSON.stringify(h2), `seeded ${s}`)
  const dz = h.par === 3 ? [160, 240] : h.par === 4 ? [320, 380] : [430, 500]
  ok(h.distance >= dz[0] && h.distance <= dz[1], `distance par ${h.par}`, String(h.distance))
  ok(h.hazards[0].end <= h.distance - 20, 'hazard clear of pin')
}

// 3D path: rollback 0 at three frame rates, rest on the ball-to-pin line, yards left after = |before - yards|
const YD = 0.9144, flat = () => 0, R = 0.0427
const pin = new Vector2(3.2, -330)
const shots: { from: [number, number]; yards: number }[] = [
  { from: [0, 0], yards: 250 }, { from: [0, 0], yards: 300 }, { from: [1, -200], yards: 130 }, { from: [2, -310], yards: 30 },
]
for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
  for (const sh of shots) {
    const pos = new Vector2(...sh.from)
    const a = aimAtPin({ pos, pin, yards: sh.yards, YD, onGreen: (x, z) => Math.hypot(x - pin.x, z - pin.y) < 15 })
    const path = makeShot({ from: new Vector3(pos.x, R, pos.y), aim: a.rest, yards: sh.yards, heightAt: flat, ballR: R, roll: a.roll })
    let sMax = -1e9, rollback = 0, maxOff = 0
    for (let t = 0; t <= path.dur + dt; t += dt) {
      const q = path.at(t), dx = q.pos.x - pos.x, dz = q.pos.z - pos.y
      const s = dx * a.dir.x + dz * a.dir.y
      sMax = Math.max(sMax, s); rollback = Math.max(rollback, sMax - s)
      maxOff = Math.max(maxOff, Math.abs(dx * a.dir.y - dz * a.dir.x))
    }
    const end = path.at(path.dur + 1).pos
    const leftAfter = Math.hypot(end.x - pin.x, end.z - pin.y) / YD
    ok(rollback < 1e-9, `rollback 0 dt ${dt.toFixed(4)} ${sh.yards}`, String(rollback))
    ok(maxOff < 0.01, `on the line ${sh.yards}`, String(maxOff))
    ok(Math.abs(leftAfter - Math.abs(a.left - sh.yards)) < 0.01, `yds left after ${sh.yards}`, `${leftAfter} vs ${Math.abs(a.left - sh.yards)}`)
  }
}

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
export {}
