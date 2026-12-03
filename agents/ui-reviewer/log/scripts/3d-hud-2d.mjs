// 021 rev 2 mock: the REAL 2D golf play screen (localhost:3000) with its own components moved over a
// 3D prototype screenshot by injected CSS. Nothing is redrawn; only position + semi-transparent surfaces.
// Usage: NODE_PATH=<repo>/node_modules node 3d-hud-2d.mjs <evDir> mobile|desktop   (needs <evDir>/bg/<vp>-tee.png, -second.png)
import { chromium } from 'playwright'; import fs from 'node:fs'
const [ev, vn] = process.argv.slice(2); const M = vn === 'mobile'
const BASE = process.env.BASE || 'http://localhost:3000'
const vp = M ? { width: 390, height: 844 } : { width: 1440, height: 900 }
const b64 = n => 'data:image/png;base64,' + fs.readFileSync(`${ev}/bg/${vn}-${n}.png`).toString('base64')
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: vp, isMobile: M, hasTouch: M, deviceScaleFactor: M ? 2 : 1 })
await ctx.addInitScript(() => { localStorage.setItem('golf_rules_seen', '1') })
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
const page = await ctx.newPage()
await page.goto(`${BASE}/football-golf`, { waitUntil: 'load' })
await page.getByText('Solo round').first().click({ timeout: 120000 })
await page.getByRole('button', { name: 'Real course' }).click(); await page.locator('select').selectOption('augusta')
await page.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 60000 })
const inp = i => page.locator(`input[placeholder^="Player ${i}"]`)
await inp(1).waitFor({ timeout: 60000 })
await page.waitForFunction(() => !/Loading players/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {})
await page.waitForTimeout(1500)

// Tag the 2D blocks: left column = [Scorecard, hole info, category, picks|result]; right column = [Overall + ?, hole map]
await page.evaluate(() => {
  const own = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()
  const hole = [...document.querySelectorAll('div')].find(e => own(e) === 'HOLE')
  const take = [...document.querySelectorAll('button')].find(e => /Take Shot/.test(e.textContent))
  let left = hole; while (!left.contains(take)) left = left.parentElement
  const right = left.nextElementSibling, wrap = left.parentElement
  left.dataset.hud = 'left'; right.dataset.hud = 'right'; wrap.dataset.hud = 'wrap'
  const k = [...left.children]; k[0].dataset.hud = 'card'; k[1].dataset.hud = 'info'
  const r = [...right.children]; r[0].dataset.hud = 'overall'; r[1].dataset.hud = 'map'
  document.querySelector('nav').dataset.hud = 'nav'
  const lv = document.createElement('button'); lv.className = 'hud-leave'; lv.setAttribute('aria-label', 'Leave round'); lv.textContent = '←'; document.body.appendChild(lv)
  let n = wrap; while ((n = n.parentElement) && n !== document.body) n.dataset.hudClear = '1'
})

