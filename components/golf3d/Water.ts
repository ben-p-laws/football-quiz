// Reflective pond traced from the hazard shape (prototype, ported). Low tier: env-map reflection only.
import * as THREE from 'three'
import { Water } from 'three/examples/jsm/objects/Water.js'
import { blob, type Course } from './course'
import type { Tier } from './QualityTier'
import { loadTex } from './Terrain'

/** the pond surface height, also used by the camera floor and the splash */
export const WATER_Y = -0.55

export async function buildWater(c: Course, tier: Tier, sunDir: THREE.Vector3) {
  const wn = await loadTex('/golf3d/waternormals.jpg', false, tier.aniso)
  const pond = c.pond
  // trace the outline in the pond's local frame (rotated along the shot line), then rotate the mesh to match
  const shape = new THREE.Shape()
  const cr = Math.cos(pond.rot), sr = Math.sin(pond.rot)
  for (let i = 0; i <= 64; i++) {
    const a = i / 64 * Math.PI * 2; let lo = 0, hi = 2
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2, u = Math.cos(a) * m * pond.rx, v = Math.sin(a) * m * pond.rz
      // local (u,v) -> world offset (inverse of blob's rotation)
      const wx = u * cr + v * sr, wz = -u * sr + v * cr
      if (blob(pond.x + wx, pond.z + wz, pond, 0.12) < 0) lo = m; else hi = m
    }
    const u = Math.cos(a) * lo * pond.rx, v = Math.sin(a) * lo * pond.rz
    const wx = u * cr + v * sr, wz = -u * sr + v * cr
    if (i) shape.lineTo(wx, -wz); else shape.moveTo(wx, -wz)
  }
  const geo = new THREE.ShapeGeometry(shape, 24); geo.rotateX(-Math.PI / 2)
  let water: THREE.Mesh
  if (tier.water === 'mirror') {
    const w = new Water(geo, { textureWidth: 1024, textureHeight: 1024, waterNormals: wn, sunDirection: sunDir.clone(), sunColor: 0xfff4e0, waterColor: 0x2a6a80, distortionScale: 0.6, fog: true, alpha: 1.0 })
    w.material.uniforms.size.value = 2.5
    water = w
  } else {
    wn.repeat.set(0.05, 0.05)
    water = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#1d3c3c', roughness: 0.06, metalness: 0, normalMap: wn, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 1.2 }))
  }
  water.position.set(pond.x, WATER_Y, pond.z)
  /** Skip grass and far trees in the reflection pass (prototype). */
  function skipInReflection(hide: THREE.Object3D[]) {
    if (!(water instanceof Water)) return
    const orig = water.onBeforeRender.bind(water)
    water.onBeforeRender = (...a: Parameters<typeof orig>) => { const vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false }); orig(...a); hide.forEach((o, i) => { o.visible = vis[i] }) }
  }
  function tick(dt: number) {
    const m = water.material as THREE.ShaderMaterial & THREE.MeshPhysicalMaterial
    if (m.uniforms?.time) m.uniforms.time.value += dt * 0.35
    else if (m.normalMap) m.normalMap.offset.x += dt * 0.004
  }
  return { water, skipInReflection, tick }
}
