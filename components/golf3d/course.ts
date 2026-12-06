// 3D layout of a hole, built from the 2D GolfHole (game-designer 014). Ported from the prototype
// (agents/game-designer/log/prototypes/3d-hole-real/index.html lines 58-103: hole, surf, heightAt).
// Every shot runs on the straight tee-to-pin line, so the ball's 3D spot comes from the 2D state
// (yards left, past the pin or not). Scoring never reads this file.
import * as THREE from 'three'
import type { GolfHole } from '@/lib/golf/shot'
import { makeRng } from '@/lib/golf/holeGen'

export const YD = 0.9144
export type Blob = { x: number; z: number; rx: number; rz: number; rot: number; lock: boolean }

function hash(x: number, y: number) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = (t: number) => t * t * (3 - 2 * t)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, s(xf)), THREE.MathUtils.lerp(c, d, s(xf)), s(yf))
}
export function fbm(x: number, y: number) { return vnoise(x, y) * 0.5 + vnoise(x * 2.03, y * 2.03) * 0.25 + vnoise(x * 4.1, y * 4.1) * 0.125 }

/**
 * Signed blob distance (in radii, <0 inside). `lock` shapes are the rule hazards: their wobble is
 * zero along the shot line (u = 0), so the water and sand edges sit exactly at the 2D yard ranges.
 */
export function blob(px: number, pz: number, b: Blob, wob: number) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = px - b.x, dz = pz - b.z
  const u = (dx * c - dz * s) / b.rx, v = (dx * s + dz * c) / b.rz, a = Math.atan2(v, u)
  const w = b.lock ? Math.cos(a) * Math.cos(a) : 1
  return Math.hypot(u, v) - 1 - wob * w * (Math.sin(a * 3 + b.x) * 0.5 + Math.sin(a * 5 + b.z) * 0.3)
}

export type Course = ReturnType<typeof buildCourse>

