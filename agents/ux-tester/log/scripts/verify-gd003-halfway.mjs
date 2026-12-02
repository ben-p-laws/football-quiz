// verify-gd003-halfway.mjs <base> <outDir> mobile|desktop
// Run from repo root: LIB=<wt>/lib/geo/halfway.ts DATA=<wt>/lib/geo/halfway-cities.json
//   node --experimental-strip-types --no-warnings agents/ux-tester/log/scripts/verify-gd003-halfway.mjs ...
// Plays Halfway as a player: geo hub card, search (osaka/sao paulo/zurich/unknown/duplicate),
// pair 1 miss then exact, pair 2 one miss + reload + two misses, pairs 3-5, end screen, free play.
import fs from 'fs';
import { chromium } from 'playwright';
const [base, out, vn] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const H = await import(process.env.LIB);
const pool = JSON.parse(fs.readFileSync(process.env.DATA, 'utf8'));
const vp = vn === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const date = new Date().toISOString().slice(0, 10);
const pairs = H.dailyPairs(pool, date);
const mids = pairs.map(p => H.greatCircleMidpoint(pool[p.a], pool[p.b]));
const answers = mids.map(m => H.closestCity(m, pool).index);
const log = (...a) => console.log(`[${vn}]`, ...a);
const fails = [];
const check = (ok, what) => { log(ok ? 'PASS' : 'FAIL', what); if (!ok) fails.push(what); };

const find = (n, iso) => pool.findIndex(c => c.name === n && c.iso2 === iso);
const lon = pool[find('London', 'GB')], tok = pool[find('Tokyo', 'JP')];
const lm = H.greatCircleMidpoint(lon, tok); const lc = H.closestCity(lm, pool);
log('London-Tokyo mid', lm.lat.toFixed(1), lm.lng.toFixed(1), '->', pool[lc.index].name, pool[lc.index].country, Math.round(H.haversineKm(pool[lc.index], lm)), 'km');
check(lm.lat > 55 && lm.lng > 60 && lm.lng < 120, 'London-Tokyo midpoint in Siberia');
log('pairs', pairs.map((p, i) => `${pool[p.a].name}-${pool[p.b].name} => ${pool[answers[i]].name}`).join('; '));

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: vp, hasTouch: vn === 'mobile', isMobile: vn === 'mobile', permissions: ['clipboard-read', 'clipboard-write'] });
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
await ctx.addInitScript(() => { window.__shared = null; if (matchMedia('(pointer: coarse)').matches) navigator.share = async (d) => { window.__shared = d; }; });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', e => errors.push(String(e)));
const shot = n => p.screenshot({ path: `${out}/${n}-${vn}.png` });
const noOverflow = async tag => { const w = await p.evaluate(() => document.documentElement.scrollWidth); check(w <= vp.width, `${tag}: no horizontal overflow (scrollWidth ${w})`); };

