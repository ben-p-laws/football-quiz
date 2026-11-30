// Geography games in-play and end screens. Usage: node geo.mjs <outDir> mobile|desktop
import { chromium } from 'playwright';
const [out, vn] = process.argv.slice(2);
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const t0 = Date.now(); const log = (...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s', ...a);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1 });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, contentType:'application/json', body:'{}' }));
await ctx.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});
const page = await ctx.newPage();
const shot = async (name, full=false) => { await page.screenshot({ path: `${out}/${name}-${vn}.png`, fullPage: full }); log('shot', name); };
const go = async (u) => { await page.goto('http://localhost:3000'+u, { waitUntil:'domcontentloaded', timeout:120000 }); await page.waitForFunction(() => !/Loading/i.test(document.body.innerText), null, { timeout: 40000 }).catch(()=>{}); await page.waitForTimeout(1500); };
let s; const guess = async (txt, n=0) => { const i = page.locator('input.geo-input'); await i.fill(txt); await page.waitForTimeout(500); const s = page.locator('.geo-suggestion'); if (await s.count()) { return s.nth(Math.min(n, (await s.count())-1)); } return null; };

if (!process.env.CH_ONLY) {
await go('/geo'); await shot('geo-hub'); await shot('geo-hub-full', true);

await go('/geo/population'); await shot('pop-start');
s = await guess('Lon'); await shot('pop-suggest'); if (s) await s.dispatchEvent('mousedown');
for (const t of ['Tok','Par','Lag']) { s = await guess(t); if (s) await s.dispatchEvent('mousedown'); await page.waitForTimeout(300); }
await page.locator('button:has-text("🌍")').first().click().catch(()=>log('no clue1'));
await page.waitForTimeout(300);
await shot('pop-play'); await shot('pop-play-full', true);
await page.getByText('Give up').click(); await page.waitForTimeout(800);
await shot('pop-gaveup'); await shot('pop-gaveup-full', true);

}
await go('/geo/challenge'); await shot('ch-start');
const towns = ['Lon','Tok','Par','Lag','Mum','Ber','Mad','Rom','Cai','Lim','Syd','Tor'];
for (let r=0; r<10; r++) {
  s = await guess(towns[r]); if (r===0) await shot('ch-suggest');
  if (!s) { log('no suggestion', towns[r]); s = await guess(towns[r+2]); }
  await s.dispatchEvent('mousedown'); await page.waitForTimeout(700);
  if (r===0 || r===4) { await shot(`ch-revealed-${r+1}`); }
  await page.getByRole('button', { name: /Next round|See final score/ }).click(); await page.waitForTimeout(600);
}
await page.waitForTimeout(800); await shot('ch-end'); await shot('ch-end-full', true);
await browser.close(); log('done');
