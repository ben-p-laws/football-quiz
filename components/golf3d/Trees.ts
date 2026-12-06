// Procedural ez-tree models, instanced per variant, lighter model past 75 m (prototype, ported).
// ez-tree's own leaf shader ignores instanceMatrix, so foliage gets our leaf material (prototype gotcha).
// M1 generates the trees in the browser (ez-tree loads in its own chunk); baking them to GLB is in the 013 gap list.
import * as THREE from 'three'
import type { Course } from './course'

const VARIANTS: [string, number][] = [['Oak Large', 0.9], ['Ash Large', 0.85], ['Oak Medium', 1.15], ['Pine Large', 0.8], ['Aspen Large', 0.9]]
const LOD_M = 75

export async function buildTrees(c: Course, density: number, wind: { uTime: { value: number } }) {
  const { Tree } = await import('@dgreenheck/ez-tree')
  const rng = c.rng
  const spots: { x: number; z: number; v: number; s: number; r: number }[] = []
  for (let k = 0; k < 4000 && spots.length < Math.round(260 * density); k++) {
    const along = -60 + rng() * (c.D + 220), z = -along, side = rng() < 0.5 ? -1 : 1
    const dx = side * (34 + Math.pow(rng(), 0.7) * 150), x = c.centreX(z) + dx, s = c.surf(x, z)
    if (s.water < 10 || s.green < 25 || (along > c.D - 10 && Math.abs(dx) < 40) || along < -55 || (along < 35 && Math.abs(dx) < 48)) continue
    if (spots.some(t => Math.hypot(t.x - x, t.z - z) < 7)) continue
    spots.push({ x, z, v: (rng() * VARIANTS.length) | 0, s: 0.8 + rng() * 0.45, r: rng() * Math.PI * 2 })
  }
  // copse behind the green frames the target
  for (let i = 0; i < Math.round(26 * density); i++) {
    const a = (rng() - 0.5) * 2.4, d = c.G.r + 26 + rng() * 40
    spots.push({ x: c.G.x + Math.sin(a) * d, z: c.G.z - Math.cos(a) * d, v: (rng() * VARIANTS.length) | 0, s: 0.9 + rng() * 0.4, r: rng() * 7 })
  }
  // M3 (016): near trees build before the first frame; the far, lighter trees stream in after it (loadFar)
  const build = (lites: boolean[]) => {
  const meshes: THREE.InstancedMesh[] = []
  VARIANTS.forEach(([preset, scale], vi) => {
    for (const lite of lites) {
      const t = new Tree(); t.loadPreset(preset as never); t.options.seed = 100 + vi * 17
      t.options.leaves.size *= lite ? 3.0 : 2.2; t.options.leaves.alphaTest = 0.35
      if (lite) { t.options.leaves.count = Math.max(3, Math.round(t.options.leaves.count * 0.45)); t.options.branch.levels = Math.max(1, t.options.branch.levels - 1) }
      t.generate(); t.updateMatrixWorld(true)
      const src = t.leavesMesh.material as THREE.MeshStandardMaterial
      const leafMat = new THREE.MeshStandardMaterial({ map: src.map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, color: new THREE.Color(src.color || 0xffffff).multiply(new THREE.Color(0.8, 0.92, 0.72)) })
      leafMat.onBeforeCompile = sh => {
        sh.uniforms.uTime = wind.uTime
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 ip = instanceMatrix*vec4(0.,0.,0.,1.);
        float w = sin(uTime*1.6 + ip.x*.3 + position.y*.05)*.5 + sin(uTime*2.7 + ip.z*.2 + position.x*.2)*.25;
        transformed.x += w*.35*clamp(position.y/60.,0.,1.); transformed.z += w*.2*clamp(position.y/60.,0.,1.);`)
      }
      t.leavesMesh.material = leafMat
      const box = new THREE.Box3().setFromObject(t.branchesMesh), hgt = box.max.y - box.min.y
      const fit = (13 + vi * 1.2) / hgt * scale
      const mine = spots.filter(s => s.v === vi && (Math.abs(s.x - c.centreX(s.z)) > LOD_M) === lite)
      for (const part of [t.branchesMesh, t.leavesMesh] as THREE.Mesh[]) {
        if (!part) continue
        const im = new THREE.InstancedMesh(part.geometry, part.material, mine.length)
        im.castShadow = true; im.receiveShadow = true
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
        mine.forEach((sp, i) => { q.setFromAxisAngle(up, sp.r); const k = fit * sp.s; m.compose(new THREE.Vector3(sp.x, c.heightAt(sp.x, sp.z) - 0.2, sp.z), q, new THREE.Vector3(k, k, k)); im.setMatrixAt(i, m) })
        im.userData.lite = lite
        meshes.push(im)
      }
    }
  })
  return meshes
  }
  const meshes = build([false])
  const loadFar = () => new Promise<THREE.InstancedMesh[]>(r => setTimeout(() => r(build([true])), 0))
  return { meshes, loadFar, count: spots.length }
}
