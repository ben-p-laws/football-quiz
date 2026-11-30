// Daily Pin Hunt / 3-Hole Round up to the submit step. Score routes are blocked (common.mjs).
// Usage: BASE=... node daily.mjs <outDir> <w> <h> <pin|round>
import fs from 'fs'
import { chromium, makePlayer, buttons, BASE } from './common.mjs'
import { pick } from './picker.mjs'
const [,, OUT, W = '390', H = '844', WHICH = 'pin'] = process.argv
const vp = { width: +W, height: +H }; const tag = `daily-${WHICH}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const { ctx, page } = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const posts = []; page.on('request', r => { if (r.method() === 'POST') posts.push(r.url()) })
let n = 0
const snap = async name => { const f = `${OUT}/${tag}-${String(++n).padStart(3, '0')}-${name}.png`; await page.screenshot({ path: f, fullPage: true }); log('  shot', f) }
const txt = () => page.evaluate(() => document.body.innerText); const flat = s => s.replace(/\s+/g, ' ')
try {
  await page.goto(BASE + '/football-golf', { timeout: 120000 }); await page.waitForTimeout(2500)
  await page.getByText(WHICH === 'pin' ? 'Pin Hunt' : '3-Hole Round').first().click(); await page.waitForTimeout(1500)
  await snap('setup'); log('setup text:', flat(await txt()).slice(0, 600)); log('buttons:', (await buttons(page)).join(' | '))
  const nm = page.locator('input').first(); if (await nm.count()) await nm.fill('Agent Test A')
  const tee = page.getByRole('button', { name: /Tee Off/ }); await tee.click({ timeout: 60000 }); await page.waitForTimeout(2500)
  await snap('play'); log('play text:', flat(await txt()).slice(0, 500))
  for (let i = 0; i < 40; i++) {
    const t = await txt()
    if (/Leaderboard|Submit|Your result|Final/i.test(t) && !/Pick up to 3/i.test(t)) { log('end-ish at tick', i); break }
    const btn = await page.$$eval('button', bs => bs.filter(b => b.offsetParent && !b.disabled).map(b => b.innerText.trim()))
    const cont = btn.find(b => /^(Got it|Next Shot|Finish Hole|Retake Shot|Take Drop|Face the Bunker|Play from the bunker|Next Hole|See|View|Continue)/i.test(b))
    if (cont) { await snap(`r${i}-${cont.replace(/[^a-z0-9]+/gi, '-').slice(0, 18)}`); log('click', cont); await page.getByRole('button', { name: cont }).first().click() }
    else if (/Sand Trap/i.test(t)) { await page.locator('div[style*="grid-template-columns: 1fr 1fr"] button').first().click() }
    else if (/Pick up to 3 players/i.test(t)) {
      const p = await pick(t, { mode: 'under' }); log(`pick "${p.label}" ${p.target} -> ${p.names.join(', ')} (=${p.sum})`)
      const inputs = page.locator('input[placeholder^="Player"]'); let k = 0
      for (const name of p.names.slice(0, 3)) { if (k >= await inputs.count()) break
        await inputs.nth(k).fill(''); await inputs.nth(k).pressSequentially(name.slice(0, 12), { delay: 15 }); await page.waitForTimeout(500)
        const sug = inputs.nth(k).locator('xpath=../..').locator('div[style*="position: absolute"] > div').first()
        if (await sug.count()) { await sug.dispatchEvent('mousedown'); await page.waitForTimeout(200); k++ } }
      const tk = page.getByRole('button', { name: /Take Shot/ }); if (await tk.isEnabled()) await tk.click()
    }
    await page.waitForTimeout(2000)
  }
  await snap('end'); log('end text:', flat(await txt()).slice(0, 900)); log('end buttons:', (await buttons(page)).join(' | '))
} catch (e) { log('ERROR', e.stack.slice(0, 400)); await snap('error').catch(() => {}) }
log('POSTs seen (score routes fulfilled locally, not sent):', posts.join(' , '))
await browser.close()
