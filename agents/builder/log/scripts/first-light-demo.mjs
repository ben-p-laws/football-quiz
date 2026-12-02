// first-light-demo.mjs <base> <outDir> <videoDir> [mainBase]
// Geo hub shots (branch and main, 390 and 1440), then a <20 s 390x844 demo: drag one card, arrows, Lock in, sweep.
import { chromium } from 'playwright';
const [base, out, videoDir, mainBase] = process.argv.slice(2);
const b = await chromium.launch();
for (const [tag, url] of [['after', base], ...(mainBase ? [['before', mainBase]] : [])]) {
  for (const [vn, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
    const c = await b.newContext({ viewport: vp });
    const p = await c.newPage();
    await p.goto(url + '/geo', { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/hub-${tag}-${vn}.png`, fullPage: true });
    if (tag === 'after') {
      await p.getByTestId('geo-card-first-light').click();
      await p.waitForURL(/first-light/, { timeout: 60000 });
      console.log(vn, 'hub card ->', p.url());
    }
    await c.close();
  }
}
const vp = { width: 390, height: 844 };
const c = await b.newContext({ viewport: vp, hasTouch: true, isMobile: true, recordVideo: { dir: videoDir, size: vp } });
const p = await c.newPage();
await p.goto(base + '/geo/first-light', { waitUntil: 'load', timeout: 120000 });
await p.getByTestId('fl-lock').waitFor({ timeout: 60000 }); await p.waitForTimeout(1500);
const h = p.getByTestId('fl-card').nth(4).getByTestId('fl-handle');
const bb = await h.boundingBox();
await p.mouse.move(bb.x + 18, bb.y + 22); await p.mouse.down();
await p.mouse.move(bb.x + 18, bb.y + 22 - 3 * 58, { steps: 25 }); await p.mouse.up();
await p.waitForTimeout(600);
await p.getByTestId('fl-card').nth(0).getByTestId('fl-down').click(); await p.waitForTimeout(600);
await p.getByTestId('fl-lock').click();
await p.getByTestId('fl-reveal').waitFor({ timeout: 8000 });
await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}/demo.png` });
await c.close(); await b.close();
