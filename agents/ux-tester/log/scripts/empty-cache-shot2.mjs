// Reroll solo rounds until the category fits a known player, take one shot, screenshot the result.
// Usage: BASE=... node empty-cache-shot2.mjs <outDir> <w> <h>
import fs from 'fs'
import { chromium, makePlayer, BASE } from './common.mjs'
const [,, OUT, W = '390', H = '844'] = process.argv
const tag = `empty-${W}`; const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/${tag}.log`, s + '\n') }
const FIT = [[/^(Goals|Assists|Goals \+ Assists|Appearances)( \(since \d+\))? by (English|European) players$|All PL players$|Newcastle United players$|surname starting with S$/, 'Shearer', 'Alan Shearer'],
  [/^(Goals|Assists|Goals \+ Assists|Appearances)( \(since \d+\))? by (Egyptian|African) players$|by (African )?Liverpool players$/, 'Salah', 'Mohamed Salah'],
  [/by Portuguese players$|by Manchester United players$/, 'Rooney', 'Wayne Rooney']]
const browser = await chromium.launch()
const { page } = await makePlayer(browser, { id: 'agent-test-host-0001', vp: { width: +W, height: +H }, rulesSeen: true })
const flat = async () => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
try {
  for (let t = 0; t < 25; t++) {
    await page.goto(BASE + '/football-golf', { timeout: 180000 }); await page.waitForTimeout(1500)
    await page.getByText('Solo round').first().click(); await page.waitForTimeout(600)
    await page.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 180000 }); await page.waitForTimeout(1500)
    const gi = page.getByRole('button', { name: /Got it/ }); if (await gi.count()) await gi.click()
    const q = (await flat()).match(/Max \d+ yds (.*?) PICK UP/)?.[1] || ''
    const f = FIT.find(([re]) => re.test(q)); log(`try ${t}: "${q}"`, f ? '-> ' + f[2] : '')
    if (!f) continue
    const inp = page.locator('input[placeholder^="Player"]').first(); await inp.pressSequentially(f[1], { delay: 30 }); await page.waitForTimeout(800)
    await page.getByText(f[2], { exact: true }).last().dispatchEvent('mousedown'); await page.waitForTimeout(300)
    await page.screenshot({ path: `${OUT}/${tag}-1-picked.png` })
    await page.getByRole('button', { name: /Take Shot/ }).click(); await page.waitForTimeout(3500)
    log('result:', (await flat()).slice(0, 320)); await page.screenshot({ path: `${OUT}/${tag}-2-result.png` }); break
  }
} catch (e) { log('ERROR', e.message.slice(0, 300)) }
await browser.close()
