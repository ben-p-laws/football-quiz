// Verifies ux-tester 010: vs Friend setup controls >=44px, 16px fields, Holes label, Wii note, empty name blocked.
// Room create POSTs are intercepted (never reach Supabase). Usage: BASE=http://localhost:3101 node h2h-setup-controls.mjs <outDir> [w] [h] [tag]
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844', TAG = 'after'] = process.argv
const vp = { width: +W, height: +H }; const tag = `${TAG}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/setup-${tag}.log`, s + '\n') }
let pass = 0, fail = 0
const check = (ok, what) => { ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp })
const creates = []
await A.page.route(/\/api\/golf-room/, r => {
  const req = r.request()
  if (req.method() === 'POST' && /"action":"create"/.test(req.postData() || '')) { creates.push(JSON.parse(req.postData()).hostName); return r.fulfill({ status: 500, body: '{"error":"blocked by test"}' }) }
  return r.continue()
})
const p = A.page
try {
  await p.goto(BASE + '/football-golf'); await p.waitForTimeout(2500)
  await p.evaluate(() => localStorage.removeItem('h2h_player_name'))
  await p.getByText('vs Friend').first().click(); await p.waitForTimeout(800)
  await p.getByPlaceholder('Enter your name').fill('')
  await p.getByRole('button', { name: /Create game/ }).waitFor({ timeout: 60000 })
  await p.screenshot({ path: `${OUT}/${tag}-1-setup.png`, fullPage: true })
  const m = await p.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
    const ctr = [...document.querySelectorAll('button,select,input')].filter(vis).map(e => {
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e)
      return { tag: e.tagName, text: (e.innerText || e.placeholder || e.value || '').trim().slice(0, 30), h: Math.round(r.height), fs: cs.fontSize, disabled: e.disabled }
    })
    const descs = [...document.querySelectorAll('div')].filter(d => /^(Same course, take turns|Both play every shot|Take turns hitting)/.test(d.innerText) && d.children.length === 0)
      .map(d => ({ fs: getComputedStyle(d).fontSize, color: getComputedStyle(d).color }))
    const labels = [...document.querySelectorAll('div')].filter(d => d.children.length === 0).map(d => d.innerText.trim().toLowerCase())
    return { ctr, descs, hasHolesLabel: labels.includes('holes') }
  })
  for (const c of m.ctr) check(c.h >= 44 || c.disabled, `${c.tag} "${c.text}" height ${c.h} >= 44${c.disabled ? ' (disabled)' : ''}`)
  for (const c of m.ctr.filter(c => c.tag !== 'BUTTON')) check(parseFloat(c.fs) >= 16, `${c.tag} "${c.text}" font ${c.fs} >= 16px`)
  for (const d of m.descs) check(parseFloat(d.fs) >= 12 && /0\.5\)|255, 255\)$/.test(d.color), `mode description ${d.fs} ${d.color}`)
  check(m.descs.length === 3, `3 mode descriptions found (${m.descs.length})`)
  check(m.hasHolesLabel, 'Holes label present')
  // Wii: 18 explained
  await p.locator('select').first().selectOption('wii-golf'); await p.waitForTimeout(400)
  const wiiTxt = await p.evaluate(() => document.body.innerText)
  check(/Wii Sports has 9 holes/.test(wiiTxt), 'Wii selected: "Wii Sports has 9 holes" shown')
  await p.screenshot({ path: `${OUT}/${tag}-2-wii.png`, fullPage: true })
  await p.locator('select').first().selectOption('pebble-beach'); await p.waitForTimeout(300)
  check(!/Wii Sports has 9 holes/.test(await p.evaluate(() => document.body.innerText)), 'Wii note gone on Pebble')
  // Empty name
  await p.getByRole('button', { name: /Create game/ }).click(); await p.waitForTimeout(1500)
  const focused = await p.evaluate(() => document.activeElement?.getAttribute('placeholder'))
  const t = await p.evaluate(() => document.body.innerText)
  check(creates.length === 0, `empty name: no create request (got ${JSON.stringify(creates)})`)
  check(/Add your name so your friend knows it/.test(t), 'empty name: hint shown')
  check(focused === 'Enter your name', 'empty name: name field focused')
  await p.screenshot({ path: `${OUT}/${tag}-3-no-name.png`, fullPage: true })
  await p.getByPlaceholder('Enter your name').fill('Agent Test A'); await p.waitForTimeout(300)
  check(!/Add your name so your friend knows it/.test(await p.evaluate(() => document.body.innerText)), 'hint clears after typing')
  await p.getByRole('button', { name: /Create game/ }).click(); await p.waitForTimeout(1500)
  check(creates.includes('Agent Test A'), `named: create request sent as Agent Test A (${JSON.stringify(creates)})`)
} catch (e) { fail++; log('ERROR', e.message) }
log(`RESULT ${tag}: ${pass} pass, ${fail} fail`)
await browser.close()
