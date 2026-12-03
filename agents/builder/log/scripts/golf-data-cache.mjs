// ux-tester 018 check. Usage: BASE=... node golf-data-cache.mjs <down|play> <outDir> <w> <h>
// down: Supabase unreachable -> setup shows retry note, Tee Off disabled.
// play: reroll solo rounds until the category fits a known player, take one shot, read the yards.
import fs from 'fs'
import { chromium, makePlayer, BASE } from '../../../ux-tester/log/scripts/common.mjs'
const [,, MODE, OUT, W = '390', H = '844'] = process.argv
const tag = `${MODE}-${W}`; const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/${tag}.log`, s + '\n') }
const FIT = [[/^(Goals|Assists|Goals \+ Assists|Appearances)( \(since \d+\))? by (English|European) players$|All PL players$|Newcastle United players$|surname starting with S$/, 'Shearer', 'Alan Shearer'],
  [/^(Goals|Assists|Goals \+ Assists|Appearances)( \(since \d+\))? by (Egyptian|African) players$|by (African )?Liverpool players$/, 'Salah', 'Mohamed Salah'],
  [/by Portuguese players$|by Manchester United players$/, 'Rooney', 'Wayne Rooney']]
const browser = await chromium.launch()
const { page } = await makePlayer(browser, { id: 'agent-test-host-0001', vp: { width: +W, height: +H }, rulesSeen: true })
const flat = async () => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
try {
  if (MODE === 'down') {
    await page.goto(BASE + '/football-golf', { timeout: 180000 }); await page.waitForTimeout(1500)
    await page.getByText('Solo round').first().click()
    await page.getByTestId('golf-data-error').waitFor({ timeout: 120000 })
    const tee = page.locator('button.gs-cta').last()
    log('error note:', await page.getByTestId('golf-data-error').innerText().then(s => s.replace(/\s+/g, ' ')))
    log('Tee Off disabled:', await tee.isDisabled(), 'label:', (await tee.innerText()).trim())
    await page.screenshot({ path: `${OUT}/${tag}-setup-error.png` })
  } else {
    for (let t = 0; t < 25; t++) {
      await page.goto(BASE + '/football-golf', { timeout: 180000 }); await page.waitForTimeout(1500)
      await page.getByText('Solo round').first().click(); await page.waitForTimeout(600)
      log('error note shown:', await page.getByTestId('golf-data-error').count())
      if (t === 0) await page.screenshot({ path: `${OUT}/${tag}-0-setup.png` })
      await page.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 180000 }); await page.waitForTimeout(1500)
      const gi = page.getByRole('button', { name: /Got it/ }); if (await gi.count()) await gi.click()
      const q = (await flat()).match(/Max \d+ yds (.*?) PICK UP/)?.[1] || ''
      const f = FIT.find(([re]) => re.test(q)); log(`try ${t}: "${q}"`, f ? '-> ' + f[2] : '')
      if (!f) continue
      // wait for the full stats payload before shooting
      await page.waitForResponse(r => r.url().includes('?data=1'), { timeout: 5000 }).catch(() => {})
      const inp = page.locator('input[placeholder^="Player"]').first(); await inp.pressSequentially(f[1], { delay: 30 }); await page.waitForTimeout(800)
      await page.getByText(f[2], { exact: true }).last().dispatchEvent('mousedown'); await page.waitForTimeout(300)
      await page.screenshot({ path: `${OUT}/${tag}-1-picked.png` })
      await page.getByRole('button', { name: /Take Shot/ }).click(); await page.waitForTimeout(3500)
      const txt = await flat(); log('yards:', (txt.match(/(\d+) yds/g) || []).slice(0, 6).join(' | '))
      log('result:', txt.slice(0, 320)); await page.screenshot({ path: `${OUT}/${tag}-2-result.png` }); break
    }
  }
} catch (e) { log('ERROR', e.message.slice(0, 300)); await page.screenshot({ path: `${OUT}/${tag}-error.png` }) }
await browser.close()
