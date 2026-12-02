// route-map-landing.mjs <base> <outDir> <tag>: home page card + /route-map status, at 390x844 and 1440x900.
import { chromium } from 'playwright';
const [base, out, tag] = process.argv.slice(2);
const b = await chromium.launch();
for (const [vn, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  const ctx = await b.newContext({ viewport: vp, isMobile: vn === 'mobile', hasTouch: vn === 'mobile' });
  const p = await ctx.newPage();
  await p.goto(base + '/', { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(1500);
  const card = p.locator('a[href="/route-map"], [href="/route-map"]').first();
  const hasLink = await p.locator('text=Route Map').count();
  console.log(tag, vn, 'home has Route Map card', hasLink > 0 ? 'yes' : 'no', '| scrollWidth', await p.evaluate(() => document.documentElement.scrollWidth));
  if (hasLink) await p.getByText('Route Map', { exact: true }).first().scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${out}/home-${vn}.png` });
  const r = await p.goto(base + '/route-map', { waitUntil: 'load', timeout: 120000 });
  console.log(tag, vn, '/route-map status', r.status());
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}/route-map-${vn}.png` });
  await ctx.close();
}
await b.close();
