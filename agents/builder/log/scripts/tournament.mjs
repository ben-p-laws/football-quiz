// Solo round, one player. Usage: BASE=... COURSE=augusta node solo.mjs <outDir> <w> <h> [holes]
import fs from 'fs'
import { chromium, makePlayer, buttons, BASE } from '../../../ux-tester/log/scripts/common.mjs'
import { pick } from '../../../ux-tester/log/scripts/picker.mjs'
const [,, OUT, W = '390', H = '844', HOLES = '3'] = process.argv
const COURSE = process.env.COURSE || 'augusta'
const vp = { width: +W, height: +H }; const TOUR = process.env.TOUR === '1'; const tag = `${TOUR ? 'tournament' : 'solo-' + COURSE}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const { ctx, page } = await makePlayer(browser, { id: 'agent-test-host-0001', vp, rulesSeen: false })
await ctx.route(/\/api\/(golf-leaderboard|golf-handicap)(\?|$)/, r => { if (r.request().method() === 'GET') return r.fallback(); log('BLOCKED POST', r.request().url().replace(/^.*\/api/, '/api'), r.request().postData()); r.fulfill({ status: 200, body: '{}' }) })
if (process.env.UNAME) await ctx.addInitScript(([k, n]) => localStorage.setItem(k, n), [process.env.UKEY, process.env.UNAME])
page.on('request', q => { if (/golf-leaderboard\?holes=/.test(q.url())) log('GET', q.url().replace(/^.*\/api/, '/api')) })
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
page.on('console', m => { if (m.type() === 'error') log('  console.error', m.text().slice(0, 150)) })
let n = 0
const snap = async name => { const f = `${OUT}/${tag}-${String(++n).padStart(3, '0')}-${name}.png`; await page.screenshot({ path: f }); log('  shot', f) }
const txt = () => page.evaluate(() => document.body.innerText)
const flat = s => s.replace(/\s+/g, ' ')
let shotNo = 0
const modes = (process.env.MODES || 'under,over,gimme,short,under').split(',')
async function fill() {
  const t = await txt(); const mode = modes[shotNo++ % modes.length]
  const p = await pick(t, { mode }); log(`  pick ${mode} "${p.label}" ${p.target} -> ${p.names.join(', ')} (=${p.sum})`)
  const inputs = page.locator('input[placeholder^="Player"]'); let k = 0
  for (const name of p.names.slice(0, 3)) {
    await inputs.nth(k).fill(''); await inputs.nth(k).pressSequentially(name.slice(0, 12), { delay: 15 }); await page.waitForTimeout(500)
    const list = inputs.nth(k).locator('xpath=../..').locator('div[style*="position: absolute"] > div')
    const ex = list.filter({ hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') })
    const sug = (await ex.count()) ? ex.first() : list.first()
    if (await sug.count()) { await sug.dispatchEvent('mousedown'); await page.waitForTimeout(200); k++ }
  }
  if (!k) { await inputs.nth(0).pressSequentially('Rooney', { delay: 15 }); await page.waitForTimeout(500)
    const s = inputs.nth(0).locator('xpath=../..').locator('div[style*="position: absolute"] > div').first(); if (await s.count()) await s.dispatchEvent('mousedown') }
}
try {
  const t0 = Date.now(); await page.goto(BASE + '/football-golf', { timeout: 120000 }); await page.waitForTimeout(2500); log('home load ms', Date.now() - t0)
  await snap('home')
  if (TOUR) {
    await page.getByRole('button', { name: 'Start →' }).first().click({ timeout: 90000 }); await page.waitForTimeout(800); await snap('tour-setup')
    const pb = await page.$$eval('button', bs => bs.filter(b => b.offsetParent).map(b => b.innerText.trim())); log('tour setup buttons', pb.join(' | '))
    await page.getByRole('button', { name: /Begin Round/ }).click(); await page.waitForTimeout(2000)
  } else {
  await page.getByText('Solo round').first().click(); await page.waitForTimeout(800)
  await snap('setup'); log('setup buttons:', (await buttons(page)).join(' | '))
  await page.locator('select').first().selectOption(COURSE).catch(e => log('select fail', e.message.slice(0, 80)))
  const hb = page.getByRole('button', { name: HOLES, exact: true }); if (await hb.count()) await hb.first().click()
  await page.waitForTimeout(500); await snap('setup-chosen'); log('setup text:', flat(await txt()).slice(0, 500))
  const t1 = Date.now(); await page.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 60000 }); await page.waitForTimeout(2000); log('tee off ms', Date.now() - t1)
  }
  await snap('after-tee-off'); log('after tee off:', flat(await txt()).slice(0, 400))
  let idle = 0, lastT = ''
  for (let i = 0; i < (TOUR ? 600 : 70); i++) {
    const t = await txt()
    const btn = await page.$$eval('button', bs => bs.filter(b => b.offsetParent && !b.disabled).map(b => b.innerText.trim()))
    let did = null
    if (/FINAL SCORE/i.test(t)) { log('end screen'); break }
    const cont = btn.find(b => /^(Got it|Let's play|Start|Next Shot|Finish Hole|Retake Shot|Take Drop|Face the Bunker|Play from the bunker|Next Hole|See Results|View Result|View Final Result|Continue|Final Results|Finish Round|Next →|Play Next Hole|Continue to Hole|Hole \\d+ →)/i.test(b))
    if (/Sand Trap/i.test(t) && !cont) { const o = page.locator('div[style*="grid-template-columns: 1fr 1fr"] button').first(); if (await o.count()) { await o.click(); did = 'bunker' } }
    else if (cont) {
      const head = flat(t).match(/(Water Hazard|Gimme!?|In the Hole|Holed|Past the pin|Out of bounds|Bunker|Sand Trap|Eagle|Birdie|Par|Bogey|Albatross|Hole in One)[^]{0,60}/i)
      if (/Next Shot|Finish Hole|Retake|Take Drop|Face the Bunker/i.test(cont)) log('  result:', head ? head[0] : flat(t).slice(0, 120))
      await snap(`r${i}-${cont.replace(/[^a-z0-9]+/gi, '-').slice(0, 20)}`)
      await page.getByRole('button', { name: cont }).first().click(); did = 'click:' + cont
    } else if (/Pick up to 3 players/i.test(t)) {
      try { await fill() } catch (e) { log('fill failed', e.message.slice(0, 60)); continue } const tk = page.getByRole('button', { name: /Take Shot/ }); if (await tk.isEnabled()) { await tk.click(); did = 'take-shot' }
    }
    if (did) { log(`tick ${i} ${did}`); idle = 0 } else idle++
    await page.waitForTimeout(1800)
    if (/Round complete|Final score|Your round|Total strokes|Share/i.test(t) && !/Pick up to 3 players/i.test(t) && !did) { log('end screen?'); break }
    if (idle > 8) { log('idle 8 ticks, buttons:', btn.join(' | ')); await snap('idle'); break }
  }
  log('golf_rounds', await page.evaluate(() => localStorage.getItem('golf_rounds')))
  await snap('end'); log('end text:', flat(await txt()).slice(0, 900)); log('end buttons:', (await buttons(page)).join(' | '))
  const share = page.getByRole('button', { name: /Share|Copy/i }).first()
  if (await share.count()) { await share.click(); await page.waitForTimeout(800); await snap('after-share'); log('clipboard:', await page.evaluate(() => navigator.clipboard.readText()).catch(e => 'n/a ' + e.message.slice(0, 60))) }
} catch (e) { log('ERROR', e.stack); await snap('error').catch(() => {}) }
await browser.close()
