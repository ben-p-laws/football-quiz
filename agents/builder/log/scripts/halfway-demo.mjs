// halfway-demo.mjs <base> <outDir> <videoDir> [mainBase]  (node --experimental-strip-types, env LIB, DATA)
// ~15s mobile recording of pair 1: one miss, then the exact answer and the reveal.
// Also screenshots the geo hub on the branch (and on mainBase if given) at 390 and 1440.
import fs from 'fs';
import { chromium } from 'playwright';
const [base, out, videoDir, mainBase] = process.argv.slice(2);
const H = await import(process.env.LIB);
const pool = JSON.parse(fs.readFileSync(process.env.DATA, 'utf8'));
const date = new Date().toISOString().slice(0, 10);
const pr = H.dailyPairs(pool, date)[0];
const mid = H.greatCircleMidpoint(pool[pr.a], pool[pr.b]);
const ans = pool[H.closestCity(mid, pool).index];
const b = await chromium.launch();
for (const [tag, url] of [['after', base], ...(mainBase ? [['before', mainBase]] : [])]) {
  for (const [vn, vp] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
    const c = await b.newContext({ viewport: vp, isMobile: vn === 'mobile', hasTouch: vn === 'mobile' });
    const p = await c.newPage(); await p.goto(url + '/geo', { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/geo-hub-${tag}-${vn}.png` });
    console.log(tag, vn, 'halfway card', await p.getByTestId('geo-card-halfway').count());
    await c.close();
  }
}
// Pre-warm, then record
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, recordVideo: { dir: videoDir, size: { width: 390, height: 844 } } });
const p = await ctx.newPage();
await p.goto(base + '/geo', { waitUntil: 'load' }); await p.waitForTimeout(1200);
await p.getByTestId('geo-card-halfway').click();
const inp = p.getByTestId('halfway-input'); await inp.waitFor({ timeout: 60000 }); await p.waitForTimeout(2500);
const pick = async (c) => {
  await inp.click(); await inp.pressSequentially(c.name.slice(0, 5), { delay: 140 }); await p.waitForTimeout(700);
  await p.getByTestId('halfway-suggestion').filter({ hasText: `${c.name}, ${c.country}` }).first().click(); await p.waitForTimeout(1600);
};
const miss = pool.find(c => c.pop > 3e6 && H.haversineKm(c, mid) > 400 && H.haversineKm(c, mid) < 2500) ?? pool[0];
await pick(miss);
await pick(ans);
await p.waitForTimeout(3500);
await p.screenshot({ path: `${out}/demo.png` });
await ctx.close(); await b.close();
const v = fs.readdirSync(videoDir).filter(f => f.endsWith('.webm')).map(f => `${videoDir}/${f}`).sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs)[0];
fs.copyFileSync(v, `${out}/demo.webm`); console.log('video', v);
