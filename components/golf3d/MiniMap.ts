// The baked top-down map (prototype bakeMap()): render the 3D hole once with an orthographic camera,
// mask it like the 2D course art, then draw ball, pin, shot line and club max on top every frame.
import * as THREE from 'three'
import { EffectComposer, RenderPass, EffectPass, ToneMappingEffect, ToneMappingMode, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing'
import { vnoise, type Course } from './course'

export function bakeMap(gl: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight, sunDir: THREE.Vector3, hide: THREE.Object3D[], c: Course, MAPW = 480) {
  const span = { x0: Math.min(-80, c.BEND - 80), x1: Math.max(80, c.BEND + 80), z0: -c.D - 70, z1: 34 }
  span.x0 = Math.min(span.x0, c.pond.x - c.pond.rx - 12); span.x1 = Math.max(span.x1, c.pond.x + c.pond.rx + 12)
  const MW = span.x1 - span.x0, MH = span.z1 - span.z0, MAPH = Math.round(MAPW * MH / MW)
  const oc = new THREE.OrthographicCamera(-MW / 2, MW / 2, MH / 2, -MH / 2, 1, 2000)
  oc.position.set(span.x0 + MW / 2, 600, span.z0 + MH / 2); oc.up.set(0, 0, -1); oc.lookAt(span.x0 + MW / 2, 0, span.z0 + MH / 2); oc.updateMatrixWorld()
  const sc = sun.shadow.camera, keep = { l: sc.left, r: sc.right, t: sc.top, b: sc.bottom, far: sc.far }
  const ext = Math.max(MW, MH) * 0.85
  Object.assign(sc, { left: -ext, right: ext, top: ext, bottom: -ext, far: 2000 }); sc.updateProjectionMatrix()
  const mid = new THREE.Vector3(span.x0 + MW / 2, 0, span.z0 + MH / 2)
  sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(new THREE.Vector3(sunDir.x, sunDir.y * 1.6, sunDir.z).normalize(), 400)
  sun.target.updateMatrixWorld(); sun.updateMatrixWorld()
  const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null
  const vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false })
  const keepDpr = gl.getPixelRatio(), keepSize = gl.getSize(new THREE.Vector2())
  const mc = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType }); mc.autoRenderToScreen = false
  mc.addPass(new RenderPass(scene, oc))
  const last = new EffectPass(oc, new ToneMappingEffect({ mode: ToneMappingMode.AGX }), new HueSaturationEffect({ saturation: 0.62 }), new BrightnessContrastEffect({ brightness: 0.05, contrast: 0.2 }))
  last.renderToScreen = false
  mc.addPass(last)
  gl.setPixelRatio(1)
  mc.setSize(MAPW, MAPH, false) // updateStyle false, or the 3D canvas shrinks to the map's width (014 gotcha)
  mc.render(0)
  const px = new Uint8Array(MAPW * MAPH * 4)
  const rt8 = new THREE.WebGLRenderTarget(MAPW, MAPH)
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: null } }, depthTest: false,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb; c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c,1.);}',
  }))
  const qs = new THREE.Scene(); qs.add(quad)
  const mcx = mc as unknown as { inputBuffer: THREE.WebGLRenderTarget; outputBuffer: THREE.WebGLRenderTarget }
  ;(quad.material as THREE.ShaderMaterial).uniforms.t.value = mcx.inputBuffer.texture
  gl.setRenderTarget(rt8); gl.render(qs, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); gl.readRenderTargetPixels(rt8, 0, 0, MAPW, MAPH, px); gl.setRenderTarget(null)
  gl.setPixelRatio(keepDpr); gl.setSize(keepSize.x, keepSize.y, false)
  Object.assign(sc, { left: keep.l, right: keep.r, top: keep.t, bottom: keep.b, far: keep.far }); sc.updateProjectionMatrix()
  scene.background = bg; scene.fog = fog; hide.forEach((o, i) => { o.visible = vis[i] })
  mc.dispose(); rt8.dispose(); quad.geometry.dispose(); (quad.material as THREE.Material).dispose()
  // mask: feathered course footprint + pale rim, like public/holes/*.jpg
  const cv = document.createElement('canvas'); cv.width = MAPW; cv.height = MAPH
  const g = cv.getContext('2d')!, img = g.createImageData(MAPW, MAPH)
  for (let y = 0; y < MAPH; y++) for (let x = 0; x < MAPW; x++) {
    const wx = span.x0 + (x + 0.5) / MAPW * MW, wz = span.z0 + (y + 0.5) / MAPH * MH, d = c.courseDist(wx, wz)
    const a = THREE.MathUtils.smoothstep(-d, -3, 3), rim = Math.max(0, 1 - Math.abs(d + 1.5) / 4)
    const si = ((MAPH - 1 - y) * MAPW + x) * 4, di = (y * MAPW + x) * 4
    let r = px[si], gg = px[si + 1], bl = px[si + 2]
    const sf = c.surf(wx, wz), tree = gg < r * 1.05 + 8 && r + gg + bl < 200
    if (!tree && sf.sand < 0.6) {
      const m = THREE.MathUtils.smoothstep(-sf.sand, -0.6, 0.6), n = 0.92 + 0.08 * vnoise(wx * 1.7, wz * 1.7), lip = Math.max(0, 1 - Math.abs(sf.sand + 0.5) / 0.8) * 0.25
      r = r * (1 - m) + 238 * n * (1 - lip) * m; gg = gg * (1 - m) + 226 * n * (1 - lip) * m; bl = bl * (1 - m) + 196 * n * (1 - lip) * m
    }
    if (!tree && sf.water < 0.8) {
      const m = THREE.MathUtils.smoothstep(-sf.water, -0.8, 0.8), deep = THREE.MathUtils.clamp(-sf.water / 14, 0, 1), n = vnoise(wx * 0.4, wz * 0.9) * 0.08
      r = r * (1 - m) + (70 - 40 * deep + 255 * n) * m; gg = gg * (1 - m) + (140 - 40 * deep + 255 * n) * m; bl = bl * (1 - m) + (190 - 25 * deep + 255 * n) * m
    }
    const k = rim * 0.55
    img.data[di] = r * (1 - k) + 232 * k; img.data[di + 1] = gg * (1 - k) + 240 * k; img.data[di + 2] = bl * (1 - k) + 226 * k; img.data[di + 3] = 255 * a
  }
  g.putImageData(img, 0, 0)
  const toMap = (x: number, z: number): [number, number] => [(x - span.x0) / MW, (z - span.z0) / MH]
  return { image: cv, aspect: MAPH / MAPW, toMap }
}
export type BakedMap = ReturnType<typeof bakeMap>

