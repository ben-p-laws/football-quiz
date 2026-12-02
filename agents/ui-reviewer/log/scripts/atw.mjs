// atw.mjs <base> <outDir> mobile|desktop: each of the 5 Free Play modes: setup, start, a few guesses. All non-GET /api blocked.
import { chromium } from 'playwright';
const [base, out, vn] = process.argv.slice(2);
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const b = await chromium.launch();
const names = ['Wayne Rooney','Thierry Henry','Didier Drogba','Mohamed Salah','Cesc Fabregas','Xyzzy Nobody'];
for (let i = 0; i < 5; i++) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: vn==='mobile', isMobile: vn==='mobile' });
  await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({status:200, body:'{}'}));
  const p = await ctx.newPage();
  try {
    await p.goto(base+'/around-the-world', { waitUntil:'load', timeout:60000 });
    const fp = p.getByRole('button', { name: /Free Play/ });
    await fp.first().waitFor({ timeout: 60000 });
    await fp.nth(i).click(); await p.waitForTimeout(800);
    await p.screenshot({ path:`${out}/m${i}-setup-${vn}.png` });
    const st = p.getByRole('button', { name: 'Start Game' }); await st.waitFor({ timeout: 60000 }); await st.click(); await p.waitForTimeout(1500);
    await p.screenshot({ path:`${out}/m${i}-play-${vn}.png` });
    const inp = p.locator('input:visible').first();
    if (await inp.count()) {
      for (const n of names) { try { await inp.fill(n, { timeout: 2000 }); await p.waitForTimeout(300); await inp.press('Enter'); await p.waitForTimeout(600); } catch { break; } }
    } else {
      // click-based modes: click first few big buttons
      for (let k=0;k<6;k++) { const bs = p.locator('main button:visible, button:visible'); const c = await bs.count(); if (!c) break; await bs.nth(Math.min(c-1, 3)).click({ timeout: 2000 }).catch(()=>{}); await p.waitForTimeout(700); }
    }
    await p.screenshot({ path:`${out}/m${i}-after-${vn}.png` });
    await p.screenshot({ path:`${out}/m${i}-after-full-${vn}.png`, fullPage: true });
    console.log(i, 'ok', (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,200));
  } catch (e) { console.log(i, 'ERR', e.message.split('\n')[0]); }
  await ctx.close();
}
await b.close();
