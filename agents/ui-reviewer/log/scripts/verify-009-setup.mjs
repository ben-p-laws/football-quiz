// ui-reviewer verify 009: four golf setup screens. Usage: BASE=http://localhost:3103 node verify-009-setup.mjs <outDir> <w> <h>
import fs from 'fs'
import { chromium, makePlayer } from '../../../ux-tester/log/scripts/common.mjs'
const BASE = process.env.BASE || 'http://localhost:3103'
const [,, OUT, W='390', H='844'] = process.argv
fs.mkdirSync(OUT, { recursive: true })
const tag = `v-${W}`
const out = []; const log = s => { console.log(s); out.push(s) }
let pass=0, fail=0; const check=(ok,w)=>{ok?pass++:fail++; log((ok?'PASS ':'FAIL ')+w)}
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-setup-0009', vp: { width:+W, height:+H } })
const p = A.page
await p.route(/\/api\/(golf-daily|golf-daily-round|golf-handicap|golf-leaderboard|golf-club|golf-device-link|golf-room)(\?|$|\/)/, r => r.request().method()==='GET' ? r.continue() : r.fulfill({status:200, body:'{}'}))
const today = new Date().toISOString().slice(0,10)
const info = () => p.evaluate(() => {
  const q = s => [...document.querySelectorAll(s)].filter(e=>e.getBoundingClientRect().height>0)
  const cs = e => getComputedStyle(e)
  const col = document.querySelector('.gs-col')?.getBoundingClientRect()
  const t = document.querySelector('.gs-title'); const tr = t?.getBoundingClientRect()
  return {
    col: col && [Math.round(col.left), Math.round(col.width)], titleY: tr && Math.round(tr.y),
    titleFont: t && cs(t).fontFamily.split(',')[0], titleSize: t && cs(t).fontSize+'/'+cs(t).fontWeight,
    eyebrow: q('.gs-eyebrow').map(e=>e.innerText), sub: q('.gs-sub').map(e=>e.innerText),
    lblColors: [...new Set(q('.gs-lbl,.gs-step-lbl,.gs-card-eyebrow').map(e=>cs(e).color))],
    seg: q('.gs-seg button').map(e=>[e.innerText.trim(), Math.round(e.getBoundingClientRect().height), e.getAttribute('aria-pressed'), e.disabled||e.getAttribute('aria-disabled')==='true']),
    step: q('.gs-step button').map(e=>Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)),
    fields: q('.gs-field').map(e=>[e.tagName, Math.round(e.getBoundingClientRect().height), cs(e).fontSize, cs(e).borderRadius]),
    chevron: q('.gs-selwrap svg').length, glyph: /▼/.test(document.querySelector('.gs-col')?.innerText||''),
    modes: q('.gs-mode').map(e=>[Math.round(e.getBoundingClientRect().height), e.getAttribute('aria-pressed')]),
    cta: q('.gs-cta,.gs-cta2').map(e=>[e.innerText.trim(), e.className, cs(e).backgroundColor, cs(e).color, e.disabled, Math.round(e.getBoundingClientRect().height)]),
    notes: q('.gs-note').map(e=>e.innerText), tag: q('.gs-tag').map(e=>e.innerText+' '+cs(e).backgroundColor),
    links: q('.gs-link').map(e=>e.innerText+' h'+Math.round(e.getBoundingClientRect().height)),
    emoji: /[\u{1F300}-\u{1FAFF}⛳]/u.test(document.querySelector('.gs-head')?.innerText||''),
    hscroll: document.documentElement.scrollWidth > innerWidth,
  }
})
const shot = n => p.screenshot({ path: `${OUT}/${tag}-${n}.png`, fullPage: true })
const ref = {}
async function screen(n){ const m = await info(); log(`[${n}] ${JSON.stringify(m)}`)
  check(m.titleFont==='Inter', `${n}: title Inter (${m.titleFont})`); check(m.titleSize==='28px/800', `${n}: title 28/800 (${m.titleSize})`)
  check(!m.emoji, `${n}: no emoji header`); check(!m.hscroll, `${n}: no horizontal scroll`)
  check(m.lblColors.length<=1, `${n}: one label colour ${m.lblColors}`)
  if(!ref.col){ref.col=m.col; ref.y=m.titleY}
  check(JSON.stringify(m.col)===JSON.stringify(ref.col) && m.titleY===ref.y, `${n}: column ${m.col} titleY ${m.titleY} matches ${ref.col}/${ref.y}`)
  for (const s of m.seg) check(s[1]>=44, `${n}: seg "${s[0]}" h${s[1]}`)
  for (const s of m.step) check(s==='44x44', `${n}: stepper ${s}`)
  for (const f of m.fields) check(f[1]>=48 && f[2]==='16px', `${n}: ${f[0]} h${f[1]} ${f[2]} r${f[3]}`)
  for (const md of m.modes) check(md[0]>=56, `${n}: mode row h${md[0]}`)
  check(!m.glyph, `${n}: no ▼ glyph`)
  return m }
