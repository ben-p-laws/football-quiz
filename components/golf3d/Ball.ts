// Ball with a dimple bump map, clear coat, and a wooden tee peg (prototype, ported).
import * as THREE from 'three'

export const BALL_R = 0.0427 // 2x real radius so it reads on a phone, still small in frame

export function buildBall() {
  const dc = document.createElement('canvas'); dc.width = 1024; dc.height = 512
  const g = dc.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512)
  for (let r = 0; r < 26; r++) {
    const lat = (r + 0.5) / 26 * Math.PI, cnt = Math.max(1, Math.round(52 * Math.sin(lat)))
    for (let i = 0; i < cnt; i++) {
      const x = (i + (r % 2) * 0.5) / cnt * 1024, y = lat / Math.PI * 512, gr = g.createRadialGradient(x, y, 0, x, y, 9)
      gr.addColorStop(0, '#555'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 9 / Math.max(0.25, Math.sin(lat)), 9, 0, 0, 7); g.fill()
    }
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#fbfbf8', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.15, bumpMap: new THREE.CanvasTexture(dc), bumpScale: 1.5 }))
  ball.castShadow = true
  const teePeg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.003, 0.05, 10), new THREE.MeshStandardMaterial({ color: '#d8c9a5', roughness: 0.7 }))
  return { ball, teePeg }
}
