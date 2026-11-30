// Plays a solo 3-hole round to the end for hole-result and round-done screens. Usage: node golf-end.mjs <outDir> mobile|desktop
import { chromium } from 'playwright';
const [out, vn] = process.argv.slice(2);
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const t0 = Date.now(); const log = (...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s', ...a);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1 });
await ctx.addInitScript(() => { localStorage.setItem('golf_device_id','agent-test-host-0001'); localStorage.setItem('golf_rules_seen','1') });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, contentType:'application/json', body:'{}' }));
const page = await ctx.newPage();
const shot = async (name, full=false) => { await page.screenshot({ path: `${out}/${name}-${vn}.png`, fullPage: full }); log('shot', name); };
await page.goto('http://localhost:3000/football-golf', { waitUntil:'load' });
await page.waitForFunction(() => /Solo round/.test(document.body.innerText), null, { timeout: 60000 });
await page.getByText('Solo round').first().click();
await page.waitForFunction(() => /Tee Off/.test(document.body.innerText), null, { timeout: 40000 });
await page.getByRole('button', { name: '3', exact: true }).first().click();
await page.getByText('Tee Off').click();
const inp = (i) => page.locator(`input[placeholder^="Player ${i}"]`);
await inp(1).waitFor({ timeout: 30000 });
await page.waitForFunction(() => !/Loading players/.test(document.body.innerText), null, { timeout: 30000 }).catch(()=>{});
const letters = ['Ha','Sa','Ke','Ro','Ma','Ag','Va','Le','Fe','Da'];
let n=0, hr=0, seen=new Set();
while (Date.now()-t0 < 420000) {
  n++;
  const body = await page.locator('body').innerText();
  if (/Final Score/i.test(body)) { await page.waitForTimeout(2500); await shot('round-done'); await shot('round-done-full', true); break; }
  if (await page.locator('.hole-result-pop').count()) { hr++; if (hr<=2) await shot(`hole-result-${hr}`); await page.waitForTimeout(3200); continue; }
  const b = page.getByRole('button', { name: /Next Shot|Finish Hole|Retake Shot|Take Drop|Face the Bunker|Play from the bunker|Pick it up|Accept|Next Hole|See Results|View Result|Finish Round/ }).first();
  if (await b.count() && await b.isVisible()) {
    const t = (await b.innerText()).trim(); log('btn', t);
    for (const [re,name] of [[/Retake|Drop/,'oob-result'],[/Bunker Question/,'bunker-result'],[/Finish Hole/,'holed-result'],[/Play from/,'lie-result'],[/Accept|Pick it up/,'gimme']]) if (re.test(t) && !seen.has(name)) { seen.add(name); await shot(name); }
    await b.click(); await page.waitForTimeout(400); continue;
  }
  const sand = page.getByText(/Sand Trap/);
  if (await sand.count()) { if(!seen.has('bunker-q')){seen.add('bunker-q'); await shot('bunker-q');} await page.locator('button').filter({hasText:/./}).nth(0); const opts = page.locator('div:has(> div > div:text-matches("Sand Trap")) button'); if (await opts.count()) await opts.first().click(); else { log('no bunker opts'); break; } await page.waitForTimeout(600); continue; }
  if (await inp(1).count() && await inp(1).isEnabled()) {
    let picked=0;
    for (let i=1;i<=3;i++) {
      const el = inp(i); if (!(await el.count())) break;
      const v = await el.inputValue(); if (v && v.length>4) { picked++; continue; }
      let ok=false;
      for (const l of letters.slice((n+i)%letters.length).concat(letters).slice(0,6)) {
        await el.fill(l); await page.waitForTimeout(450);
        const opt = page.locator('[style*="z-index: 50"] > div').first();
        if (await opt.count()) { await opt.dispatchEvent('mousedown'); await page.waitForTimeout(250); ok=true; break; }
      }
      if (!ok) { log('no option for row', i); break; } picked++;
    }
    const take = page.getByRole('button', { name: /Take Shot/ });
    if (picked && await take.isEnabled()) { await take.click(); log('take shot'); await page.waitForTimeout(5000); continue; }
    log('could not take shot; picked', picked); await shot('stuck'); break;
  }
  await page.waitForTimeout(1000);
  if (n%10===0) { log('waiting; body:', body.slice(0,160).replace(/\n/g,' | ')); }
}
log('end', n);
await browser.close();
