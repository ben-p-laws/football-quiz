// Key H2H moments: start, first shots, a turn change, guest refresh + rejoin attempt, host view after 30s.
// Usage: node h2h-quick.mjs <evidenceDir> [width] [height]
import fs from 'fs'
import { chromium, makePlayer, BASE } from './common.mjs'
const [,, OUT, W = '390', H = '844'] = process.argv
const vp = { width: +W, height: +H }; const tag = `q${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/h2h-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp, videoDir: `${OUT}/video-${tag}` })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp, videoDir: `${OUT}/video-${tag}` })
const P = { A: A.page, B: B.page }
const wide = vp.width > 800
const composer = await (await browser.newContext({ viewport: wide ? { width: vp.width + 10, height: vp.height * 2 + 60 } : { width: vp.width * 2 + 30, height: vp.height + 40 } })).newPage()
let n = 0
async function pair(name) {
  const [a, b] = await Promise.all([P.A.screenshot(), P.B.screenshot()])
  const img = (x, l) => `<div><b>${l}</b><br><img width=${vp.width} src="data:image/png;base64,${x.toString('base64')}"></div>`
  await composer.setContent(`<body style="margin:0;background:#fff;font:14px sans-serif;display:flex;flex-direction:${wide ? 'column' : 'row'};gap:10px;padding:5px">${img(a, 'A (host)')}${img(b, 'B (guest)')}</body>`)
  const f = `${OUT}/${tag}-${String(++n).padStart(2, '0')}-${name}.png`; await composer.screenshot({ path: f }); log('shot', f)
}
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400))
async function shoot(page, name) {
  const inp = page.locator('input[placeholder^="Player 1"]').first()
  await inp.fill(''); await inp.pressSequentially(name, { delay: 30 }); await page.waitForTimeout(600)
  const sug = inp.locator('xpath=../..').locator('div[style*="position: absolute"] > div').first()
  if (await sug.count()) await sug.dispatchEvent('mousedown')
  await page.waitForTimeout(300)
  const btn = page.getByRole('button', { name: /Take Shot|Try this shot/ }).first()
  if (await btn.isEnabled()) await btn.click()
}
try {
  await P.A.goto(BASE + '/football-golf'); await P.A.waitForTimeout(2500)
  await P.A.getByText('vs Friend').click()
  await P.A.getByRole('button', { name: /^1v1/ }).click()
  await P.A.getByRole('button', { name: '3', exact: true }).click()
  await P.A.getByPlaceholder('Enter your name').fill('Agent Test A')
  await P.A.getByRole('button', { name: /Create game/ }).click(); await P.A.waitForTimeout(2500)
  const code = (await txt(P.A)).match(/Room code:\s*([A-Z0-9]{6})/)[1]; log('code', code)
  await P.B.goto(`${BASE}/football-golf?room=${code}`); await P.B.waitForTimeout(2500)
  await P.B.getByPlaceholder('Your name').fill('Agent Test B')
  await P.B.getByRole('button', { name: /^Join/ }).last().click(); await P.B.waitForTimeout(3000)
  await pair('lobby')
  await P.A.getByRole('button', { name: /Start Game/ }).click(); await P.A.waitForTimeout(4000)
  await pair('start')
  await Promise.all([shoot(P.A, 'Kane'), shoot(P.B, 'Salah')]); await P.A.waitForTimeout(2500)
  await pair('tee-shots-in-flight'); await P.A.waitForTimeout(5000)
  await pair('tee-shot-results')
  for (const p of [P.A, P.B]) { const b = p.getByRole('button', { name: /Next Shot|Finish Hole/ }); if (await b.count()) await b.first().click() }
  await P.A.waitForTimeout(3000)
  await pair('turn-after-tee')
  log('A:', await txt(P.A)); log('B:', await txt(P.B))
  await P.B.reload(); await P.B.waitForTimeout(4000)
  await pair('guest-refreshed')
  const nb = P.B.getByPlaceholder('Your name'); if (await nb.count() && !(await nb.inputValue())) await nb.fill('Agent Test B')
  const jb = P.B.getByRole('button', { name: /^Join/ }).last(); if (await jb.count()) { await jb.click(); await P.B.waitForTimeout(2500) }
  await pair('guest-tries-rejoin'); log('B after rejoin:', await txt(P.B))
  await P.A.waitForTimeout(30000)
  await pair('host-30s-later'); log('A 30s later:', await txt(P.A))
} catch (e) { log('ERROR', e.stack); await pair('error').catch(() => {}) }
await A.ctx.close(); await B.ctx.close(); await browser.close()
