// The baked top-down map (game-designer 015 point 2): render the 3D hole once with an orthographic
// camera, then paint it like the 2D course art in public/holes/ (deep green rough, lighter striped
// fairway, pale sand, blue water, tree clumps hugging the rough edge, a soft drop shadow round the
// footprint). Ball, pin, shot line, club max and hazard pills are drawn on top every frame.
import * as THREE from 'three'
import { EffectComposer, RenderPass, EffectPass, ToneMappingEffect, ToneMappingMode, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing'
import { vnoise, fbm, type Course } from './course'
import { makeRng } from '@/lib/golf/holeGen'

const sm = THREE.MathUtils.smoothstep
const mixc = (a: number, b: number, t: number) => a + (b - a) * t

/** Course footprint bounds, from the mask itself (gap 4: no straight cut at the green end). */
function footprintSpan(c: Course) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let z = -c.D - 140; z <= 60; z += 3) for (let x = -220; x <= 220; x += 3) {
    if (c.courseDist(x, z) < 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
  }
  const m = 12
  return { x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m }
}

export function bakeMap(gl: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.DirectionalLight, sunDir: THREE.Vector3, hide: THREE.Object3D[], c: Course, MAPW = 360) {
  const span = footprintSpan(c)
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
  const vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false })   // grass blades and the Water mesh (gap 5: no glint streak)
  const keepDpr = gl.getPixelRatio(), keepSize = gl.getSize(new THREE.Vector2())
  const mc = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType }); mc.autoRenderToScreen = false
  mc.addPass(new RenderPass(scene, oc))
  const last = new EffectPass(oc, new ToneMappingEffect({ mode: ToneMappingMode.AGX }), new HueSaturationEffect({ saturation: 0.35 }), new BrightnessContrastEffect({ brightness: 0.05, contrast: 0.15 }))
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
  const mcx = mc as unknown as { inputBuffer: THREE.WebGLRenderTarget }
  ;(quad.material as THREE.ShaderMaterial).uniforms.t.value = mcx.inputBuffer.texture
  gl.setRenderTarget(rt8); gl.render(qs, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); gl.readRenderTargetPixels(rt8, 0, 0, MAPW, MAPH, px); gl.setRenderTarget(null)
  gl.setPixelRatio(keepDpr); gl.setSize(keepSize.x, keepSize.y, false)
  Object.assign(sc, { left: keep.l, right: keep.r, top: keep.t, bottom: keep.b, far: keep.far }); sc.updateProjectionMatrix()
  scene.background = bg; scene.fog = fog; hide.forEach((o, i) => { o.visible = vis[i] })
  mc.dispose(); rt8.dispose(); quad.geometry.dispose(); (quad.material as THREE.Material).dispose()

  // Course-art grade (gaps 1 and 6): keep the bake's light and texture as a luminance detail layer,
  // put it on the course art's palette, by surface from the same hole maths.
  const cv = document.createElement('canvas'); cv.width = MAPW; cv.height = MAPH
  const g = cv.getContext('2d')!, img = g.createImageData(MAPW, MAPH)
  let lsum = 0, ln = 0
  for (let i = 0; i < px.length; i += 16) { lsum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; ln++ }
  const lmean = lsum / Math.max(1, ln)
  for (let y = 0; y < MAPH; y++) for (let x = 0; x < MAPW; x++) {
    const wx = span.x0 + (x + 0.5) / MAPW * MW, wz = span.z0 + (y + 0.5) / MAPH * MH, d = c.courseDist(wx, wz)
    const a = sm(-d, -2.5, 2.5)
    const si = ((MAPH - 1 - y) * MAPW + x) * 4, di = (y * MAPW + x) * 4
    if (a <= 0) { img.data[di + 3] = 0; continue }
    const r0 = px[si], g0 = px[si + 1], b0 = px[si + 2]
    const L = (r0 * 0.3 + g0 * 0.59 + b0 * 0.11) / lmean
    const det = THREE.MathUtils.clamp(0.55 + 0.45 * L, 0.35, 1.3)          // light, shadow and turf detail from the bake
    const sf = c.surf(wx, wz)
    // rough: deep green with darker, patchy longer-rough tone between fairway and trees
    const patch = fbm(wx * 0.06, wz * 0.06), longR = sm(sf.fairway, 6, 22)
    let r = mixc(46, 34, longR * patch * 1.4), gg = mixc(104, 82, longR * patch * 1.4), bl = mixc(38, 30, longR * patch * 1.4)
    // first cut and fairway: lighter, mown stripes across the line
    const cut = sm(-sf.fairway, -3.5, -2.5), fw = sm(-sf.fairway, -0.3, 0.3)
    const stripe = Math.sin(sf.along * Math.PI / 9) > 0 ? 1.05 : 0.95
    r = mixc(r, 78, cut); gg = mixc(gg, 140, cut); bl = mixc(bl, 54, cut)
    r = mixc(r, 104 * stripe, fw); gg = mixc(gg, 170 * stripe, fw); bl = mixc(bl, 66 * stripe, fw)
    const gr = sm(-sf.green, -0.2, 0.2), teeM = sm(-sf.tee, -0.5, 0.5)
    r = mixc(r, 112, Math.max(gr, teeM)); gg = mixc(gg, 184, Math.max(gr, teeM)); bl = mixc(bl, 74, Math.max(gr, teeM))
    r *= det; gg *= det; bl *= det
    // trees from the bake (dark canopy) keep their own pixels, darkened to the art's canopy green
    const tree = g0 < r0 * 1.05 + 8 && r0 + g0 + b0 < 200 && sf.fairway > 2 && sf.green > 1
    if (tree) { r = r0 * 0.55; gg = g0 * 0.75; bl = b0 * 0.5 }
    if (sf.sand < 0.6) {
      const m = sm(-sf.sand, -0.6, 0.6), n = 0.94 + 0.06 * vnoise(wx * 1.7, wz * 1.7), lip = Math.max(0, 1 - Math.abs(sf.sand + 0.5) / 0.8) * 0.22
      r = mixc(r, 238 * n * (1 - lip), m); gg = mixc(gg, 226 * n * (1 - lip), m); bl = mixc(bl, 196 * n * (1 - lip), m)
    }
    if (sf.water < 0.8) {
      const m = sm(-sf.water, -0.8, 0.8), deep = THREE.MathUtils.clamp(-sf.water / 14, 0, 1), n = vnoise(wx * 0.4, wz * 0.9) * 0.06
      r = mixc(r, 64 - 36 * deep + 255 * n, m); gg = mixc(gg, 138 - 40 * deep + 255 * n, m); bl = mixc(bl, 196 - 24 * deep + 255 * n, m)
    }
    const rim = Math.max(0, 1 - Math.abs(d + 1.2) / 2.4) * 0.35            // thin pale rim, like the art
    img.data[di] = mixc(r, 214, rim); img.data[di + 1] = mixc(gg, 226, rim); img.data[di + 2] = mixc(bl, 196, rim); img.data[di + 3] = 255 * a
  }
  const flat = document.createElement('canvas'); flat.width = MAPW; flat.height = MAPH
  flat.getContext('2d')!.putImageData(img, 0, 0)

  // Map-only tree clumps hugging the footprint edge (gap 2), seeded per hole
  const tc = flat.getContext('2d')!
  const rng = makeRng(c.seed * 7 + 3), sx = MAPW / MW
  const clumps: [number, number, number][] = []
  for (let k = 0; k < 9000 && clumps.length < 140; k++) {
    const wx = span.x0 + rng() * MW, wz = span.z0 + rng() * MH, d = c.courseDist(wx, wz)
    if (d > -1 || d < -9) continue
    const s = c.surf(wx, wz)
    if (s.fairway < 10 || s.green < 12 || s.water < 6 || s.sand < 4 || s.tee < 10) continue
    clumps.push([wx, wz, 3 + rng() * 4])
  }
  const draw = (pass: 0 | 1 | 2) => clumps.forEach(([wx, wz, rad], i) => {
    const n = 3 + (i % 4)
    for (let j = 0; j < n; j++) {
      const a = j * 2.4 + i, rr = rad * (0.5 + 0.5 * ((j * 37 + i * 11) % 10) / 10)
      const x = (wx - span.x0 + Math.cos(a) * rad * 0.7) * sx, y = (wz - span.z0 + Math.sin(a) * rad * 0.7) * sx, R = rr * sx
      tc.beginPath()
      if (pass === 0) { tc.fillStyle = 'rgba(0,20,0,.38)'; tc.arc(x + R * 0.45, y + R * 0.55, R, 0, 7) }
      else if (pass === 1) { tc.fillStyle = j % 2 ? '#1d4a1c' : '#235a22'; tc.arc(x, y, R, 0, 7) }
      else { tc.fillStyle = 'rgba(140,190,90,.28)'; tc.arc(x - R * 0.3, y - R * 0.3, R * 0.5, 0, 7) }
      tc.fill()
    }
  })
  tc.save(); tc.globalCompositeOperation = 'source-atop'; draw(0); draw(1); draw(2); tc.restore()

  // Soft dark drop shadow under the footprint (gap 3)
  const pad = Math.round(MAPW * 0.04)
  const out = document.createElement('canvas'); out.width = MAPW + pad * 2; out.height = MAPH + pad * 2
  const o = out.getContext('2d')!
  o.shadowColor = 'rgba(0,0,0,.6)'; o.shadowBlur = MAPW * 0.025; o.shadowOffsetX = MAPW * 0.006; o.shadowOffsetY = MAPW * 0.012
  o.drawImage(flat, pad, pad)
  o.shadowColor = 'transparent'
  const toMap = (x: number, z: number): [number, number] => [(pad + (x - span.x0) / MW * MAPW) / out.width, (pad + (z - span.z0) / MH * MAPH) / out.height]
  return { image: out, aspect: out.height / out.width, toMap, metresPerPx: MW / MAPW }
}
export type BakedMap = ReturnType<typeof bakeMap>

