// Verifies ux-tester 007: a first-time guest sees the golf rules once, in the H2H lobby.
// Usage: BASE=http://localhost:3101 node h2h-guest-rules.mjs <outDir> [w] [h] [videoDir]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844', VID] = process.argv
const vp = { width: +W, height: +H }; const tag = W
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/guest-rules-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
let A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp, rulesSeen: false, videoDir: VID })
const snap = async (p, name) => { const f = `${OUT}/${tag}-${name}.png`; await p.screenshot({ path: f }); log('shot', f) }
const rules = p => p.locator('[data-testid="golf-rules"]').count()
const holeBox = p => p.evaluate(() => {
  const s = [...document.querySelectorAll('svg')].map(e => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]
  return s ? [s.x, s.y, s.width, s.height].map(v => Math.round(v)).join(',') : 'none'
})
let pass = 0, fail = 0
const check = (ok, what) => { ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
async function hostCreate() {
  await A.page.goto(BASE + '/football-golf'); await A.page.waitForTimeout(2500)
  await A.page.getByText('vs Friend').click()
  await A.page.getByText('1v1', { exact: true }).first().click()
  await A.page.getByRole('button', { name: '3', exact: true }).click()
  await A.page.getByPlaceholder('Enter your name').fill('Agent Test A')
  await A.page.getByRole('button', { name: /Create game/ }).waitFor({ timeout: 40000 })
  await A.page.getByRole('button', { name: /Create game/ }).click(); await A.page.waitForTimeout(2500)
  const t = await A.page.evaluate(() => document.body.innerText)
  return t.match(/Room code:\s*([A-Z0-9]{6})/)[1]
}
async function guestJoin(code) {
  await B.page.goto(`${BASE}/football-golf?room=${code}`); await B.page.waitForTimeout(4000)
  await B.page.getByPlaceholder('Your name').fill('Agent Test B')
  await B.page.getByRole('button', { name: /^Join/ }).last().click(); await B.page.waitForTimeout(3500)
}
try {
  // Round 1: fresh guest
  let code = await hostCreate(); log('code', code)
  await guestJoin(code)
  await snap(B.page, '1-guest-lobby-rules')
  check(await rules(B.page) === 1, 'first-time guest sees rules in lobby')
  check(/Waiting for host to start/.test(await B.page.evaluate(() => document.body.innerText)), 'lobby is behind the rules')
  check(await rules(A.page) === 0, 'host (rules seen) gets no rules')
  await snap(A.page, '2-host-lobby')
  await B.page.waitForTimeout(2500)
  await B.page.getByRole('button', { name: /Got it/ }).click(); await B.page.waitForTimeout(800)
  check(await rules(B.page) === 0, 'Got it closes rules')
  check(await B.page.evaluate(() => localStorage.getItem('golf_rules_seen')) === '1', 'golf_rules_seen set')
  await snap(B.page, '3-guest-lobby-after')
  if (process.env.SHORT) throw new Error('SHORT: stopped after lobby (demo recording)')
  await A.page.getByRole('button', { name: /Start Game/ }).click()
  await B.page.locator('[data-testid="h2h-hud-me"]').first().waitFor({ timeout: 40000 }).catch(() => log('guest no HUD after 40s'))
  await B.page.waitForTimeout(1500)
  check(await rules(B.page) === 0, 'no rules again at tee off')
  log('guest holeBox', await holeBox(B.page))
  await snap(B.page, '4-guest-play')
  // Round 2: same guest joins a new room (fresh host, the first one would rejoin its match)
  A = await makePlayer(browser, { id: 'agent-test-host-0003', vp })
  code = await hostCreate(); log('code2', code)
  await guestJoin(code)
  check(await rules(B.page) === 0, 'second join: no rules')
  await snap(B.page, '5-guest-second-join')
} catch (e) { log('ERROR', e.message); fail++ }
log(`RESULT pass=${pass} fail=${fail}`)
await B.ctx.close(); await browser.close()
