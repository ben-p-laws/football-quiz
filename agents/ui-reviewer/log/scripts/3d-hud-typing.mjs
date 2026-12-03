// 021 rev 3 (Ben's non-negotiable): typing layout. Suggestions drop DOWN from the field, the question stays pinned.
// Same method as 3d-hud-2d.mjs: the REAL 2D golf play screen (localhost:3000), its own components moved over a 3D
// prototype frame by injected CSS. Shoots typing in pick 1, 2, 3 with a 2-line category and measures bounding boxes.
// Usage (from a dir with node_modules -> repo node_modules): node 3d-hud-typing.mjs <evDir> 390x844|375x667|1440x900
import { chromium } from 'playwright'; import fs from 'node:fs'
const [ev, size] = process.argv.slice(2); const [W, H] = size.split('x').map(Number); const M = W < 720
const BASE = process.env.BASE || 'http://localhost:3000'
// Keyboard block = iOS Safari form bar (44) + QuickType bar (44) + keys (+ home indicator). Conservative on purpose.
const KB = M ? (H >= 800 ? 380 : 304) : 0
const bg = 'data:image/png;base64,' + fs.readFileSync(`${ev}/bg/${M ? 'mobile' : 'desktop'}-tee.png`).toString('base64')
const CAT = process.env.CAT3 ? ['Appearances minus Goals ', 'by ', 'South American Wolverhampton Wanderers players since 2010'] : ['Appearances minus Goals ', 'by ', 'European Manchester City players'] // forced 2-line (or 3-line stress) category
const TAG = process.env.CAT3 ? '-cat3' : ''
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: M, hasTouch: M, deviceScaleFactor: M ? 2 : 1 })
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

await page.evaluate(CAT => {
  const own = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()
  const hole = [...document.querySelectorAll('div')].find(e => own(e) === 'HOLE')
  const take = [...document.querySelectorAll('button')].find(e => /Take Shot/.test(e.textContent))
  let left = hole; while (!left.contains(take)) left = left.parentElement
  const right = left.nextElementSibling, wrap = left.parentElement
  left.dataset.hud = 'left'; right.dataset.hud = 'right'; wrap.dataset.hud = 'wrap'
  const k = [...left.children]; k[0].dataset.hud = 'card'; k[1].dataset.hud = 'info'; k[2].dataset.hud = 'q'; k[3].dataset.hud = 'picks'
  const r = [...right.children]; r[0].dataset.hud = 'overall'; r[1].dataset.hud = 'map'
  document.querySelector('nav').dataset.hud = 'nav'
  k[2].innerHTML = `<span style="font-weight:800;color:white">${CAT[0]}</span><span style="font-weight:500;color:rgba(255,255,255,.6)">${CAT[1]}</span><span style="font-weight:500;color:rgba(255,255,255,.6)">${CAT[2]}</span>`
  const pk = k[3].firstElementChild; pk.dataset.hud = 'rows'; [...pk.children].forEach((c, i) => { if (i === 0) c.dataset.hud = 'label'; else if (c.querySelector('input')) c.dataset.row = i; else c.dataset.hud = 'take' })
  // target line: the hole info's shot distance + max, one line, pinned above the category while typing
  const info = k[1], tl = document.createElement('div'); tl.className = 'hud-target'
  const shot = [...info.querySelectorAll('span')].find(s => /Shot/.test(s.textContent)).textContent
  const max = [...info.querySelectorAll('div')].find(d => /^Max/.test(own(d)))?.textContent || ''
  tl.innerHTML = `<span>${shot}</span><span class="max">${max}</span>`; k[2].prepend(tl)
  k[2].dataset.hudQ = '1'
  const lv = document.createElement('button'); lv.className = 'hud-leave'; lv.textContent = '←'; document.body.appendChild(lv)
  let n = wrap; while ((n = n.parentElement) && n !== document.body) n.dataset.hudClear = '1'
}, CAT)

const L = M ? { panel: `left:8px;right:8px;bottom:${KB + 8}px;padding:14px 14px 12px` }
  : { bar: 'top:24px;left:24px;width:452px;height:88px', card: 'top:32px;left:76px', overall: 'top:32px;left:356px;width:112px', leave: 'top:46px;left:28px',
      info: 'top:124px;left:24px;padding:10px 14px!important', map: 'top:24px;right:24px;width:190px;height:600px', panel: 'left:24px;bottom:24px;width:400px;padding:16px 16px 14px' }
