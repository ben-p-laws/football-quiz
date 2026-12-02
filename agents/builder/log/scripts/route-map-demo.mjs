// route-map-demo.mjs <base> <videoDir>: short 390x844 demo on Anelka (?player=Q1939): 2 wrong guesses, then solve.
import { chromium } from 'playwright';
const [base, dir] = process.argv.slice(2);
const vp = { width: 390, height: 844 };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: vp, isMobile: true, hasTouch: true, recordVideo: { dir, size: vp } });
const p = await ctx.newPage();
await p.goto(base + '/route-map?player=Q1939', { waitUntil: 'load', timeout: 120000 });
await p.getByTestId('rm-input').waitFor(); await p.waitForTimeout(2500);
const guess = async (q, name) => {
  await p.getByTestId('rm-input').pressSequentially(q, { delay: 90 }); await p.waitForTimeout(500);
  await p.getByTestId('rm-suggestion').filter({ hasText: new RegExp(`^${name}$`) }).first().dispatchEvent('mousedown');
  await p.waitForTimeout(1600);
};
await guess('henry', 'Thierry Henry');
await guess('drogba', 'Didier Drogba');
await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(600);
await guess('anelka', 'Nicolas Anelka');
await p.waitForTimeout(2500);
await p.evaluate(() => window.scrollBy({ top: 420, behavior: 'smooth' })); await p.waitForTimeout(2000);
await ctx.close(); await b.close();
