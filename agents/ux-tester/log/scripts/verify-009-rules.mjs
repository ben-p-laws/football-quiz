// Verify 009: open the rules overlay (the "?" button) on /football-golf and screenshot it at 390 and 1440.
import { chromium, makePlayer, BASE } from './common.mjs'
const OUT = process.argv[2]
const browser = await chromium.launch()
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const P = await makePlayer(browser, { id: 'agent-test-host-0001', vp: { width: w, height: h } })
  await P.page.goto(BASE + '/football-golf'); await P.page.waitForTimeout(3000)
  await P.page.getByText('Solo round').first().click(); await P.page.waitForTimeout(8000)
  console.log('btns', (await P.page.locator('button:visible').allInnerTexts()).map(s=>s.trim().slice(0,30)).join(' | '))
  for (const re of [/Tee Off|Start|Play/i]) { const b = P.page.locator('button:visible', { hasText: re }); if (await b.count()) { await b.first().click(); await P.page.waitForTimeout(2500) } }
  const q = P.page.locator('button', { hasText: /^\?$/ })
  if (await q.count()) await q.first().click(); await P.page.waitForTimeout(800)
  const t = await P.page.evaluate(() => document.body.innerText)
  console.log(w, 'rules line:', (t.match(/1v1: miss[^\n]*/) || ['MISSING'])[0])
  await P.page.screenshot({ path: `${OUT}/rules-${w}.png` })
}
await browser.close()
