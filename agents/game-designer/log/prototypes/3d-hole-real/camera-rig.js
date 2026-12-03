// Shot path + behind-the-ball camera rig for the 3D golf prototype (shared by index.html and hud.html).
// Ben, 2026-12-02: "the camera should always follow the ball, never going ahead or on top, it should always stay behind."
// Rules (proposal 014 ## Updates):
//  - heading is locked per shot from the start point to the aim point, never read from live ball velocity
//  - every motion is a critically damped spring (no overshoot), frame-rate independent
//  - between shots the camera orbits round the ball to the new heading (shortest arc), never cuts or flips
//  - hard guards: camera stays >= MIN_BEHIND metres behind the ball along the heading, never steeper than MAX_PITCH above it
import * as THREE from 'three'

// critically damped spring, implicit step: stable at any dt, never overshoots
export function spring(s, target, omega, dt){
  const f=1+2*dt*omega, oo=omega*omega, hoo=dt*oo, hhoo=dt*hoo, inv=1/(f+hhoo)
  const x=(f*s.x + dt*s.v + hhoo*target)*inv, v=(s.v + hoo*(target-s.x))*inv
  s.x=x; s.v=v; return x
}
const S = x => ({x, v:0})
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const yawOf = (dx,dz) => Math.atan2(dx,dz)
export const dirOf = yaw => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))

// ---------- aim: every shot runs along the straight line from the ball to the pin (Ben, 2026-12-02) ----------
// pos, pin: Vector2 (x,z metres). The ball travels the quiz yards along that line, so the yards left after the shot
// are the true distance to the pin. Overshoot: the ball finishes past the pin on the same line (2D calcNewBallState).
// Gimme: within 5 yds of the pin it goes in. onGreen(x,z) -> bool keeps an approach's landing on the green when it
// finishes on the green (the roll is cut so the bounce happens on the putting surface).
export function aimAtPin({ pos, pin, yards, YD, onGreen }){
  const left = pos.distanceTo(pin)/YD
  const dir = left > 0.01 ? new THREE.Vector2().subVectors(pin, pos).normalize() : new THREE.Vector2(0,-1)
  const holed = Math.abs(left - yards) < 5
  const rest = holed ? pin.clone() : pos.clone().addScaledVector(dir, yards*YD)
  const d = rest.distanceTo(pos)
  let roll = THREE.MathUtils.clamp(0.12*d, 0.4, 18)
  if (onGreen && onGreen(rest.x, rest.y)){ let s = 0                   // walk back from the rest point to the green's edge
    while (s < roll && onGreen(rest.x - dir.x*(s+0.5), rest.y - dir.y*(s+0.5))) s += 0.5
    roll = Math.max(0.6, Math.min(roll, s - 0.5)) }
  return { rest, dir, holed, roll, left }
}

// ---------- shot path: carry, two small forward hops, forward roll. Never backwards (Ben: no backspin) ----------
// from: Vector3 (ball now), aim: Vector2 (x,z rest point), roll: metres of hop + roll after landing. All metres.
// Distance along the line, s(t), never decreases: carry ease 1.6u-0.6u^2 is increasing on [0,1], hops and roll only add.
export function makeShot({ from, aim, yards, heightAt, ballR, roll }){
  const S0 = new THREE.Vector2(from.x, from.z), d = aim.distanceTo(S0)
  const H2 = d > 0.01 ? new THREE.Vector2().subVectors(aim, S0).normalize() : new THREE.Vector2(0,-1)
  const apex = Math.min(32, Math.max(0.6, yards*0.1))
  const Tc = 1.4 + yards/220
  roll = Math.min(d*0.6, roll ?? THREE.MathUtils.clamp(0.12*d, 0.4, 18))
  const sL = d-roll
  const hops = [{ds:roll*0.3, h:Math.min(1.2, apex*0.05), T:0.42}, {ds:roll*0.12, h:Math.min(0.3, apex*0.015), T:0.22}]
  const Tr = 0.6 + Math.sqrt(roll)*0.35
  // phases as [t0, t1, s0, s1, h, kind]
  const ph=[]; let t=0, s=0
  ph.push([t, t+=Tc, s, s=sL, apex, 'carry'])
  for (const hp of hops) ph.push([t, t+=hp.T, s, s+=hp.ds, hp.h, 'hop'])
  ph.push([t, t+=Tr, s, d, 0, 'roll'])
  const dur = t, p = new THREE.Vector3(), g0 = Math.max(0, from.y - ballR - heightAt(from.x, from.z)) // tee height above turf
  function at(time){
    const tt = Math.min(time, dur); const k = ph.find(q => tt <= q[1]) || ph[ph.length-1]
    const u = THREE.MathUtils.clamp((tt-k[0])/(k[1]-k[0]), 0, 1)
    let sNow, h
    if (k[5]==='carry'){ sNow = k[2] + (k[3]-k[2])*(1.6*u-0.6*u*u); h = k[4]*4*u*(1-u) + g0*(1-u) }
    else if (k[5]==='hop'){ sNow = k[2] + (k[3]-k[2])*u; h = k[4]*4*u*(1-u) }
    else { const e = 1-(1-u)*(1-u); sNow = k[2] + (k[3]-k[2])*e; h = 0 }
    const x = S0.x + H2.x*sNow, z = S0.y + H2.y*sNow
    p.set(x, heightAt(x,z) + ballR + h, z)
    return { pos:p, phase:k[5], done: time >= dur, s:sNow }
  }
  return { at, dur, heading: new THREE.Vector3(H2.x, 0, H2.y), dist:d, landT: Tc, landS: sL, start: S0, line: H2 }
}

