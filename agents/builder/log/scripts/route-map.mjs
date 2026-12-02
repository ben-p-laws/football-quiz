// route-map.mjs <base> <outDir> mobile|desktop [videoDir]
// Run with: node --experimental-strip-types --no-warnings route-map.mjs ...
// Env LIB=<worktree>/lib/route-map.ts, DATA=<worktree>/data/route-map/careers.json.
// Plays today's daily (search "ozil", 3 wrong guesses with clue checks, reload keeps progress, solve, share),
// then ?player= checks: Anelka 12+ stops, a Europe-only career zooms in, then free play.
// Route Map writes nothing to the server (localStorage only); non-GET /api calls are blocked anyway.
import fs from 'fs';
import { chromium } from 'playwright';
const [base, out, vn, videoDir] = process.argv.slice(2);
const L = await import(process.env.LIB);
const all = JSON.parse(fs.readFileSync(process.env.DATA, 'utf8'));
const vp = vn === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const date = new Date().toISOString().slice(0, 10);
const ans = L.dailyCareer(all, date);
const log = (...a) => console.log(...a);
log('daily', date, '#' + L.dayNumber(date), ans.name, ans.stops.length, 'stops');
fs.mkdirSync(out, { recursive: true });

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: vp, hasTouch: vn === 'mobile', isMobile: vn === 'mobile', permissions: ['clipboard-read', 'clipboard-write'], ...(videoDir ? { recordVideo: { dir: videoDir, size: vp } } : {}) });
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
await ctx.addInitScript(() => { window.__shared = null; if (matchMedia('(pointer: coarse)').matches) navigator.share = async (d) => { window.__shared = d; }; });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
const shot = (n) => p.screenshot({ path: `${out}/${n}-${vn}.png`, fullPage: n.includes('full') });
const overflow = async (tag) => { const w = await p.evaluate(() => document.documentElement.scrollWidth); log(tag, 'scrollWidth', w, w <= vp.width ? 'OK' : 'OVERFLOW'); };
const ok = (c) => (c ? 'OK' : 'FAIL');
const dotSpread = async () => p.evaluate(() => {
  const svg = document.querySelector('[data-testid="rm-map"] svg'); const sr = svg.getBoundingClientRect();
  const cs = [...document.querySelectorAll('[data-testid="rm-dot"] circle')].map(c => c.getBoundingClientRect());
  const xs = cs.map(r => r.x + r.width / 2), ys = cs.map(r => r.y + r.height / 2);
  return { w: Math.round((Math.max(...xs) - Math.min(...xs)) / sr.width * 100), h: Math.round((Math.max(...ys) - Math.min(...ys)) / sr.height * 100), map: [Math.round(sr.x), Math.round(sr.y), Math.round(sr.width), Math.round(sr.height)] };
});
const load = async (q = '') => {
  await p.goto(base + '/route-map' + q, { waitUntil: 'load', timeout: 120000 });
  await p.getByTestId('rm-input').waitFor({ timeout: 120000 });
  await p.waitForTimeout(2500); // world-atlas + draw animation
};

await load();
await shot('01-first'); await overflow('first');
const dots = await p.getByTestId('rm-dot').evaluateAll(es => es.map(e => e.dataset.n).join(',').split(',').length);
log('dots cover stops', dots, '/', ans.stops.length, ok(dots === ans.stops.length));
log('title', await p.getByTestId('rm-title').innerText());
log('clues before guessing', await p.getByTestId('rm-clue-count').innerText());

const inp = p.getByTestId('rm-input');
await inp.fill('ozil'); await p.waitForTimeout(300);
const s1 = await p.getByTestId('rm-suggestion').allInnerTexts();
log('search ozil ->', s1.join(' | '), ok(s1.includes('Mesut Özil')));
await shot('02-suggest');

