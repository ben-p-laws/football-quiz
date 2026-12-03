// 018: ?data=1 fails once, then Retry should clear the note and enable Tee Off. Usage: BASE=... node verify-018-retry.mjs <out> <w> <h>
import { chromium, makePlayer, BASE } from './common.mjs'
const [,, OUT, W, H] = process.argv
const browser = await chromium.launch()
const { ctx, page } = await makePlayer(browser, { id: 'agent-test-host-0001', vp: { width: +W, height: +H } })
let fail = true
await ctx.route(/\/api\/football-golf\?data=1/, r => fail ? r.fulfill({ status: 500, body: '{"error":"Failed"}' }) : r.continue())
await page.goto(BASE + '/football-golf', { timeout: 120000 }); await page.waitForTimeout(1500)
await page.getByText('Solo round').first().click()
await page.getByTestId('golf-data-error').waitFor({ timeout: 60000 })
const tee = page.locator('button.gs-cta').last()
console.log(`${W}: before retry note=1 teeDisabled=${await tee.isDisabled()}`)
fail = false
await page.getByTestId('golf-data-error').getByRole('button', { name: /Retry/ }).click()
const tr = Date.now(); await tee.waitFor({ state: "visible" }); while (await tee.isDisabled() && Date.now() - tr < 60000) await page.waitForTimeout(500); console.log(`${W}: retry to enabled ms ${Date.now() - tr}`)
console.log(`${W}: after retry note=${await page.getByTestId('golf-data-error').count()} teeDisabled=${await tee.isDisabled()} label="${(await tee.innerText()).trim()}"`)
await page.screenshot({ path: `${OUT}/retry-${W}-after.png` })
await browser.close()
