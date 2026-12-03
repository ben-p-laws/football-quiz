'use client'
// The 3D hole inside the R3F canvas (game-designer 014): builds the scene from the course, runs the
// shot flight, the behind-the-ball camera, the shadow follow, framing above the panel, post FX and the map.
// The parent drives it through `api` and reads nothing back for scoring.
import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Course } from './course'
import { TIERS, type TierName } from './QualityTier'
import { buildSky, upgradeSky } from './Sky'
import { buildTerrain } from './Terrain'
import { buildWater, WATER_Y } from './Water'
import { buildGrass } from './Grass'
import { buildTrees } from './Trees'
import { buildPin } from './Pin'
import { buildBall, BALL_R } from './Ball'
import { buildPostFX } from './PostFX'
import { createCameraRig, type CameraRig } from './CameraRig'
import { bakeMap, drawMap, type BakedMap } from './MiniMap'
import { aimAtPin, makeShot, type ShotPath } from '@/lib/golf/shotPath'
import { YD } from './course'
import { createFx, type Fx, type Surface } from './Fx'

export type FlightOpts = { yards: number; holed?: boolean; noRoll?: boolean }
export type WorldApi = {
  /** Fly the ball `yards` along the line to the pin; resolves 0.7 s after it stops. */
  shoot: (o: FlightOpts) => Promise<void>
  /** Put the ball on its spot for the 2D state and turn the camera to face the pin (orbits, never cuts). */
  place: (remaining: number, pastPin: boolean, onTee?: boolean) => void
  setTier: (t: TierName) => void
}
/** M3 (016) shot events for sound and the HUD */
export type WorldEvent = { type: 'strike'; yards: number; flight: number } | { type: 'land'; surface: Surface; strength: number } | { type: 'cup' }
export type HudLive = { flying: boolean; maxYds: number; remaining: number; pastPin: boolean; typing: boolean; flyYds: number; settled?: boolean }

type Dbg = { fps: number[]; info?: { calls: number; tris: number; blades: number; trees: number; tier: string }; camOk: boolean; check?: CameraRig['checkLog']; phase: string; ball?: { by: number; top: number; shift: number; flagMid: number }; mapMs?: number }
declare global { interface Window { __g3d?: Dbg & { ready?: boolean } } }