await p.goto(base + '/geo', { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(1500);
const card = p.getByText('Halfway', { exact: false }).first();
check(await card.count() > 0, 'geo hub shows a Halfway card');
await shot('00-geo-hub');
await card.click(); await p.waitForURL(/\/geo\/halfway/, { timeout: 30000 }).catch(() => {});
check(p.url().includes('/geo/halfway'), 'card opens /geo/halfway');

const inp = p.getByTestId('halfway-input');
await inp.waitFor({ timeout: 120000 }); await p.waitForTimeout(2500);
await shot('01-first'); await noOverflow('first');
const body0 = await p.locator('body').innerText();
check(body0.includes(pool[pairs[0].a].name) && body0.includes(pool[pairs[0].b].name), 'pair 1 names both cities');
check(/Pair 1 of 5/.test(await p.getByTestId('halfway-pair').innerText()), 'shows Pair 1 of 5');
check(/GeoNames/.test(body0), 'attribution line present');
const box = await inp.boundingBox(); check(box && box.y + box.height <= vp.height, `input above the fold (bottom ${box && Math.round(box.y + box.height)})`);

for (const [q, want] of [['osaka', 'Osaka, Japan'], ['sao paulo', 'São Paulo, Brazil'], ['zurich', 'Zürich, Switzerland'], ['st petersburg', 'Saint Petersburg, Russia']]) {
  await inp.fill(q); await p.waitForTimeout(300);
  const s = await p.getByTestId('halfway-suggestion').allInnerTexts();
  check(s.some(x => x.includes(want)), `search "${q}" -> ${s.slice(0, 3).join(' | ')}`);
  if (q === 'sao paulo') await shot('02-suggest');
}
await inp.fill('Xyzzyville'); await inp.press('Enter'); await p.waitForTimeout(300);
check(/No city with that name/.test(await p.locator('body').innerText()), 'unknown city gives a message');
check((await p.getByTestId('halfway-guess').count()) === 0, 'unknown city does not use a guess');
await inp.fill('');

async function guess(ci) {
  const c = pool[ci];
  await inp.fill(c.name); await p.waitForTimeout(300);
  const opt = p.getByTestId('halfway-suggestion').filter({ hasText: `${c.name}, ${c.country}` }).first();
  if (await opt.count()) await opt.click(); else { log('no suggestion for', c.name); fails.push('no suggestion for ' + c.name); await inp.press('Enter'); }
  await p.waitForTimeout(350);
}
const wrong = (i, n) => pool.map((c, k) => k).filter(k => pool[k].pop > 3e6 && k !== answers[i] && H.haversineKm(pool[k], mids[i]) > 1500).slice(0, n);

const w1 = wrong(0, 1)[0];
await guess(w1);
const g1 = await p.getByTestId('halfway-guess').first().innerText();
const km1 = Math.round(H.haversineKm(pool[w1], mids[0]));
const g1n = g1.replace(/[,\s]/g, '');
log('pair1 miss row', g1.replace(/\n/g, ' / '), '| expect ~', km1);
check([km1 - 1, km1, km1 + 1].some(k => g1n.includes(String(k))), 'miss row shows correct km');
check(/[←→↑↓↖↗↘↙]/.test(g1), 'miss row shows an arrow');
await shot('03-guess'); await noOverflow('after guess');
await guess(w1);
check(/already tried/.test(await p.locator('body').innerText()) && (await p.getByTestId('halfway-guess').count()) === 1, 'duplicate guess rejected without using a guess');
await guess(answers[0]);
const sc1 = await p.getByTestId('halfway-score').innerText();
check(/\b0 km/.test(sc1), `exact hit scores 0 km (${sc1.replace(/\n/g, ' ')})`);
await shot('04-exact'); await noOverflow('exact');
await p.getByTestId('halfway-next').click(); await p.waitForTimeout(1000);

const w2 = wrong(1, 3);
await guess(w2[0]);
await p.reload({ waitUntil: 'load' }); await inp.waitFor({ timeout: 60000 }); await p.waitForTimeout(1500);
check(/Pair 2 of 5/.test(await p.getByTestId('halfway-pair').innerText()) && (await p.getByTestId('halfway-guess').count()) === 1, 'reload mid-pair keeps pair 2 and its 1 guess');
await guess(w2[1]); await guess(w2[2]);
const rv = await p.getByTestId('halfway-reveal').innerText();
log('pair2 reveal', rv.replace(/\n/g, ' / '));
check(rv.includes(pool[answers[1]].name), 'reveal names the closest city');
check(await p.getByTestId('halfway-midpoint').count() > 0, 'midpoint drawn on reveal');
await shot('05-reveal'); await noOverflow('reveal');
const nb = await p.getByTestId('halfway-next').boundingBox(); check(nb && nb.y + nb.height <= vp.height, `Next button above the fold (bottom ${nb && Math.round(nb.y + nb.height)})`);
await p.getByTestId('halfway-next').click(); await p.waitForTimeout(800);

await p.reload({ waitUntil: 'load' }); await inp.waitFor({ timeout: 60000 }); await p.waitForTimeout(1500);
check(/Pair 3 of 5/.test(await p.getByTestId('halfway-pair').innerText()), 'reload after pair 2 opens Pair 3 of 5');
await guess(answers[2]);
await p.getByTestId('halfway-next').click(); await p.waitForTimeout(800);
for (const i of [3, 4]) {
  for (const k of wrong(i, 3)) await guess(k);
  if (i === 4) await shot('06-trap-reveal');
  await p.getByTestId('halfway-next').click(); await p.waitForTimeout(800);
}
const end = await p.locator('body').innerText();
log('end screen', end.replace(/\n/g, ' / ').slice(0, 500));
await shot('07-result'); await noOverflow('result');
const sh = p.getByTestId('halfway-share');
const sb = await sh.boundingBox(); check(sb && sb.y + sb.height <= vp.height, `Share above the fold (bottom ${sb && Math.round(sb.y + sb.height)})`);
await sh.click(); await p.waitForTimeout(500);
const text = vn === 'mobile' ? (await p.evaluate(() => window.__shared))?.text : await p.evaluate(() => navigator.clipboard.readText()).catch(() => null);
log('share text', JSON.stringify(text));
check(text && /Halfway \d{4}-\d\d-\d\d/.test(text) && /🎯/.test(text) && /topbinsfooty\.com\/geo\/halfway/.test(text), 'share text has date, strip and link');
await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(3000);
check(await p.getByTestId('halfway-share').count() > 0, 'reload after finishing shows the result screen');
await p.getByTestId('halfway-free').click(); await p.waitForTimeout(1200);
check(await inp.count() > 0, 'Free play opens a new pair');
await shot('08-free'); await noOverflow('free');
check(errors.length === 0, 'no page errors: ' + errors.slice(0, 3).join(' || '));
await b.close();
log('RESULT', fails.length ? 'FAIL ' + JSON.stringify(fails) : 'ALL PASS');
