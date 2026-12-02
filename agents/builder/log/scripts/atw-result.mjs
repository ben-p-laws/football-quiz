// atw-result.mjs <base> <outDir> mobile|desktop [daily]
// Plays each Around the World mode (free play, or daily with 4th arg) to its end screen.
// All non-GET /api calls are fulfilled locally (nothing is written). Logs overflow, map size, share text, red/emoji counts.
import { chromium } from 'playwright';
import fs from 'fs';
const [base, out, vn, daily] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const mobile = vn === 'mobile';
const vp = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const b = await chromium.launch();
const NAMES = ['Xyzzy Nobody'];
const modes = ['minefield', 'continent', 'chain', 'ranking', 'higherLower'];
const only = process.env.ONLY ? process.env.ONLY.split(',') : modes;
const tag = daily ? 'daily-' : '';

async function metrics(p) {
  return p.evaluate(() => {
    const map = document.querySelector('[data-testid=atw-map]') || [...document.querySelectorAll('svg')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
    const r = map ? map.getBoundingClientRect() : null;
    let red = 0;
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if ([cs.color, cs.backgroundColor, cs.borderTopColor].some(c => /rgb\(220, 38, 38\)|rgb\(239, 68, 68\)/.test(c)) && el.getBoundingClientRect().width > 0) red++;
    }
    const txt = document.body.innerText;
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      map: r ? `${Math.round(r.width)}x${Math.round(r.height)} @y${Math.round(r.top)}` : null,
      red, badEmoji: (txt.match(/❌|💀|👍|💣|🔥|⚡/g) || []).length,
      hud: !!document.querySelector('[data-testid=atw-hud]'),
    };
  });
}
async function clickCountry(p) {
  const pts = await p.evaluate(() => {
    const res = [];
    for (const el of document.querySelectorAll('svg path')) {
      const cs = getComputedStyle(el); if (cs.cursor !== 'pointer' && !/59, 130, 246, 0.22/.test(cs.fill)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6 || r.top < 0 || r.bottom > innerHeight) continue;
      res.push([r.left + r.width / 2, r.top + r.height / 2]);
    }
    return res;
  });
  if (!pts.length) return false;
  const [x, y] = pts[Math.floor(Math.random() * pts.length)];
  await p.mouse.click(x, y);
  await p.waitForTimeout(250);
  return true;
}
const isResult = p => p.evaluate(() => !!document.querySelector('[data-testid=atw-result]') || /Game Over|Streak: \d|\d+\/\d+ points|Found all|Perfect —|Great —|Good —/.test(document.body.innerText));

for (const [i, m] of modes.entries()) {
  if (!only.includes(m)) continue;
  const ctx = await b.newContext({ viewport: vp, hasTouch: mobile, isMobile: mobile, permissions: mobile ? [] : ['clipboard-read', 'clipboard-write'] });
  await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, contentType: 'application/json',
    body: JSON.stringify({ leaderboard: [{ player_name: 'Alex', score: 9, max_score: 10, streak: 7, won: true, pct: 104, lives_lost: 0, target: 1, mode: 'easy' }, { player_name: 'Agent Test', score: 5, max_score: 10, streak: 2, won: false, pct: 80, lives_lost: 3, target: 1, mode: 'easy' }] }) }));
  await ctx.addInitScript(() => { window.__shared = null; if (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches) navigator.share = async d => { window.__shared = d; }; });
  const p = await ctx.newPage();
  const log = { mode: m };
  try {
    await p.goto(base + '/around-the-world', { waitUntil: 'load', timeout: 90000 });
    const btn = p.getByRole('button', { name: daily ? /Daily|Played/ : /Free Play/ });
    await btn.first().waitFor({ timeout: 90000 });
    await btn.nth(i).click(); await p.waitForTimeout(800);
    if (!daily) { const st = p.getByRole('button', { name: 'Start Game' }); await st.waitFor({ timeout: 60000 }); await st.click(); }
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}/${tag}${m}-play-${vn}.png` });
    log.play = await metrics(p);
    if (mobile) { await p.setViewportSize({ width: 360, height: 780 }); await p.waitForTimeout(400); log.overflow360 = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); await p.setViewportSize(vp); await p.waitForTimeout(400); }
    for (let k = 0; k < 40 && !(await isResult(p)); k++) {
      if (m === 'chain' || m === 'continent') {
        if (m === 'continent') await clickCountry(p);
        const inp = p.locator('input:visible:not([disabled])').first();
        if (await inp.count()) { await inp.fill(NAMES[0]); await p.waitForTimeout(200); await inp.press('Enter'); }
      } else if (m === 'minefield' || m === 'ranking') {
        await clickCountry(p);
        const c = p.getByRole('button', { name: /^Confirm/ });
        if (await c.count()) await c.first().click().catch(() => {});
      } else {
        await p.getByRole('button', { name: /Higher/ }).first().click().catch(() => {});
        await p.waitForTimeout(700);
      }
      await p.waitForTimeout(400);
      if (k === 1) { await p.screenshot({ path: `${out}/${tag}${m}-mid-${vn}.png` }); log.mid = await metrics(p); }
    }
    await p.waitForTimeout(800);
    log.result = await isResult(p);
    await p.screenshot({ path: `${out}/${tag}${m}-end-${vn}.png` });
    await p.screenshot({ path: `${out}/${tag}${m}-end-full-${vn}.png`, fullPage: true });
    log.end = await metrics(p);
    const share = p.locator('[data-testid=atw-share]');
    if (await share.count()) {
      const sb = await share.boundingBox(); log.shareBottom = Math.round(sb.y + sb.height);
      await share.click(); await p.waitForTimeout(500);
      log.shared = mobile ? await p.evaluate(() => window.__shared) : await p.evaluate(() => navigator.clipboard.readText()).catch(e => 'clip err ' + e.message);
      log.shareLabel = await share.innerText();
    } else log.share = 'none';
    log.score = await p.locator('[data-testid=atw-score]').innerText().catch(() => null);
    if (daily && await p.locator('[data-testid=atw-daily-name]').count()) {
      await p.locator('[data-testid=atw-daily-name]').fill('Agent Test');
      await p.locator('[data-testid=atw-daily-save]').click(); await p.waitForTimeout(800);
      log.lbRows = await p.locator('[data-testid=atw-lb-row]').count();
      await p.screenshot({ path: `${out}/${tag}${m}-saved-full-${vn}.png`, fullPage: true });
    }
  } catch (e) { log.err = e.message.split('\n')[0]; }
  console.log(JSON.stringify(log));
  await ctx.close();
}
await b.close();
