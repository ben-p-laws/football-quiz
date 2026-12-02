// Extra checks for 010: Pebble 18 -> Wii drops to 9, 18 disabled and untappable; solo Holes row for comparison.
import { chromium, makePlayer } from './common.mjs'
const BASE = process.env.BASE || 'http://localhost:3102'
const [,, OUT, W='390', H='844'] = process.argv
const browser = await chromium.launch()
const A = await makePlayer(browser, { id: 'agent-test-host-0002', vp: { width:+W, height:+H } })
const p = A.page
await p.route(/\/api\/golf-room/, r => r.request().method()==='POST' ? r.fulfill({status:500,body:'{}'}) : r.continue())
const sel = async () => p.evaluate(() => { const row=[...document.querySelectorAll('button')].filter(b=>/^(3|6|9|18)$/.test(b.innerText.trim())); return row.map(b=>({t:b.innerText.trim(),dis:b.disabled,bg:getComputedStyle(b).backgroundColor,h:Math.round(b.getBoundingClientRect().height),w:Math.round(b.getBoundingClientRect().width)})) })
await p.goto(BASE+'/football-golf'); await p.waitForTimeout(2500)
await p.getByText('vs Friend').first().click(); await p.waitForTimeout(800)
await p.locator('select').first().selectOption('pebble-beach')
await p.getByRole('button',{name:/^18$/}).click(); await p.waitForTimeout(300)
console.log('pebble after 18', JSON.stringify(await sel()))
await p.locator('select').first().selectOption('wii-golf'); await p.waitForTimeout(300)
console.log('wii', JSON.stringify(await sel()))
await p.getByRole('button',{name:/^18$/}).click({force:true}).catch(e=>console.log('click18 err',e.message.slice(0,60))); await p.waitForTimeout(300)
console.log('wii after tap 18', JSON.stringify(await sel()))
await p.screenshot({ path: `${OUT}/extra-${W}-wii-from-18.png`, fullPage: true })
await p.getByText(/Back/).first().click(); await p.waitForTimeout(800)
await p.getByText(/^Solo/i).first().click().catch(()=>{}); await p.waitForTimeout(800)
console.log('solo', JSON.stringify(await sel()))
await p.screenshot({ path: `${OUT}/extra-${W}-solo.png`, fullPage: true })
await browser.close()
