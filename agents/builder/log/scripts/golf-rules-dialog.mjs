// ui-reviewer 011 golf rules dialog check. Usage: BASE=http://localhost:3101 node golf-rules-dialog.mjs <outDir> mobile|desktop [tag] [videoDir]
// Fresh player: solo round, Tee Off, rules auto open. Checks layout, emoji, focus, Escape, scrim (not seen), close button, Got it (seen), ? reopen + focus return, hole box.
import { chromium } from 'playwright';
const [out, vn, tag='', vid] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://localhost:3101';
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1, ...(vid?{recordVideo:{dir:vid,size:vp}}:{}) });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, contentType:'application/json', body:'{}' }));
const page = await ctx.newPage();
const log = (k,v) => console.log(k, JSON.stringify(v));
const shot = async n => { await page.screenshot({ path: `${out}/${n}-${vn}${tag}.png` }); console.log('shot', n); };
const dlg = page.locator('[data-testid=golf-rules]');
const seen = () => page.evaluate(() => localStorage.getItem('golf_rules_seen'));
const holeBox = () => page.evaluate(() => { const i = document.querySelector('img[src*="/holes/"]'); const b = i?.parentElement?.getBoundingClientRect(); return b && [b.x,b.y,b.width,b.height].map(v=>+v.toFixed(1)); });
async function start() {
  await page.goto(`${BASE}/football-golf`, { waitUntil:'load' });
  await page.getByText('Solo round').first().click({ timeout: 120000 });
  await page.getByRole('button', { name: 'Real course' }).click();
  await page.locator('select').selectOption('augusta');
  await page.getByRole('button', { name: /Tee Off/ }).click({ timeout: 60000 });
  await dlg.waitFor({ timeout: 60000 }).catch(()=>{});
  await page.waitForTimeout(700);
}
await start();
log('open on first visit', await dlg.isVisible());
await shot('rules');
log('layout', await page.evaluate(() => {
  const s = document.querySelector('[data-testid=golf-rules]'); const box = s.querySelector('[role=dialog]') || s.firstElementChild;
  const b = box.getBoundingClientRect(); const ok = [...box.querySelectorAll('button')].find(x=>/Got it/.test(x.textContent));
  const ob = ok.getBoundingClientRect();
  const emoji = /\p{Extended_Pictographic}/u.test(box.innerText);
  const x = s.querySelector('[data-testid=golf-rules-close]')?.getBoundingClientRect();
  return { box: [b.x,b.y,b.width,b.height].map(Math.round), okFromBottom: Math.round(innerHeight-ob.bottom), okH: Math.round(ob.height), emoji,
    role: box.getAttribute('role'), modal: box.getAttribute('aria-modal'), labelledby: box.getAttribute('aria-labelledby'),
    focus: document.activeElement?.textContent?.trim(), closeHit: x && [Math.round(x.width), Math.round(x.height)], svgIcons: box.querySelectorAll('svg').length };
}));
// Tab trap
for (let i=0;i<3;i++) await page.keyboard.press('Tab');
log('focus after 3 tabs inside dialog', await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')));
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
log('escape closes', !(await dlg.isVisible())); log('seen after escape', await seen());
log('holeBox after close', await holeBox());
// scrim tap -> not seen, next start shows again
await start();
log('reopens after escape+restart', await dlg.isVisible());
await page.mouse.click(vp.width/2, 20); await page.waitForTimeout(400);
log('scrim closes', !(await dlg.isVisible())); log('seen after scrim', await seen());
await start();
log('reopens after scrim+restart', await dlg.isVisible());
await page.locator('[data-testid=golf-rules-close]').click(); await page.waitForTimeout(400);
log('close btn closes', !(await dlg.isVisible())); log('seen after close btn', await seen());
// ? reopen + focus return
const q = page.locator('[data-testid=golf-rules-btn]').or(page.getByRole('button', { name: '?', exact: true })).first();
await q.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
log('? reopens', await dlg.isVisible());
await page.locator('[data-testid=golf-rules-ok]').click(); await page.waitForTimeout(400);
log('got it closes', !(await dlg.isVisible())); log('seen after got it', await seen());
log('focus returned to ?', await page.evaluate(() => document.activeElement?.textContent?.trim()));
await start();
log('no auto open after got it', !(await dlg.isVisible()));
log('holeBox', await holeBox());
await shot('play');
await ctx.close(); await browser.close();
