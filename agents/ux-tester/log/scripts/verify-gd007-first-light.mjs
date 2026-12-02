// verify-gd007-first-light.mjs <base> <outDir> mobile|desktop [videoDir]
// UX Tester copy of agents/builder/log/scripts/first-light.mjs plus: geo hub card, hard-set trap,
// real touch drag on mobile (CDP), arrow sizes, reload after set 1 (no resubmit), wrong-mark text.
// Run: node --experimental-strip-types --no-warnings first-light.mjs ...
// Env LIB=<copy of lib/geo/first-light.ts with .ts import suffixes>, DATA=<halfway-cities.json>.
// Plays today's First Light: fit check, set 1 by drag to the right order, set 2 by arrows,
// reload keeps progress, set 3 left wrong, result (total, strip, share), free play on 21 June,
// then reduced motion (no sweep). localStorage only; non-GET /api calls are blocked.
import fs from 'fs';
import { chromium } from 'playwright';
const [base, out, vn, videoDir] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const F = await import(process.env.LIB);
const pool = JSON.parse(fs.readFileSync(process.env.DATA, 'utf8'));
const vp = vn === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const date = new Date().toISOString().slice(0, 10);
const sets = F.dailySets(pool, date);
const answers = sets.map(s => F.answerOrder(s).map(i => pool[i].name));
const log = (...a) => console.log(...a);
let fails = 0;
const check = (ok, ...a) => { if (!ok) fails++; log(ok ? 'OK  ' : 'FAIL', ...a); };
sets.forEach((s, k) => log(`set ${k + 1} ${s.level}: shown ${s.cities.map(c => pool[c.i].name).join(', ')} | answer ${answers[k].join(', ')} | lonDiff ${F.positionsDiffer(F.answerOrder(s), F.longitudeOrder(pool, s))}`));

const b = await chromium.launch();
const mk = (extra = {}) => b.newContext({ viewport: vp, hasTouch: vn === 'mobile', isMobile: vn === 'mobile', permissions: ['clipboard-read', 'clipboard-write'], ...extra });
const ctx = await mk(videoDir ? { recordVideo: { dir: videoDir, size: vp } } : {});
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
await ctx.addInitScript(() => { window.__shared = null; if (matchMedia('(pointer: coarse)').matches) navigator.share = async (d) => { window.__shared = d; }; });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
p.on('console', m => { if (m.text().includes('[first-light]')) log('console:', m.text()); });
check(F.positionsDiffer(F.answerOrder(sets[2]), F.longitudeOrder(pool, sets[2])) >= 2 || sets[2].level !== 'Hard', 'hard set trap: differs from longitude order', F.positionsDiffer(F.answerOrder(sets[2]), F.longitudeOrder(pool, sets[2])));
await p.goto(base + '/geo', { waitUntil: 'load', timeout: 120000 });
const hubLink = p.getByTestId('geo-card-first-light');
check(await hubLink.count() === 1, 'geo hub has a First Light card');
await p.screenshot({ path: `${out}/00-hub-${vn}.png`, fullPage: true });
await hubLink.click();
await p.waitForURL('**/geo/first-light', { timeout: 60000 });
await p.getByTestId('fl-lock').waitFor({ timeout: 120000 });
await p.waitForTimeout(2500);
const shot = (n) => p.screenshot({ path: `${out}/${n}-${vn}.png` });
const order = () => p.getByTestId('fl-card').evaluateAll(els => els.map(e => e.getAttribute('data-city')));

// Fit: map, 5 cards and Lock in visible without scrolling
const lock = await p.getByTestId('fl-lock').boundingBox();
const map = await p.getByTestId('fl-map').boundingBox();
check(lock.y + lock.height <= vp.height, 'fit: lock bottom', Math.round(lock.y + lock.height), '<=', vp.height, '| map', Math.round(map.width) + 'x' + Math.round(map.height));
const sw = await p.evaluate(() => document.documentElement.scrollWidth);
check(sw <= vp.width, 'no horizontal overflow', sw);
check((await order()).join() === sets[0].cities.map(c => pool[c.i].name).join(), 'set 1 shown order matches lib');
await shot('01-first');