const L = M ? {
  bar: 'top:8px;left:8px;right:8px;height:88px',
  card: 'top:16px;left:60px', overall: 'top:16px;right:16px;width:120px', leave: 'top:30px;left:12px',
  info: 'top:104px;left:8px;padding:10px 14px!important', map: 'top:104px;right:8px;width:96px;height:300px',
  panel: 'left:8px;right:8px;bottom:8px;padding:14px 14px 12px',
} : {
  bar: 'top:24px;left:24px;width:452px;height:88px',
  card: 'top:32px;left:76px', overall: 'top:32px;left:356px;width:112px', leave: 'top:46px;left:28px',
  info: 'top:124px;left:24px;padding:10px 14px!important', map: 'top:24px;right:24px;width:190px;height:600px',
  panel: 'left:24px;bottom:24px;width:400px;padding:16px 16px 14px',
}
let A = { bar: .72, info: .72, map: .45, panel: .86 }
const GLASS = a => `background:rgb(10 15 30 / ${a});-webkit-backdrop-filter:blur(16px) saturate(1.15);backdrop-filter:blur(16px) saturate(1.15);border:1px solid rgb(255 255 255 / .12);box-shadow:0 24px 50px -16px rgb(0 0 0 / .6)`
const innerH = vp.height
const css = (bg, dy) => `
  html,body,[data-hud-clear],[data-hud=wrap]{background:transparent!important}
  body{background:url(${bg}) center ${dy}px / 100% auto no-repeat fixed, url(${bg}) center bottom / 100% auto no-repeat fixed, #7da544!important}
  nextjs-portal{display:none!important}
  [data-hud=card] > :first-child{display:none!important}
  .hud-leave{position:fixed;${L.leave};z-index:4;width:44px;height:44px;border-radius:999px;border:0;background:transparent;color:var(--color-ink-2);font:600 22px/1 system-ui;display:flex;align-items:center;justify-content:center}
  [data-hud=left] .fg-res{background:transparent!important}
  [data-hud=nav]{display:none!important}
  [data-hud=wrap]{position:static!important;padding:0!important;height:auto!important}
  [data-hud-clear]{padding:0!important;min-height:0!important}
  body::before{content:'';position:fixed;${L.bar};border-radius:18px;${GLASS(A.bar)};z-index:0}
  [data-hud=card]{position:fixed!important;${L.card};z-index:2;margin:0!important}
  [data-hud=overall]{position:fixed!important;${L.overall};z-index:2;margin:0!important;padding:0!important}
  [data-hud=info]{position:fixed!important;${L.info};z-index:2;border-radius:14px;${GLASS(A.info)};border-bottom:1px solid rgb(255 255 255 / .12)!important;gap:2px!important}
  [data-hud=right]{position:static!important}
  [data-hud=map]{position:fixed!important;${L.map};z-index:2;border-radius:14px;${GLASS(A.map)};padding:6px;overflow:hidden;display:flex;align-items:center;justify-content:center}
  [data-hud=left]{position:fixed!important;${L.panel};z-index:3;gap:10px!important;border-radius:20px;isolation:isolate}
  [data-hud=left]::before{content:'';position:absolute;inset:0;border-radius:20px;${GLASS(A.panel)};z-index:-1}
  [data-hud=card] [data-current="1"]{}
  .hud-kbd{position:fixed;left:0;right:0;bottom:0;height:336px;z-index:9;background:#d1d4db;font:500 22px -apple-system,system-ui;color:#000;display:grid;grid-template-rows:44px repeat(4,1fr);padding:0 3px 30px}
  .hud-kbd .sug{display:flex;justify-content:space-around;align-items:center;font-size:16px;color:#333;border-bottom:1px solid #b9bcc4}
  .hud-kbd .row{display:flex;justify-content:center;gap:6px;padding:5px 0}
  .hud-kbd .row span{flex:0 0 32px;background:#fff;border-radius:5px;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 0 #898a8d}
  .hud-kbd .row span.w{flex:0 0 180px;font-size:15px}
  .hud-kbd .row span.g{flex:0 0 88px;font-size:15px;background:#abb0ba}
`
const setCss = async (bg, dy, extra = '') => page.evaluate(c => { let s = document.getElementById('hudcss'); if (!s) { s = document.createElement('style'); s.id = 'hudcss'; document.head.appendChild(s) } s.textContent = c }, css(bg, dy) + extra)
// map placeholder: scale the 2D hole art into the slot (Game Designer replaces it with the top-down 3D render)
const fitMap = () => page.evaluate(() => { const m = document.querySelector('[data-hud=map]'); const c = m.firstElementChild; c.style.transform = ''; c.style.transformOrigin = 'center'; const r = c.getBoundingClientRect(), s = Math.min((m.clientWidth - 12) / r.width, (m.clientHeight - 12) / r.height); c.style.transform = `scale(${s})`; c.style.flex = '0 0 auto' })

