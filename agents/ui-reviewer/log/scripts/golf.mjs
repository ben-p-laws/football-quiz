import { chromium } from 'playwright';
const out = process.argv[2];
const browser = await chromium.launch();
for (const [vn, vp] of Object.entries({ mobile:{width:390,height:844}, desktop:{width:1440,height:900} })) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile' });
  await ctx.addInitScript(() => { localStorage.setItem('golf_device_id','agent-test-host-0001'); localStorage.setItem('golf_rules_seen','1') });
  await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, body:'{}' }));
  const page = await ctx.newPage();
  await page.goto('http://localhost:3000/football-golf', { waitUntil:'load' });
  await page.getByText('Solo round').first().click();
  await page.waitForFunction(() => /Tee Off/.test(document.body.innerText), null, { timeout: 40000 });
  await page.screenshot({ path: `${out}/golf-solo-setup-${vn}.png` });
  await page.getByText('Tee Off').click();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/golf-play-${vn}.png` });
  await page.screenshot({ path: `${out}/golf-play-${vn}-full.png`, fullPage: true });
  const inp = page.locator('input').first();
  if (await inp.count()) { await inp.fill('Ha'); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/golf-autocomplete-${vn}.png` }); }
  console.log('ok', vn);
  await ctx.close();
}
await browser.close();
