// verify-gd001-route-map.mjs <base> <outDir> mobile|desktop
// node --experimental-strip-types --no-warnings, env LIB, DATA (worktree lib/route-map.ts, data/route-map/careers.json)
// Extra checks beyond the Builder's route-map.mjs: home card, free-play loss path, mode switch keeps state,
// no-match Enter message, duplicate suggestions, daily loss resets streak, Roberto Carlos data row.
import fs from 'fs';
import { chromium } from 'playwright';
const [base, out, vn] = process.argv.slice(2);
const L = await import(process.env.LIB);
const all = JSON.parse(fs.readFileSync(process.env.DATA, 'utf8'));
const vp = vn === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
fs.mkdirSync(out, { recursive: true });
const date = new Date().toISOString().slice(0, 10);
const ans = L.dailyCareer(all, date);
let pass = 0, fail = 0;
const ok = (name, c, extra = '') => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', name, extra); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: vp, hasTouch: vn === 'mobile', isMobile: vn === 'mobile' });
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
const p = await ctx.newPage();
const errors = [], warns = [];
p.on('pageerror', e => errors.push(String(e)));
p.on('console', m => { if (m.type() === 'error') warns.push(m.text().slice(0, 140)); });
const shot = n => p.screenshot({ path: `${out}/${n}-${vn}.png`, fullPage: true });
const ow = async () => (await p.evaluate(() => document.documentElement.scrollWidth)) <= vp.width;
const pick = async (name) => {
  await p.getByTestId('rm-input').fill(L.fold(name).slice(0, 7)); await p.waitForTimeout(250);
  await p.getByTestId('rm-suggestion').filter({ hasText: name }).first().dispatchEvent('mousedown'); await p.waitForTimeout(350);
};

// Home card
await p.goto(base + '/', { waitUntil: 'load', timeout: 120000 }); await p.waitForTimeout(1500);
const card = p.getByRole('button', { name: /Route Map/ }).first();
ok('home card present', await card.count() > 0);
await card.scrollIntoViewIfNeeded(); await card.screenshot({ path: `${out}/home-card-${vn}.png` }).catch(() => {});
await card.click(); await p.getByTestId('rm-input').waitFor({ timeout: 120000 });
ok('home card opens /route-map', p.url().endsWith('/route-map'));
await p.waitForTimeout(2000);

// Daily: no-match message, 1 wrong guess, then switch to free play and back
await p.getByTestId('rm-input').fill('zzqx'); await p.getByTestId('rm-input').press('Enter');
ok('no-match Enter message', (await p.getByTestId('rm-msg').innerText()).includes('No player'));
const wrongs = all.filter(c => c.id !== ans.id).slice(10, 16);
await pick(wrongs[0].name);
ok('daily wrong guess counted', await p.getByTestId('rm-guess').count() === 1);
await p.getByTestId('rm-mode-free').click(); await p.waitForTimeout(800);
const freeTitle = await p.getByTestId('rm-title').innerText();
ok('free play opens fresh', freeTitle.startsWith('Free play') && await p.getByTestId('rm-guess').count() === 0, freeTitle);
// Free play loss: 5 wrong
const fa = (await p.getByTestId('rm-title').innerText());
const freeAnsDots = await p.getByTestId('rm-dot').count();
let used = 0;
for (const w of all.slice(40, 60)) {
  if (used === 2) break;
  await pick(w.name); used = await p.getByTestId('rm-guess').count();
}
await p.getByTestId('rm-mode-daily').click(); await p.waitForTimeout(800);
ok('back to daily keeps 1 guess', await p.getByTestId('rm-guess').count() === 1);
await p.getByTestId('rm-mode-free').click(); await p.waitForTimeout(800);
ok('back to free keeps its 2 guesses', await p.getByTestId('rm-guess').count() === 2 && (await p.getByTestId('rm-title').innerText()) === fa);
for (const w of all.slice(60, 90)) {
  if (await p.getByTestId('rm-result').count()) break;
  await pick(w.name);
}
await p.waitForTimeout(1800);
ok('free loss shows result', (await p.getByTestId('rm-result').innerText()).includes('Out of guesses'));
ok('free loss strip X/5', (await p.getByTestId('rm-strip').innerText()).includes('X/5'));
ok('free loss no streak line', await p.getByTestId('rm-streak').count() === 0);
ok('no overflow on loss', await ow());
await shot('free-loss');
await p.getByTestId('rm-next').click(); await p.waitForTimeout(1500);
ok('next player fresh puzzle', await p.getByTestId('rm-input').count() === 1 && await p.getByTestId('rm-guess').count() === 0);

// Daily loss resets streak (pre-seed streak 3 from yesterday)
await p.evaluate(([d, y]) => { localStorage.setItem('route_map_streak', JSON.stringify({ last: y, count: 3 })); localStorage.removeItem('route_map_daily_' + d); }, [date, L.dayBefore(date)]);
await p.goto(base + '/route-map', { waitUntil: 'load' }); await p.getByTestId('rm-input').waitFor(); await p.waitForTimeout(1500);
for (const w of all.filter(c => c.id !== ans.id).slice(100, 140)) {
  if (await p.getByTestId('rm-result').count()) break;
  await pick(w.name);
}
await p.waitForTimeout(1800);
ok('daily loss names answer', (await p.getByTestId('rm-answer').innerText()) === ans.name);
ok('daily loss streak 0', (await p.getByTestId('rm-streak').innerText()).includes('0 days'));
await shot('daily-loss');
await p.reload({ waitUntil: 'load' }); await p.getByTestId('rm-result').waitFor({ timeout: 30000 });
ok('daily loss survives reload, no guess box', await p.getByTestId('rm-input').count() === 0);

// Duplicate players in suggestions
await p.goto(base + '/route-map?player=Q1939', { waitUntil: 'load' }); await p.getByTestId('rm-input').waitFor(); await p.waitForTimeout(1500);
for (const q of ['buffon', 'pepe']) {
  await p.getByTestId('rm-input').fill(q); await p.waitForTimeout(300);
  const s = await p.getByTestId('rm-suggestion').allInnerTexts();
  ok(`suggestions for "${q}" have no duplicates`, new Set(s).size === s.length, s.join(' | '));
}
await p.getByTestId('rm-input').fill('buffon'); await p.waitForTimeout(300); await shot('dup-buffon');

// Roberto Carlos route
await p.goto(base + '/route-map?player=Q429039', { waitUntil: 'load' }); await p.getByTestId('rm-input').waitFor(); await p.waitForTimeout(1500);
for (let i = 0; i < 4; i++) await pick(all.slice(200 + i * 3)[0].name);
await p.waitForTimeout(500);
const rows = await p.getByTestId('rm-stop').allInnerTexts();
ok('Roberto Carlos stop 1 is not Anzhi "1–2012"', !rows[0].includes('1–2012'), rows[0].replace(/\n/g, ' '));
await shot('roberto-carlos');

ok('no page errors', errors.length === 0, errors.join(' / '));
console.log('console errors:', warns.length ? [...new Set(warns)].join(' || ') : 'none');
console.log(`${vn}: ${pass} pass, ${fail} fail`);
await ctx.close(); await b.close();
