// roulette.mjs <base> <outDir> mobile|desktop: intro, betting, bet+player picked, result, gameover (10 rounds). All non-GET /api blocked; never saves.
import { chromium } from 'playwright';
const [base, out, vn] = process.argv.slice(2);
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: vp, hasTouch: vn==='mobile', isMobile: vn==='mobile' });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({status:200, body:'{}'}));
const p = await ctx.newPage();
const shot = async (n, full=false) => p.screenshot({ path:`${out}/roulette-${n}-${vn}.png`, fullPage: full });
await p.goto(base+'/blackjack/roulette', { waitUntil:'load', timeout:90000 });
await p.getByRole('button', { name: /spin/i }).first().waitFor({ timeout: 90000 });
await p.waitForTimeout(800);
await shot('intro');
const names = ['Harry Kane','Mohamed Salah','Erling Haaland','Bukayo Saka','Son Heung-min','Bruno Fernandes','Cole Palmer','Ollie Watkins','Phil Foden','Jarrod Bowen'];
for (let r=1; r<=10; r++) {
  await p.getByRole('button', { name: /^spin/i }).click();
  if (r===1) { await p.waitForTimeout(1200); await shot('spinning'); }
  await p.getByPlaceholder('Type player name…').waitFor({ state:'visible' });
  await p.waitForFunction(() => !document.querySelector('input')?.disabled, null, { timeout: 10000 });
  if (r===1) await shot('betting');
  await p.getByRole('button', { name: /^Third/ }).click();
  const inp = p.getByPlaceholder('Type player name…');
  await inp.fill(names[r-1].split(' ')[0].slice(0,5));
  await p.waitForTimeout(400);
  if (r===1) await shot('suggest');
  const sug = p.locator('.roulette-sug').first();
  await sug.click();
  if (r===1) await shot('ready');
  await p.getByRole('button', { name: 'SUBMIT' }).click();
  await p.waitForTimeout(400);
  if (r===1) { await shot('result'); await shot('result-full', true); }
  if (r<10) await p.getByRole('button', { name: /Next Round/ }).click();
  else { await shot('final-result'); await p.getByRole('button', { name: /Finish Game/ }).click(); }
}
await p.waitForTimeout(2500);
await shot('gameover'); await shot('gameover-full', true);
await b.close();
