// ui-reviewer 008 player picker check. Usage: BASE=http://localhost:3101 node golf-picker.mjs <outDir> mobile|desktop [tag] [videoDir]
// Solo round, Augusta hole 1. Screenshots play-empty, ac-open, ac-nomatch, play-picks (+ ac-loading with SLOW=1).
// Logs pick-row heights, suggestion row heights, any red in the picker, empty state, keyboard pick, left panel and hole box rects.
import { chromium } from 'playwright';
const [out, vn, tag='', videoDir] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://localhost:3101';
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1,
  ...(videoDir ? { recordVideo: { dir: videoDir, size: vp } } : {}) });
await ctx.addInitScript(() => { localStorage.setItem('golf_rules_seen','1') });
await ctx.route(/\/api\//, async r => {
  if (r.request().method()!=='GET') return r.fulfill({ status:200, contentType:'application/json', body:'{}' });
  if (process.env.SLOW && /names=1/.test(r.request().url())) await new Promise(res=>setTimeout(res, +process.env.SLOW));
  return r.continue();
});
const page = await ctx.newPage();
const shot = async n => { await page.screenshot({ path: `${out}/${n}-${vn}${tag}.png` }); console.log('shot', n); };
await page.goto(`${BASE}/football-golf`, { waitUntil:'load' });
await page.getByText('Solo round').first().click({ timeout: 120000 });
await page.getByRole('button', { name: 'Real course' }).click();
await page.locator('select').selectOption('augusta');
await page.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 60000 });
const inp = i => page.locator(`input[placeholder^="Player ${i}"]`);
await inp(1).waitFor({ timeout: 60000 });
const OPT = '[data-testid=golf-pick-opt], [style*="z-index: 50"] > div';
const geo = () => page.evaluate(() => {
  const r = e => { if(!e) return null; const b = e.getBoundingClientRect(); return [b.x,b.y,b.width,b.height].map(v=>+v.toFixed(1)) };
  const img = document.querySelector('img[src*="/holes/"]');
  const inp = [...document.querySelectorAll('input[placeholder^="Player "]')];
  // left panel: nearest ancestor of the inputs with flex 13
  let lp = inp[0]; while (lp && getComputedStyle(lp).flexGrow !== '13') lp = lp.parentElement;
  return { holeBox: r(img?.parentElement), leftPanel: r(lp), rows: inp.map(i => +i.getBoundingClientRect().height.toFixed(1)) };
});
if (process.env.SLOW) {
  await inp(1).focus(); await page.waitForTimeout(400); await shot('ac-loading');
  console.log('LOADING', JSON.stringify(await page.evaluate(() => ({ skel: document.querySelectorAll('.fg-pick-skel').length, text: /Loading players/.test(document.body.innerText) }))));
  await inp(1).blur();
}
await page.waitForFunction(() => !/Loading players/.test(document.body.innerText) && !document.querySelector('.fg-pick-skel'), null, { timeout: 60000 }).catch(()=>{});
await page.waitForTimeout(1200);
await shot('play-empty');
console.log('GEO empty', JSON.stringify(await geo()));
console.log('ROW3 inactive', JSON.stringify(await inp(3).evaluate(e => ({ aria: e.getAttribute('aria-disabled'), border: getComputedStyle(e).borderStyle, bg: getComputedStyle(e).backgroundColor }))));
const take = page.getByRole('button', { name: /Take Shot/ });
console.log('TAKE disabled', JSON.stringify(await take.evaluate(e => ({ text: e.textContent, bg: getComputedStyle(e).backgroundColor, color: getComputedStyle(e).color, border: getComputedStyle(e).borderTopWidth, h: e.getBoundingClientRect().height }))));

// open list for "Sa", hover the second row
const opts = page.locator(OPT);
for (let t=0; t<20; t++) { await inp(1).fill(''); await inp(1).click(); await inp(1).pressSequentially('Sa', { delay: 60 }); if (await opts.first().waitFor({ timeout: 3000 }).then(()=>true).catch(()=>false)) break; }
await page.waitForTimeout(500);
if (vn==='desktop') await opts.nth(1).hover(); else { await opts.nth(1).dispatchEvent('mouseenter'); }
await page.waitForTimeout(300);
await shot('ac-open');
const list = await page.evaluate(sel => {
  const o = [...document.querySelectorAll(sel)];
  const red = [...document.querySelectorAll('input, [role=listbox] *, [style*="z-index: 50"] *')].some(e => /220, 38, 38|rgb\(239, 68, 68|#dc2626/.test(getComputedStyle(e).backgroundColor + getComputedStyle(e).color));
  return { count: o.length, heights: o.map(e => +e.getBoundingClientRect().height.toFixed(1)), bold: o.slice(0,3).map(e => e.querySelector('b')?.textContent || null),
    selected: o.findIndex(e => e.getAttribute('aria-selected')==='true'), red,
    combobox: document.querySelector('input[role=combobox]')?.getAttribute('aria-activedescendant') || null };
}, OPT);
console.log('LIST', JSON.stringify(list));
if (list.combobox===null) { console.log('KEYBOARD/ESCAPE skipped: no combobox (main)'); await opts.first().dispatchEvent('mousedown'); await page.waitForTimeout(300); } else {
// keyboard: ArrowDown x2, ArrowUp, Enter picks row index 1
await inp(1).focus();
await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp');
const want = await opts.nth(1).textContent().catch(()=>null);
await page.keyboard.press('Enter'); await page.waitForTimeout(400);
console.log('KEYBOARD', JSON.stringify({ want, got: await inp(1).inputValue() }));
// Escape closes
await inp(2).click(); await inp(2).pressSequentially('Ma', { delay: 60 }); await page.waitForTimeout(600);
const before = await opts.count(); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
console.log('ESCAPE', JSON.stringify({ before, after: await opts.count() }));
}
// no match
await inp(2).fill(''); await inp(2).pressSequentially('Zzqx', { delay: 60 }); await page.waitForTimeout(800);
await shot('ac-nomatch');
console.log('NOMATCH', JSON.stringify(await page.evaluate(() => { const e = document.querySelector('[data-testid=golf-pick-empty]'); return e ? { text: e.textContent, h: e.getBoundingClientRect().height } : null })));
// picks: fill 2 and 3
const pickFirst = async (i, q) => { await inp(i).fill(''); await inp(i).click(); await inp(i).pressSequentially(q, { delay: 60 }); await page.waitForTimeout(700); await opts.first().dispatchEvent('mousedown'); await page.waitForTimeout(300); };
await pickFirst(2, 'Ha'); await pickFirst(3, 'Ke');
await page.mouse.click(5, vp.height-5).catch(()=>{}); await page.waitForTimeout(300);
await shot('play-picks');
console.log('GEO picks', JSON.stringify(await geo()));
console.log('TAKE enabled', JSON.stringify(await take.evaluate(e => ({ text: e.textContent, bg: getComputedStyle(e).backgroundColor, color: getComputedStyle(e).color, h: e.getBoundingClientRect().height }))));
console.log('CLEAR', JSON.stringify(await page.evaluate(() => { const b = document.querySelector('[aria-label="Clear player 1"]'); if(!b) return null; const r = b.getBoundingClientRect(); return [r.width, r.height] })));
await page.waitForTimeout(800);
await ctx.close(); await browser.close();