// contrast: every text node in the HUD vs the brightest pixel of the BLURRED scene under it (what backdrop-filter
// shows), through the real layer stack. strict=true uses the unblurred brightest pixel (absolute worst case).
const contrast = async (bgName, dy, alphas, strict = false) => page.evaluate(async ({ src, dy, dpr, alphas, strict }) => {
  const img = new Image(); img.src = src; await img.decode()
  const W = innerWidth, H = innerHeight, cv = document.createElement('canvas'); cv.width = W * dpr; cv.height = H * dpr
  const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#7da544'; g.fillRect(0, 0, cv.width, cv.height)
  if (!strict) g.filter = `blur(${16 * dpr}px)`
  const ih = W * img.height / img.width; g.drawImage(img, 0, (H - ih) * dpr, W * dpr, ih * dpr); g.drawImage(img, 0, dy * dpr, W * dpr, ih * dpr)
  const data = g.getImageData(0, 0, cv.width, cv.height).data
  const one = document.createElement('canvas'); one.width = one.height = 1; const c = one.getContext('2d', { willReadFrequently: true })
  const over = (base, col) => { c.fillStyle = `rgb(${base})`; c.fillRect(0, 0, 1, 1); c.fillStyle = col; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) }
  const lum = ([r, g2, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b) }
  const ratio = (a, b) => { const A = lum(a), B = lum(b); return (Math.max(A, B) + .05) / (Math.min(A, B) + .05) }
  const out = []
  const blocks = { card: alphas.bar, overall: alphas.bar, info: alphas.info, left: alphas.panel }
  for (const el of document.querySelectorAll('[data-hud=card] *,[data-hud=overall] *,[data-hud=info] *,[data-hud=left] *')) {
    if (el.closest('.fg-pick-list')) continue // list rows are opaque paper-3, same as 2D
    const isInp = el.tagName === 'INPUT'; if (isInp && el.value) continue
    const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() || (isInp ? el.placeholder : '')
    if (!t) continue
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > H) continue
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || el.closest('[style*="display: none"]') || el.closest('button:disabled')) continue
    let best = [0, 0, 0], bl = -1
    for (let y = Math.max(0, r.top); y < Math.min(H, r.bottom); y += 2) for (let x = Math.max(0, r.left); x < Math.min(W, r.right); x += 2) {
      const i = (Math.round(y * dpr) * cv.width + Math.round(x * dpr)) * 4, p = [data[i], data[i + 1], data[i + 2]], L = lum(p); if (L > bl) { bl = L; best = p }
    }
    const blk = el.closest('[data-hud]').dataset.hud
    let base = over(best.join(','), `rgb(10 15 30 / ${blocks[blk]})`)
    const chain = []; let n = el; while (n && !n.dataset?.hud) { chain.unshift(getComputedStyle(n).backgroundColor); n = n.parentElement }
    for (const col of chain) base = over(base.join(','), col)
    const color = isInp ? getComputedStyle(el, '::placeholder').color : cs.color
    const fg = over(base.join(','), color)
    const fs = parseFloat(cs.fontSize), big = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700)
    const cr = ratio(fg, base); out.push({ blk, t: t.slice(0, 26), size: cs.fontSize, w: cs.fontWeight, cr: +cr.toFixed(2), need: big ? 3 : 4.5, ok: cr >= (big ? 3 : 4.5) })
  }
  return out
}, { src: b64(bgName), dy, dpr: M ? 2 : 1, alphas, strict })
const fails = r => r.filter(x => !x.ok)
const report = { alphas: null, states: {}, sweep: [] }
const DY = M ? -230 : 0 // camera framing stand-in: lift the ball above the panel (spec point 9)
const shoot = async (name, bg, dy) => { await page.waitForTimeout(400); await page.screenshot({ path: `${ev}/${vn}-${name}.png` }); report.states[name] = { blurred: await contrast(bg, dy, A), strict: fails(await contrast(bg, dy, A, true)) } }