function pill(mx: CanvasRenderingContext2D, k: number, x: number, y: number, text: string, bg: string, fg: string, bd: string) {
  mx.font = `800 ${10 * k}px Inter,system-ui,sans-serif`
  const w = mx.measureText(text).width + 12 * k, h = 18 * k
  mx.fillStyle = bg; mx.strokeStyle = bd; mx.lineWidth = 1.5 * k; mx.beginPath(); mx.roundRect(x, y - h / 2, w, h, h / 2); mx.fill(); mx.stroke()
  mx.fillStyle = fg; mx.textBaseline = 'middle'; mx.fillText(text, x + 6 * k, y + k * 0.5)
}
/**
 * Where a hazard pill goes: right of the hazard, else left of it, else above or below, whichever first keeps
 * clear of the ball dot and the pills already placed (UX Tester 015 point 3: the pill sat on the ball).
 */
function placePill(mx: CanvasRenderingContext2D, k: number, W: number, right: number, left: number, y: number, text: string, avoid: number[][]) {
  mx.font = `800 ${10 * k}px Inter,system-ui,sans-serif`
  const w = mx.measureText(text).width + 12 * k, h = 18 * k, g = 4 * k
  const fit = (x: number) => Math.max(g, Math.min(x, W - w - g))
  const cands = [[fit(right), y], [fit(left - w), y], [fit(right), y - h - g], [fit(right), y + h + g], [fit(left - w), y - h - g], [fit(left - w), y + h + g]]
  const hits = (x: number, yy: number) => avoid.some(([ax, ay, aw, ah]) => x < ax + aw + g && x + w + g > ax && yy - h / 2 < ay + ah + g && yy + h / 2 + g > ay)
  const [x, yy] = cands.find(([cx, cy]) => !hits(cx, cy)) ?? cands[0]
  avoid.push([x, yy - h / 2, w, h])
  return [x, yy] as const
}

