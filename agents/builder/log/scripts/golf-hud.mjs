// ui-reviewer 007 golf HUD check. Usage: BASE=http://localhost:3101 node golf-hud.mjs <outDir> mobile|desktop [tag]
// Solo round, Augusta hole 1: screenshots play-empty, picks, shot-result; logs label contrast, tabular-nums, rules hit area, hole box.
import { chromium } from 'playwright';
const [out, vn, tag=''] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://localhost:3101';
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1 });
await ctx.addInitScript(() => { localStorage.setItem('golf_rules_seen','1') });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, contentType:'application/json', body:'{}' }));
const page = await ctx.newPage();
const shot = async n => { await page.screenshot({ path: `${out}/${n}-${vn}${tag}.png` }); console.log('shot', n); };
await page.goto(`${BASE}/football-golf`, { waitUntil:'load' });
await page.getByText('Solo round').first().click({ timeout: 120000 });
await page.getByRole('button', { name: 'Real course' }).click();
await page.locator('select').selectOption(process.env.COURSE || 'augusta');
await page.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 60000 });
const inp = i => page.locator(`input[placeholder^="Player ${i}"]`);
await inp(1).waitFor({ timeout: 60000 });
await page.waitForFunction(() => !/Loading players/.test(document.body.innerText), null, { timeout: 30000 }).catch(()=>{});
await page.waitForTimeout(1500);
await shot('play-empty');
const r = await page.evaluate(() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const c = cv.getContext('2d', { willReadFrequently: true });
  const rgb = col => { c.clearRect(0,0,1,1); c.fillStyle = '#0a0f1e'; c.fillRect(0,0,1,1); c.fillStyle = col; c.fillRect(0,0,1,1); return [...c.getImageData(0,0,1,1).data].slice(0,3); };
  const lum = ([r,g,b]) => { const f = v => { v/=255; return v<=0.03928 ? v/12.92 : ((v+0.055)/1.055)**2.4 }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b) };
  const bg = lum([10,15,30]);
  const cr = el => { const L = lum(rgb(getComputedStyle(el).color)); return +((Math.max(L,bg)+0.05)/(Math.min(L,bg)+0.05)).toFixed(1) };
  const own = el => [...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
  const all = [...document.querySelectorAll('div,span,button')];
  const find = re => all.find(e => re.test(own(e)));
  const labels = {};
  for (const [k,re] of Object.entries({ holePar:/^Hole \d+ · Par \d$/, pick:/^Pick up to 3 players$/, overall:/^Overall$/, HOLE:/^HOLE$/, PAR:/^PAR$/, SCORE:/^SCORE$/ })) {
    const e = find(re); labels[k] = e ? { contrast: cr(e), size: getComputedStyle(e).fontSize, weight: getComputedStyle(e).fontWeight, ls: getComputedStyle(e).letterSpacing } : null;
  }
  const shotLine = find(/^Shot \d+ · \d+ yds$/) || [...document.querySelectorAll('span')].find(e=>/^Shot \d+ · \d+ yds$/.test(e.textContent.trim()));
  const overall = document.querySelector('[data-testid=golf-overall-score]') || find(/^(E|[+-]\d+)$/);
  const parCell = find(/^4$/);
  const tab = e => e ? getComputedStyle(e).fontVariantNumeric : null;
  const cur = document.querySelector('[data-current="1"] > div');
  const btn = document.querySelector('[data-testid=golf-rules-btn]') || [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='?');
  const br = btn.getBoundingClientRect();
  const circle = (btn.querySelector('span') || btn).getBoundingClientRect();
  const cx = circle.left + circle.width/2, cy = circle.top + circle.height/2;
  const hits = [[-21,0],[21,0],[0,-21],[0,21]].map(([dx,dy]) => btn.contains(document.elementFromPoint(cx+dx, cy+dy)));
  const img = document.querySelector('img[src*="/holes/"]'); const hb = img?.parentElement?.getBoundingClientRect();
  return { labels, shotLine: shotLine && { text: shotLine.textContent, tabular: tab(shotLine), weight: getComputedStyle(shotLine).fontWeight, contrast: cr(shotLine) },
    overall: overall && { text: overall.textContent, tabular: tab(overall), weight: getComputedStyle(overall).fontWeight, contrast: cr(overall) },
    parCell: parCell && { tabular: tab(parCell), contrast: cr(parCell) },
    currentCell: cur && { bg: getComputedStyle(cur).backgroundColor, borderTop: getComputedStyle(cur).borderTopColor, weight: getComputedStyle(cur).fontWeight, tabular: tab(cur) },
    rules: { aria: btn.getAttribute('aria-label'), box: [Math.round(br.width), Math.round(br.height)], circle: [Math.round(circle.width), Math.round(circle.height)], hits10pxOutside: hits },
    holeBox: hb && [hb.x, hb.y, hb.width, hb.height].map(v=>+v.toFixed(1)) };
});
console.log('CHECK', JSON.stringify(r, null, 1));
// one shot: first suggestion for "Ha"
await inp(1).fill('Ha'); await page.waitForTimeout(700);
await page.locator('[style*="z-index: 50"] > div').first().dispatchEvent('mousedown'); await page.waitForTimeout(400);
await shot('picks');
await page.getByRole('button', { name: /Take Shot/ }).click();
await page.getByRole('button', { name: /Next Shot|Finish Hole|Retake|Take Drop|Bunker|Continue|Accept/ }).first().waitFor({ timeout: 30000 }).catch(()=>console.log('no result button'));
await page.waitForTimeout(600);
await shot('shot-result');
const hb2 = await page.evaluate(() => { const b = document.querySelector('img[src*="/holes/"]')?.parentElement?.getBoundingClientRect(); return b && [b.x,b.y,b.width,b.height].map(v=>+v.toFixed(1)) });
console.log('HOLEBOX after shot', JSON.stringify(hb2));
await browser.close();
