// UX Tester verify of 008: full / started room offers own game or solo instead of a dead Join.
// Usage: BASE=http://localhost:3102 node verify-008-dead-end.mjs <outDir> [w] [h]
import fs from 'fs'
import { chromium, makePlayer } from './common.mjs'
const BASE = process.env.BASE || 'http://localhost:3102'
const [,, OUT, W = '390', H = '844'] = process.argv
const vp = { width: +W, height: +H }; const tag = W
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/verify-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
const snap = async (p, name) => { const f = `${OUT}/${tag}-${name}.png`; await p.screenshot({ path: f }); log('shot', f) }
let pass = 0, fail = 0
const check = (ok, what) => { ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
let n = 0
async function stranger() { n++; const C = await makePlayer(browser, { id: `agent-test-x${W}-${n}`, vp }); return C }
const joinBtns = p => p.getByRole('button', { name: /^Join/ }).count()
async function deadEndChecks(p, label, err) {
  await p.getByText(err).waitFor({ timeout: 15000 }).catch(() => {})
  const t = await txt(p); await snap(p, `${label}-1-dead-end`)
  check(t.includes(err), `${label}: "${err}" shown`)
  check(await joinBtns(p) === 0, `${label}: no Join button`)
  check(t.includes('This game is already going'), `${label}: "already going" line`)
  for (const id of ['h2h-start-own', 'h2h-play-solo']) {
    const b = p.locator(`[data-testid="${id}"]`); const box = await b.boundingBox()
    check(!!box && box.height >= 44 && box.x >= 0 && box.x + box.width <= vp.width, `${label}: ${id} visible, tap size ${box && Math.round(box.width)}x${box && Math.round(box.height)}`)
  }
}
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
try {
  await A.page.goto(BASE + '/football-golf'); await A.page.waitForTimeout(2500)
  await A.page.getByText('vs Friend').click()
  await A.page.getByPlaceholder('Enter your name').fill('Agent Test A')
  await A.page.getByRole('button', { name: /Create game/ }).waitFor({ timeout: 40000 })
  await A.page.getByRole('button', { name: /Create game/ }).click(); await A.page.waitForTimeout(2500)
  const code = (await txt(A.page)).match(/Room code:\s*([A-Z0-9]{6})/)[1]; log('code', code)
  await B.page.goto(`${BASE}/football-golf?room=${code}`); await B.page.waitForTimeout(4000)
  await B.page.getByPlaceholder('Your name').fill('Agent Test B')
  await B.page.getByRole('button', { name: /^Join/ }).last().click(); await B.page.waitForTimeout(3500)

  // 1. Full room via link -> Start your own, then actually create a room
  const C = await stranger()
  await C.page.goto(`${BASE}/football-golf?room=${code}`); await C.page.waitForTimeout(4000)
  await C.page.getByPlaceholder('Your name').fill('Agent Test C')
  await C.page.getByRole('button', { name: /^Join/ }).last().click(); await C.page.waitForTimeout(3000)
  await deadEndChecks(C.page, 'full-link', 'Room is full')
  await C.page.locator('[data-testid="h2h-start-own"]').click(); await C.page.waitForTimeout(1500)
  let t = await txt(C.page); await snap(C.page, 'full-link-2-start-own')
  check(!C.page.url().includes('room='), 'full-link: ?room= gone from URL')
  check(await C.page.getByPlaceholder('Enter your name').inputValue() === 'Agent Test C', 'full-link: name pre-filled after one tap')
  const create = C.page.getByRole('button', { name: /Create game/ })
  await create.waitFor({ timeout: 40000 }); await create.click(); await C.page.waitForTimeout(3000)
  t = await txt(C.page); await snap(C.page, 'full-link-3-own-room')
  const own = t.match(/Room code:\s*([A-Z0-9]{6})/)
  check(!!own && own[1] !== code, `full-link: own room created (${own && own[1]})`)
  await C.ctx.close()

  // 2. Full room via typed code -> Play solo
  const E = await stranger()
  await E.page.goto(`${BASE}/football-golf`); await E.page.waitForTimeout(2500)
  await E.page.getByText('vs Friend').click(); await E.page.getByText('Join a game').click(); await E.page.waitForTimeout(800)
  await E.page.getByPlaceholder('ROOM CODE').fill(code)
  const nameIn = E.page.getByPlaceholder('Your name'); if (await nameIn.count()) await nameIn.fill('Agent Test E')
  await E.page.getByRole('button', { name: /^Join/ }).last().click(); await E.page.waitForTimeout(3000)
  await deadEndChecks(E.page, 'full-typed', 'Room is full')
  await E.page.locator('[data-testid="h2h-play-solo"]').click(); await E.page.waitForTimeout(1500)
  t = await txt(E.page); await snap(E.page, 'full-typed-2-solo')
  check(!/Join game|Room is full/.test(t) && /Tee|Start|Course|Holes/i.test(t), 'full-typed: on solo setup')
  await E.ctx.close()

  // 3. Started room via link -> Start your own; Back goes to normal home
  await A.page.getByRole('button', { name: /Start Game/ }).click(); await A.page.waitForTimeout(6000)
  const D = await stranger()
  await D.page.goto(`${BASE}/football-golf?room=${code}`); await D.page.waitForTimeout(4000)
  await D.page.getByPlaceholder('Your name').fill('Agent Test D')
  await D.page.getByRole('button', { name: /^Join/ }).last().click(); await D.page.waitForTimeout(3000)
  await deadEndChecks(D.page, 'started-link', 'Game already started')
  await D.page.locator('[data-testid="h2h-start-own"]').click(); await D.page.waitForTimeout(1500)
  await snap(D.page, 'started-link-2-start-own')
  check(await D.page.getByPlaceholder('Enter your name').inputValue() === 'Agent Test D', 'started-link: name pre-filled')
  const back = D.page.getByRole('button', { name: '← Back', exact: true })
  if (await back.count()) { await back.click(); await D.page.waitForTimeout(1000) }
  t = await txt(D.page); await snap(D.page, 'started-link-3-back')
  check(/Solo round/.test(t) && /vs Friend/.test(t), 'started-link: Back reaches golf home')
  await D.ctx.close()

  // 4. Players in the match not disturbed
  for (const [p, who] of [[A.page, 'host'], [B.page, 'guest']]) {
    const ok = await p.locator('[data-testid="h2h-hud-me"]').first().waitFor({ timeout: 30000 }).then(() => true).catch(() => false)
    check(ok, `${who} still in match`)
  }
  await snap(B.page, 'guest-in-match')

  // 5. Wrong code keeps Join
  const F = await stranger()
  await F.page.goto(`${BASE}/football-golf`); await F.page.waitForTimeout(2500)
  await F.page.getByText('vs Friend').click(); await F.page.getByText('Join a game').click()
  await F.page.getByPlaceholder('ROOM CODE').fill('ZZZZZ9'); await F.page.getByRole('button', { name: /^Join/ }).last().click(); await F.page.waitForTimeout(2500)
  t = await txt(F.page); await snap(F.page, 'notfound')
  check(await joinBtns(F.page) > 0 && !t.includes('already going'), 'wrong code: Join kept, no dead-end panel')
} catch (e) { log('ERROR', e.message); fail++ }
log(`RESULT pass=${pass} fail=${fail}`)
await browser.close()