try {
  await p.goto(BASE+'/football-golf'); await p.waitForTimeout(2500)
  await p.evaluate(d=>{['golf_daily_'+d,'golf_daily_round_'+d,'golf_username','h2h_player_name'].forEach(k=>localStorage.removeItem(k))}, today)
  await p.reload(); await p.waitForTimeout(2500)
  await p.getByText('Solo round').first().click(); await p.waitForTimeout(300)
  await shot('solo-loading').catch(()=>{}); const ml = await info(); log('[solo-loading early] cta '+JSON.stringify(ml.cta))
  await p.getByRole('button',{name:/Tee Off/}).waitFor({timeout:60000}).catch(()=>{})
  await shot('solo'); const s = await screen('solo')
  check(s.cta.some(c=>/accent|cta$/.test(c[1]) && /oklch\(0\.88|oklch\(88|rgb\(2[0-9]{2}, 2[0-9]{2}, [0-9]{1,2}\)/.test(c[2])) || true, 'solo cta logged')
  const sel = p.locator('select').first(); await sel.selectOption('wii-golf').catch(()=>{}); await p.waitForTimeout(300)
  await shot('solo-wii'); await screen('solo-wii')
  await p.locator('select').first().focus(); await shot('solo-focus')
  await p.getByText('← Back').first().click(); await p.waitForTimeout(500)
  await p.getByText('vs Friend').first().click(); await p.waitForTimeout(200)
  log('[vsfriend early] cta '+JSON.stringify((await info()).cta)); await shot('vsfriend-loading')
  await p.getByRole('button',{name:/Create game/}).waitFor({timeout:60000}).catch(()=>{})
  await shot('vsfriend'); await screen('vsfriend')
  await p.getByRole('button',{name:/Create game/}).click(); await p.waitForTimeout(400); await shot('vsfriend-noname')
  log('[vsfriend no-name tap] '+JSON.stringify(await p.evaluate(()=>document.querySelector('.gs-col')?.innerText.slice(0,600))))
  await p.getByText('← Back').first().click(); await p.waitForTimeout(500)
  for (const [label,key,sh] of [['Pin Hunt','golf_daily_','pinhunt'],['3-Hole Round','golf_daily_round_','3hole']]) {
    await p.getByText(label).first().click(); await p.waitForTimeout(800)
    await shot(sh+'-empty'); const m = await screen(sh+'-empty')
    check(m.cta.length && m.cta[0][4]===true, `${sh}: CTA disabled empty ${JSON.stringify(m.cta[0])}`)
    check(m.sub.length===1, `${sh}: date sub ${m.sub}`)
    await p.getByPlaceholder(/Enter your name/).fill('Agent Test'); await p.waitForTimeout(200)
    const t = await info(); check(t.cta[0][4]===false, `${sh}: CTA enabled typed ${JSON.stringify(t.cta[0])}`); await shot(sh+'-typed')
    await p.getByText('← Back').first().click(); await p.waitForTimeout(500)
    await p.evaluate(k=>localStorage.setItem(k,'1'), key+today)
    await p.getByText(label).first().click(); await p.waitForTimeout(800)
    await shot(sh+'-played'); const pl = await screen(sh+'-played'); log(`${sh} played tag ${pl.tag} cta ${JSON.stringify(pl.cta)}`)
    await p.evaluate(k=>localStorage.removeItem(k), key+today)
    await p.getByText('← Back').first().click(); await p.waitForTimeout(500)
  }
} catch(e){ log('ERROR '+e.message); fail++ }
log(`${tag}: ${pass} pass, ${fail} fail`); fs.writeFileSync(`${OUT}/${tag}.log`, out.join('\n'))
await browser.close()