export default function World({ course, tier, api, hud, panelRef, mapRefs, start, onStatus, onReady, onEvent, reducedMotion = false }: {
  course: Course; tier: TierName
  api: MutableRefObject<WorldApi | null>; hud: MutableRefObject<HudLive>
  panelRef: RefObject<HTMLElement | null>; mapRefs: RefObject<HTMLCanvasElement | null>[]
  /** where the ball is when the scene (re)loads: the tee, or the current spot after a lost WebGL context */
  start: { remaining: number; pastPin: boolean; onTee: boolean }
  onStatus: (s: string, pct: number) => void; onReady: () => void
  onEvent?: (e: WorldEvent) => void; reducedMotion?: boolean
}) {
  const { gl, scene, camera, size, setDpr } = useThree()
  const w = useRef<{
    sun: THREE.DirectionalLight; sunDir: THREE.Vector3; R: number; shadowRes: number
    composer: ReturnType<typeof buildPostFX>['composer']; ao: ReturnType<typeof buildPostFX>['ao']
    ball: THREE.Mesh; teePeg: THREE.Mesh; blades: THREE.InstancedMesh; bladesPlaced: number
    rig: CameraRig; map: BakedMap; waterTick: (dt: number) => void; fx: Fx; pin: THREE.Group
    flight: { shot: ShotPath; t: number; yards: number; holed: boolean; done: () => void; landed: boolean } | null
    drop: number
    wind: { uTime: { value: number } }; viewShift: number; frames: number; acc: number
  } | null>(null)

  useEffect(() => {
    let dead = false
    const cam = camera as THREE.PerspectiveCamera
    const T = TIERS[tier]
    const step = (s: string, pct: number) => { onStatus(s, pct); return new Promise(r => setTimeout(r, 0)) }
    ;(async () => {
      gl.shadowMap.type = THREE.PCFShadowMap
      cam.fov = 50; cam.near = 0.05; cam.far = 4000; cam.updateProjectionMatrix()
      const wind = { uTime: { value: 0 } }
      await step('Loading sky…', 10)
      const { sun, sunDir } = await buildSky(scene, T)
      if (dead) return
      await step('Loading turf…', 30)
      const { terrain, farGround } = await buildTerrain(course, T)
      scene.add(terrain, farGround)
      await step('Filling the water…', 48)
      const water = await buildWater(course, T, sunDir)
      scene.add(water.water)
      await step('Growing grass…', 58)
      const { blades, placed } = buildGrass(course, T.blades, wind)
      scene.add(blades)
      await step('Planting trees…', 66)
      const trees = await buildTrees(course, T.trees, wind)
      trees.meshes.forEach(m => scene.add(m))
            const { pin, markers } = buildPin(course, wind)
      const { ball, teePeg } = buildBall()
      scene.add(pin, markers, ball, teePeg)
      if (dead) return
      await step('Drawing the map…', 88)
      const t0 = performance.now()
      const map = bakeMap(gl, scene, sun, sunDir, [blades, water.water], course)
      const mapMs = Math.round(performance.now() - t0)
      const { composer, ao } = buildPostFX(gl, scene, cam, T, size.width, size.height)
      // camera floor: never under the pond surface (016: lie view never from inside water)
      const camFloor = (x: number, z: number) => { const h = course.heightAt(x, z); return course.surf(x, z).water < 3 ? Math.max(h, WATER_Y) : h }
      const rig = createCameraRig({ camera: cam, heightAt: camFloor, ballR: BALL_R })
      const fx = createFx(scene, cam, { reducedMotion })
      water.skipInReflection([blades, ...fx.objects])
      w.current = { sun, sunDir, R: T.shadowR, shadowRes: T.shadow, composer, ao, ball, teePeg, blades, bladesPlaced: placed, rig, map, waterTick: water.tick, fx, pin, drop: -1, flight: null, wind, viewShift: 0, frames: 0, acc: 0 }
      window.__g3d = { fps: [], camOk: true, phase: 'rest', mapMs, ready: false }
      api.current = {
        place(remaining, pastPin, onTee = false) {
          const s = w.current!; const spot = course.ballSpot(remaining, pastPin); const h = course.heightAt(spot.x, spot.y)
          s.ball.visible = true
          s.ball.position.set(spot.x, h + (onTee ? 0.05 : 0) + BALL_R, spot.y)
          s.teePeg.visible = onTee; s.teePeg.position.set(spot.x, h + 0.025, spot.y)
          s.drop = -1
          // reduced motion: cut to the new lie instead of orbiting round to it
          s.rig.address(s.ball.position, course.PIN, { snap: reducedMotion })
        },
        shoot({ yards, holed = false, noRoll = false }) {
          const s = w.current!
          const pos = new THREE.Vector2(s.ball.position.x, s.ball.position.z)
          const a = aimAtPin({ pos, pin: course.PIN, yards, YD, onGreen: course.onGreen, holed })
          const shot = makeShot({ from: s.ball.position.clone(), aim: a.rest, yards, heightAt: course.heightAt, ballR: BALL_R, roll: a.roll, noRoll })
          s.rig.startShot(shot.heading) // heading locked here for the whole shot
          onEvent?.({ type: 'strike', yards, flight: shot.landT })
          return new Promise<void>(done => { s.flight = { shot, t: 0, yards, holed, done, landed: false } })
        },
        setTier(t) {
          const s = w.current; if (!s) return
          const N = TIERS[t]
          setDpr(Math.min(window.devicePixelRatio, N.dpr))
          s.blades.count = Math.min(s.bladesPlaced, N.blades)
          if (N.shadow !== s.shadowRes) {
            s.shadowRes = N.shadow; s.R = N.shadowR
            s.sun.shadow.mapSize.set(N.shadow, N.shadow); s.sun.shadow.map?.dispose(); s.sun.shadow.map = null
            Object.assign(s.sun.shadow.camera, { left: -N.shadowR, right: N.shadowR, top: N.shadowR, bottom: -N.shadowR }); s.sun.shadow.camera.updateProjectionMatrix()
          }
          if (s.ao) { if (N.ao === 'off') s.ao.enabled = false; else Object.assign(s.ao.configuration, { halfRes: N.ao === 'half', aoSamples: N.ao === 'half' ? 8 : 16 }) }
          if (window.__g3d?.info) window.__g3d.info.tier = t
        },
      }
      api.current.place(start.remaining, start.pastPin, start.onTee)
      rig.address(ball.position, course.PIN, { snap: true })
      onStatus('Ready', 100)
      gl.info.autoReset = false
      if (!dead) { window.__g3d.ready = true; window.__g3d.info = { calls: 0, tris: 0, blades: placed, trees: trees.count, tier }; onReady() }
      // streaming (016 point 4): after the first frame, the far trees and (High) the 2k sky
      await new Promise(r => setTimeout(r, 400))
      if (dead) return
      const far = await trees.loadFar()
      if (dead) return
      far.forEach(m => scene.add(m))
      water.skipInReflection(far)
      if (T.hdr !== 'sky_1k.hdr') await upgradeSky(scene, T.hdr).catch(() => {})
    })().catch(e => { console.error(e); onStatus('Could not load the course. Reload to try again.', -1) })
    return () => { dead = true }
    // built once per course; tier changes after load go through api.setTier
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course])

  useEffect(() => { w.current?.composer.setSize(size.width, size.height, false) }, [size.width, size.height])

  const preview = useRef(new THREE.PerspectiveCamera()), pv = useRef(new THREE.Vector3()), fv = useRef(new THREE.Vector3())
  const v = useRef(new THREE.Vector3()), fwd = useRef(new THREE.Vector3()), focus = useRef(new THREE.Vector3())
  useFrame((state, delta) => {
    const s = w.current; if (!s) return
    gl.info.reset()
    const cam = camera as THREE.PerspectiveCamera
    const dt = Math.min(delta, 0.05); s.wind.uTime.value += dt
    const dbg = window.__g3d!
    const h = hud.current
    if (s.flight) {
      const f = s.flight; f.t += dt
      const r = f.shot.at(f.t); s.ball.position.copy(r.pos); s.teePeg.visible = false; dbg.phase = r.phase
      h.flyYds = Math.round(Math.max(0, Math.min(f.shot.dist, r.s)) / Math.max(0.01, f.shot.dist) * f.yards)
      if (!f.landed && f.t >= f.shot.landT) {
        f.landed = true
        const p = r.pos, su = course.surf(p.x, p.z)
        const surface: Surface = su.water < 0 ? 'water' : su.sand < 0 ? 'sand' : su.green < 0 ? 'green' : 'grass'
        const strength = Math.min(1, 0.3 + f.yards / 250)
        s.fx.land(surface, p, f.shot.heading, strength, WATER_Y)
        onEvent?.({ type: 'land', surface, strength })
        if (surface === 'water') s.ball.visible = false
      }
      if (r.done) {
        if (f.holed) { s.drop = 0; s.fx.holeOut(); onEvent?.({ type: 'cup' }) }
        else if (s.ball.position.distanceTo(s.pin.position) < 1.2) s.fx.flagNudge()
        const done = f.done; s.flight = null; dbg.phase = 'rest'
        setTimeout(done, f.holed ? 1100 : 700)
      }
    }
    h.flying = !!s.flight
    // hole-out: the ball drops into the cup over 0.15 s (it used to jump 6 cm in one frame)
    if (s.drop >= 0 && s.drop < 0.15) { const k = Math.min(dt, 0.15 - s.drop); s.ball.position.y -= 0.06 * k / 0.15; s.drop += k }
    s.fx.update(dt, s.ball.position, !!s.flight && !s.flight.landed, s.pin)
    s.rig.update(dt, s.ball.position)
    h.settled = !s.flight && s.rig.settled()
    s.waterTick(dt)
    // shadow frustum follows the view, centred ahead of the camera, snapped to texels
    cam.getWorldDirection(fwd.current); fwd.current.y = 0; fwd.current.normalize()
    focus.current.copy(cam.position).addScaledVector(fwd.current, s.R * 0.55)
    const texel = 2 * s.R / s.shadowRes; focus.current.x = Math.round(focus.current.x / texel) * texel; focus.current.z = Math.round(focus.current.z / texel) * texel
    s.sun.target.position.copy(focus.current); s.sun.position.copy(focus.current).addScaledVector(s.sunDir, 300)
    // framing (UI 021 point 9): the ball at address sits ~40 px above the panel's top edge; 0 during flight; frozen while typing
    const H = size.height, W = size.width
    if (h.typing) { if (s.viewShift > 0.5) cam.setViewOffset(W, H, 0, s.viewShift, W, H) }
    else {
      const top = panelRef.current ? panelRef.current.getBoundingClientRect().top : H
      cam.clearViewOffset(); v.current.copy(s.ball.position).project(cam)
      const by = (1 - v.current.y) / 2 * H
      // target 40 px above the panel (021). Cap 45%: 30% left the ball behind the panel at 375x667 with a
      // 2-line category, and 13 px above it on approach shots at 390x844 (UX Tester 015, 2026-12-03)
      const want = s.flight ? 0 : THREE.MathUtils.clamp(by - (top - 40), 0, H * 0.45)
      s.viewShift += (want - s.viewShift) * (1 - Math.exp(-dt * 7.6))
      v.current.set(course.PIN.x, course.heightAt(course.PIN.x, course.PIN.y) + 1.1, course.PIN.y).project(cam)
      dbg.ball = { by: Math.round(by - s.viewShift), top: Math.round(top), shift: Math.round(s.viewShift), flagMid: Math.round((1 - v.current.y) / 2 * H - s.viewShift) }
      if (s.viewShift > 0.5) cam.setViewOffset(W, H, 0, s.viewShift, W, H)
      // phone map slot ends 8 px above the panel (UX Tester 015 point 1: at 375x667 the panel covered its bottom)
      const slot = mapRefs[0].current?.parentElement
      if (slot) {
        const slotTop = slot.getBoundingClientRect().top
        const css = W < 960 ? `${Math.max(120, Math.min(300, Math.floor(top - slotTop - 8)))}px` : ''
        if (slot.style.height !== css) slot.style.height = css
        // the bigger shift above can push the flag up under the top bar and hole chip on short phones. Step the
        // camera back and down (rig compact) just enough that, at rest, the ball sits 40 px above the panel and the
        // middle of the flag 6 px below the chip. Worked out from the rest pose, not fed back, so it can't oscillate.
        if (W < 960 && !s.flight) {
          const chip = (slot.parentElement?.querySelector('.info') as HTMLElement | null)?.getBoundingClientRect()
          const room = (top - 40) - ((chip ? chip.bottom : slotTop - 8) + 6)
          const pc = preview.current; pc.fov = cam.fov; pc.aspect = cam.aspect; pc.near = cam.near; pc.updateProjectionMatrix()
          const flag = pv.current.set(course.PIN.x, course.heightAt(course.PIN.x, course.PIN.y) + 1.1, course.PIN.y)
          let c = 1
          for (const k of [0, 0.25, 0.5, 0.75]) {
            s.rig.previewAddress(pc, s.ball.position, k)
            const yb = v.current.copy(s.ball.position).project(pc).y, yf = fv.current.copy(flag).project(pc).y
            if ((yf - yb) / 2 * H <= room) { c = k; break }
          }
          s.rig.setCompact(c)
        } else if (W >= 960) s.rig.setCompact(0)
      }
    }
    dbg.camOk = s.rig.check(s.ball.position, dt); dbg.check = s.rig.checkLog
    s.fx.shake(dt, cam) // after the behind-the-ball check: shake is a visual offset only
    s.composer.render(dt)
    for (const r of mapRefs) {
      const mc = r.current; if (!mc || !mc.clientWidth) continue
      const dpr = Math.min(2, window.devicePixelRatio || 1), mw = Math.round(mc.clientWidth * dpr), mh = Math.round(mc.clientHeight * dpr)
      if (mc.width !== mw || mc.height !== mh) { mc.width = mw; mc.height = mh }
      drawMap(mc, s.map, course, s.ball.position, { flying: !!s.flight, maxYds: h.maxYds, remaining: h.remaining, pastPin: h.pastPin }, dpr)
    }
    s.frames++; s.acc += delta
    if (s.acc >= 1) { const ri = gl.info.render; dbg.fps.push(s.frames); if (dbg.info) { dbg.info.calls = ri.calls; dbg.info.tris = ri.triangles }; s.frames = 0; s.acc = 0 }
    void state
  }, 1)
  return null
}