function pill(mx: CanvasRenderingContext2D, W: number, x: number, y: number, text: string, bg: string, fg: string, bd: string) {
  mx.font = `800 ${Math.max(10, W * 0.06)}px Inter,system-ui,sans-serif`
  const w = mx.measureText(text).width + W * 0.06, h = W * 0.09
  mx.fillStyle = bg; mx.strokeStyle = bd; mx.lineWidth = 1.5; mx.beginPath(); mx.roundRect(x, y - h / 2, w, h, h / 2); mx.fill(); mx.stroke()
  mx.fillStyle = fg; mx.textBaseline = 'middle'; mx.fillText(text, x + W * 0.03, y + 1)
}

/** Draw the baked map plus ball, pin, shot line, club max line and the hazard pills (2D game style). */
export function drawMap(cv: HTMLCanvasElement, m: BakedMap, c: Course, ball: THREE.Vector3, opts: { flying: boolean; maxYds: number; remaining: number; pastPin: boolean }) {
  const mx = cv.getContext('2d'); if (!mx) return
  const W = cv.width, H = cv.height
  mx.clearRect(0, 0, W, H); mx.drawImage(m.image, 0, 0, W, H)
  const P = (x: number, z: number) => { const [u, v] = m.toMap(x, z); return [u * W, v * H] as const }
  const [bx, by] = P(ball.x, ball.z), [gx, gy] = P(c.PIN.x, c.PIN.y)
  mx.setLineDash([W * 0.035, W * 0.03]); mx.strokeStyle = 'rgba(255,255,255,.75)'; mx.lineWidth = Math.max(1.5, W * 0.012)
  mx.beginPath(); mx.moveTo(bx, by); mx.lineTo(gx, gy); mx.stroke(); mx.setLineDash([])
  if (!opts.flying && opts.remaining > opts.maxYds) {
    const spot = c.ballSpot(opts.remaining - opts.maxYds, opts.pastPin), [mxp, myp] = P(spot.x, spot.y)
    const L = Math.hypot(gx - bx, gy - by) || 1, px = -(gy - by) / L * W * 0.16, py = (gx - bx) / L * W * 0.16
    mx.strokeStyle = '#f97316'; mx.lineWidth = Math.max(2, W * 0.014); mx.beginPath(); mx.moveTo(mxp - px, myp - py); mx.lineTo(mxp + px, myp + py); mx.stroke()
  }
  mx.strokeStyle = '#fff'; mx.lineWidth = Math.max(1.5, W * 0.01); mx.beginPath(); mx.moveTo(gx, gy); mx.lineTo(gx, gy - W * 0.12); mx.stroke()
  mx.fillStyle = '#E3232C'; mx.beginPath(); mx.moveTo(gx, gy - W * 0.12); mx.lineTo(gx + W * 0.09, gy - W * 0.095); mx.lineTo(gx, gy - W * 0.07); mx.fill()
  mx.fillStyle = '#111'; mx.beginPath(); mx.arc(gx, gy, W * 0.018, 0, 7); mx.fill()
  if (W > 150) {
    const h = c.hole.hazards[0], hc = c.onLine((h.start + h.end) / 2), [hx, hy] = P(c.pond.x + c.pond.rx * 0.7, hc.y)
    pill(mx, W, Math.min(hx, W * 0.6), hy, `${h.start}–${h.end}`, 'rgba(30,90,140,.92)', '#fff', '#6fb7e8')
    const b = c.hole.bunkers[0]
    if (b) { const bc = c.onLine((b.start + b.end) / 2), [ux, uy] = P(bc.x + 20, bc.y); pill(mx, W, Math.min(ux, W * 0.6), uy, `${b.start}–${b.end}`, 'rgba(200,160,70,.95)', '#2a1d05', '#7a5a14') }
  }
  mx.fillStyle = '#fff'; mx.strokeStyle = '#0a0f1e'; mx.lineWidth = 1.5; mx.beginPath(); mx.arc(bx, by, Math.max(3.5, W * 0.032), 0, 7); mx.fill(); mx.stroke()
}
