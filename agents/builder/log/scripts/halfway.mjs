// halfway.mjs <base> <outDir> mobile|desktop [videoDir]
// Run with: node --experimental-strip-types --no-warnings halfway.mjs ... (imports the worktree lib)
// Env LIB=<path to lib/geo/halfway.ts>, DATA=<path to lib/geo/halfway-cities.json>.
// Plays today's Halfway: search checks (osaka, sao paulo, zurich), pair 1 wrong then exact,
// pair 2 three misses, reload keeps progress, pairs 3-5, end screen (total, strip, share), free play.
// Halfway writes nothing to the server (localStorage only); non-GET /api calls are blocked anyway.
import fs from 'fs';
import { chromium } from 'playwright';
const [base, out, vn, videoDir] = process.argv.slice(2);
const H = await import(process.env.LIB);
const pool = JSON.parse(fs.readFileSync(process.env.DATA, 'utf8'));
const vp = vn === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const date = new Date().toISOString().slice(0, 10);
const pairs = H.dailyPairs(pool, date);
const answers = pairs.map(p => H.closestCity(H.greatCircleMidpoint(pool[p.a], pool[p.b]), pool).index);
const log = (...a) => console.log(...a);
log('pairs', pairs.map((p, i) => `${pool[p.a].name}-${pool[p.b].name} => ${pool[answers[i]].name}`).join('; '));

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: vp, hasTouch: vn === 'mobile', isMobile: vn === 'mobile', permissions: ['clipboard-read', 'clipboard-write'], ...(videoDir ? { recordVideo: { dir: videoDir, size: vp } } : {}) });
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
await ctx.addInitScript(() => { window.__shared = null; if (matchMedia('(pointer: coarse)').matches) navigator.share = async (d) => { window.__shared = d; }; });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
await p.goto(base + '/geo/halfway', { waitUntil: 'load', timeout: 120000 });
const inp = p.getByTestId('halfway-input');
await inp.waitFor({ timeout: 120000 });
await p.waitForTimeout(2500); // map tiles
const shot = (n) => p.screenshot({ path: `${out}/${n}-${vn}.png` });
const overflow = async (tag) => { const w = await p.evaluate(() => document.documentElement.scrollWidth); log(tag, 'scrollWidth', w, w <= vp.width ? 'OK' : 'OVERFLOW'); };
await shot('01-first'); await overflow('first');
log('pair label', await p.getByTestId('halfway-pair').innerText(), '| title has', pool[pairs[0].a].name, (await p.locator('body').innerText()).includes(`${pool[pairs[0].a].name} →`) ? 'OK' : 'MISSING');

for (const [q, want] of [['osaka', 'Osaka, Japan'], ['sao paulo', 'São Paulo, Brazil'], ['zurich', 'Zürich, Switzerland']]) {
  await inp.fill(q); await p.waitForTimeout(300);
  const s = await p.getByTestId('halfway-suggestion').allInnerTexts();
  log('search', q, '->', s.slice(0, 3).join(' | '), s.some(x => x.includes(want)) ? 'OK' : 'FAIL');
  if (q === 'sao paulo') await shot('02-suggest');
}
await inp.fill('');

async function guess(ci) {
  const c = pool[ci];
  const words = c.name.split(' ');
  await inp.fill(c.name); await p.waitForTimeout(300);
  const opt = p.getByTestId('halfway-suggestion').filter({ hasText: `${c.name}, ${c.country}` }).first();
  if (await opt.count()) await opt.click(); else { log('no suggestion for', c.name, words.length); await inp.press('Enter'); }
  await p.waitForTimeout(350);
}
// wrong guesses: big cities far away from the midpoint, never the answer
function wrong(i, n) {
  const mid = H.greatCircleMidpoint(pool[pairs[i].a], pool[pairs[i].b]);
  return pool.map((c, k) => k).filter(k => pool[k].pop > 3e6 && k !== answers[i] && H.haversineKm(pool[k], mid) > 1500).slice(0, n);
}
const expectKm = [];
// Pair 1: one miss, then exact
await guess(wrong(0, 1)[0]);
const g1 = await p.getByTestId('halfway-guess').first().innerText();
log('pair1 miss row', g1.replace(/\n/g, ' / '));
await shot('03-guess');
await guess(answers[0]);
log('pair1 score', await p.getByTestId('halfway-score').innerText(), '(expect 0 km)');
await shot('04-exact'); expectKm.push(0);
await p.getByTestId('halfway-next').click(); await p.waitForTimeout(1200);
// Pair 2: three misses
const w2 = wrong(1, 3);
for (const k of w2) await guess(k);
const mid2 = H.greatCircleMidpoint(pool[pairs[1].a], pool[pairs[1].b]);
expectKm.push(Math.min(...w2.map(k => H.haversineKm(pool[k], mid2))));
log('pair2 reveal', (await p.getByTestId('halfway-reveal').innerText()).replace(/\n/g, ' / '));
await shot('05-reveal'); await overflow('reveal');
await p.getByTestId('halfway-next').click(); await p.waitForTimeout(800);
// Reload keeps progress
await p.reload({ waitUntil: 'load' }); await inp.waitFor({ timeout: 60000 }); await p.waitForTimeout(1500);
log('after reload', await p.getByTestId('halfway-pair').innerText(), '(expect Pair 3 of 5)');
// Pair 3 exact, 4 and 5 one miss + give the rest
await guess(answers[2]); expectKm.push(0);
await p.getByTestId('halfway-next').click(); await p.waitForTimeout(800);
for (const i of [3, 4]) {
  const ws = wrong(i, 3); for (const k of ws) await guess(k);
  const mid = H.greatCircleMidpoint(pool[pairs[i].a], pool[pairs[i].b]);
  expectKm.push(Math.min(...ws.map(k => H.haversineKm(pool[k], mid))));
  if (i === 4) { await shot('06-trap-reveal'); log('trap reveal', (await p.getByTestId('halfway-reveal').innerText()).replace(/\n/g, ' / ')); }
  await p.getByTestId('halfway-next').click(); await p.waitForTimeout(800);
}
const total = Math.round(expectKm.reduce((a, b) => a + b, 0));
await p.getByTestId('halfway-result').waitFor();
await shot('07-result'); await overflow('result');
const tot = await p.getByTestId('halfway-total').innerText();
log('total', tot, 'expect ~', total.toLocaleString('en-GB'), 'km');
log('strip', await p.getByTestId('halfway-strip').innerText(), 'rows', await p.getByTestId('halfway-row').count());
const sb = await p.getByTestId('halfway-share').boundingBox();
log('share bottom', Math.round(sb.y + sb.height), sb.y + sb.height <= vp.height ? 'above fold' : 'BELOW FOLD');
await p.getByTestId('halfway-share').click(); await p.waitForTimeout(400);
const shared = vn === 'mobile' ? (await p.evaluate(() => window.__shared))?.text : await p.evaluate(() => navigator.clipboard.readText());
log('share text', JSON.stringify(shared));
log('localStorage', await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('halfway')).map(k => k + '=' + localStorage.getItem(k)).join(' ; ')));
// Free play
await p.getByTestId('halfway-free').click(); await p.waitForTimeout(1500);
log('free play', await p.getByTestId('halfway-pair').innerText());
await shot('08-free');
log('page errors', errors.length ? errors : 'none');
await ctx.close(); await b.close();
