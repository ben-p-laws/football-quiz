import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, recordVideo: { dir: out + '/vid', size: { width: 390, height: 844 } } });
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
await ctx.addInitScript(() => { navigator.share = async d => { window.__shared = d; }; });
const p = await ctx.newPage();
await p.goto('http://localhost:3101/around-the-world', { waitUntil: 'load' });
const fp = p.getByRole('button', { name: /Free Play/ }); await fp.first().waitFor({ timeout: 90000 });
await fp.nth(4).click(); await p.waitForTimeout(600);
await p.getByRole('button', { name: 'Start Game' }).click(); await p.waitForTimeout(2500);
for (let k = 0; k < 30; k++) {
  if (await p.locator('[data-testid=atw-result]').count()) break;
  await p.getByRole('button', { name: /Higher/ }).first().click().catch(() => {}); await p.waitForTimeout(1300);
}
await p.waitForTimeout(1500);
await p.screenshot({ path: out + '/demo.png' });
await p.locator('[data-testid=atw-share]').click(); await p.waitForTimeout(1500);
await ctx.close(); await b.close();
