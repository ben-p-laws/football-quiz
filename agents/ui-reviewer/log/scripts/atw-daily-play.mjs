// atw-daily-play.mjs <base> <out>: open each daily mode at 390x844, wait for the HUD, screenshot + metrics. Non-GET /api answered locally.
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2);
const b = await chromium.launch();
for (let i = 0; i < 5; i++) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const p = await ctx.newPage();
  await p.goto(base + '/around-the-world', { waitUntil: 'load', timeout: 90000 });
  const btn = p.getByRole('button', { name: /Daily/ }); await btn.first().waitFor({ timeout: 90000 });
  await btn.nth(i).click();
  const ok = await p.locator('[data-testid=atw-hud]').waitFor({ timeout: 30000 }).then(() => true, () => false);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/daily-${i}-play-real-mobile.png` });
  const m = await p.evaluate(() => { const r = document.querySelector('[data-testid=atw-map]')?.getBoundingClientRect(); return { overflow: document.documentElement.scrollWidth - innerWidth, map: r ? `${Math.round(r.width)}x${Math.round(r.height)}` : null, restart: /Restart/.test(document.body.innerText), modes: /← Modes/.test(document.body.innerText) }; });
  console.log(JSON.stringify({ i, hud: ok, ...m }));
  await ctx.close();
}
await b.close();
