// Instanced grass blades in the first cut and rough, wind in the vertex shader (prototype, ported).
import * as THREE from 'three'
import { vnoise, type Course } from './course'

export function buildGrass(c: Course, count: number, wind: { uTime: { value: number } }) {
  const blade = new THREE.BufferGeometry()
  {
    const segs = 4, P: number[] = [], N: number[] = [], I: number[] = [], UV: number[] = []
    for (let i = 0; i <= segs; i++) { const t = i / segs, w = 0.014 * (1 - t * 0.92), bend = t * t * 0.18; P.push(-w, t, bend, w, t, bend); N.push(0, 1, 0.3, 0, 1, 0.3); UV.push(0, t, 1, t) }
    for (let i = 0; i < segs; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); blade.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); blade.setIndex(I)
  }
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, color: '#ffffff' })
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = wind.uTime
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vH = uv.y;
      vec4 wp0 = instanceMatrix*vec4(0.,0.,0.,1.);
      float gust = sin(wp0.x*.07+uTime*1.3)*.5+sin(wp0.z*.11+uTime*.9)*.5;
      float sway = (gust*.35+.15+sin(uTime*3.1+wp0.x*1.7+wp0.z*1.3)*.08)*uv.y*uv.y;
      transformed.x += sway*.6; transformed.z += sway*.35;`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.5, 1.0, smoothstep(0.,.9,vH));')
  }
  const blades = new THREE.InstancedMesh(blade, mat, count)
  blades.receiveShadow = true
  const rng = c.rng
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color(), p = new THREE.Vector3(), sc = new THREE.Vector3()
  const base = [new THREE.Color('#6a8a34'), new THREE.Color('#78903a'), new THREE.Color('#869442'), new THREE.Color('#5e8030')]
  let n = 0, guard = 0
  while (n < count && guard++ < count * 20) {
    const along = -20 + Math.pow(rng(), 1.15) * (c.D + 60), z = -along
    const side = rng() < 0.5 ? -1 : 1, dx = side * (6 + Math.pow(rng(), 1.6) * 60)
    const x = c.centreX(z) + dx, s = c.surf(x, z)
    if (s.fairway < 0.6 || s.green < 2.5 || s.tee < 0.5 || s.sand < 0.3 || s.water < 0.5) continue
    const cut = s.fairway < 3.5 || s.green < 4
    const ramp = THREE.MathUtils.clamp((Math.min(s.fairway, s.green) - 3.5) / 6, 0, 1)
    const h = cut ? 0.035 + rng() * 0.025 : (0.05 + ramp * 0.06) + rng() * 0.11 * ramp * (0.5 + vnoise(x * 0.1, z * 0.1))
    e.set((rng() - 0.5) * 0.5, rng() * Math.PI * 2, (rng() - 0.5) * 0.5); q.setFromEuler(e)
    m.compose(p.set(x, c.heightAt(x, z) - 0.01, z), q, sc.set(1 + rng() * 0.6, h, 1)); blades.setMatrixAt(n, m)
    col.copy(base[(rng() * 4) | 0]).multiplyScalar(0.8 + rng() * 0.35); blades.setColorAt(n++, col)
  }
  blades.count = n
  return { blades, placed: n }
}
