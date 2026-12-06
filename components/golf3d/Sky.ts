// HDRI sky + image-based light + a sun placed where the HDRI's sun is (prototype, unchanged).
import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import type { Tier } from './QualityTier'

export async function buildSky(scene: THREE.Scene, tier: Tier) {
  // M3 (016): always start on the 1k sky; High swaps in the 2k one after the first frame (upgradeSky)
  const hdr = await new HDRLoader().loadAsync('/golf3d/sky_1k.hdr')
  hdr.mapping = THREE.EquirectangularReflectionMapping
  const { data, width: hw, height: hh } = hdr.image as { data: Float32Array | Uint16Array; width: number; height: number }
  let best = 0, bu = 0, bv = 0, hn = 0
  const horizon = new THREE.Color(0, 0, 0)
  const getF = (i: number) => data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]
  const stride = data.length / (hw * hh)
  for (let y = 0; y < hh; y += 2) for (let x = 0; x < hw; x += 2) { const i = (y * hw + x) * stride; const L = getF(i) + getF(i + 1) + getF(i + 2); if (L > best) { best = L; bu = x / hw; bv = y / hh } }
  for (let x = 0; x < hw; x += 4) { const i = (Math.floor(hh * 0.49) * hw + x) * stride; horizon.r += getF(i); horizon.g += getF(i + 1); horizon.b += getF(i + 2); hn++ }
  horizon.multiplyScalar(1 / hn)
  const lat = (0.5 - bv) * Math.PI, lon = (bu - 0.5) * 2 * Math.PI
  const sunDir = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon))
  if (sunDir.y < 0) sunDir.y *= -1
  // rotate the sky so the sun sits behind-left of the tee (side light shows the turf and the undulation)
  const want = Math.atan2(0.75, -0.65), have = Math.atan2(sunDir.z, sunDir.x), rotY = have - want
  scene.background = hdr; scene.environment = hdr
  scene.backgroundRotation.y = scene.environmentRotation.y = rotY
  sunDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).normalize()
  scene.environmentIntensity = 0.6
  scene.fog = new THREE.FogExp2(new THREE.Color().copy(horizon).multiplyScalar(0.9), 0.0011)

  const sun = new THREE.DirectionalLight('#fff1dc', 4.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(tier.shadow, tier.shadow)
  const R = tier.shadowR
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 600 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3
  scene.add(sun, sun.target)
  return { hdr, sun, sunDir }
}

/** Swap the sky and image light for a sharper HDRI once the hole is showing (High tier). Keeps the rotation. */
export async function upgradeSky(scene: THREE.Scene, file: string) {
  const hdr = await new HDRLoader().loadAsync('/golf3d/' + file)
  hdr.mapping = THREE.EquirectangularReflectionMapping
  const old = scene.background as THREE.Texture | null
  scene.background = hdr; scene.environment = hdr
  if (old && old !== hdr) old.dispose()
}
