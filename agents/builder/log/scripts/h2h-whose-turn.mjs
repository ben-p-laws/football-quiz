// Verifies ux-tester 003: turn banner, header follows the turn, practice play-along, real wait text.
// Usage: BASE=http://localhost:3101 node h2h-whose-turn.mjs <evidenceDir> [width] [height] [label]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844', LABEL = 'after'] = process.argv
const vp = { width: +W, height: +H }; const tag = `${LABEL}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/turn-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp })
const P = { A: A.page, B: B.page }
const snap = async (p, who, name) => { const f = `${OUT}/${tag}-${who}-${name}.png`; await p.screenshot({ path: f }); log('shot', f) }
const holeBox = p => p.evaluate(() => {
  const s = [...document.querySelectorAll('svg')].map(e => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]
  return s ? [s.x, s.y, s.width, s.height].map(v => Math.round(v * 10) / 10).join(',') : 'none'
})
const state = p => p.evaluate(() => {
  const b = document.querySelector('[data-testid="h2h-turn-banner"]')
  const t = document.body.innerText.replace(/\s+/g, ' ')
  return JSON.stringify({
    banner: b ? `${b.getAttribute('data-turn')}|${b.innerText.replace(/\s+/g, ' ')}|h=${b.getBoundingClientRect().height}` : null,
    header: t.match(/Hole \d+ · Par \d+ (.{0,60})/g)?.slice(-1)[0],
    flight: t.includes('Ball in flight'),
    practice: t.includes("doesn't count"),
    wait: t.match(/(is choosing players|is still choosing players|getting their category|Waiting for [^.]*finish|lining up|checking the yardage|taking their stance|eyeing the fairway|Ball in flight)[^.]{0,10}/)?.[0],
  })
})
const both = async (name) => { for (const w of ['A', 'B']) { log(w, name, 'hole', await holeBox(P[w]), await state(P[w])); await snap(P[w], w, name) } }
async function shoot(page, name) {
  const inp = page.locator('input[placeholder^="Player 1"]').first()
  if (!(await inp.count())) return false
  await inp.fill(''); await inp.pressSequentially(name, { delay: 30 }); await page.waitForTimeout(700)
  const sug = inp.locator('xpath=../..').locator('div[style*="position: absolute"] > div').first()
  if (await sug.count()) await sug.dispatchEvent('mousedown')
  await page.waitForTimeout(300)
  const btn = page.getByRole('button', { name: /Take Shot/ }).first()
  if (await btn.count() && await btn.isEnabled()) { await btn.click(); return true }
  return false
}
async function next(page) { const b = page.getByRole('button', { name: /Next Shot|Finish Hole|Next Hole/ }); if (await b.count()) await b.first().click() }
const hasTake = async p => (await p.getByRole('button', { name: /Take Shot/ }).count()) > 0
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
  await both('1-tee')
  log('A tee', await shoot(P.A, 'Kane')); await P.A.waitForTimeout(2500)
  await both('2-A-tee-in')
  log('B tee', await shoot(P.B, 'Salah')); await P.A.waitForTimeout(8000)
  await Promise.all([next(P.A), next(P.B)]); await P.A.waitForTimeout(4000)
  await both('3-turn2')
  // Whoever is to play takes a shot; the other is waiting
  const [mover, waiter] = (await hasTake(P.A)) ? ['A', 'B'] : ['B', 'A']
  log('mover', mover, 'waiter', waiter)
  await P[waiter].waitForTimeout(4000)
  await both('4-waiting')
  log(mover, 'shot2', await shoot(P[mover], 'Haaland')); await P.A.waitForTimeout(8000)
  await both('5-after-shot2')
  await next(P[mover]); await next(P[waiter]); await P.A.waitForTimeout(4000)
  await both('6-turn3')
} catch (e) { log('ERROR', e.message) } finally { await browser.close() }
