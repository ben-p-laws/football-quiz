// Verifies ux-tester 002: YOU pill, viewer colours, both balls visible on the tee.
// Usage: BASE=http://localhost:3101 node h2h-who-is-who.mjs <evidenceDir> [width] [height] [label]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844', LABEL = 'after'] = process.argv
const vp = { width: +W, height: +H }; const tag = `${LABEL}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/who-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
const P = { A: A.page, B: B.page }
const snap = async (p, who, name) => { const f = `${OUT}/${tag}-${who}-${name}.png`; await p.screenshot({ path: f }); log('shot', f) }
const holeBox = p => p.evaluate(() => {
  const s = [...document.querySelectorAll('svg')].map(e => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]
  return s ? [s.x, s.y, s.width, s.height].map(v => Math.round(v)).join(',') : 'none'
})
// Ball circles in the hole svg: [fill, stroke, screen cx, cy]
const balls = p => p.evaluate(() => {
  const svg = [...document.querySelectorAll('svg')].sort((a, b) => { const r = e => e.getBoundingClientRect(); return r(b).width * r(b).height - r(a).width * r(a).height })[0]
  return [...svg.querySelectorAll('circle')].filter(c => ['#fbbf24', '#3b82f6', 'white'].includes(c.getAttribute('fill')) && +c.getAttribute('r') > 3 && +c.getAttribute('r') < 4)
    .map(c => { const r = c.getBoundingClientRect(); return [c.getAttribute('fill'), c.getAttribute('stroke'), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] })
})
const hud = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').match(/(YOU )?Agent Test [AB].{0,80}/)?.[0])
async function shoot(page, name) {
  const inp = page.locator('input[placeholder^="Player 1"]').first()
  if (!(await inp.count())) return false
  await inp.fill(''); await inp.pressSequentially(name, { delay: 30 }); await page.waitForTimeout(600)
  const sug = inp.locator('xpath=../..').locator('div[style*="position: absolute"] > div').first()
  if (await sug.count()) await sug.dispatchEvent('mousedown')
  await page.waitForTimeout(300)
  const btn = page.getByRole('button', { name: /Take Shot|Try this shot/ }).first()
  if (await btn.count() && await btn.isEnabled()) { await btn.click(); return true }
  return false
}
async function next(page) { const b = page.getByRole('button', { name: /Next Shot|Finish Hole|Next Hole/ }); if (await b.count()) await b.first().click() }
try {
  await P.A.goto(BASE + '/football-golf'); await P.A.waitForTimeout(3000)
  await P.A.getByText('vs Friend').click()
  await P.A.getByRole('button', { name: /^1v1/ }).click()
  await P.A.getByRole('button', { name: '3', exact: true }).click()
  await P.A.getByPlaceholder('Enter your name').fill('Agent Test A')
  await P.A.getByRole('button', { name: /Create game/ }).click(); await P.A.waitForTimeout(2500)
  const code = (await P.A.evaluate(() => document.body.innerText)).match(/Room code:\s*([A-Z0-9]{6})/)[1]; log('code', code)
  await P.B.goto(`${BASE}/football-golf?room=${code}`); await P.B.waitForTimeout(3000)
  await P.B.getByPlaceholder('Your name').fill('Agent Test B')
  await P.B.getByRole('button', { name: /^Join/ }).last().click(); await P.B.waitForTimeout(3000)
  await P.A.getByRole('button', { name: /Start Game/ }).click(); await P.A.waitForTimeout(6000)
  for (const w of ['A', 'B']) {
    log(w, 'tee hole box', await holeBox(P[w])); log(w, 'tee balls', JSON.stringify(await balls(P[w]))); log(w, 'hud', await hud(P[w]))
    await snap(P[w], w, '1-tee')
  }
  await Promise.all([shoot(P.A, 'Kane'), shoot(P.B, 'Salah')]); await P.A.waitForTimeout(8000)
  await Promise.all([next(P.A), next(P.B)]); await P.A.waitForTimeout(3000)
  for (const w of ['A', 'B']) {
    log(w, 'turn2 hole box', await holeBox(P[w])); log(w, 'turn2 balls', JSON.stringify(await balls(P[w]))); log(w, 'hud', await hud(P[w]))
    await snap(P[w], w, '2-after-first-shots')
  }
} catch (e) { log('ERROR', e.message) } finally { await browser.close() }
