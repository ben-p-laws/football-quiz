import { chromium } from 'playwright'
const BASE = 'http://localhost:3000'
const OUT = process.argv[2]
const vps = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } }
const browser = await chromium.launch()
const log = []
for (const [vn, vp] of Object.entries(vps)) {
  const ctx = await browser.newContext({ viewport: vp })
  // block every non-GET API call: nothing gets saved
  await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }))
  const p = await ctx.newPage()
  // Population Challenge: 10 rounds
  await p.goto(BASE + '/geo/challenge'); await p.waitForTimeout(1500)
  const guesses = ['Lagos','Lima','Madrid','Paris','Delhi','Cairo','Seoul','Dhaka','Tokyo','Rome']
  for (let i = 0; i < 10; i++) {
    const inp = p.locator('input[placeholder^="Type a city"]')
    if (!(await inp.count())) { log.push(`${vn} challenge: no input at round ${i+1}`); break }
    await inp.fill(guesses[i]); await p.waitForTimeout(300)
    const s = p.locator('.geo-suggestion').first()
    if (await s.count()) await s.dispatchEvent('mousedown'); else { log.push(`${vn} challenge: no suggestion for ${guesses[i]}`); break }
    await p.waitForTimeout(400)
    if (i === 0) await p.screenshot({ path: `${OUT}/challenge-reveal-${vn}.png`, fullPage: true })
    const next = p.getByRole('button', { name: /next|final|see/i }).first()
    if (await next.count()) await next.click(); await p.waitForTimeout(300)
  }
  await p.screenshot({ path: `${OUT}/challenge-end-${vn}.png`, fullPage: true })
  log.push(`${vn} challenge end text: ` + (await p.locator('body').innerText()).slice(0, 300).replace(/\n+/g, ' | '))
  // Teammates: play round 1 by giving up, then next, to see the full loop
  await p.goto(BASE + '/teammates'); await p.locator('input[placeholder^="Type a player"]').waitFor({ timeout: 60000 }).catch(() => {})
  await p.screenshot({ path: `${OUT}/teammates-start-${vn}.png`, fullPage: true })
  for (let r = 0; r < 5; r++) {
    const inp = p.locator('input[placeholder^="Type a player"]')
    if (!(await inp.count())) { log.push(`${vn} teammates: no input at round ${r+1}`); break }
    for (const g of ['Frank Lampard', 'Gareth Barry']) {
      await inp.fill(g); await inp.press('Enter'); await p.waitForTimeout(800)
    }
    const give = p.getByRole('button', { name: /give up|reveal/i }).first()
    if (await give.count()) { await give.click(); await p.waitForTimeout(500) }
    if (r === 0) await p.screenshot({ path: `${OUT}/teammates-reveal-${vn}.png`, fullPage: true })
    const next = p.getByRole('button', { name: /next round|final score/i }).first()
    if (await next.count()) { await next.click(); await p.waitForTimeout(800) } else { log.push(`${vn} teammates: no next button after round ${r+1}`); break }
  }
  await p.screenshot({ path: `${OUT}/teammates-end-${vn}.png`, fullPage: true })
  log.push(`${vn} teammates end text: ` + (await p.locator('body').innerText()).slice(0, 300).replace(/\n+/g, ' | '))
  await ctx.close()
}
await browser.close()
console.log(log.join('\n'))