// sweep first (tee layout, both backgrounds): fails at each surface opacity, blurred and strict
await setCss(b64('tee'), DY); await fitMap()
for (const a of (process.env.SWEEP ? JSON.parse(process.env.SWEEP) : [.6, .7, .78, .82, .86, .9, 1])) for (const bg of ['tee', 'second']) {
  await setCss(b64(bg), DY)
  const al = { bar: a, info: a, panel: a }
  report.sweep.push({ a, bg, blurredFails: fails(await contrast(bg, DY, al)).map(x => `${x.blk}:${x.t}:${x.cr}`), strictFails: fails(await contrast(bg, DY, al, true)).map(x => `${x.blk}:${x.t}:${x.cr}`) })
}
A = { ...A, ...JSON.parse(process.env.ALPHAS || '{}') }; report.alphas = A
// 1. tee, keyboard closed
await setCss(b64('tee'), DY); await fitMap(); await shoot('tee', 'tee', DY)
// 2. typing: player 1 picked, typing in player 2
await inp(1).fill('Ha'); await page.waitForTimeout(800)
await page.locator('[data-testid=golf-pick-list] [role=option]').first().dispatchEvent('mousedown').catch(async () => { await page.keyboard.press('Enter') }); await page.waitForTimeout(500)
await inp(2).click(); await inp(2).fill('Ke'); await page.waitForTimeout(900)
const TY = M ? -330 : DY
if (M) {
  await setCss(b64('tee'), TY, `
    [data-hud=info],[data-hud=map]{display:none!important}
    [data-hud=left]{bottom:344px!important}
    .fg-pick-list{top:auto!important;bottom:100%!important;margin:0 0 6px!important;max-height:${44 * 3}px!important}`)
  await page.evaluate(() => { const t = [...document.querySelectorAll('[data-hud=left] button')].find(b => /Take Shot/.test(b.textContent)); if (t) t.closest('div').style.display = 'none'
    const k = document.createElement('div'); k.className = 'hud-kbd'
    k.innerHTML = '<div class="sug"><span>"Ke"</span><span>Keane</span><span>Kenny</span></div>' + ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map(r => `<div class="row">${[...r].map(x => `<span>${x}</span>`).join('')}</div>`).join('') + '<div class="row"><span class="g">123</span><span class="w">space</span><span class="g">done</span></div>'
    document.body.appendChild(k) })
} else await setCss(b64('tee'), TY, `.fg-pick-list{top:auto!important;bottom:100%!important;margin:0 0 6px!important;max-height:${44 * 4}px!important}`)
await shoot('typing', 'tee', TY)
await page.evaluate(() => { document.querySelector('.hud-kbd')?.remove(); const t = [...document.querySelectorAll('button')].find(b => /Take Shot/.test(b.textContent)); if (t) t.closest('div').style.display = '' })
// 3. shot result: the 2D ShotResultPanel in the same panel slot, ball landed
await inp(2).fill(''); await page.mouse.click(vp.width / 2, 300)
await setCss(b64('second'), DY); await fitMap()
await page.getByRole('button', { name: /Take Shot/ }).click()
await page.getByRole('button', { name: /Next Shot|Finish Hole|Retake|Take Drop|Bunker|Continue|Accept/ }).first().waitFor({ timeout: 30000 }).catch(() => console.log('no result button'))
await page.waitForTimeout(800); await shoot('result', 'second', DY)
fs.writeFileSync(`${ev}/contrast-${vn}.json`, JSON.stringify(report, null, 1))
for (const sw of report.sweep) console.log('sweep', sw.a, sw.bg, 'blurred', sw.blurredFails.length, 'strict', sw.strictFails.length, sw.blurredFails.join(' | '))
for (const [k, v] of Object.entries(report.states)) console.log(k, 'texts', v.blurred.length, 'min', Math.min(...v.blurred.map(x => x.cr)), 'blurred fails', JSON.stringify(fails(v.blurred)), 'strict fails', v.strict.length)
await browser.close()
