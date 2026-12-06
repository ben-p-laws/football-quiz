// Behind-the-ball camera rig, ported from the prototype's camera-rig.js (014 ## Updates).
// Ben, 2026-12-02: "the camera should always follow the ball, never going ahead or on top, it should always stay behind."
//  - heading is locked per shot from the start point to the aim point, never read from live ball velocity
//  - every motion is a critically damped spring (no overshoot), frame-rate independent
//  - between shots the camera orbits round the ball to the new heading (shortest arc), never cuts or flips
//  - guards: camera >= 2.5 m behind the ball along the heading, never steeper than 35 degrees above it
import * as THREE from 'three'

type S = { x: number; v: number }
/** Critically damped spring, implicit step: stable at any dt, never overshoots. */
export function spring(s: S, target: number, omega: number, dt: number) {
  const f = 1 + 2 * dt * omega, oo = omega * omega, hoo = dt * oo, hhoo = dt * hoo, inv = 1 / (f + hhoo)
  const x = (f * s.x + dt * s.v + hhoo * target) * inv, v = (s.v + hoo * (target - s.x)) * inv
  s.x = x; s.v = v; return x
}
const mk = (x: number): S => ({ x, v: 0 })
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const yawOf = (dx: number, dz: number) => Math.atan2(dx, dz)
export const dirOf = (yaw: number) => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))

export type RigCheck = {
  frames: number; fail: { viewZ: number; behind: number; overhead: number; offscreen: number; yawFlip: number }
  minBehind: number; maxPitchDeg: number; maxYawRateDeg: number
}

