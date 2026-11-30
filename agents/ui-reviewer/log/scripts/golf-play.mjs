// Golf play screens for task 002. Usage: node golf-play.mjs <outDir> [mobile|desktop]
import { chromium } from 'playwright';
const out = process.argv[2];
const only = process.argv[3];
const URL = 'http://localhost:3000/football-golf';
const browser = await chromium.launch();
const vps = { mobile:{width:390,height:844}, desktop:{width:1440,height:900} };
const BTN = /Next Shot|Finish Hole|Retake Shot|Take Drop|Face the Bunker|Play from the bunker|Pick it up|Got it/;
for (const [vn, vp] of Object.entries(vps)) {
  if (only && only !== vn) continue;
  const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1 });
  await ctx.addInitScript(() => { localStorage.setItem('golf_device_id','agent-test-host-0001') }); // golf_rules_seen left unset
  await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, body:'{}' }));
  const page = await ctx.newPage();
  const shot = async (name, full=false) => { await page.screenshot({ path: `${out}/${name}-${vn}.png`, fullPage: full }); console.log(vn, name); };
  const lobby = async () => { await page.goto(URL, { waitUntil:'load' }); await page.waitForFunction(() => /Solo round/.test(document.body.innerText), null, { timeout: 60000 }); await page.waitForTimeout(800); };

  // Setup screens
  await lobby(); await page.getByText('Pin Hunt').first().click(); await page.waitForTimeout(2500); await shot('setup-pinhunt');
  await lobby(); await page.getByText('3-Hole Round').first().click(); await page.waitForTimeout(2500); await shot('setup-3hole');
  await lobby(); await page.getByText('vs Friend').first().click(); await page.waitForTimeout(1200); await shot('setup-vsfriend'); await shot('setup-vsfriend-full', true);
  await lobby(); await page.getByText('Solo round').first().click();
  await page.waitForFunction(() => /Tee Off/.test(document.body.innerText), null, { timeout: 40000 });
  await page.getByRole('button', { name: '3', exact: true }).first().click();
  await shot('setup-solo');
  await page.getByText('Tee Off').click();
  await page.waitForTimeout(3000);
  await shot('rules');
  await page.getByText('Got it').click();
  await page.waitForTimeout(800);
  const inp = (i) => page.locator(`input[placeholder^="Player ${i}"]`);
  await inp(1).waitFor({ timeout: 20000 });
  await page.waitForFunction(() => !/Loading players/.test(document.body.innerText), null, { timeout: 30000 }).catch(()=>{});
  await shot('play-empty');
  await inp(1).fill('Sa'); await page.waitForTimeout(1200); await shot('ac-open');
  await inp(1).fill('Zzqx'); await page.waitForTimeout(1200); await shot('ac-nomatch');
  await inp(1).fill('');

  let holeShots = 0, totalShots = 0, holeResults = 0, gotResult=false, gotFlight=false, gotBunker=false, gotPicks=false;
  const letters = ['Sa','Ma','Ha','Ro','Da','Jo','Ke','Br'];
  while (totalShots < 45) {
    if (/Play again|New round|Share/i.test(await page.locator('body').innerText()) && !(await inp(1).count())) break;
    // panel buttons first
    const b = page.getByRole('button', { name: BTN }).first();
    if (await b.count() && await b.isVisible()) {
      const t = await b.innerText();
      if (/Face the Bunker/.test(t) && !gotBunker) {}
      await b.click(); await page.waitForTimeout(600);
      if (await page.locator('.hole-result-pop').count()) { holeResults++; await shot(`hole-result-${holeResults}`); }
      if (await page.getByText('Sand Trap').count() && !gotBunker) { gotBunker=true; await shot('bunker-q'); }
      await page.waitForTimeout(2600);
      continue;
    }
    // bunker answers
    if (await page.getByText('Sand Trap').count()) { await page.locator('div:has-text("Sand Trap") button').first().click(); await page.waitForTimeout(800); if(!gotBunker){} await shot('lie-result'); continue; }
    if (!(await inp(1).count())) { await page.waitForTimeout(1500); if (!(await inp(1).count())) break; continue; }
    // pick up to 3 players
    for (let i=1;i<=3;i++) {
      const el = inp(i);
      if (!(await el.count())) break;
      if (await el.isDisabled().catch(()=>false)) break;
      let ok=false;
      for (const l of letters.slice((totalShots+i)%letters.length).concat(letters)) {
        await el.fill(l); await page.waitForTimeout(500);
        const opt = page.locator('div[style*="position: absolute"] > div').first();
        if (await opt.count()) { await opt.dispatchEvent('mousedown'); await page.waitForTimeout(300); ok=true; break; }
      }
      if (!ok) break;
    }
    if (!gotPicks) { gotPicks=true; await shot('play-picks'); }
    const take = page.getByRole('button', { name: /Take Shot/ });
    if (!(await take.isEnabled())) { console.log('take disabled'); break; }
    await take.click(); totalShots++;
    await page.waitForTimeout(900);
    if (!gotFlight) { gotFlight=true; await shot('in-flight'); }
    await page.waitForTimeout(3500);
    if (!gotResult) { gotResult=true; await shot('shot-result'); }
  }
  await page.waitForTimeout(3000);
  await shot('round-done'); await shot('round-done-full', true);
  console.log(vn, 'shots', totalShots, 'holes', holeResults);
  await ctx.close();
}
await browser.close();
