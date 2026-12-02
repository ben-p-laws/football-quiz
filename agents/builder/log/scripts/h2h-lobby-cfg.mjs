// Verifies ux-tester 011: join + lobby screens show mode, course, holes; team modes say Partner, not opponent.
// Usage: BASE=http://localhost:3101 MODE=1v1|scramble|alt node h2h-lobby-cfg.mjs <outDir> [w] [h]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const MODE = process.env.MODE || 'scramble'
const COURSE = process.env.COURSE || 'pebble-beach'
const [,, OUT, W = '390', H = '844'] = process.argv
const vp = { width: +W, height: +H }; const tag = `${MODE}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/lobby-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
const snap = async (p, name) => { const f = `${OUT}/${tag}-${name}.png`; await p.screenshot({ path: f }); log('shot', f) }
const holeBox = p => p.evaluate(() => {
  const s = [...document.querySelectorAll('svg')].map(e => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]
  return s ? [s.x, s.y, s.width, s.height].map(v => Math.round(v)).join(',') : 'none'
})
let pass = 0, fail = 0
const check = (ok, what) => { ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
const coop = MODE !== '1v1'
const modeLabel = { '1v1': '1v1', scramble: 'Team Scramble', alt: 'Team Alt Shot' }[MODE]
const cfgLine = `${modeLabel} · Pebble Beach · 3 holes`
const noOpp = (t, where) => { if (coop) check(!/opponent/i.test(t), `${where}: no "opponent"`) }
try {
  await A.page.goto(BASE + '/football-golf'); await A.page.waitForTimeout(2500)
  await A.page.getByText('vs Friend').click()
  await A.page.getByText(modeLabel, { exact: true }).first().click()
  await A.page.locator('select').first().selectOption(COURSE)
  await A.page.getByRole('button', { name: '3', exact: true }).click()
  await A.page.getByPlaceholder('Enter your name').fill('Agent Test A')
  await A.page.getByRole('button', { name: /Create game/ }).waitFor({ timeout: 40000 })
  await A.page.getByRole('button', { name: /Create game/ }).click(); await A.page.waitForTimeout(2500)
  let t = await txt(A.page)
  const code = t.match(/Room code:\s*([A-Z0-9]{6})/)[1]; log('code', code)
  await snap(A.page, '1-host-waiting')
  check(t.includes(cfgLine), `host waiting shows "${cfgLine}"`); noOpp(t, 'host waiting')
  if (coop) check(/Waiting for your partner to join/.test(t), 'host waiting says partner')
  await B.page.goto(`${BASE}/football-golf?room=${code}`); await B.page.waitForTimeout(4000)
  t = await txt(B.page); await snap(B.page, '2-guest-join')
  check(t.includes(cfgLine), `guest join shows "${cfgLine}"`); noOpp(t, 'guest join')
  if (coop) check(t.includes("Join Agent Test A's team"), 'guest join title names host team')
  await B.page.getByPlaceholder('Your name').fill('Agent Test B')
  await B.page.getByRole('button', { name: /^Join/ }).last().click(); await B.page.waitForTimeout(3500)
  t = await txt(B.page); await snap(B.page, '3-guest-lobby')
  check(t.includes(cfgLine), 'guest lobby shows config'); noOpp(t, 'guest lobby')
  if (coop) check(/Partner/i.test(t), 'guest lobby labels Partner')
  t = await txt(A.page); await snap(A.page, '4-host-lobby')
  check(t.includes(cfgLine), 'host lobby shows config'); noOpp(t, 'host lobby')
  await A.page.getByRole('button', { name: /Start Game/ }).click(); await A.page.waitForTimeout(6000)
  for (const [p, who] of [[A.page, 'host'], [B.page, 'guest']]) {
    await p.locator('[data-testid="h2h-hud-me"]').first().waitFor({ timeout: 40000 }).catch(() => log(who, 'no HUD after 40s'))
    await p.waitForTimeout(1500)
    t = await txt(p); await snap(p, `5-${who}-play`)
    log(who, 'holeBox', await holeBox(p))
    noOpp(t, `${who} in game`)
    if (coop) {
      check(await p.locator('[data-testid="h2h-hud-team"]').count() > 0, `${who} HUD middle says Team`)
      check(await p.locator('[data-testid="h2h-hud-partner"]').count() > 0, `${who} HUD right says Partner`)
    }
  }
} catch (e) { log('ERROR', e.message); fail++ }
log(`RESULT pass=${pass} fail=${fail}`)
await browser.close()