export function createCameraRig({ camera, heightAt, ballR }: { camera: THREE.PerspectiveCamera; heightAt: (x: number, z: number) => number; ballR: number }) {
  const A = { dist: 4.6, h: 1.55, k: 0, ahead: 70 }   // address: standing behind the ball, eye height
  const F = { dist: 9, h: 2.6, k: 0.5, ahead: 9 }     // shot follow: further back, rises with the ball
  const MIN_BEHIND = 2.5, MAX_PITCH = THREE.MathUtils.degToRad(35)
  const st = { yaw: mk(0), mix: mk(0), fx: mk(0), fy: mk(0), fz: mk(0), ah: mk(70), cp: mk(0) }
  // compact address (015 fix): on short phone screens step back and crouch a little, so the ball and the flag
  // both fit between the top bar and the panel. 0 = normal, 1 = 6.6 m back at 0.95 m.
  let compactTarget = 0
  let aheadTarget = 70
  let targetYaw = 0, shotHeading: THREE.Vector3 | null = null, mixTarget = 0
  const follow = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3()

  function update(dt: number, ball: THREE.Vector3) {
    spring(st.yaw, st.yaw.x + wrap(targetYaw - st.yaw.x), 2.5, dt)
    const m = spring(st.mix, mixTarget, 3.0, dt)
    const aAhead = spring(st.ah, aheadTarget, 2.5, dt)
    const c = spring(st.cp, compactTarget, 3.0, dt), aDist = A.dist + 2.0 * c, aH = A.h - 0.6 * c
    const P = { dist: aDist + (F.dist - aDist) * m, h: aH + (F.h - aH) * m, k: A.k + (F.k - A.k) * m, ahead: aAhead + (F.ahead - aAhead) * m }
    const H = dirOf(st.yaw.x)
    const om = 4 + 8 * m
    follow.set(spring(st.fx, ball.x, om, dt), spring(st.fy, ball.y, om, dt), spring(st.fz, ball.z, om, dt))
    // guard 1: the follow point may never lead the ball by more than (dist - MIN_BEHIND) along the heading
    const lead = tmp.subVectors(follow, ball).dot(H), maxLead = P.dist - MIN_BEHIND
    if (lead > maxLead) { follow.addScaledVector(H, maxLead - lead); st.fx.x = follow.x; st.fz.x = follow.z }
    const cx = follow.x - H.x * P.dist, cz = follow.z - H.z * P.dist
    const gB = heightAt(follow.x, follow.z), gC = heightAt(cx, cz)
    let cy = Math.max(gC + 0.6, gB + P.h + P.k * Math.max(0, follow.y - gB - ballR))
    // guard 2: never steeper than MAX_PITCH above the ball
    cy = Math.min(cy, ball.y + Math.hypot(ball.x - cx, ball.z - cz) * Math.tan(MAX_PITCH))
    camera.position.set(cx, cy, cz)
    const ax = follow.x + H.x * P.ahead, az = follow.z + H.z * P.ahead
    const bx = ball.x + H.x * 3, bz = ball.z + H.z * 3
    const lx = ax + (bx - ax) * m, lz = az + (bz - az) * m
    look.set(lx, (heightAt(ax, az) + 1.2) * (1 - m) + ball.y * m, lz)
    camera.lookAt(look)
  }

  const C: RigCheck = { frames: 0, fail: { viewZ: 0, behind: 0, overhead: 0, offscreen: 0, yawFlip: 0 }, minBehind: Infinity, maxPitchDeg: -90, maxYawRateDeg: 0 }
  let lastYaw: number | null = null
  const ndc = new THREE.Vector3(), fwdV = new THREE.Vector3(), b = new THREE.Vector3()

  const rig = {
    /** Face `aim` (x,z) from the ball. snap = jump there (first frame only). */
    address(ball: THREE.Vector3, aim: THREE.Vector2, { snap = false } = {}) {
      const dx = aim.x - ball.x, dz = aim.y - ball.z
      if (Math.hypot(dx, dz) > 1) targetYaw = yawOf(dx, dz)
      // look at the pin, not 70 m past it, so the flag stays in frame on short shots (prototype looked 70 m ahead)
      aheadTarget = THREE.MathUtils.clamp(Math.hypot(dx, dz) * 0.9, 12, 70)
      shotHeading = null; mixTarget = 0
      if (snap) {
        st.yaw.x = targetYaw; st.yaw.v = 0; st.mix.x = 0; st.mix.v = 0; st.ah.x = aheadTarget; st.ah.v = 0
        st.fx.x = ball.x; st.fy.x = ball.y; st.fz.x = ball.z; st.fx.v = st.fy.v = st.fz.v = 0
        update(0, ball)
      }
    },
    /** 0..1, see compactTarget. Eased by a spring, so it can be set every frame. */
    setCompact(c: number) { compactTarget = THREE.MathUtils.clamp(c, 0, 1) },
    /** Put `out` where the camera comes to rest at address with compact `c` (same maths as update with m = 0). */
    previewAddress(out: THREE.PerspectiveCamera, ball: THREE.Vector3, c: number) {
      const H = dirOf(targetYaw), dist = A.dist + 2.0 * c, h = A.h - 0.6 * c
      const cx = ball.x - H.x * dist, cz = ball.z - H.z * dist
      let cy = Math.max(heightAt(cx, cz) + 0.6, heightAt(ball.x, ball.z) + h)
      cy = Math.min(cy, ball.y + Math.hypot(ball.x - cx, ball.z - cz) * Math.tan(MAX_PITCH))
      out.position.set(cx, cy, cz)
      const ax = ball.x + H.x * aheadTarget, az = ball.z + H.z * aheadTarget
      out.lookAt(ax, heightAt(ax, az) + 1.2, az); out.updateMatrixWorld()
    },
    startShot(heading: THREE.Vector3) { shotHeading = heading.clone(); targetYaw = yawOf(heading.x, heading.z); mixTarget = 1 },
    /** true once every spring has come to rest (the address ease after a shot is ~2 s) */
    settled() { return Math.abs(st.yaw.v) < 0.002 && Math.abs(st.mix.v) < 0.002 && Math.abs(st.ah.v) < 0.05 && Math.abs(st.cp.v) < 0.01 && Math.abs(wrap(targetYaw - st.yaw.x)) < 0.002 },
    get heading() { return shotHeading ? shotHeading : dirOf(st.yaw.x) },
    update,
    /** Per-frame behind-the-ball check; call after the final camera matrices (view offset included). */
    check(ball: THREE.Vector3, dt: number) {
      camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
      const viewZ = b.copy(ball).applyMatrix4(camera.matrixWorldInverse).z
      const behind = b.subVectors(ball, camera.position).dot(rig.heading)
      const horiz = Math.hypot(ball.x - camera.position.x, ball.z - camera.position.z)
      const pitch = THREE.MathUtils.radToDeg(Math.atan2(camera.position.y - ball.y, horiz))
      ndc.copy(ball).project(camera); const on = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1
      camera.getWorldDirection(fwdV); const yaw = yawOf(fwdV.x, fwdV.z)
      const yawRate = lastYaw == null || dt <= 0 ? 0 : Math.abs(THREE.MathUtils.radToDeg(wrap(yaw - lastYaw))) / dt; lastYaw = yaw
      C.frames++
      if (!(viewZ < 0)) C.fail.viewZ++
      if (!(behind >= MIN_BEHIND - 0.05)) C.fail.behind++
      if (pitch > THREE.MathUtils.radToDeg(MAX_PITCH) + 0.5) C.fail.overhead++
      if (!on) C.fail.offscreen++
      if (yawRate > 240) C.fail.yawFlip++
      C.minBehind = Math.min(C.minBehind, behind); C.maxPitchDeg = Math.max(C.maxPitchDeg, pitch); C.maxYawRateDeg = Math.max(C.maxYawRateDeg, yawRate)
      const f = C.fail; return f.viewZ + f.behind + f.overhead + f.offscreen + f.yawFlip === 0
    },
    checkLog: C,
  }
  return rig
}
export type CameraRig = ReturnType<typeof createCameraRig>
