// Verifies ux-tester 001: reload mid-match resumes, third device is refused, disconnect banner.
// Usage: BASE=http://localhost:3101 node h2h-rejoin.mjs <evidenceDir> [width] [height]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844'] = process.argv
const vp = { width: +W, height: +H }; const tag = `r${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/rejoin-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
const P = { A: A.page, B: B.page }
let n = 0
async function snap(p, who, name) {
  const f = `${OUT}/${tag}-${String(++n).padStart(2, '0')}-${who}-${name}.png`
  await p.screenshot({ path: f }); log('shot', f)
}
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 600))
const holeBox = p => p.evaluate(() => {
  const s = [...document.querySelectorAll('svg')].map(e => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]
  return s ? [s.x, s.y, s.width, s.height].map(v => Math.round(v)).join(',') : 'none'
})
const isWaiting = p => p.evaluate(() => /lining up the shot|checking the yardage|taking their stance|Ball in flight|eyeing the fairway|Waiting for .* to finish|still on the course|Come on |Hole not over|taking their time/.test(document.body.innerText))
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
const state = async p => {
  const t = await txt(p)
  return { yds: (t.match(/(\d+)\s*(?:yds|yards)/i) || [])[0], hole: (t.match(/Hole\s*\d+/i) || [])[0], match: (t.match(/\b(AS|\d+ UP|\d+ DN)\b/) || [])[0], waiting: await isWaiting(p) }
}
async function waitResumed(p, who) {
  const t0 = Date.now()
  await p.waitForFunction(() => !/Rejoining your match/.test(document.body.innerText), null, { timeout: 45000 }).catch(() => {})
  await p.waitForTimeout(1500)
  log(who, 'resumed after ms', Date.now() - t0)
}
let pass = 0, fail = 0
const check = (ok, what) => { ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
try {
  await P.A.goto(BASE + '/football-golf'); await P.A.waitForTimeout(3000)
  await P.A.getByText('vs Friend').click()
  await P.A.getByRole('button', { name: /^1v1/ }).click()
  await P.A.getByRole('button', { name: '3', exact: true }).click()
  await P.A.getByPlaceholder('Enter your name').fill('Agent Test A')
  await P.A.getByRole('button', { name: /Create game/ }).click(); await P.A.waitForTimeout(2500)
  const code = (await txt(P.A)).match(/Room code:\s*([A-Z0-9]{6})/)[1]; log('code', code)
  await P.B.goto(`${BASE}/football-golf?room=${code}`); await P.B.waitForTimeout(3000)
  await P.B.getByPlaceholder('Your name').fill('Agent Test B')
  await P.B.getByRole('button', { name: /^Join/ }).last().click(); await P.B.waitForTimeout(3000)
  await P.A.getByRole('button', { name: /Start Game/ }).click(); await P.A.waitForTimeout(4000)
  await Promise.all([shoot(P.A, 'Kane'), shoot(P.B, 'Salah')]); await P.A.waitForTimeout(8000)
  await Promise.all([next(P.A), next(P.B)]); await P.A.waitForTimeout(3000)
  const boxA0 = await holeBox(P.A), boxB0 = await holeBox(P.B)

  // 1. Guest reloads mid-hole
  const b0 = await state(P.B); log('B before reload', JSON.stringify(b0)); log('B text', await txt(P.B))
  await snap(P.B, 'B', 'before-reload')
  await P.B.reload(); await waitResumed(P.B, 'B')
  const b1 = await state(P.B); log('B after reload', JSON.stringify(b1)); log('B text', await txt(P.B))
  await snap(P.B, 'B', 'after-reload')
  check(!(await P.B.getByPlaceholder('Your name').count()), 'guest: no join form after reload')
  check(b1.yds === b0.yds && b1.hole === b0.hole && b1.match === b0.match && b1.waiting === b0.waiting, 'guest: same hole, distance, match score, turn')
  check(await holeBox(P.B) === boxB0, `guest: hole box unchanged (${boxB0})`)

  // 2. Host reloads (URL has no ?room=)
  const a0 = await state(P.A); log('A before reload', JSON.stringify(a0))
  await snap(P.A, 'A', 'before-reload')
  await P.A.reload(); await waitResumed(P.A, 'A')
  const a1 = await state(P.A); log('A after reload', JSON.stringify(a1)); log('A text', await txt(P.A))
  await snap(P.A, 'A', 'after-reload')
  check(a1.yds === a0.yds && a1.hole === a0.hole && a1.match === a0.match && a1.waiting === a0.waiting, 'host: same hole, distance, match score, turn')
  check(await holeBox(P.A) === boxA0, `host: hole box unchanged (${boxA0})`)

  // 3. Play continues: whoever's turn it is shoots, the other receives it
  const active = (await isWaiting(P.A)) ? 'B' : 'A'
  log('active player', active)
  const shotOk = await shoot(P[active], 'Haaland'); await P.A.waitForTimeout(8000); await next(P[active]); await P.A.waitForTimeout(4000)
  log('A after shot', JSON.stringify(await state(P.A))); log('B after shot', JSON.stringify(await state(P.B)))
  await snap(P.A, 'A', 'after-next-shot'); await snap(P.B, 'B', 'after-next-shot')
  check(shotOk, `play continues after resume (${active} shot)`)

  // 4. Third device is refused
  const C = await makePlayer(browser, { id: 'agent-test-third-0003', vp })
  await C.page.goto(`${BASE}/football-golf?room=${code}`); await C.page.waitForTimeout(3000)
  await C.page.getByPlaceholder('Your name').fill('Agent Test C')
  await C.page.getByRole('button', { name: /^Join/ }).last().click(); await C.page.waitForTimeout(2500)
  const ct = await txt(C.page); log('C text', ct)
  await snap(C.page, 'C', 'third-device')
  check(/Game already started|Room is full/.test(ct), 'third device refused')
  await C.ctx.close()

  // 5. Disconnect banner: close the active player's tab, the waiting one should see the banner
  const waiter = (await isWaiting(P.A)) ? 'A' : (await isWaiting(P.B)) ? 'B' : null
  log('waiting player', waiter)
  if (waiter) {
    const gone = waiter === 'A' ? B : A
    const t0 = Date.now(); await gone.page.close()
    let seen = 0
    while (Date.now() - t0 < 70000) {
      const t = await txt(P[waiter])
      if (!seen && /may have lost connection/.test(t)) { seen = Date.now() - t0; log('banner after ms', seen); await snap(P[waiter], waiter, 'disconnect-banner') }
      if (seen && /Leave match/.test(t)) { log('leave button after ms', Date.now() - t0); await snap(P[waiter], waiter, 'leave-match'); break }
      await P[waiter].waitForTimeout(1000)
    }
    check(seen > 0 && seen <= 25000, `disconnect banner within 25s (${seen}ms, ${waiter} waiting)`)
    log('hole box while banner shown', await holeBox(P[waiter]), 'vs', waiter === 'A' ? boxA0 : boxB0)
  } else check(false, 'no waiting player to test banner')
} catch (e) { log('ERROR', e.stack); fail++ }
log(`RESULT pass=${pass} fail=${fail}`)
await browser.close()