// ---------- the rig ----------
export function createCameraRig({ camera, heightAt, ballR, params }){
  const num = (k,d) => Number(params?.get(k) || d)
  const A = { dist:num('back',4.6), h:num('eye',1.55), k:0, ahead:70 }   // address: standing behind the ball, eye height
  const F = { dist:9, h:2.6, k:0.5, ahead:9 }                             // shot follow: further back, rises with the ball
  const MIN_BEHIND = 2.5, MAX_PITCH = THREE.MathUtils.degToRad(35)
  const st = { yaw:S(0), mix:S(0), fx:S(0), fy:S(0), fz:S(0) }
  let targetYaw = 0, shotHeading = null, mixTarget = 0
  const follow = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3()

  const rig = {
    // face `aim` (Vector2 x,z) from the ball. snap=true jumps there (first frame only).
    address(ball, aim, { snap=false } = {}){
      const dx = aim.x-ball.x, dz = aim.y-ball.z
      if (Math.hypot(dx,dz) > 1) targetYaw = yawOf(dx,dz)      // holed / on the pin: keep the current heading
      shotHeading = null; mixTarget = 0
      if (snap){ st.yaw.x = targetYaw; st.yaw.v = 0; st.mix.x = 0; st.mix.v = 0
        for (const [a,b] of [['fx','x'],['fy','y'],['fz','z']]) { st[a].x = ball[b]; st[a].v = 0 }
        rig.update(0, ball, true) }
    },
    startShot(heading){ shotHeading = heading.clone(); targetYaw = yawOf(heading.x, heading.z); mixTarget = 1 },
    get heading(){ return shotHeading ? shotHeading : dirOf(st.yaw.x) },
    get state(){ return { yaw:st.yaw.x, mix:st.mix.x } },
    update(dt, ball, snap=false){
      // yaw: shortest arc to the target, critically damped (the camera orbits round the ball, never cuts across it)
      spring(st.yaw, st.yaw.x + wrap(targetYaw - st.yaw.x), 2.5, dt)   // 2.5: a 180 deg turn round the ball peaks ~165 deg/s, settles in ~2 s
      const m = spring(st.mix, mixTarget, 3.0, dt)
      const P = { dist:A.dist+(F.dist-A.dist)*m, h:A.h+(F.h-A.h)*m, k:A.k+(F.k-A.k)*m, ahead:A.ahead+(F.ahead-A.ahead)*m }
      const H = dirOf(st.yaw.x)
      // follow point springs to the ball; stiffer in flight so the ball stays framed
      const om = 4 + 8*m
      follow.set(spring(st.fx, ball.x, om, dt), spring(st.fy, ball.y, om, dt), spring(st.fz, ball.z, om, dt))
      // guard 1: the follow point may never lead the ball by more than (dist - MIN_BEHIND) along the heading (bounce-back case)
      const lead = tmp.subVectors(follow, ball).dot(H), maxLead = P.dist - MIN_BEHIND
      if (lead > maxLead){ follow.addScaledVector(H, maxLead-lead); st.fx.x=follow.x; st.fz.x=follow.z }
      const cx = follow.x - H.x*P.dist, cz = follow.z - H.z*P.dist
      const gB = heightAt(follow.x, follow.z), gC = heightAt(cx, cz)
      let cy = Math.max(gC + 0.6, gB + P.h + P.k*Math.max(0, follow.y - gB - ballR))
      // guard 2: never steeper than MAX_PITCH above the ball (no overhead view)
      cy = Math.min(cy, ball.y + Math.hypot(ball.x-cx, ball.z-cz)*Math.tan(MAX_PITCH))
      camera.position.set(cx, cy, cz)
      // look along the eased heading, past the ball. Horizontal aim comes from the yaw only (no separate look spring,
      // which lagged behind the camera and flipped the view). At address: the ground far down the hole.
      // In a shot: just past the ball itself, so the ball stays framed however far the follow point lags.
      const ax = follow.x + H.x*P.ahead, az = follow.z + H.z*P.ahead          // address-style aim
      const bx = ball.x + H.x*3, bz = ball.z + H.z*3                           // shot-style aim
      const lx = ax + (bx-ax)*m, lz = az + (bz-az)*m
      look.set(lx, (heightAt(ax,az)+1.2)*(1-m) + ball.y*m, lz)
      camera.lookAt(look)
    },
  }

  // ---------- per-frame behind-the-ball check (call after the final camera matrices, view offset included) ----------
  const C = { frames:0, fail:{viewZ:0, behind:0, overhead:0, offscreen:0, yawFlip:0}, minBehind:Infinity, maxPitchDeg:-90, maxYawRateDeg:0, maxShotHeadingDevDeg:0, rows:[] }
  let lastYaw = null; const ndc = new THREE.Vector3(), fwdV = new THREE.Vector3(), b = new THREE.Vector3()
  rig.check = (ball, dt, label='') => {
    camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
    const viewZ = b.copy(ball).applyMatrix4(camera.matrixWorldInverse).z                // < 0 means in front of the camera
    const behind = b.subVectors(ball, camera.position).dot(rig.heading)               // metres the camera sits behind the ball along the heading
    const horiz = Math.hypot(ball.x-camera.position.x, ball.z-camera.position.z)
    const pitch = THREE.MathUtils.radToDeg(Math.atan2(camera.position.y-ball.y, horiz)) // + = camera above the ball
    ndc.copy(ball).project(camera); const on = Math.abs(ndc.x)<=1 && Math.abs(ndc.y)<=1 && ndc.z<1
    camera.getWorldDirection(fwdV); const yaw = yawOf(fwdV.x, fwdV.z)
    const yawRate = lastYaw==null || dt<=0 ? 0 : Math.abs(THREE.MathUtils.radToDeg(wrap(yaw-lastYaw)))/dt; lastYaw = yaw
    const devDeg = shotHeading ? Math.abs(THREE.MathUtils.radToDeg(wrap(yaw - yawOf(shotHeading.x, shotHeading.z)))) : 0
    C.frames++
    if (!(viewZ < 0)) C.fail.viewZ++
    if (!(behind >= MIN_BEHIND - 0.05)) C.fail.behind++
    if (pitch > THREE.MathUtils.radToDeg(MAX_PITCH) + 0.5) C.fail.overhead++
    if (!on) C.fail.offscreen++
    if (yawRate > 240) C.fail.yawFlip++
    C.minBehind = Math.min(C.minBehind, behind); C.maxPitchDeg = Math.max(C.maxPitchDeg, pitch); C.maxYawRateDeg = Math.max(C.maxYawRateDeg, yawRate)
    if (shotHeading && st.mix.x > 0.5) C.maxShotHeadingDevDeg = Math.max(C.maxShotHeadingDevDeg, devDeg)
    C.rows.push([label, +viewZ.toFixed(2), +behind.toFixed(2), +pitch.toFixed(1), on?1:0, +yawRate.toFixed(0), +devDeg.toFixed(1)])
    const f = C.fail; return f.viewZ+f.behind+f.overhead+f.offscreen+f.yawFlip === 0
  }
  rig.checkLog = C
  return rig
}
