// grid.mjs <base> <outDir> mobile|desktop: daily grid start, cell picker open, give up both modes, end. Non-GET /api blocked.
import { chromium } from 'playwright';
const [base, out, vn] = process.argv.slice(2);
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: vp, hasTouch: vn==='mobile', isMobile: vn==='mobile' });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({status:200, body:'{}'}));
const p = await ctx.newPage();
const shot = (n, full=false) => p.screenshot({ path:`${out}/grid-${n}-${vn}.png`, fullPage: full });
await p.goto(base+'/grid', { waitUntil:'load', timeout:90000 });
await p.getByRole('button', { name: 'Give Up' }).waitFor({ timeout: 90000 });
await p.waitForTimeout(800);
await shot('start'); await shot('start-full', true);
try { await p.locator('button[style*="cursor: pointer"]').filter({ hasText: /^$/ }).first().click({ timeout: 3000 }); } catch {}
await p.waitForTimeout(600); await shot('cell');
await p.keyboard.press('Escape');
for (let i=0;i<2;i++) {
  await p.getByRole('button', { name: 'Give Up' }).click();
  await p.getByRole('button', { name: 'Yes, Give Up' }).click();
  await p.waitForTimeout(600);
  if (i===0) { await shot('switch'); const sw = p.getByRole('button', { name: /Switch to/ }); if (await sw.count()) await sw.click(); await p.waitForTimeout(500); }
}
await shot('both-done', true);
const see = p.getByRole('button', { name: 'See Answers' }).first();
if (await see.count()) { await see.click(); await p.waitForTimeout(1500); }
await shot('end'); await shot('end-full', true);
await b.close();