const wrongs = all.filter(c => c.id !== ans.id && c.name !== 'Mesut Özil').slice(0, 3).map(c => c.name);
for (let i = 0; i < 3; i++) {
  await inp.fill(wrongs[i]); await p.waitForTimeout(300);
  await p.getByTestId('rm-suggestion').filter({ hasText: new RegExp(`^${wrongs[i]}$`) }).first().dispatchEvent('mousedown');
  await p.waitForTimeout(500);
  const cc = await p.getByTestId('rm-clue-count').innerText();
  const comp = await p.getByTestId('rm-compare').count();
  const stop1 = await p.getByTestId('rm-stop').first().innerText();
  log(`wrong ${i + 1}`, wrongs[i], '| clues', cc, '| grey routes', comp, '| stop 1:', stop1.replace(/\n/g, ' '), ok(cc.startsWith(String(i + 1)) && comp === i + 1));
  if (i === 0) await shot('03-wrong1');
}
log('bio clue', await p.getByTestId('rm-clue-bio').innerText());
await shot('04-wrong3'); await shot('04-wrong3-full'); await overflow('wrong3');

await p.reload({ waitUntil: 'load' }); await p.getByTestId('rm-input').waitFor(); await p.waitForTimeout(1500);
const kept = await p.getByTestId('rm-guess').count();
log('reload keeps guesses', kept, ok(kept === 3));

await inp.fill(L.fold(ans.name).slice(0, 6)); await p.waitForTimeout(300);
await p.getByTestId('rm-suggestion').filter({ hasText: new RegExp(`^${ans.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().dispatchEvent('mousedown');
await p.getByTestId('rm-result').waitFor();
await p.waitForTimeout(1800);
log('answer', await p.getByTestId('rm-answer').innerText(), '| strip', (await p.getByTestId('rm-strip').innerText()).replace(/\n/g, ' '), '|', await p.getByTestId('rm-streak').innerText());
log('clues at end', await p.getByTestId('rm-clue-count').innerText());
await p.getByTestId('rm-share').click(); await p.waitForTimeout(400);
const shared = vn === 'mobile' ? (await p.evaluate(() => window.__shared))?.text : await p.evaluate(() => navigator.clipboard.readText());
log('share text:', JSON.stringify(shared), ok(shared?.includes(`Route Map #${L.dayNumber(date)} 🟥🟥🟥🟩 4/5`) && shared.includes('topbinsfooty.com/route-map')));
await shot('05-result'); await shot('05-result-full'); await overflow('result');
await p.reload({ waitUntil: 'load' }); await p.getByTestId('rm-result').waitFor({ timeout: 30000 });
log('reload after solve shows result', ok(true));

// Anelka, 12+ stops in order
await load('?player=Q1939');
const an = all.find(c => c.id === 'Q1939');
const anDots = await p.getByTestId('rm-dot').evaluateAll(es => es.map(e => e.dataset.n).join(',').split(',').length);
log('Anelka stops', an.stops.length, 'dot numbers', anDots, ok(an.stops.length >= 12 && anDots === an.stops.length), '| spread', JSON.stringify(await dotSpread()));
await shot('06-anelka');

// Europe-only career: dots should fill the map
const eu = all.find(c => c.stops.length >= 5 && c.stops.every(s => s.lat > 36 && s.lat < 60 && s.lng > -10 && s.lng < 25));
await load('?player=' + eu.id);
const sp = await dotSpread();
log('Europe-only', eu.name, 'spread', JSON.stringify(sp), ok(sp.w > 50 || sp.h > 50));
await shot('07-europe');

// Free play
await p.getByTestId('rm-mode-daily').click(); await p.waitForTimeout(500);
log('daily tab after solve shows result', ok(await p.getByTestId('rm-result').count() === 1));
await p.getByTestId('rm-free').click(); await p.waitForTimeout(1500);
log('free play title', await p.getByTestId('rm-title').innerText(), ok(await p.getByTestId('rm-input').count() === 1));
await shot('08-free');

log('page errors', errors.length ? errors.join(' / ') : 'none');
await ctx.close(); await b.close();
