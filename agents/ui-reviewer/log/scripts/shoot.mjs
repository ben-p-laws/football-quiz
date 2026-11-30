import { chromium } from 'playwright';
const [,, outDir, ...routes] = process.argv;
const base = 'http://localhost:3000';
const vps = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const browser = await chromium.launch();
for (const [vn, vp] of Object.entries(vps)) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vn==='mobile', hasTouch: vn==='mobile' });
  await ctx.addInitScript(() => { try { localStorage.setItem('golf_device_id','agent-test-host-0001') } catch {} });
  await ctx.route(/\/api\/(golf-daily|golf-daily-round|golf-handicap|golf-leaderboard|golf-club|golf-device-link|bingo-leaderboard|roulette-leaderboard)(\?|$)/, r =>
    r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
  await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
  const page = await ctx.newPage();
  for (const route of routes) {
    const name = (route === '/' ? 'landing' : route.slice(1).replace(/[\/?=&]/g, '_'));
    try {
      await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
    } catch (e) { console.log('timeout', route); }
    await page.waitForFunction(() => !/Loading/i.test(document.body.innerText), null, { timeout: 40000 }).catch(() => console.log('still loading', route));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${outDir}/${name}-${vn}.png`, fullPage: vn==='mobile' ? false : false });
    await page.screenshot({ path: `${outDir}/${name}-${vn}-full.png`, fullPage: true });
    console.log('ok', vn, route);
  }
  await ctx.close();
}
await browser.close();
