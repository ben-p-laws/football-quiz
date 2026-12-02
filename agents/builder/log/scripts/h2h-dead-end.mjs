// Verifies ux-tester 008: a third player on a full room, and a stranger on a started room,
// get no Join button and can start their own vs Friend game (name kept) or play solo.
// Usage: BASE=http://localhost:3101 node h2h-dead-end.mjs <outDir> [w] [h]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844'] = process.argv
const vp = { width: +W, height: +H }; const tag = W
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/dead-end-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
const snap = async (p, name) => { const f = `${OUT}/${tag}-${name}.png`; await p.screenshot({ path: f }); log('shot', f) }
let pass = 0, fail = 0
const check = (ok, what) => { ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
// A fresh stranger: own context, own h2h pid so the server sees a new player
async function stranger(n) {
  const C = await makePlayer(browser, { id: `agent-test-third-000${n}`, vp })
  await C.page.addInitScript(k => localStorage.setItem('golf_h2h_pid', k), `agenttest3${n}`)
  return C
}
async function deadEnd(code, name, label, expectErr, exitBtn) {
  const C = await stranger(label === 'full' ? 3 : 4)
  await C.page.goto(`${BASE}/football-golf?room=${code}`); await C.page.waitForTimeout(4000)
  await C.page.getByPlaceholder('Your name').fill(name)
  await C.page.getByRole('button', { name: /^Join/ }).last().click(); await C.page.waitForTimeout(3000)
  let t = await txt(C.page); await snap(C.page, `${label}-1-dead-end`)
  check(t.includes(expectErr), `${label}: error "${expectErr}" kept`)
  check(await C.page.getByRole('button', { name: /^Join/ }).count() === 0, `${label}: no Join button`)
  check(t.includes('This game is already going'), `${label}: says game is already going`)
  check(await C.page.locator('[data-testid="h2h-play-solo"]').count() === 1, `${label}: Play solo shown`)
  await C.page.locator(`[data-testid="${exitBtn}"]`).click(); await C.page.waitForTimeout(1500)
  t = await txt(C.page); await snap(C.page, `${label}-2-after-tap`)
  check(!new URL(C.page.url()).searchParams.has('room'), `${label}: ?room= dropped`)
  if (exitBtn === 'h2h-start-own') {
    check(/vs Friend/.test(t) && (await C.page.getByRole('button', { name: /Create game|Loading/ }).count()) > 0, `${label}: on vs Friend create screen`)
    check(await C.page.getByPlaceholder('Enter your name').inputValue() === name, `${label}: name pre-filled "${name}"`)
  } else {
    check(/Solo round|Start|Tee Off|Choose/i.test(t) && !/Join game/.test(t), `${label}: on solo setup`)
  }
  // Back on the setup home later: a reload opens the normal home, not vs Friend
  await C.page.reload(); await C.page.waitForTimeout(3000)
  t = await txt(C.page)
  check(/Solo round/.test(t) && /vs Friend/.test(t), `${label}: reload shows normal golf home`)
  await C.ctx.close()
}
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
  // Room full (lobby, not started)
  await deadEnd(code, 'Agent Test C', 'full', 'Room is full', 'h2h-start-own')
  // Started
  await A.page.getByRole('button', { name: /Start Game/ }).click(); await A.page.waitForTimeout(5000)
  await deadEnd(code, 'Agent Test D', 'started', 'Game already started', 'h2h-play-solo')
  // Normal join path still has Join (manual code entry, wrong code)
  const E = await stranger(5)
  await E.page.goto(`${BASE}/football-golf`); await E.page.waitForTimeout(2500)
  await E.page.getByText('vs Friend').click(); await E.page.getByText('Join a game').click()
  await E.page.getByPlaceholder('ROOM CODE').fill('ZZZZZ9'); await E.page.getByRole('button', { name: /^Join/ }).last().click(); await E.page.waitForTimeout(2500)
  await snap(E.page, 'notfound')
  check(await E.page.getByRole('button', { name: /^Join/ }).count() > 0, 'room not found: Join still shown')
} catch (e) { log('ERROR', e.message); fail++ }
log(`RESULT pass=${pass} fail=${fail}`)
await browser.close()
