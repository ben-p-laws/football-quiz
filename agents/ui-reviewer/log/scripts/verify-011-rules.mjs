// ui-reviewer 011 verify. Usage: BASE=http://localhost:3103 node verify-011-rules.mjs <outDir> mobile|desktop
// Fresh player (golf_rules_seen unset across reloads in one context). Checks layout, tokens, emoji, contrast, focus, close routes + reload, hole box.
import { chromium } from 'playwright';
const [out, vn] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://localhost:3103';
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
await ctx.route(/\/api\/(golf-daily|golf-daily-round|golf-handicap|golf-leaderboard|golf-club|golf-device-link|bingo-leaderboard|roulette-leaderboard)(\?|$)/, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, body:'{}' }));
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, contentType:'application/json', body:'{}' }));
const page = await ctx.newPage();
const log = (k,v) => console.log(vn, k, JSON.stringify(v));
const dlg = page.locator('[data-testid=golf-rules]');
const seen = () => page.evaluate(() => localStorage.getItem('golf_rules_seen'));
const holeBox = () => page.evaluate(() => { const i = document.querySelector('img[src*="/holes/"]'); const b = i?.parentElement?.getBoundingClientRect(); return b && [b.x,b.y,b.width,b.height].map(v=>+v.toFixed(1)); });
async function start(reload) {
  if (reload) await page.reload({ waitUntil:'load' }); else await page.goto(`${BASE}/football-golf`, { waitUntil:'load' });
  await page.getByText('Solo round').first().click({ timeout: 120000 });
  await page.getByRole('button', { name: 'Real course' }).click();
  await page.locator('select').selectOption('augusta');
  await page.getByRole('button', { name: /Tee Off/ }).click({ timeout: 60000 });
  await dlg.waitFor({ timeout: 20000 }).catch(()=>{});
  await page.waitForTimeout(800);
}
await start(false);
log('auto open', await dlg.isVisible());
await page.screenshot({ path: `${out}/rules-${vn}.png` });
log('check', await page.evaluate(() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const c = cv.getContext('2d', { willReadFrequently: true });
  const rgb = (col, bgc) => { c.clearRect(0,0,1,1); c.fillStyle = bgc; c.fillRect(0,0,1,1); c.fillStyle = col; c.fillRect(0,0,1,1); return [...c.getImageData(0,0,1,1).data].slice(0,3); };
  const lum = ([r,g,b]) => { const f = v => { v/=255; return v<=0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4 }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b) };
  const box = document.querySelector('[role=dialog]'); const cs = getComputedStyle(box);
  const bgc = cs.backgroundColor;
  const cr = el => { const B = lum(rgb(bgc,'#000')); const L = lum(rgb(getComputedStyle(el).color, bgc)); return +((Math.max(L,B)+0.05)/(Math.min(L,B)+0.05)).toFixed(1) };
  const st = el => { const s = getComputedStyle(el); return { size:s.fontSize, weight:s.fontWeight, ls:s.letterSpacing, contrast: cr(el) } };
  const b = box.getBoundingClientRect(); const ok = document.querySelector('[data-testid=golf-rules-ok]'); const ob = ok.getBoundingClientRect();
  const x = document.querySelector('[data-testid=golf-rules-close]').getBoundingClientRect();
  const scrim = getComputedStyle(document.querySelector('[data-testid=golf-rules]')).backgroundColor;
  const tile = getComputedStyle(document.querySelector('.grd-tile'));
  return {
    box: [b.x,b.y,b.width,b.height].map(Math.round), radius: cs.borderRadius, padding: cs.padding, shadow: cs.boxShadow !== 'none', bg: bgc, scrim,
    okFromBottom: Math.round(innerHeight - ob.bottom), ok: { h: Math.round(ob.height), w: Math.round(ob.width), bg: getComputedStyle(ok).backgroundColor, size: getComputedStyle(ok).fontSize, weight: getComputedStyle(ok).fontWeight, text: ok.textContent },
    close: [Math.round(x.width), Math.round(x.height)], handle: getComputedStyle(document.querySelector('.grd-handle')).display,
    eyebrow: st(document.querySelector('.grd-eyebrow')), title: st(document.querySelector('.grd-title')), text: st(document.querySelector('.grd-text')), bold: st(document.querySelector('.grd-text b')),
    tile: { w: tile.width, r: tile.borderRadius }, rowGap: getComputedStyle(document.querySelector('.grd-rows')).rowGap,
    emoji: /\p{Extended_Pictographic}/u.test(box.innerText), svg: box.querySelectorAll('svg').length,
    role: box.getAttribute('role'), modal: box.getAttribute('aria-modal'), labelled: document.getElementById(box.getAttribute('aria-labelledby'))?.textContent,
    focus: document.activeElement?.getAttribute('data-testid'), font: cs.fontFamily.slice(0,40), overflowX: document.documentElement.scrollWidth > innerWidth,
  };
}));
for (let i=0;i<5;i++) await page.keyboard.press('Tab');
log('tab trapped', await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')));
await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab');
log('shift-tab trapped', await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')));
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
log('escape closes / seen', [!(await dlg.isVisible()), await seen()]);
await start(true);
log('after escape+reload shows', await dlg.isVisible());
await page.mouse.click(vp.width/2, 30); await page.waitForTimeout(400);
log('scrim closes / seen', [!(await dlg.isVisible()), await seen()]);
await start(true);
log('after scrim+reload shows', await dlg.isVisible());
await page.locator('[data-testid=golf-rules-close]').click(); await page.waitForTimeout(400);
log('x closes / seen', [!(await dlg.isVisible()), await seen()]);
const q = page.locator('[data-testid=golf-rules-btn]').or(page.getByRole('button', { name: '?', exact: true })).first();
log('? exists', await q.count());
await q.click(); await page.waitForTimeout(500);
log('? reopens, focus', [await dlg.isVisible(), await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))]);
await page.locator('[data-testid=golf-rules-ok]').click(); await page.waitForTimeout(400);
log('got it closes / seen', [!(await dlg.isVisible()), await seen()]);
log('focus back on', await page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.tagName));
await start(true);
log('after got it+reload shows (want false)', await dlg.isVisible());
log('holeBox', await holeBox());
await page.screenshot({ path: `${out}/play-${vn}.png` });
await browser.close();
