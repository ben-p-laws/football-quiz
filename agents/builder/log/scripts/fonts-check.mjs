// usage: node fonts-check.mjs <baseUrl> <outDir>   (ui-reviewer 003)
import { chromium } from 'playwright';
import fs from 'fs';
const [base, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const routes = ['/', '/around-the-world', '/minimise', '/countdown', '/bingo', '/teammates', '/fpl-draft', '/geo', '/football-golf', '/grid', '/perfect10', '/stat-clash', '/tenables'];
const b = await chromium.launch();
for (const [vw, w, h] of [['mobile', 390, 844], ['desktop', 1440, 900]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.route(/\/api\/(golf-daily|golf-daily-round|golf-handicap|golf-leaderboard|golf-club|golf-device-link|bingo-leaderboard|roulette-leaderboard)(\?|$)/, r =>
    r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
  const p = await ctx.newPage();
  const remote = []; p.on('request', r => { if (/fonts\.(googleapis|gstatic)/.test(r.url())) remote.push(r.url()); });
  for (const r of routes) {
    remote.length = 0;
    try { await p.goto(base + r, { waitUntil: 'load', timeout: 60000 }); } catch (e) { console.log(vw, r, 'LOAD FAIL', e.message.split('\n')[0]); continue; }
    await p.waitForTimeout(2500);
    const info = await p.evaluate(() => {
      const hs = [...document.querySelectorAll('h1,h2,h3')].slice(0, 3).map(h => { const c = getComputedStyle(h); return `${h.textContent.trim().slice(0, 28)} | ${c.fontFamily.split(',')[0]} ${c.fontWeight} ${Math.round(h.getBoundingClientRect().height)}px`; });
      const bs = getComputedStyle(document.body);
      return { hs, bodyF: bs.fontFamily.split(',')[0], bodyBg: bs.backgroundColor, fonts: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))] };
    });
    console.log(vw, r, JSON.stringify({ ...info, remote: remote.length }));
    await p.screenshot({ path: `${out}/${vw}${r === '/' ? '-home' : r.replace(/\//g, '-')}.png` });
  }
  await ctx.close();
}
await b.close();