export function buildCourse(hole: GolfHole, seed: number) {
  const rng = makeRng(seed)
  const target = hole.distance * YD // straight tee-to-pin, metres
  const BEND = (rng() * 2 - 1) * 8  // small bend: every shot aims straight at the pin, so the line stays on the fairway
  const pinA = rng() * Math.PI * 2, pinF = 0.3 + rng() * 0.3, GR = 15
  // Solve the green's distance so the pin is exactly `distance` yards from the tee.
  let D = target
  let centreX = (z: number) => BEND * Math.sin(Math.PI * Math.min(1, Math.max(0, -z / D)))
  let G = { x: 0, z: 0, r: GR }, PIN = new THREE.Vector2()
  const TEE0 = new THREE.Vector2(0, 0)
  for (let i = 0; i < 6; i++) {
    centreX = (z: number) => BEND * Math.sin(Math.PI * Math.min(1, Math.max(0, -z / D)))
    G = { x: centreX(-D), z: -D, r: GR }
    PIN = new THREE.Vector2(G.x + Math.cos(pinA) * GR * pinF, G.z + Math.sin(pinA) * GR * pinF)
    D += target - TEE0.distanceTo(PIN)
  }
  const toTee = new THREE.Vector2().subVectors(TEE0, PIN).normalize()       // unit, pin -> tee
  const TEE = PIN.clone().addScaledVector(toTee, target)                     // exactly `distance` yds (mm from 0,0)
  const dir = toTee.clone().negate()                                         // unit, tee -> pin
  const lineRot = Math.atan2(dir.x, dir.y)
  const fwHalf = (z: number) => 16 + 3 * Math.sin(-z * 0.045) + 2 * Math.sin(-z * 0.013 + 1.3)
  const onLine = (yards: number) => TEE.clone().addScaledVector(dir, yards * YD) // yards from the tee along the line

  // rule bunkers (2D yard ranges) cross the line; one decorative greenside bunker sits beside the green, off the line
  const bunkers: Blob[] = hole.bunkers.map(b => { const c = onLine((b.start + b.end) / 2); return { x: c.x, z: c.y, rx: 12, rz: (b.end - b.start) / 2 * YD, rot: lineRot, lock: true } })
  const perp = new THREE.Vector2(-dir.y, dir.x), side = rng() < 0.5 ? -1 : 1
  const gb = new THREE.Vector2(G.x, G.z).addScaledVector(perp, side * (GR + 6))
  bunkers.push({ x: gb.x, z: gb.y, rx: 5, rz: 9, rot: lineRot + (rng() * 0.6 - 0.3), lock: false })
  const hz = hole.hazards[0]
  const pc = onLine((hz.start + hz.end) / 2)
  const pond: Blob = { x: pc.x, z: pc.y, rx: 46, rz: (hz.end - hz.start) / 2 * YD, rot: lineRot, lock: true }

  function surf(x: number, z: number) {
    const along = -z, dx = x - centreX(z)
    const green = Math.hypot(x - G.x, z - G.z) - G.r * (1 + 0.12 * Math.sin(Math.atan2(z - G.z, x - G.x) * 3))
    const fairway = (along < 12 || along > D + 2) ? 99 : Math.abs(dx) - fwHalf(z)
    const tee = (along > -6 && along < 6) ? Math.abs(dx) - 5 : 99
    let sand = 99; for (const b of bunkers) sand = Math.min(sand, blob(x, z, b, 0.18) * Math.min(b.rx, b.rz))
    const water = blob(x, z, pond, 0.12) * Math.min(pond.rx, pond.rz)
    return { green, fairway, tee, sand, water, dx, along }
  }
  function heightAt(x: number, z: number) {
    const s = surf(x, z), off = Math.abs(s.dx)
    let h = (fbm(x * 0.008, z * 0.008) - 0.5) * 3.0
    h += Math.max(0, off - 30) / 60 * (fbm(x * 0.02 + 9, z * 0.02) * 14)
    h += Math.max(0, off - 110) * 0.12
    const flat = THREE.MathUtils.smoothstep(-s.green, -2, 6)
    h = THREE.MathUtils.lerp(h, 0.6 + (x - G.x) * 0.015 + (z - G.z) * -0.01, flat)
    if (s.tee < 5) h = THREE.MathUtils.lerp(h, 0.25, THREE.MathUtils.smoothstep(-s.tee, -5, 1))
    if (s.sand < 2) h -= 0.7 * THREE.MathUtils.smoothstep(-s.sand, -2, 1.5) - 0.25 * Math.max(0, 1 - Math.abs(s.sand - 1.2))
    // bank starts 1 m outside the rule edge, full depth 3 m in, so a drop 1 yd short of the hazard sits on dry ground
    if (s.water < 1) h = THREE.MathUtils.lerp(h, -1.8, THREE.MathUtils.smoothstep(-s.water, -1, 3))
    return h
  }
  const onGreen = (x: number, z: number) => surf(x, z).green < 0
  /** 3D spot (x,z) of the ball from the 2D state: always on the tee-pin line. */
  function ballSpot(remaining: number, pastPin: boolean) { return PIN.clone().addScaledVector(toTee, remaining * YD * (pastPin ? -1 : 1)) }
  /** Map footprint: <0 inside the course art (fairway + rough band + green surround + tee box + pond). */
  function courseDist(x: number, z: number) {
    const along = -z, dx = Math.abs(x - centreX(z)), wob = (fbm(x * 0.05, z * 0.05) - 0.5) * 14 + (fbm(x * 0.012 + 3, z * 0.012) - 0.5) * 26
    const band = fwHalf(z) + 46 + wob
    // rounded ends (015 map gap 4): a capsule-like footprint, no straight cut at the tee or behind the green
    const side = dx - band, end = Math.max(-14 - along, along - (D + 6))
    const r = 30, sr = side + r, er = end + r
    let d = Math.hypot(Math.max(sr, 0), Math.max(er, 0)) + Math.min(Math.max(sr, er), 0) - r
    d = Math.min(d, Math.hypot(x - G.x, z - G.z) - (G.r + 40 + wob))
    d = Math.min(d, Math.max(dx - 14 - wob * 0.4, Math.abs(along + 2) - 14))
    d = Math.min(d, blob(x, z, pond, 0.12) * Math.min(pond.rx, pond.rz) - 14)
    return d
  }
  return { hole, seed, rng, D, BEND, centreX, fwHalf, G, PIN, TEE, dir, toTee, bunkers, pond, surf, heightAt, onGreen, ballSpot, courseDist, onLine }
}