const ub = await p.getByTestId('fl-card').nth(1).getByTestId('fl-up').boundingBox();
check(ub.height >= 44 && ub.width >= 40, 'arrow button size', Math.round(ub.width) + 'x' + Math.round(ub.height));
check(await p.getByTestId('fl-card').nth(0).getByTestId('fl-up').isDisabled(), 'top card up arrow disabled');
if (vn === 'mobile') {
  // Real touch drag: move card 2 above card 1 with CDP touch events
  const before = await order();
  const cdp = await ctx.newCDPSession(p);
  const hb = await p.getByTestId('fl-card').nth(1).getByTestId('fl-handle').boundingBox();
  const x = hb.x + hb.width / 2, y = hb.y + hb.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let s = 1; s <= 8; s++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - s * 8 }] }); await p.waitForTimeout(30); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(300);
  const after = await order();
  check(after[0] === before[1] && after[1] === before[0], 'touch drag swaps cards 1 and 2', after.join(', '));
  const sy = await p.evaluate(() => window.scrollY);
  check(sy === 0, 'touch drag does not scroll the page', sy);
}
// Set 1: drag by handle into the right order
async function dragTo(k) {
  for (let pos = 0; pos < 5; pos++) {
    const cur = await order();
    const j = cur.indexOf(answers[k][pos]);
    if (j === pos) continue;
    const h = p.getByTestId('fl-card').nth(j).getByTestId('fl-handle');
    const bb = await h.boundingBox();
    const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
    await p.mouse.move(x, y); await p.mouse.down();
    await p.mouse.move(x, y - (j - pos) * 58, { steps: 8 });
    if (k === 0 && pos === 0) await shot('02-dragging');
    await p.mouse.up(); await p.waitForTimeout(250);
  }
}
await dragTo(0);
check((await order()).join() === answers[0].join(), 'set 1 drag order', (await order()).join(', '));
await p.getByTestId('fl-lock').click();
await p.waitForTimeout(1800);
const nightMid = await p.getByTestId('fl-night').count();
const litMid = await p.locator('[data-testid="fl-dot"][data-lit="1"]').count();
await shot('03-reveal-mid');
check(nightMid === 1, 'night overlay during sweep, lit mid-sweep', litMid);
await p.getByTestId('fl-reveal').waitFor({ timeout: 8000 });
check(await p.locator('[data-testid="fl-dot"][data-lit="1"]').count() === 5, 'all 5 lit after sweep');
const s1 = await p.getByTestId('fl-score').innerText();
check(s1.startsWith('6/6'), 'set 1 score', s1);
check((await p.getByTestId('fl-time').count()) === 5, 'UTC times shown', (await p.getByTestId('fl-time').first().innerText()));
await shot('04-reveal-done');
const marks = await p.getByTestId('fl-mark').allInnerTexts();
check(marks.length === 5 && marks.every(m => m === '✓'), 'set 1 all ticks', marks.join(' '));
await p.reload({ waitUntil: 'load' });
await p.getByTestId('fl-set').waitFor({ timeout: 60000 });
const lbl1 = await p.getByTestId('fl-set').innerText();
check(lbl1.startsWith('Set 2 of 3') || (await p.getByTestId('fl-reveal').count()) === 1, 'reload after set 1: not resubmittable', lbl1);
if (await p.getByTestId('fl-next').count()) await p.getByTestId('fl-next').click();
await p.waitForTimeout(800);

