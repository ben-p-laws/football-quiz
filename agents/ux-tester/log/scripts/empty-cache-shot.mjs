// Solo, one shot, to show what a player sees when the player-data cache is empty.
// Usage: BASE=... node empty-cache-shot.mjs <outDir> <w> <h>
import fs from 'fs'
import { chromium, makePlayer, BASE } from './common.mjs'
const [,, OUT, W = '390', H = '844'] = process.argv
fs.mkdirSync(OUT, { recursive: true })
const tag = `empty-${W}`; const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const { page } = await makePlayer(browser, { id: 'agent-test-host-0001', vp: { width: +W, height: +H }, rulesSeen: true })
const flat = async () => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
try {
  await page.goto(BASE + '/football-golf', { timeout: 180000 }); await page.waitForTimeout(2000)
  await page.getByText('Solo round').first().click(); await page.waitForTimeout(800)
  await page.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 180000 }); await page.waitForTimeout(2500)
  const gi = page.getByRole('button', { name: /Got it/ }); if (await gi.count()) await gi.click()
  log('question:', (await flat()).match(/Shot 1[^]{0,120}/)?.[0])
  for (const n of ['Shearer', 'Rooney', 'Salah']) {
    const inp = page.locator('input[placeholder^="Player"]').first(); await inp.fill(''); await inp.pressSequentially(n, { delay: 30 }); await page.waitForTimeout(800)
    const opts = await page.locator('[role=option]').allInnerTexts(); log(`typed ${n}: options ->`, JSON.stringify(opts.slice(0, 4)))
    if (n === 'Shearer') await page.screenshot({ path: `${OUT}/${tag}-1-typed.png` })
  }
  { const inp = page.locator('input[placeholder^="Player"]').first(); await inp.fill(''); await inp.pressSequentially('Shearer', { delay: 30 }); await page.waitForTimeout(800) }
  const opt = page.getByText('Alan Shearer', { exact: true }).last()
  if (await opt.count()) { await opt.dispatchEvent('mousedown'); await page.waitForTimeout(300); await page.getByRole('button', { name: /Take Shot/ }).click(); await page.waitForTimeout(3500); log('result:', (await flat()).slice(0, 300)) }
  else log('no options: cannot pick a player, Take Shot enabled?', await page.getByRole('button', { name: /Take Shot/ }).isEnabled())
  await page.screenshot({ path: `${OUT}/${tag}-2-after.png` })
} catch (e) { log('ERROR', e.message.slice(0, 300)) }
await browser.close()
