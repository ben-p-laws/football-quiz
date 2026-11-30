// Close one player's tab mid-match (no refresh) and watch what the other player sees.
// Usage: node tabclose.mjs <outDir> <closer: A|B> [width] [height]
import fs from 'fs'
import { chromium, makePlayer, BASE } from './common.mjs'
const [,, OUT, CLOSER = 'B', W = '390', H = '844'] = process.argv
const vp = { width: +W, height: +H }; fs.mkdirSync(OUT, { recursive: true })
const log = s => { console.log(s); fs.appendFileSync(`${OUT}/tabclose-${CLOSER}-${W}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp, videoDir: `${OUT}/video-tabclose-${CLOSER}` })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp, videoDir: `${OUT}/video-tabclose-${CLOSER}` })
const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 500))
await A.page.goto(BASE + '/football-golf'); await A.page.waitForTimeout(2500)
await A.page.getByText('vs Friend').click(); await A.page.locator('select').first().selectOption('pebble-beach')
await A.page.getByPlaceholder('Enter your name').fill('Agent Test A')
await A.page.getByRole('button', { name: /Create game/ }).waitFor({ timeout: 60000 }); await A.page.getByRole('button', { name: /Create game/ }).click(); await A.page.waitForTimeout(2500)
const code = (await A.page.evaluate(() => document.body.innerText)).match(/Room code:\s*([A-Z0-9]{6})/)[1]
await B.page.goto(`${BASE}/football-golf?room=${code}`); await B.page.waitForTimeout(3000)
await B.page.getByPlaceholder('Your name').fill('Agent Test B'); await B.page.getByRole('button', { name: /^Join/ }).last().click(); await B.page.waitForTimeout(3000)
await A.page.getByRole('button', { name: /Start Game/ }).click(); await A.page.waitForTimeout(5000)
// both tee off with one common pick
for (const P of [A.page, B.page]) {
  const i = P.locator('input[placeholder^="Player 1"]'); await i.pressSequentially('Rooney', { delay: 20 }); await P.waitForTimeout(600)
  await i.locator('xpath=../..').locator('div[style*="position: absolute"] > div').first().dispatchEvent('mousedown'); await P.waitForTimeout(300)
  await P.getByRole('button', { name: /Take Shot/ }).click()
}
await A.page.waitForTimeout(6000)
for (const P of [A.page, B.page]) { const b = P.getByRole('button', { name: /Next Shot|Finish Hole|Retake|Take Drop|Face the Bunker/ }); if (await b.count()) await b.first().click() }
await A.page.waitForTimeout(3000)
const closer = CLOSER === 'A' ? A : B, watcher = CLOSER === 'A' ? B : A
await watcher.page.screenshot({ path: `${OUT}/tabclose-${CLOSER}-${W}-0-before.png` }); log('before: ' + await txt(watcher.page))
await closer.page.close(); log(`closed ${CLOSER} at ${new Date().toISOString()}`)
for (const s of [10, 45, 120]) {
  await watcher.page.waitForTimeout((s - (s === 10 ? 0 : s === 45 ? 10 : 45)) * 1000)
  await watcher.page.screenshot({ path: `${OUT}/tabclose-${CLOSER}-${W}-${s}s.png` }); log(`+${s}s: ` + await txt(watcher.page))
}
// Closer comes back via the same link
const back = await closer.ctx.newPage(); await back.goto(`${BASE}/football-golf?room=${code}`); await back.waitForTimeout(4000)
await back.screenshot({ path: `${OUT}/tabclose-${CLOSER}-${W}-reopen.png` }); log('closer reopens link: ' + await txt(back))
await A.ctx.close(); await B.ctx.close(); await browser.close()
