// The 3D ball path for one shot (game-designer 014), ported from the prototype's camera-rig.js.
// Ben, 2026-12-02: no backspin (distance along the shot line never decreases) and every shot aims at the pin.
// Only imports three, so the node test can load it.
import { Vector2, Vector3, MathUtils } from 'three'

/**
 * The rest point of a shot on the straight line from the ball to the pin.
 * pos/pin are x,z in metres. `yards` is the quiz total; `holed` puts the ball in the cup.
 * Overshoot finishes past the pin on the same line (2D calcNewBallState), so the yards left
 * afterwards are always |yards left before - yards|.
 * onGreen(x,z) keeps an approach's landing on the green when it finishes on the green.
 */
export function aimAtPin({ pos, pin, yards, YD, onGreen, holed = false }: {
  pos: Vector2; pin: Vector2; yards: number; YD: number; onGreen?: (x: number, z: number) => boolean; holed?: boolean
}) {
  const left = pos.distanceTo(pin) / YD
  const dir = left > 0.01 ? new Vector2().subVectors(pin, pos).normalize() : new Vector2(0, -1)
  const rest = holed ? pin.clone() : pos.clone().addScaledVector(dir, yards * YD)
  const d = rest.distanceTo(pos)
  let roll = MathUtils.clamp(0.12 * d, 0.4, 18)
  if (onGreen && onGreen(rest.x, rest.y)) {
    let s = 0 // walk back from the rest point to the green's edge
    while (s < roll && onGreen(rest.x - dir.x * (s + 0.5), rest.y - dir.y * (s + 0.5))) s += 0.5
    roll = Math.max(0.6, Math.min(roll, s - 0.5))
  }
  return { rest, dir, roll, left }
}

export type ShotPath = {
  at: (time: number) => { pos: Vector3; phase: 'carry' | 'hop' | 'roll'; done: boolean; s: number }
  dur: number; heading: Vector3; dist: number; landT: number; landS: number; start: Vector2; line: Vector2
}

/**
 * Carry, two small forward hops, then a forward roll. s(t) never decreases:
 * the carry ease 1.6u - 0.6u^2 is increasing on [0,1], and the hops and roll only add.
 * `noRoll` lands the ball and stops it (water).
 */
export function makeShot({ from, aim, yards, heightAt, ballR, roll, noRoll = false }: {
  from: Vector3; aim: Vector2; yards: number; heightAt: (x: number, z: number) => number; ballR: number; roll?: number; noRoll?: boolean
}): ShotPath {
  const S0 = new Vector2(from.x, from.z), d = aim.distanceTo(S0)
  const H2 = d > 0.01 ? new Vector2().subVectors(aim, S0).normalize() : new Vector2(0, -1)
  const apex = Math.min(32, Math.max(0.6, yards * 0.1))
  const Tc = 1.4 + yards / 220
  let rl = noRoll ? 0 : Math.min(d * 0.6, roll ?? MathUtils.clamp(0.12 * d, 0.4, 18))
  if (rl < 0) rl = 0
  const sL = d - rl
  const hops = noRoll ? [] : [{ ds: rl * 0.3, h: Math.min(1.2, apex * 0.05), T: 0.42 }, { ds: rl * 0.12, h: Math.min(0.3, apex * 0.015), T: 0.22 }]
  const Tr = noRoll ? 0.001 : 0.6 + Math.sqrt(rl) * 0.35
  type Phase = [number, number, number, number, number, 'carry' | 'hop' | 'roll']
  const ph: Phase[] = []; let t = 0, s = 0
  ph.push([t, t += Tc, s, s = sL, apex, 'carry'])
  for (const hp of hops) ph.push([t, t += hp.T, s, s += hp.ds, hp.h, 'hop'])
  ph.push([t, t += Tr, s, d, 0, 'roll'])
  const dur = t, p = new Vector3()
  const g0 = Math.max(0, from.y - ballR - heightAt(from.x, from.z)) // tee height above turf
  function at(time: number) {
    const tt = Math.min(time, dur)
    const k = ph.find(q => tt <= q[1]) || ph[ph.length - 1]
    const u = MathUtils.clamp((tt - k[0]) / Math.max(1e-6, k[1] - k[0]), 0, 1)
    let sNow: number, h: number
    if (k[5] === 'carry') { sNow = k[2] + (k[3] - k[2]) * (1.6 * u - 0.6 * u * u); h = k[4] * 4 * u * (1 - u) + g0 * (1 - u) }
    else if (k[5] === 'hop') { sNow = k[2] + (k[3] - k[2]) * u; h = k[4] * 4 * u * (1 - u) }
    else { const e = 1 - (1 - u) * (1 - u); sNow = k[2] + (k[3] - k[2]) * e; h = 0 }
    const x = S0.x + H2.x * sNow, z = S0.y + H2.y * sNow
    p.set(x, heightAt(x, z) + ballR + h, z)
    return { pos: p, phase: k[5], done: time >= dur, s: sNow }
  }
  return { at, dur, heading: new Vector3(H2.x, 0, H2.y), dist: d, landT: Tc, landS: sL, start: S0, line: H2 }
}
