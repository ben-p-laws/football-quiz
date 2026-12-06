// Shot moments for 3D golf M3 (game-designer 016): the ball trail, landing puffs (grass, sand, water),
// the water ripple ring, the flag wobble and a hole-out screen shake. Visual only: nothing here moves the
// ball or changes the shot. Pooled, so no allocation per frame.
import * as THREE from 'three'

export type Surface = 'grass' | 'sand' | 'water' | 'green'

const TRAIL_N = 30          // samples kept behind the ball (0.4 m apart): a short comet tail, not a line back to the tee
const TRAIL_FADE = 0.9      // seconds the trail takes to fade once the ball has landed
const MAX_P = 160           // particle pool

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export function createFx(scene: THREE.Scene, camera: THREE.Camera, opts: { reducedMotion: boolean }) {
  // --- trail: a camera-facing ribbon through the last TRAIL_N ball positions, brightest at the ball ---
  const pts: THREE.Vector3[] = Array.from({ length: TRAIL_N }, () => new THREE.Vector3())
  let count = 0, fade = 0, live = false
  const tPos = new Float32Array(TRAIL_N * 2 * 3), tCol = new Float32Array(TRAIL_N * 2 * 4)
  const idx: number[] = []
  for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  const tGeo = new THREE.BufferGeometry()
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3).setUsage(THREE.DynamicDrawUsage))
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 4).setUsage(THREE.DynamicDrawUsage))
  tGeo.setIndex(idx)
  const trail = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }))
  trail.frustumCulled = false; trail.renderOrder = 5; trail.visible = false
  scene.add(trail)
  const side = new THREE.Vector3(), tan = new THREE.Vector3(), toCam = new THREE.Vector3()

  function trailUpdate(dt: number, ball: THREE.Vector3, flying: boolean) {
    if (flying) {
      if (!live) { live = true; count = 0; fade = 1 }
      // add a sample once the ball has moved 0.25 m, so the ribbon length follows distance, not frame rate
      if (count === 0 || pts[0].distanceToSquared(ball) > 0.16) {
        for (let i = Math.min(count, TRAIL_N - 1); i > 0; i--) pts[i].copy(pts[i - 1])
        pts[0].copy(ball); count = Math.min(count + 1, TRAIL_N)
      } else pts[0].copy(ball)
    } else if (live) { fade -= dt / TRAIL_FADE; if (fade <= 0) { live = false; fade = 0 } }
    trail.visible = live && count > 1
    if (!trail.visible) return
    const dBall = camera.position.distanceTo(pts[0])
    for (let i = 0; i < TRAIL_N; i++) {
      const p = pts[Math.min(i, count - 1)]
      const q = pts[Math.min(i + 1, count - 1)], o = pts[Math.max(i - 1, 0)]
      tan.subVectors(o, q); if (tan.lengthSq() < 1e-8) tan.set(0, 1, 0)
      toCam.subVectors(camera.position, p)
      // width grows with distance so the ribbon stays ~3 px wide on a phone
      const dc = toCam.length()
      const w = Math.max(0.012, dc * 0.0022) * (1 - i / TRAIL_N * 0.6)
      side.crossVectors(tan, toCam).normalize().multiplyScalar(w)
      const a = i * 2
      tPos.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z], a * 3)
      // fades towards the tail and wherever the path passes close to the camera (it sits behind the ball in flight)
      // only the part of the path about as far away as the ball shows: from behind, nearer samples would draw a pole down from the sky
      const k = i < count ? Math.pow(1 - i / count, 1.4) * 0.5 * fade * THREE.MathUtils.smoothstep(dc, dBall * 0.82, dBall * 0.97) : 0
      tCol.set([1, 1, 1, k, 1, 1, 1, k], a * 4)
    }
    tGeo.attributes.position.needsUpdate = true; tGeo.attributes.color.needsUpdate = true
  }

  // --- particles: one Points pool, simulated on the CPU ---
  const pPos = new Float32Array(MAX_P * 3), pCol = new Float32Array(MAX_P * 4)
  const vel = Array.from({ length: MAX_P }, () => new THREE.Vector3())
  const life = new Float32Array(MAX_P), maxLife = new Float32Array(MAX_P), drag = new Float32Array(MAX_P), alpha0 = new Float32Array(MAX_P)
  const pGeo = new THREE.BufferGeometry()
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage))
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 4).setUsage(THREE.DynamicDrawUsage))
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.34, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }))
  points.frustumCulled = false; points.renderOrder = 4
  scene.add(points)
  let next = 0, anyP = false
  const col = new THREE.Color()
  function emit(at: THREE.Vector3, n: number, color: string, speed: number, up: number, spread: number, lifeS: number, a: number, dragK: number, heading?: THREE.Vector3) {
    col.set(color)
    for (let k = 0; k < n; k++) {
      const i = next; next = (next + 1) % MAX_P
      pPos.set([at.x + (Math.random() - 0.5) * 0.15, at.y + 0.02, at.z + (Math.random() - 0.5) * 0.15], i * 3)
      const ang = Math.random() * Math.PI * 2, r = speed * (0.4 + Math.random() * 0.6)
      vel[i].set(Math.cos(ang) * r * spread, up * (0.5 + Math.random() * 0.7), Math.sin(ang) * r * spread)
      if (heading) vel[i].addScaledVector(heading, speed * 0.5)   // sprays forward along the shot
      life[i] = maxLife[i] = lifeS * (0.7 + Math.random() * 0.5); drag[i] = dragK; alpha0[i] = a
      pCol.set([col.r, col.g, col.b, a], i * 4)
    }
    anyP = true
  }
  function particlesUpdate(dt: number) {
    if (!anyP) return
    let alive = false
    for (let i = 0; i < MAX_P; i++) {
      if (life[i] <= 0) { pCol[i * 4 + 3] = 0; continue }
      alive = true; life[i] -= dt
      const v = vel[i]; v.y -= 9.8 * dt * (drag[i] > 2 ? 0.25 : 1); v.multiplyScalar(Math.max(0, 1 - drag[i] * dt))
      pPos[i * 3] += v.x * dt; pPos[i * 3 + 1] += v.y * dt; pPos[i * 3 + 2] += v.z * dt
      pCol[i * 4 + 3] = alpha0[i] * Math.max(0, life[i] / maxLife[i])
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true
    anyP = alive
  }

  // --- ripple rings on water ---
  const ringMat = () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false })
  const rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2), ringMat()); m.visible = false; m.renderOrder = 3; scene.add(m); return { m, t: -1, delay: 0 } })
  function ripple(at: THREE.Vector3, waterY: number) {
    rings.forEach((r, i) => { r.m.position.set(at.x, waterY + 0.02, at.z); r.t = 0; r.delay = i * 0.35 })
  }
  function ringsUpdate(dt: number) {
    for (const r of rings) {
      if (r.t < 0) continue
      r.t += dt; const u = (r.t - r.delay) / 1.6
      if (u < 0) { r.m.visible = false; continue }
      if (u >= 1) { r.t = -1; r.m.visible = false; continue }
      r.m.visible = true; const s = 0.3 + u * 3.2; r.m.scale.set(s, 1, s)
      ;(r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - u)
    }
  }

  // --- flag wobble and hole-out shake (trauma squared, summed sines, decays in real time) ---
  let wob = -1, trauma = 0, shakeT = 0
  function wobbleUpdate(dt: number, pin: THREE.Object3D) {
    if (wob < 0) return
    wob += dt
    const a = 0.09 * Math.exp(-wob * 2.6) * Math.sin(wob * 13)
    pin.rotation.set(a, 0, a * 0.6)
    if (wob > 2.5) { wob = -1; pin.rotation.set(0, 0, 0) }
  }
  /** Call after the camera rig has placed the camera and after the behind-the-ball check, before render. */
  function shake(dt: number, cam: THREE.Camera) {
    if (trauma <= 0) return
    trauma = Math.max(0, trauma - dt * 1.4); shakeT += dt * 30
    const s = trauma * trauma
    cam.position.x += 0.06 * s * Math.sin(shakeT * 1.7); cam.position.y += 0.04 * s * Math.sin(shakeT * 2.3)
    cam.rotation.z += 0.012 * s * Math.sin(shakeT * 1.1)
    cam.updateMatrixWorld()
  }

  return {
    update(dt: number, ball: THREE.Vector3, flying: boolean, pin: THREE.Object3D) {
      trailUpdate(dt, ball, flying); particlesUpdate(dt); ringsUpdate(dt); wobbleUpdate(dt, pin)
    },
    shake,
    /** Landing (first touch of a carry): puff on grass, spray in sand, splash and rings in water. */
    land(surface: Surface, at: THREE.Vector3, heading: THREE.Vector3, strength: number, waterY: number) {
      const k = THREE.MathUtils.clamp(strength, 0.3, 1)
      if (surface === 'water') { const w = at.clone().setY(waterY); emit(w, Math.round(40 * k), '#f2f8ff', 1.6, 6.5 * k, 0.5, 1.0, 0.95, 0.4); emit(w, Math.round(20 * k), '#dfeefa', 3.4, 2.2 * k, 1, 0.8, 0.7, 1.5); ripple(at, waterY) }
      else if (surface === 'sand') emit(at, Math.round(36 * k), '#e8d3a2', 2.8, 4.2 * k, 0.8, 0.9, 1, 1.2, heading)
      else emit(at, Math.round((surface === 'green' ? 8 : 14) * k), surface === 'green' ? '#c9dca8' : '#8e7a55', 1.4, 1.6 * k, 0.7, 0.6, 0.6, 3)
    },
    holeOut() { wob = 0; if (!opts.reducedMotion) trauma = Math.min(1, trauma + 0.55) },
    flagNudge() { if (wob < 0) wob = 0.6 },
    /** kept out of the mirror water's reflection pass */
    objects: [trail, points, ...rings.map(r => r.m)] as THREE.Object3D[],
  }
}
export type Fx = ReturnType<typeof createFx>
