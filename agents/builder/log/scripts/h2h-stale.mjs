// Builder 017: stale poll. Env DELAY_ON=A|B delays that phone's GET /api/golf-room?...holeIdx= by DELAY_MS (4000). Counts ticks where both phones show YOUR SHOT outside the tee (BOTHTURN) and the longest run.
// Builder 009: stroke cap. MODE_A/MODE_B=tiny aims at 2 yds per shot so the ball barely moves and the hole hits triple par.
// Copy of h2h-concede.mjs (Builder 006: force an auto-concede.) A plays exact shots (MODE_A, default exact), B plays short ones (MODE_B, default short).
// Logs both HUD lines, the turn banner, the hole result card (note + totals) and the opponent ball position. Copy of h2h-standings.mjs.
// Checks A's own line == B's opp line and vice versa; prints holed header, hole totals card and scorecard rows. Env: COURSE.
import fs from 'fs'
import { chromium, makePlayer, buttons, BASE } from '../../../ux-tester/log/scripts/common.mjs'
import { pick } from '../../../ux-tester/log/scripts/picker.mjs'
const COURSE = process.env.COURSE || 'pebble-beach'
const [,, OUT, W = '390', H = '844', HOLES = '3', MAXT = '160'] = process.argv
const vp = { width: +W, height: +H }; const tag = `${W}`
fs.mkdirSync(OUT, { recursive: true })
const log = (...a) => { const s = a.join(' '); console.log(s); fs.appendFileSync(`${OUT}/h2h-${tag}.log`, s + '\n') }
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0001', vp, videoDir: `${OUT}/video-${tag}` })
const B = await makePlayer(browser, { id: 'agent-test-guest-0002', vp, videoDir: `${OUT}/video-${tag}`, rulesSeen: false })
const P = { A: A.page, B: B.page }
const DELAY_ON = process.env.DELAY_ON, DELAY_MS = +(process.env.DELAY_MS || 4000)
if (DELAY_ON) await P[DELAY_ON].route(u => /\/api\/golf-room\?.*holeIdx=/.test(u.href), async r => { await new Promise(res => setTimeout(res, DELAY_MS)); await r.continue().catch(() => {}) })
const both = { n: 0, cur: 0, max: 0 }
const composer = await (await browser.newContext({ viewport: { width: vp.width * 2 + 30, height: vp.height + 40 } })).newPage()
let shotN = 0
async function pair(name) {
  const [a, b] = await Promise.all([P.A.screenshot(), P.B.screenshot()])
  await composer.setContent(`<body style="margin:0;background:#fff;font:14px sans-serif;display:flex;gap:10px;padding:5px">
   <div><b>A (host)</b><br><img width=${vp.width} src="data:image/png;base64,${a.toString('base64')}"></div>
   <div><b>B (guest)</b><br><img width=${vp.width} src="data:image/png;base64,${b.toString('base64')}"></div></body>`)
  const f = `${OUT}/${tag}-${String(++shotN).padStart(3, '0')}-${name}.png`
  await composer.screenshot({ path: f }); log('  shot', f)
}
let shotNo = 0; let inRound2 = false
// Picks players that fit the category on screen (picker.mjs). Modes cycle short/over/gimme/under to reach more shot outcomes.
async function fillPicks(page, inputSel, count, who) {
  const text = await page.evaluate(() => document.body.innerText)
  const mode = who === 'A' ? (process.env.MODE_A || 'exact') : (process.env.MODE_B || 'short')
  const p = mode === 'tiny' ? await pick(text.replace(/Shot (\d+) · \d+ yds/, 'Shot $1 · 2 yds'), { mode: 'under' }) : await pick(text, { mode })
  log(`  [${who}] pick ${mode} "${p.label}" target ${p.target} -> ${p.names.join(', ')} (=${p.sum})`)
  const inputs = page.locator(inputSel); let n = 0
  for (const name of p.names.slice(0, count)) {
    await inputs.nth(n).fill(''); await inputs.nth(n).pressSequentially(name.slice(0, 12), { delay: 15 })
    await page.waitForTimeout(500)
    const list = inputs.nth(n).locator('xpath=../..').locator('div[style*="position: absolute"] > div')
    const exact = list.filter({ hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') })
    const sug = (await exact.count()) ? exact.first() : list.first()
    if (await sug.count()) { await sug.dispatchEvent('mousedown'); await page.waitForTimeout(200); n++ }
  }
  if (!n) { // fallback: first suggestion for a common surname
    await inputs.nth(0).pressSequentially('Rooney', { delay: 15 }); await page.waitForTimeout(500)
    const sug = inputs.nth(0).locator('xpath=../..').locator('div[style*="position: absolute"] > div').first()
    if (await sug.count()) await sug.dispatchEvent('mousedown')
  }
}
async function state(page) {
  return page.evaluate(() => {
    const t = document.body.innerText
    const btn = [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled).map(b => b.innerText.trim())
    return { t, btn }
  })
}
const playedAlong = process.env.NOPLAYALONG ? { A: 9, B: 9 } : { A: 0, B: 0 }
async function act(who) {
  const page = P[who]; const { t, btn } = await state(page)
  const cont = btn.find(b => /^(Next Shot|Finish Hole|Retake Shot|Take Drop|Face the Bunker|Play from the bunker|Next Hole|View Result|Continue|Got it|Let's play|Start)/i.test(b))
  if (/Sand Trap/i.test(t) && !cont) {
    const opt = page.locator('div[style*="grid-template-columns: 1fr 1fr"] button').first()
    if (await opt.count()) { await opt.click(); return 'bunker-answer' }
  }
  if (cont) { await page.getByRole('button', { name: cont }).first().click(); return 'click:' + cont.slice(0, 30) }
  if (btn.some(b => /Take Shot/.test(b)) || (/Pick up to 3 players/i.test(t) && !/Play along/i.test(t))) {
    if (/Pick up to 3 players/i.test(t)) {
      await fillPicks(page, 'input[placeholder^="Player"]', 3, who)
      const take = page.getByRole('button', { name: /Take Shot/ })
      if (await take.isEnabled()) { await take.click(); return 'take-shot' }
    }
  }
  if (/Play along/i.test(t) && playedAlong[who] < 2) {
    playedAlong[who]++
    await fillPicks(page, 'input[placeholder^="Player"]', 1, who)
    const tr = page.getByRole('button', { name: 'Try this shot' })
    if (await tr.isEnabled()) { await tr.click(); return 'play-along' }
  }
  return null
}
function hud(t) {
  const m = t.match(/Agent Test A[\s\S]{0,80}?Agent Test B[\s\S]{0,40}|Agent Test B[\s\S]{0,80}?Agent Test A[\s\S]{0,40}/)
  return (m ? m[0] : '').replace(/\s+/g, ' ')
}
async function standings(page) {
  return page.evaluate(() => {
    const q = id => document.querySelector(`[data-testid="${id}"]`)?.innerText.replace(/\s+/g, ' ').trim() ?? null
    // main has no test ids: fall back to the two "Sh N · X yds" lines in the HUD (left = me, right = opp)
    const sh = document.body.innerText.match(/Sh \d+ · (?:\d+ yds|—)/g) || []
    return { pickedCard: [...document.querySelectorAll('div')].find(d => /^Picked up/.test(d.innerText) && d.innerText.length < 120)?.innerText.replace(/\s+/g, ' ') ?? null, me: q('h2h-hud-me') ?? sh[0] ?? null, opp: q('h2h-hud-opp') ?? sh[1] ?? null, holed: q('h2h-holed-header'), totals: q('h2h-hole-totals'), note: q('h2h-hole-note'), banner: q('h2h-turn-banner'), card: [...document.querySelectorAll('div')].find(d => /Hole (Won|Lost)|Halved/.test(d.innerText) && /Next Hole|View Result/.test(d.innerText) && d.innerText.length < 200)?.innerText.replace(/\s+/g, ' ') ?? null }
  })
}
const stats = { ticks: 0, agree: 0, disagree: 0, runs: 0, maxRun: 0, holedSeen: 0, totalsSeen: 0, cur: 0, sHoleN: 0 }
async function playUntilResult(tagR) {
  let last = '', idle = 0
  for (let tick = 0; tick < +MAXT; tick++) {
    const ra = await act('A').catch(e => 'errA:' + e.message.slice(0, 80))
    const rb = await act('B').catch(e => 'errB:' + e.message.slice(0, 80))
    // Timing probe: after a shot, how long until the shooter's own line and the other phone's opp line change
    for (const [w, r] of [['A', ra], ['B', rb]]) {
      if (r !== 'take-shot') continue
      const o = w === 'A' ? 'B' : 'A'
      const s0 = await standings(P[w]), o0 = await standings(P[o]); const t0 = Date.now(); let tMe = null, tOpp = null
      while (Date.now() - t0 < 7000 && (tMe === null || tOpp === null)) {
        await P.A.waitForTimeout(200)
        const [sw, so] = await Promise.all([standings(P[w]), standings(P[o])])
        if (tMe === null && sw.me !== s0.me) tMe = Date.now() - t0
        if (tOpp === null && so.opp !== o0.opp) tOpp = Date.now() - t0
      }
      const [sw, so] = await Promise.all([standings(P[w]), standings(P[o])])
      stats.probes = (stats.probes || 0) + 1
      const same = sw.me === so.opp
      if (same) stats.probeSame = (stats.probeSame || 0) + 1
      log(`  PROBE ${w} shot: own line +${tMe}ms, ${o}'s opp line +${tOpp}ms, then ${same ? 'SAME' : 'DIFF'} own="${sw.me}" ${o}-sees="${so.opp}"`)
    }
    await P.A.waitForTimeout(1800)
    const [sa, sb] = await Promise.all([state(P.A), state(P.B)])
    const [ga, gb] = await Promise.all([standings(P.A), standings(P.B)])
    if (ga.me && gb.me) {
      stats.ticks++
      const ok = ga.me === gb.opp && gb.me === ga.opp
      if (ok) { stats.agree++; stats.cur = 0 } else { stats.disagree++; stats.cur++; stats.maxRun = Math.max(stats.maxRun, stats.cur) }
      log(`  STAND ${ok ? 'agree' : 'DIFF '} A[me="${ga.me}" opp="${ga.opp}"] B[me="${gb.me}" opp="${gb.opp}"]`)
    }
    for (const [w, g] of [['A', ga], ['B', gb]]) {
      if (g.holed) { stats.holedSeen++; log(`  ${w} holed header: ${g.holed}`) }
      if (g.totals) { stats.totalsSeen++; log(`  ${w} totals: ${g.totals}`) }
      if (g.card) log(`  ${w} CARD: ${g.card}`)
      if (g.pickedCard) log(`  ${w} PICKCARD: ${g.pickedCard}`)
      if (/last (chance|shot)/i.test(g.banner || '')) log(`  ${w} BANNER: ${g.banner}`)
      if (/Picked up/i.test((g.me || '') + (g.opp || ''))) log(`  ${w} PICKEDUP me="${g.me}" opp="${g.opp}"`)
    }
    const bothTurn = /YOUR SHOT/i.test(ga.banner || '') && /YOUR SHOT/i.test(gb.banner || '') && !ga.card && !gb.card && !/^Sh 1 |0 shots/.test(ga.me || '') && !/^Sh 1 |0 shots/.test(gb.me || '')
    if (bothTurn) { both.n++; both.cur++; both.max = Math.max(both.max, both.cur); log(`  BOTHTURN A[me="${ga.me}" opp="${ga.opp}"] B[me="${gb.me}" opp="${gb.opp}"]`) } else both.cur = 0
    if (ga.card || gb.card || /last (chance|shot)/i.test((ga.banner || '') + (gb.banner || ''))) await pair(`${tagR}-t${tick}-concede`)
    // Hole area rect (outer box of each visible hole image) on both phones
    for (const [w, pg] of [['A', P.A], ['B', P.B]]) {
      const rects = await pg.evaluate(() => [...document.querySelectorAll('img[src*="/holes/"]')].filter(i => i.offsetParent).map(i => { const r = i.parentElement.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}` }).join(' '))
      if (rects) log(`  HOLEBOX ${w} ${ga.holed || gb.holed ? 'holed' : 'play'} ${rects}`)
    }
    const key = hud(sa.t) + '||' + hud(sb.t)
    if (ra || rb || key !== last) {
      log(`${tagR} tick ${tick} A:${ra} B:${rb}`); log('  A hud:', hud(sa.t)); log('  B hud:', hud(sb.t))
      const label = (ra || rb || 'change').replace(/[^a-z0-9]+/gi, '-').slice(0, 30)
      await pair(`${tagR}-t${tick}-${label}`); idle = 0
    } else idle++
    last = key
    if (/Match Result/i.test(sa.t) && /Match Result/i.test(sb.t)) { log('both at results'); await pair(tagR + '-results'); log('A results text:', sa.t.slice(0, 700).replace(/\s+/g, ' ')); log('B results text:', sb.t.slice(0, 700).replace(/\s+/g, ' ')); return true }
    if (idle > 15) { log('stuck: no progress for 15 ticks'); await pair(tagR + '-stuck'); log('A text:', sa.t.slice(0, 600).replace(/\s+/g, ' ')); log('B text:', sb.t.slice(0, 600).replace(/\s+/g, ' ')); return false }
  }
  log('hit MAXT'); return false
}
try {
  // Host creates
  await P.A.goto(BASE + '/football-golf'); await P.A.waitForTimeout(2500)
  await P.A.getByText('vs Friend').click()
  await P.A.getByRole('button', { name: /^1v1/ }).click()
  await P.A.locator('select').first().selectOption(COURSE)
  await P.A.getByRole('button', { name: HOLES, exact: true }).click()
  await P.A.getByPlaceholder('Enter your name').fill('Agent Test A')
  await P.A.getByRole('button', { name: /Create game/ }).waitFor({ timeout: 40000 })
  await P.B.goto(BASE + '/football-golf'); await P.B.waitForTimeout(1500)
  await pair('setup')
  await P.A.getByRole('button', { name: /Create game/ }).click()
  await P.A.waitForTimeout(2500)
  const at = await P.A.evaluate(() => document.body.innerText)
  const code = (at.match(/Room code:\s*([A-Z0-9]{6})/) || at.match(/\b([A-HJ-NP-Z2-9]{6})\b/))[1]
  log('room code', code); log('A buttons:', (await buttons(P.A)).join(' | '))
  // Guest: wrong code then short code then real code via typing
  await P.B.getByText('vs Friend').click(); await P.B.waitForTimeout(500)
  await P.B.getByRole('button', { name: 'Join a game' }).click(); await P.B.waitForTimeout(500)
  log('B join buttons:', (await buttons(P.B)).join(' | '))
  await P.B.getByPlaceholder('Your name').fill('Agent Test B')
  await P.B.getByPlaceholder('ROOM CODE').fill('ZZZZ9Z')
  await P.B.getByRole('button', { name: /^Join/ }).last().click(); await P.B.waitForTimeout(1500)
  await pair('wrong-code')
  await P.B.getByPlaceholder('ROOM CODE').fill('ABC')
  await P.B.getByRole('button', { name: /^Join/ }).last().click(); await P.B.waitForTimeout(800)
  await pair('short-code')
  // Join via link
  await P.B.goto(`${BASE}/football-golf?room=${code}`); await P.B.waitForTimeout(2500)
  await pair('join-by-link')
  const nameBox = P.B.getByPlaceholder('Your name'); if (!(await nameBox.inputValue())) await nameBox.fill('Agent Test B')
  await P.B.getByRole('button', { name: /^Join/ }).last().click(); await P.B.waitForTimeout(3500)
  await pair('lobby')
  // Third player tries to join (room full)
  const C = await makePlayer(browser, { id: 'agent-test-third-0003', vp })
  await C.page.goto(`${BASE}/football-golf?room=${code}`); await C.page.waitForTimeout(2500)
  await C.page.getByPlaceholder('Your name').fill('Agent Test C')
  await C.page.getByRole('button', { name: /^Join/ }).last().click(); await C.page.waitForTimeout(2000)
  await C.page.screenshot({ path: `${OUT}/${tag}-room-full-third-player.png` }); await C.ctx.close()
  await P.A.getByRole('button', { name: /Start Game/ }).click(); await P.A.waitForTimeout(4000)
  await pair('game-start')

  const ROUNDS = +(process.env.ROUNDS || 1)
  const summary = []
  for (let r = 1; r <= ROUNDS; r++) {
    if (r > 1) {
      const pa = P.A.getByRole('button', { name: /Play Again/ }).first()
      if (!(await pa.count())) { log('no Play Again button, host buttons:', (await buttons(P.A)).join(' | ')); summary.push(`round${r}: NO PLAY AGAIN`); break }
      inRound2 = true; log('click Play Again'); await pa.click(); await P.A.waitForTimeout(4000); await pair(`round${r}-start`)
    }
    const ok = await playUntilResult('round' + r)
    const [sa, sb] = await Promise.all([state(P.A), state(P.B)])
    const res = t => (t.match(/Agent Test [AB] wins \d+ up|Match halved/) || ['?'])[0]
    const marks = t => (t.match(/Match Result[\s\S]*/) || [''])[0].match(/\b[WLH]\b/g)?.join('') || ''
    const line = `round${r}: ok=${ok} A="${res(sa.t)}" B="${res(sb.t)}" Amarks=${marks(sa.t)} Bmarks=${marks(sb.t)} ${res(sa.t) === res(sb.t) ? 'MATCH' : 'MISMATCH'}`
    log(line); summary.push(line)
    if (!ok) break
  }
  log('SUMMARY'); summary.forEach(l => log(l))
  log('STANDINGS', JSON.stringify(stats))
  log('BOTHTURN', JSON.stringify(both))
} catch (e) { log('ERROR', e.stack); await pair('error').catch(() => {}) }
await A.ctx.close(); await B.ctx.close(); await browser.close()