// Set 2: arrows only, then reload before locking: set 1 stays done, set 2 shown
for (let pos = 0; pos < 5; pos++) {
  let cur = await order();
  let j = cur.indexOf(answers[1][pos]);
  while (j > pos) { await p.getByTestId('fl-card').nth(j).getByTestId('fl-up').click(); await p.waitForTimeout(120); j--; }
}
check((await order()).join() === answers[1].join(), 'set 2 arrow order', (await order()).join(', '));
await p.getByTestId('fl-lock').click();
await p.getByTestId('fl-reveal').waitFor({ timeout: 8000 });
check((await p.getByTestId('fl-score').innerText()).startsWith('6/6'), 'set 2 score');
await p.reload({ waitUntil: 'load' });
await p.getByTestId('fl-set').waitFor({ timeout: 60000 });
const lbl = await p.getByTestId('fl-set').innerText();
check(lbl.startsWith('Set 3 of 3'), 'reload resumes at', lbl);

// Set 3: lock in the shown order (deliberately not the answer)
const shown3 = await order();
const exp3 = F.scoreOrder(sets[2].cities.map(c => c.i), F.answerOrder(sets[2])).points;
await p.getByTestId('fl-lock').click();
await p.getByTestId('fl-reveal').waitFor({ timeout: 8000 });
const s3 = await p.getByTestId('fl-score').innerText();
check(s3.startsWith(`${exp3}/6`), 'set 3 score', s3, 'expected', exp3, '| shown', shown3.join(', '));
const m3 = await p.getByTestId('fl-mark').allInnerTexts();
const a3 = answers[2];
check(m3.every((m, k) => m === '✓' ? shown3[k] === a3[k] : m === `✗ #${a3.indexOf(shown3[k]) + 1}`), 'set 3 marks point to the right slot', m3.join(' '));
await shot('04b-set3-wrong');
await p.getByTestId('fl-next').click();
await p.getByTestId('fl-result').waitFor({ timeout: 5000 });
await p.waitForTimeout(400);
const total = await p.getByTestId('fl-total').innerText();
check(total === `${12 + exp3}/18`, 'total', total);
await shot('05-result');
await p.getByTestId('fl-share').click(); await p.waitForTimeout(600);
const sharedText = vn === 'mobile' ? (await p.evaluate(() => window.__shared))?.text : await p.evaluate(() => navigator.clipboard.readText());
check(!!sharedText && sharedText.includes('First Light #') && sharedText.includes('topbinsfooty.com/geo/first-light'), 'share text:', JSON.stringify(sharedText));
// Reload on result: no set can be redone
await p.reload({ waitUntil: 'load' });
await p.getByTestId('fl-result').waitFor({ timeout: 60000 });
check((await p.getByTestId('fl-lock').count()) === 0, 'finished day: no Lock in after reload');

// Free play: 21 June
await p.getByTestId('fl-free').click();
await p.getByTestId('fl-date').fill('2026-06-21');
await p.waitForTimeout(800);
check((await p.getByTestId('fl-set').innerText()).includes('2026-06-21'), 'free play date', await p.getByTestId('fl-set').innerText());
await shot('06-free');
await p.getByTestId('fl-lock').click();
await p.getByTestId('fl-reveal').waitFor({ timeout: 8000 });
await shot('07-free-reveal');
await p.getByTestId('fl-next').click(); await p.waitForTimeout(500);
check((await p.getByTestId('fl-lock').count()) === 1, 'free play New set gives a fresh set');
await ctx.close();

// Reduced motion: reveal appears at once
const ctx2 = await mk({ reducedMotion: 'reduce' });
const p2 = await ctx2.newPage();
await p2.goto(base + '/geo/first-light', { waitUntil: 'load', timeout: 120000 });
await p2.getByTestId('fl-lock').waitFor({ timeout: 60000 });
await p2.getByTestId('fl-lock').click();
const t0 = Date.now();
await p2.getByTestId('fl-reveal').waitFor({ timeout: 3000 }).catch(() => {});
check(Date.now() - t0 < 1000, 'reduced motion: result without sweep in', Date.now() - t0, 'ms');
await ctx2.close();
await b.close();
check(errors.length === 0, 'page errors', errors.join(' | '));
log(fails ? `${fails} FAILED` : 'ALL OK');
