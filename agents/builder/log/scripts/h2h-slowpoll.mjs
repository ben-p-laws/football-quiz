// ux-tester 015: host GET /api/golf-room delayed 4s; host taps Start 1s/3s/5s after guest joins.
// Pass: host on hole 1 within 5s and still there 30s later; guest's shot reaches host.
// Usage: BASE=http://localhost:3101 node h2h-slowpoll.mjs <outDir> [w] [h] [delays=1,3,5]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844', DL = '1,3,5'] = process.argv
const vp = { width: +W, height: +H }
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/slowpoll-${W}.log`, s + '\n') }
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 500))
const onLobby = p => p.evaluate(() => /Start Game|Both players connected|Pick your game/.test(document.body.innerText))
const inMatch = p => p.evaluate(() => !!document.querySelector('input[placeholder^="Player 1"]') || /Hole 1\b/.test(document.body.innerText) && !/Start Game/.test(document.body.innerText))
let pass = 0, fail = 0
const check = (ok, what) => { ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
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
const browser = await chromium.launch()
for (const delay of DL.split(',').map(Number)) {
  const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
  const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
  let slowGets = 0
  await A.ctx.route(/\/api\/golf-room\?/, async r => {
    if (r.request().method() !== 'GET') return r.continue()
    slowGets++; await new Promise(res => setTimeout(res, 4000)); r.continue().catch(() => {})
  })
  try {
    log(`--- delay ${delay}s, ${W}x${H}`)
    await A.page.goto(BASE + '/football-golf'); await A.page.waitForTimeout(3000)
    await A.page.getByText('vs Friend').click()
    await A.page.getByRole('button', { name: /^1v1/ }).click()
    await A.page.getByRole('button', { name: '3', exact: true }).click()
    await A.page.getByPlaceholder('Enter your name').fill('Agent Test A')
    await A.page.getByRole('button', { name: /Create game/ }).click(); await A.page.waitForTimeout(2500)
    const code = (await txt(A.page)).match(/Room code:\s*([A-Z0-9]{6})/)[1]; log('code', code)
    await B.page.goto(`${BASE}/football-golf?room=${code}`); await B.page.waitForTimeout(3000)
    await B.page.getByPlaceholder('Your name').fill('Agent Test B')
    await B.page.getByRole('button', { name: /^Join/ }).last().click()
    const tJoin = Date.now()
    // host must first see the guest (Start Game button) before it can start
    await A.page.getByRole('button', { name: /Start Game/ }).waitFor({ timeout: 30000 })
    const seen = Date.now() - tJoin
    const wait = Math.max(0, delay * 1000 - seen); await A.page.waitForTimeout(wait)
    log('host saw guest after ms', seen, 'tapping Start at +ms', Date.now() - tJoin)
    await A.page.getByRole('button', { name: /Start Game/ }).click()
    const tStart = Date.now()
    let reached = 0
    while (Date.now() - tStart < 5000) { if (await inMatch(A.page)) { reached = Date.now() - tStart; break } await A.page.waitForTimeout(200) }
    check(reached > 0, `delay ${delay}: host in match within 5s (${reached}ms)`)
    let bounced = false
    while (Date.now() - tStart < 30000) { if (await onLobby(A.page)) { bounced = true; break } await A.page.waitForTimeout(500) }
    await A.page.screenshot({ path: `${OUT}/${W}-d${delay}-host-30s.png` }); await B.page.screenshot({ path: `${OUT}/${W}-d${delay}-guest-30s.png` })
    check(!bounced && await inMatch(A.page), `delay ${delay}: host still in match after 30s`)
    log('host text', await txt(A.page))
    const before = await txt(A.page)
    const shotB = await shoot(B.page, 'Salah'); const shotA = await shoot(A.page, 'Kane')
    await A.page.waitForTimeout(12000)
    const after = await txt(A.page)
    log('host after shots', after)
    await A.page.screenshot({ path: `${OUT}/${W}-d${delay}-host-after-shots.png` })
    check(shotA && shotB && !/may have lost connection/.test(after) && after !== before, `delay ${delay}: both shot, host not waiting on a lost guest`)
    log('slow GETs on host', slowGets)
  } catch (e) { log('ERROR', e.stack); fail++ }
  await A.ctx.close(); await B.ctx.close()
}
log(`RESULT pass=${pass} fail=${fail}`)
await browser.close()
