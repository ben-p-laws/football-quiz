// Pin, waving flag, cup and the tee markers (prototype, ported).
import * as THREE from 'three'
import type { Course } from './course'

export function buildPin(c: Course, wind: { uTime: { value: number } }) {
  const pin = new THREE.Group()
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.3, 12), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.4 }))
  pole.position.y = 1.15; pole.castShadow = true
  const flagGeo = new THREE.PlaneGeometry(0.5, 0.36, 16, 8); flagGeo.translate(0.25, 0, 0)
  const flagMat = new THREE.MeshStandardMaterial({ color: '#e0b81a', side: THREE.DoubleSide, roughness: 0.8 })
  flagMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = wind.uTime
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float k = position.x/.5; transformed.z += sin(position.x*9.-uTime*7.)*.06*k + sin(position.y*7.-uTime*5.)*.015*k; transformed.y -= k*k*.03;`)
  }
  const flag = new THREE.Mesh(flagGeo, flagMat); flag.position.set(0.012, 2.1, 0); flag.castShadow = true
  const cup = new THREE.Mesh(new THREE.CircleGeometry(0.054, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#111' })); cup.position.y = 0.004
  pin.add(pole, flag, cup)
  pin.position.set(c.PIN.x, c.heightAt(c.PIN.x, c.PIN.y), c.PIN.y)
  const markers = new THREE.Group()
  const markerMat = new THREE.MeshStandardMaterial({ color: '#1d4ea8', roughness: 0.35 })
  const perp = new THREE.Vector2(-c.dir.y, c.dir.x)
  for (const s of [-1, 1]) {
    const mk = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), markerMat)
    const p = c.TEE.clone().addScaledVector(perp, s * 2.6).addScaledVector(c.dir, 1)
    mk.position.set(p.x, c.heightAt(p.x, p.y) + 0.06, p.y); mk.castShadow = true; markers.add(mk)
  }
  return { pin, markers }
}
