// Verify built H2H branches with real-distance picks (picker.mjs).
// Usage: BASE=http://localhost:3111 node verify.mjs <outDir> <width> <height> <rejoin|hud>
import fs from 'fs'
import { chromium, makePlayer, BASE } from './common.mjs'
import { pick } from './picker.mjs'
const [,, OUT, W = '390', H = '844', MODE = 'hud'] = process.argv
const COURSE = process.env.COURSE || 'pebble-beach'
const vp = { width: +W, height: +H }; const tag = `${MODE}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
let B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
const P = { A: A.page, B: B.page }
const wide = vp.width > 800
const composer = await (await browser.newContext({ viewport: wide ? { width: vp.width + 10, height: vp.height * 2 + 60 } : { width: vp.width * 2 + 30, height: vp.height + 40 } })).newPage()
let n = 0
async function pair(name) {
  const [a, b] = await Promise.all([P.A.screenshot(), P.B.isClosed() ? Buffer.from('') : P.B.screenshot()])
  const img = (x, l) => `<div><b>${l}</b><br><img width=${vp.width} src="data:image/png;base64,${x.toString('base64')}"></div>`
  await composer.setContent(`<body style="margin:0;background:#fff;font:14px sans-serif;display:flex;flex-direction:${wide ? 'column' : 'row'};gap:10px;padding:5px">${img(a, 'A (host)')}${img(b, 'B (guest)')}</body>`)
  const f = `${OUT}/${tag}-${String(++n).padStart(3, '0')}-${name}.png`; await composer.screenshot({ path: f }); log('  shot', f)
}
const txt = p => p.evaluate(() => document.body.innerText)
const flat = s => s.replace(/\s+/g, ' ')
const holeBox = p => p.evaluate(() => {
  const i = [...document.querySelectorAll('img')].find(i => i.src.includes('/holes/')); if (!i) return 'none'
  const b = i.parentElement.parentElement.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(v => Math.round(v * 10) / 10).join(',')
})
const head = t => flat(t).match(/(YOU )?Agent Test [AB].{0,160}/)?.[0] || ''
let shotNo = 0
async function fillPicks(page, count, who) {
  const t = await txt(page); const mode = ['under', 'short', 'under', 'over'][shotNo++ % 4]
  const p = await pick(t, { mode }); log(`  [${who}] pick ${mode} "${p.label}" ${p.target} -> ${p.names.join(', ')} (=${p.sum})`)
  const inputs = page.locator('input[placeholder^="Player"]'); let k = 0
  for (const name of p.names.slice(0, count)) {
    await inputs.nth(k).fill(''); await inputs.nth(k).pressSequentially(name.slice(0, 12), { delay: 15 }); await page.waitForTimeout(500)
    const list = inputs.nth(k).locator('xpath=../..').locator('div[style*="position: absolute"] > div')
    const ex = list.filter({ hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') })
    const sug = (await ex.count()) ? ex.first() : list.first()
    if (await sug.count()) { await sug.dispatchEvent('mousedown'); await page.waitForTimeout(200); k++ }
  }
  if (!k) { await inputs.nth(0).pressSequentially('Rooney', { delay: 15 }); await page.waitForTimeout(500)
    const s = inputs.nth(0).locator('xpath=../..').locator('div[style*="position: absolute"] > div').first(); if (await s.count()) await s.dispatchEvent('mousedown') }
}
async function act(who) {
  const page = P[who]; if (page.isClosed()) return null
  const t = await txt(page)
  const btn = await page.$$eval('button', bs => bs.filter(b => b.offsetParent && !b.disabled).map(b => b.innerText.trim()))
  const cont = btn.find(b => /^(Next Shot|Finish Hole|Retake Shot|Take Drop|Face the Bunker|Play from the bunker|Next Hole|View Result|Continue|Got it|Let's play)/i.test(b))
  if (/Sand Trap/i.test(t) && !cont) { const o = page.locator('div[style*="grid-template-columns: 1fr 1fr"] button').first(); if (await o.count()) { await o.click(); return 'bunker' } }
  if (cont) { await page.getByRole('button', { name: cont }).first().click(); return 'click:' + cont.slice(0, 25) }
  if (/Pick up to 3 players/i.test(t) && !/Play along/i.test(t)) {
    await fillPicks(page, 3, who); const tk = page.getByRole('button', { name: /Take Shot/ })
    if (await tk.isEnabled()) { await tk.click(); return 'take-shot' }
  }
  return null
}
let flight = 0
async function tick(i, label = 'tick') {
  const ra = await act('A').catch(e => 'errA'); const rb = await act('B').catch(e => 'errB')
  await P.A.waitForTimeout(1500)
  const [ta, tb] = await Promise.all([txt(P.A), P.B.isClosed() ? '' : txt(P.B)])
  for (const [w, t] of [['A', ta], ['B', tb]]) if (/Ball in flight/i.test(t)) { flight++; log(`  !! ${w} shows "Ball in flight"`) }
  log(`${label} ${i} A:${ra} B:${rb}`); log('  A:', head(ta).slice(0, 170)); log('  B:', head(tb).slice(0, 170))
  if (ra || rb) await pair(`${label}${i}-${(ra || rb).replace(/[^a-z0-9]+/gi, '-')}`)
  return { ta, tb }
}
async function setup() {
  await P.A.goto(BASE + '/football-golf', { timeout: 120000 }); await P.A.waitForTimeout(2500)
  await P.A.getByText('vs Friend').click()
  await P.A.getByRole('button', { name: /^1v1/ }).click()
  await P.A.locator('select').first().selectOption(COURSE)
  await P.A.getByRole('button', { name: '3', exact: true }).click()
  await P.A.getByPlaceholder('Enter your name').fill('Agent Test A')
  await P.A.getByRole('button', { name: /Create game/ }).click({ timeout: 60000 }); await P.A.waitForTimeout(3000)
  const code = flat(await txt(P.A)).match(/Room code:\s*([A-Z0-9]{6})/i)[1]; log('code', code)
  await P.B.goto(`${BASE}/football-golf?room=${code}`, { timeout: 120000 }); await P.B.waitForTimeout(2500)
  await P.B.getByPlaceholder('Your name').fill('Agent Test B')
  await P.B.getByRole('button', { name: /^Join/ }).last().click(); await P.B.waitForTimeout(3000)
  await P.A.getByRole('button', { name: /Start Game/ }).click(); await P.A.waitForTimeout(5000)
  await pair('start'); log('A box', await holeBox(P.A), 'B box', await holeBox(P.B))
  return code
}
try {
  const code = await setup()
  if (MODE === 'hud') {
    for (let i = 0; i < 30; i++) { const { ta } = await tick(i); if (i % 6 === 0) log('  A box', await holeBox(P.A), 'B box', await holeBox(P.B)) }
    log('ball-in-flight sightings', flight)
  } else {
    let i = 0
    for (; i < 25; i++) { const { ta, tb } = await tick(i); if (/Shot [2-9] ·/i.test(ta) && /Shot [2-9] ·/i.test(tb)) break }
    await P.A.waitForTimeout(3000)
    const before = { A: head(await txt(P.A)), B: head(await txt(P.B)), boxA: await holeBox(P.A), boxB: await holeBox(P.B) }
    log('BEFORE guest reload', JSON.stringify(before)); await pair('before-guest-reload')
    const t0 = Date.now(); await P.B.reload({ timeout: 120000 })
    let r = ''
    for (let k = 0; k < 30; k++) { await P.B.waitForTimeout(1000); r = await txt(P.B); if (/Shot \d+ ·/i.test(r) && !/Rejoining/i.test(r)) break }
    log(`AFTER guest reload (${Date.now() - t0}ms)`, head(r), '| join form:', /Your name/i.test(r), '| box', await holeBox(P.B)); await pair('after-guest-reload')
    log('host after guest reload', head(await txt(P.A)))
    for (let k = 0; k < 6; k++) await tick(k, 'post-guest')
    log('BEFORE host reload', head(await txt(P.A)), '| B', head(await txt(P.B))); await pair('before-host-reload')
    const t1 = Date.now(); await P.A.reload({ timeout: 120000 })
    for (let k = 0; k < 30; k++) { await P.A.waitForTimeout(1000); r = await txt(P.A); if (/Shot \d+ ·/i.test(r) && !/Rejoining/i.test(r)) break }
    log(`AFTER host reload (${Date.now() - t1}ms)`, head(r), '| box', await holeBox(P.A)); await pair('after-host-reload')
    for (let k = 0; k < 6; k++) await tick(k, 'post-host')
    const C = await makePlayer(browser, { id: 'agent-test-third-0003', vp })
    await C.page.goto(`${BASE}/football-golf?room=${code}`, { timeout: 120000 }); await C.page.waitForTimeout(8000)
    const nb = C.page.getByPlaceholder('Your name'); if (await nb.count()) { await nb.fill('Agent Test C'); await C.page.getByRole('button', { name: /^Join/ }).last().click(); await C.page.waitForTimeout(2500) }
    log('third device:', flat(await txt(C.page)).slice(0, 200)); await C.page.screenshot({ path: `${OUT}/${tag}-third-device.png` }); await C.ctx.close()
    await B.ctx.close(); const tc = Date.now(); log('guest tab closed')
    let seen = null
    for (let k = 0; k < 75; k++) { const ra = await act('A').catch(() => null); if (ra) log(`  +${Date.now() - tc}ms A:${ra}`); await P.A.waitForTimeout(1000); const t = await txt(P.A); if (k % 10 === 0) log(`  +${Date.now() - tc}ms A:`, head(t).slice(0, 120))
      if (!seen && /lost connection/i.test(t)) { seen = Date.now() - tc; log(`host banner after ${seen}ms:`, flat(t).match(/.{0,40}lost connection.{0,60}/i)[0]); await P.A.screenshot({ path: `${OUT}/${tag}-host-banner.png` }) }
      if (seen && /Leave match/i.test(t)) { log(`Leave match after ${Date.now() - tc}ms`); await P.A.screenshot({ path: `${OUT}/${tag}-host-leave.png` }); break } }
    if (!seen) log('NO banner within 75s')
  }
} catch (e) { log('ERROR', e.stack); await pair('error').catch(() => {}) }
await browser.close()
