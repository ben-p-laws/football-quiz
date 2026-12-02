// ui-reviewer 009: screenshots + checks of the four golf setup screens (solo, vs Friend, Pin Hunt, 3-Hole).
// Usage: BASE=http://localhost:3101 node golf-setup-screens.mjs <outDir> <w> <h> <tag> [noChecks]
// Never presses Tee Off / Create game. Pin Hunt / 3-Hole "played" state is faked in localStorage.
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3101'
const [,, OUT, W = '390', H = '844', TAG = 'after', NOCHK] = process.argv
const vp = { width: +W, height: +H }; const tag = `${TAG}-${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/setup-${tag}.log`, s + '\n') }
let pass = 0, fail = 0
const check = (ok, what) => { if (NOCHK) return; ok ? pass++ : fail++; log(ok ? 'PASS' : 'FAIL', what) }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-setup-0009', vp })
const p = A.page
await p.route(/\/api\/golf-(room|daily)/, r => r.request().method() === 'POST' ? r.fulfill({ status: 500, body: '{"error":"blocked by test"}' }) : r.continue())
const today = new Date().toISOString().slice(0, 10)

function lum(c) { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]) }
async function measure(name) {
  const m = await p.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
    const toRgb = c => { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})` }
    const root = document.querySelector('.gs-col') || document.body
    const ctr = [...root.querySelectorAll('button,select,input')].filter(vis).map(e => {
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e)
      return { tag: e.tagName, text: (e.innerText || e.placeholder || e.value || '').trim().slice(0, 24), h: Math.round(r.height), fs: cs.fontSize, disabled: e.disabled || e.getAttribute('aria-disabled') === 'true', bg: toRgb(cs.backgroundColor) }
    })
    const texts = [...root.querySelectorAll('*')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
      .map(e => { const cs = getComputedStyle(e); return { t: e.innerText.trim().slice(0, 30), c: toRgb(cs.color), op: +cs.opacity, dis: !!e.closest('button:disabled,[aria-disabled="true"]') } })
    const title = document.querySelector('.gs-title, h1')
    const tcs = title && getComputedStyle(title)
    const html = root.outerHTML
    const col = root.getBoundingClientRect()
    return { ctr, texts, font: tcs?.fontFamily, titleRect: title && title.getBoundingClientRect().toJSON(), colLeft: Math.round(col.left), colW: Math.round(col.width), hasBlue: /#3b82f6|rgb\(59, 130, 246\)|#1e2d4a|rgb\(30, 45, 74\)/i.test(html), cta: (() => { const b = root.querySelector('.gs-cta,.gs-cta2'); return b ? toRgb(getComputedStyle(b).backgroundColor) : null })() }
  })
  const bg = 'rgb(10,15,30)'
  log(`[${name}] font=${m.font} col left=${m.colLeft} w=${m.colW} title y=${Math.round(m.titleRect?.y)} cta=${m.cta}`)
  for (const c of m.ctr) check(c.h >= 44 || c.disabled, `${name}: ${c.tag} "${c.text}" h=${c.h}`)
  for (const c of m.ctr.filter(c => c.tag !== 'BUTTON')) check(parseFloat(c.fs) >= 16, `${name}: ${c.tag} "${c.text}" font ${c.fs}`)
  for (const t of m.texts.filter(t => !t.dis)) {
    const L1 = lum(t.c), L2 = lum(bg); const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05)
    if (ratio < 4.5) check(false, `${name}: text "${t.t}" ${t.c} contrast ${ratio.toFixed(1)}`)
  }
  check(/Inter/i.test(m.font || ''), `${name}: title font Inter (${m.font})`)
  check(!m.hasBlue, `${name}: no #3b82f6 / #1e2d4a`)
  return m
}

try {
  await p.goto(BASE + '/football-golf'); await p.waitForTimeout(3000)
  await p.evaluate(d => { localStorage.removeItem('golf_daily_' + d); localStorage.removeItem('golf_daily_round_' + d); localStorage.removeItem('golf_username'); localStorage.removeItem('h2h_player_name') }, today)
  await p.reload(); await p.waitForTimeout(3000)
  // Solo
  await p.getByText('Solo round').first().click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: /Tee Off/ }).waitFor({ timeout: 60000 }).catch(() => {})
  await p.screenshot({ path: `${OUT}/${tag}-solo.png`, fullPage: true }); await measure('solo')
  // Wii selected
  const sel = p.locator('select').first()
  if (await sel.count()) { await sel.selectOption('wii-golf').catch(() => {}); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${tag}-solo-wii.png`, fullPage: true }) }
  await p.getByText('← Back').first().click(); await p.waitForTimeout(600)
  // vs Friend
  await p.getByText('vs Friend').first().click(); await p.waitForTimeout(800)
  await p.getByRole('button', { name: /Create game/ }).waitFor({ timeout: 60000 }).catch(() => {})
  await p.screenshot({ path: `${OUT}/${tag}-vsfriend.png`, fullPage: true }); await measure('vsfriend')
  await p.getByText('Team Scramble').first().click(); await p.waitForTimeout(300)
  await p.screenshot({ path: `${OUT}/${tag}-vsfriend-scramble.png`, fullPage: true })
  await p.getByText('← Back').first().click(); await p.waitForTimeout(600)
  // Pin Hunt: empty, typed, played
  for (const [label, key, short] of [['Pin Hunt', 'golf_daily_', 'pinhunt'], ['3-Hole Round', 'golf_daily_round_', '3hole']]) {
    await p.getByText(label).first().click(); await p.waitForTimeout(800)
    await p.screenshot({ path: `${OUT}/${tag}-${short}-empty.png`, fullPage: true }); await measure(short + '-empty')
    const go = p.locator('.gs-cta, button:has-text("Tee Off")').last()
    if (!NOCHK) check(await go.isDisabled(), `${short}: Tee Off disabled with no name`)
    await p.getByPlaceholder(/Enter your name/).fill('Agent Test')
    await p.waitForTimeout(200)
    await p.screenshot({ path: `${OUT}/${tag}-${short}-typed.png`, fullPage: true })
    if (!NOCHK) check(!(await go.isDisabled()), `${short}: Tee Off enabled with a name`)
    await p.getByText('← Back').first().click(); await p.waitForTimeout(600)
    await p.evaluate(k => localStorage.setItem(k, '1'), key + today)
    await p.getByText(label).first().click(); await p.waitForTimeout(800)
    await p.screenshot({ path: `${OUT}/${tag}-${short}-played.png`, fullPage: true }); await measure(short + '-played')
    await p.evaluate(k => localStorage.removeItem(k), key + today)
    await p.getByText('← Back').first().click(); await p.waitForTimeout(600)
  }
} catch (e) { log('ERROR', e.message); fail++ }
log(`${tag}: ${pass} pass, ${fail} fail`)
await browser.close()
