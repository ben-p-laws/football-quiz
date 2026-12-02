// tenables-result.mjs <base> <outDir> mobile|desktop [tag]
// Daily Tenables: first, suggest, mid, win, lose, give up, clues. On the end states checks the
// result block (tq-result/tq-score/tq-share), share text (clipboard on desktop, stubbed navigator.share
// on mobile), and that score + Share sit above the fold. Works on main too (testids missing -> logged).
// Tenables writes nothing to the server (daily state is localStorage); non-GET /api calls are blocked anyway.
import { chromium } from 'playwright';
const [base, out, vn, tag = ''] = process.argv.slice(2);
const vp = vn === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const api = await (await fetch(base + '/api/tenables')).json();
const b = await chromium.launch();
const sfx = `${tag}${vn}`;
async function run(kind) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: vn === 'mobile', isMobile: vn === 'mobile', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
  await ctx.addInitScript(() => {
    window.__shared = null;
    if (matchMedia('(pointer: coarse)').matches) navigator.share = async (d) => { window.__shared = d; };
  });
  const p = await ctx.newPage();
  await p.goto(base + '/tenables', { waitUntil: 'load', timeout: 90000 });
  const inp = p.getByPlaceholder('Type a player name...');
  await inp.waitFor({ timeout: 90000 });
  await p.waitForTimeout(800);
  const lines = (await p.evaluate(() => document.body.innerText)).split('\n').map(s => s.trim());
  const q = api.quizzes.find(z => lines.includes(z.label) && lines.includes(z.description));
  const guess = async (name) => { await inp.fill(name); await p.waitForTimeout(250); await inp.press('Enter'); await p.waitForTimeout(450); };
  const shot = async (n, full) => { await p.screenshot({ path: `${out}/${n}-${sfx}.png` }); if (full) await p.screenshot({ path: `${out}/${n}-full-${sfx}.png`, fullPage: true }); };
  const endCheck = async () => {
    const res = {};
    for (const id of ['tq-score', 'tq-share']) {
      const l = p.getByTestId(id);
      if (await l.count()) { const bb = await l.boundingBox(); res[id] = { text: (await l.innerText()).trim(), bottom: Math.round(bb.y + bb.height), aboveFold: bb.y + bb.height <= vp.height }; }
      else res[id] = 'missing';
    }
    const body = await p.evaluate(() => document.body.innerText);
    res.foundAll10Count = (body.match(/found all 10/gi) || []).length;
    res.redEls = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e => { const c = getComputedStyle(e); return /239, 68, 68|220, 38, 38/.test(c.color + c.backgroundColor + c.borderTopColor); }).length);
    if (res['tq-share'] !== 'missing') {
      await p.getByTestId('tq-share').click(); await p.waitForTimeout(300);
      res.shareBtnAfter = (await p.getByTestId('tq-share').innerText()).trim();
      res.shared = await p.evaluate(() => window.__shared);
      if (!res.shared) res.clipboard = await p.evaluate(() => navigator.clipboard.readText()).catch(e => 'ERR ' + e.message);
    }
    console.log(kind, JSON.stringify(res));
  };
  console.log(kind, 'quiz', q?.label);
  if (kind === 'first') { await shot('first'); await inp.fill(q.answers[0].display.slice(0, 4)); await p.waitForTimeout(600); await shot('suggest'); }
  if (kind === 'mid') { await guess(q.answers[2].display); await shot('mid-right'); await guess('Adie Mike'); await shot('mid', true); }
  if (kind === 'win') { await guess('Adie Mike'); for (const a of q.answers) await guess(a.display); await p.waitForTimeout(800); await shot('win', true); await endCheck(); }
  if (kind === 'lose') { await guess(q.answers[0].display); await guess(q.answers[4].display); for (let i = 0; i < 3; i++) await guess(api._allPlayers[100 + i * 37]); await p.waitForTimeout(800); await shot('lose', true); await endCheck(); }
  if (kind === 'giveup') {
    await guess(q.answers[1].display);
    await p.getByRole('button', { name: /give up/i }).click(); await p.waitForTimeout(600); await shot('giveup', true); await endCheck();
    const sc = p.getByRole('button', { name: /show clues/i }); if (await sc.count()) { await sc.click(); await p.waitForTimeout(300); await shot('giveup-clues', true); }
  }
  await ctx.close();
}
for (const k of ['first', 'mid', 'win', 'lose', 'giveup']) { try { await run(k); } catch (e) { console.log(k, 'ERR', e.message.split('\n')[0]); } }
await b.close();