const GLASS = a => `background:rgb(10 15 30 / ${a});-webkit-backdrop-filter:blur(16px) saturate(1.15);backdrop-filter:blur(16px) saturate(1.15);border:1px solid rgb(255 255 255 / .12);box-shadow:0 24px 50px -16px rgb(0 0 0 / .6)`
const ROWS = M ? 3 : 4, ROW_H = 44
const DY = M ? -230 - KB + 336 : 0
const css = `
  html,body,[data-hud-clear],[data-hud=wrap]{background:transparent!important}
  body{background:url(${bg}) center ${DY}px / 100% auto no-repeat fixed, #7da544!important}
  nextjs-portal,[data-hud=nav]{display:none!important}
  [data-hud=wrap]{position:static!important;padding:0!important;height:auto!important}
  [data-hud-clear]{padding:0!important;min-height:0!important}
  [data-hud=right]{position:static!important}
  [data-hud=card] > :first-child{display:none!important}
  ${M ? `
  /* mobile, keyboard open: top bar, hole chip, map hidden; the target moves into the panel header */
  [data-hud=card],[data-hud=overall],[data-hud=info],[data-hud=map],.hud-leave{display:none!important}
  ` : `
  body::before{content:'';position:fixed;${L.bar};border-radius:18px;${GLASS(.9)};z-index:0}
  [data-hud=card]{position:fixed!important;${L.card};z-index:2;margin:0!important}
  [data-hud=overall]{position:fixed!important;${L.overall};z-index:2;margin:0!important;padding:0!important}
  [data-hud=info]{position:fixed!important;${L.info};z-index:2;border-radius:14px;${GLASS(.9)};border-bottom:1px solid rgb(255 255 255 / .12)!important;gap:2px!important}
  [data-hud=map]{position:fixed!important;${L.map};z-index:2;border-radius:14px;${GLASS(.45)};padding:6px;overflow:hidden;display:flex;align-items:center;justify-content:center}
  .hud-leave{position:fixed;${L.leave};z-index:4;width:44px;height:44px;border-radius:999px;border:0;background:transparent;color:var(--color-ink-2);font:600 22px/1 system-ui;display:flex;align-items:center;justify-content:center}
  .hud-target{display:none!important}
  `}
  [data-hud=left]{position:fixed!important;${L.panel};z-index:3;gap:10px!important;border-radius:20px;isolation:isolate}
  [data-hud=left]::before{content:'';position:absolute;inset:0;border-radius:20px;${GLASS(.9)};z-index:-1}
  [data-hud=left] .fg-res{background:transparent!important}
  .hud-target{display:flex;gap:8px;align-items:baseline;font-size:13px;font-weight:700;color:var(--color-ink-2);margin:0 0 4px;font-variant-numeric:tabular-nums}
  .hud-target .max{color:var(--color-warning);font-weight:700}
  /* THE FIX: suggestions are in the flow, directly under the active field, never absolutely over the question */
  [data-hud=left]:has(.fg-pick:focus) .fg-pick-list{position:static!important;margin:6px 0 0!important;max-height:calc(var(--rows,${ROWS}) * ${ROW_H}px)!important;box-shadow:none!important;background:var(--color-paper-3)!important}
  /* reserve the list's room while a field has focus, so the panel (and the question) don't move per keystroke */
  [data-hud=rows] > [data-row]:has(.fg-pick:focus){min-height:calc(var(--field-h) + 8px + var(--rows,${ROWS}) * ${ROW_H}px)}
  ${M ? `
  /* mobile while typing: picked rows collapse to one line of chips, empty later rows and Take Shot hide */
  [data-hud=rows]:has(.fg-pick:focus){display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px!important}
  [data-hud=rows]:has(.fg-pick:focus) > [data-hud=label],[data-hud=rows]:has(.fg-pick:focus) > [data-hud=take]{display:none!important}
  [data-hud=rows]:has(.fg-pick:focus) > [data-row] > div:first-child:not([style*="relative"]){display:none!important}
  [data-hud=rows]:has(.fg-pick:focus) > [data-row]:has(.fg-pick:focus){grid-column:1 / -1}
  [data-hud=rows]:has(.fg-pick:focus) > [data-row]:not(:has(.fg-pick:focus)):not(:has(.fg-pick-done)){display:none!important}
  [data-hud=rows]:has(.fg-pick:focus) > [data-row]:has(.fg-pick-done):not(:has(.fg-pick:focus)){min-width:0}
  [data-hud=rows]:has(.fg-pick:focus) .fg-pick-done{width:100%;text-overflow:ellipsis;height:32px;padding:0 30px 0 26px!important;font-size:13px;border-radius:999px}
  [data-hud=rows]:has(.fg-pick:focus) [data-row]:has(.fg-pick-done) .fg-pick-clear{right:-4px;width:32px;height:32px;font-size:15px}
  [data-hud=rows]:has(.fg-pick:focus) [data-row]:has(.fg-pick-done) svg{left:9px!important;width:12px;height:12px}
  .hud-kbd{position:fixed;left:0;right:0;bottom:0;height:${KB}px;z-index:9;background:#d1d4db;font:400 22px -apple-system,system-ui;color:#000;display:grid;grid-template-rows:44px 44px repeat(4,1fr);padding:0 3px ${H >= 800 ? 30 : 4}px}
  .hud-kbd .bar{display:flex;align-items:center;gap:22px;padding:0 14px;background:#f2f3f5;margin:0 -3px;font-size:17px;color:#007aff;border-bottom:1px solid #c6c7cb}
  .hud-kbd .bar b{margin-left:auto;font-weight:600}
  .hud-kbd .sug{display:flex;justify-content:space-around;align-items:center;font-size:16px;color:#333;border-bottom:1px solid #b9bcc4}
  .hud-kbd .row{display:flex;justify-content:center;gap:${W < 380 ? 5 : 6}px;padding:4px 0}
  .hud-kbd .row span{flex:0 0 ${W < 380 ? 31 : 32}px;background:#fff;border-radius:5px;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 0 #898a8d}
  .hud-kbd .row span.w{flex:0 0 ${W < 380 ? 170 : 180}px;font-size:15px}
  .hud-kbd .row span.g{flex:0 0 84px;font-size:15px;background:#abb0ba}
  ` : ''}
`
await page.evaluate(c => { const s = document.createElement('style'); s.id = 'hudcss'; s.textContent = c; document.head.appendChild(s) }, css)
await page.evaluate(() => { const i = document.querySelector('.fg-pick'); document.documentElement.style.setProperty('--field-h', i.getBoundingClientRect().height + 'px') })
if (M) await page.evaluate(() => {
  const k = document.createElement('div'); k.className = 'hud-kbd'
  k.innerHTML = '<div class="bar"><span>⌃</span><span style="display:inline-block;transform:rotate(180deg)">⌃</span><b>Done</b></div><div class="sug"><span>"Ke"</span><span>Keane</span><span>Kenny</span></div>' + ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map(r => `<div class="row">${[...r].map(x => `<span>${x}</span>`).join('')}</div>`).join('') + '<div class="row"><span class="g">123</span><span class="w">space</span><span class="g">return</span></div>'
  document.body.appendChild(k)
})

// type until the list shows at least 3 real suggestions
const tryType = async i => { await page.evaluate(() => document.activeElement?.blur()); await page.waitForTimeout(100); await inp(i).evaluate(e => e.focus()); await page.waitForTimeout(200); for (const q of ['an', 'ar', 'el', 'ma', 'ri', 'o']) { await inp(i).fill(q); await page.waitForTimeout(700); if (await page.locator('[data-testid=golf-pick-opt]').count() >= 3) return q } return null }
const fit = () => page.evaluate(() => { const r = document.documentElement.style; r.removeProperty('--rows'); const p = document.querySelector('[data-hud=left]'); if (p.getBoundingClientRect().top < 8) { r.setProperty('--rows', 2); return 2 } return null })
const measure = () => page.evaluate(({ KB }) => {
  const R = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) } }
  const q = document.querySelector('[data-hud=q]'), list = document.querySelector('.fg-pick-list'), field = document.querySelector('.fg-pick:focus'), panel = document.querySelector('[data-hud=left]')
  const kb = KB ? { top: innerHeight - KB, bottom: innerHeight } : null
  const qr = R(q), lr = R(list), fr = R(field), pr = R(panel)
  const hit = (a, b) => !!(a && b && a.top < b.bottom && b.top < a.bottom)
  const lines = (() => { const s = q.querySelectorAll('span:not(.hud-target span)'); const tops = new Set([...s].flatMap(x => [...x.getClientRects()].map(r => Math.round(r.top)))); return tops.size })()
  return { viewport: `${innerWidth}x${innerHeight}`, keyboardTop: kb?.top ?? null, question: qr, categoryLines: lines, field: fr, list: lr, listRows: list?.querySelectorAll('[role=option]').length || 0,
    panel: pr, checks: { questionVsList: hit(qr, lr) ? 'OVERLAP' : 'clear', questionVsKeyboard: hit(qr, kb) ? 'OVERLAP' : 'clear', listVsKeyboard: hit(lr, kb) ? 'OVERLAP' : 'clear', fieldVsKeyboard: hit(fr, kb) ? 'OVERLAP' : 'clear',
      questionInView: qr.top >= 0 ? 'yes' : 'NO', listBelowField: lr && fr && lr.top >= fr.bottom ? 'yes' : 'NO', gapQuestionToList: lr ? lr.top - qr.bottom : null, gapListToKeyboard: lr && kb ? kb.top - lr.bottom : null, courseAbovePanel: pr.top } }
}, { KB })

const out = { size, keyboardHeight: KB, method: 'getBoundingClientRect in CSS px; question = target line + category block', picks: {} }
for (const n of [1, 2, 3]) {
  const q = await tryType(n)
  const fb = await fit(); await page.waitForTimeout(500)
  out.picks[n] = { typed: q, listRowsVisibleFallback: fb, ...(await measure()) }
  await page.screenshot({ path: `${ev}/${M ? 'mobile' : 'desktop'}-${size}-typing-pick${n}${TAG}.png` })
  if (n < 3) { await page.locator('[data-testid=golf-pick-opt]').nth(n).dispatchEvent('mousedown'); await page.waitForTimeout(500) }
}
fs.writeFileSync(`${ev}/boxes-${size}${TAG}.json`, JSON.stringify(out, null, 1))
for (const [n, p] of Object.entries(out.picks)) console.log(size, 'pick', n, 'typed', p.typed, 'q', JSON.stringify(p.question), 'lines', p.categoryLines, 'list', JSON.stringify(p.list), 'rows', p.listRows, 'fallback', p.listRowsVisibleFallback, 'panelTop', p.panel.top, 'kbTop', p.keyboardTop, JSON.stringify(p.checks))
await browser.close()