/**
 * Draw the baked map, contained in the canvas (centred, transparent letterbox), plus ball, pin, shot
 * line, club max line and, when there is room (css width >= 150), the hazard yardage pills.
 */
export function drawMap(cv: HTMLCanvasElement, m: BakedMap, c: Course, ball: THREE.Vector3, opts: { flying: boolean; maxYds: number; remaining: number; pastPin: boolean }, dpr = 2) {
  const mx = cv.getContext('2d'); if (!mx) return
  const W = cv.width, H = cv.height
  const iw = Math.min(W, H / m.aspect), ih = iw * m.aspect, ox = (W - iw) / 2, oy = (H - ih) / 2
  mx.clearRect(0, 0, W, H); mx.drawImage(m.image, ox, oy, iw, ih)
  const k = dpr * Math.max(0.8, Math.min(1.6, iw / dpr / 120))   // marker scale: css px at small sizes, a bit bigger in the sheet
  const P = (x: number, z: number) => { const [u, v] = m.toMap(x, z); return [ox + u * iw, oy + v * ih] as const }
  const [bx, by] = P(ball.x, ball.z), [gx, gy] = P(c.PIN.x, c.PIN.y)
  mx.setLineDash([4 * k, 3 * k]); mx.strokeStyle = 'rgba(255,255,255,.85)'; mx.lineWidth = 1.4 * k
  mx.beginPath(); mx.moveTo(bx, by); mx.lineTo(gx, gy); mx.stroke(); mx.setLineDash([])
  if (!opts.flying && opts.remaining > opts.maxYds) {
    const spot = c.ballSpot(opts.remaining - opts.maxYds, opts.pastPin), [mxp, myp] = P(spot.x, spot.y)
    const L = Math.hypot(gx - bx, gy - by) || 1, half = 12 * k, px = -(gy - by) / L * half, py = (gx - bx) / L * half
    mx.strokeStyle = '#f97316'; mx.lineWidth = 2 * k; mx.lineCap = 'round'; mx.beginPath(); mx.moveTo(mxp - px, myp - py); mx.lineTo(mxp + px, myp + py); mx.stroke(); mx.lineCap = 'butt'
  }
  mx.strokeStyle = '#fff'; mx.lineWidth = 1.2 * k; mx.beginPath(); mx.moveTo(gx, gy); mx.lineTo(gx, gy - 12 * k); mx.stroke()
  mx.fillStyle = '#E3232C'; mx.beginPath(); mx.moveTo(gx, gy - 12 * k); mx.lineTo(gx + 8 * k, gy - 9.5 * k); mx.lineTo(gx, gy - 7 * k); mx.fill()
  mx.fillStyle = '#111'; mx.beginPath(); mx.arc(gx, gy, 1.6 * k, 0, 7); mx.fill()
  if (W / dpr >= 150) {
    const br = 3.2 * k + 3 * k, avoid = [[bx - br, by - br, br * 2, br * 2], [gx - 2 * k, gy - 13 * k, 11 * k, 15 * k]]
    const h = c.hole.hazards[0]
    if (h) {
      const hc = c.onLine((h.start + h.end) / 2), [rx, hy] = P(c.pond.x + c.pond.rx * 0.55, hc.y), [lx] = P(c.pond.x - c.pond.rx * 0.55, hc.y), t = `${h.start}–${h.end}`
      const [x, y] = placePill(mx, k, W, rx, lx, hy, t, avoid); pill(mx, k, x, y, t, 'rgba(30,90,140,.92)', '#fff', '#6fb7e8')
    }
    const b = c.hole.bunkers[0]
    if (b) {
      const bc = c.onLine((b.start + b.end) / 2), [rx, uy] = P(bc.x + 16, bc.y), [lx] = P(bc.x - 16, bc.y), t = `${b.start}–${b.end}`
      const [x, y] = placePill(mx, k, W, rx, lx, uy, t, avoid); pill(mx, k, x, y, t, 'rgba(200,160,70,.95)', '#2a1d05', '#7a5a14')
    }
  }
  mx.fillStyle = '#fff'; mx.strokeStyle = '#0a0f1e'; mx.lineWidth = 1.2 * k; mx.beginPath(); mx.arc(bx, by, 3.2 * k, 0, 7); mx.fill(); mx.stroke()
}
