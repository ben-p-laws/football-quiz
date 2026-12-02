// tenables-modes.mjs <base> <outDir> [videoDir]: mobile 390x844. Past date (eyebrow + share text use it),
// Random (end state, Replay), Build your own (generate, Share this quiz). With videoDir: records a daily loss demo.
import { chromium } from 'playwright';
const [base, out, vid] = process.argv.slice(2);
const vp = { width: 390, height: 844 };
const api = await (await fetch(base + '/api/tenables')).json();
const b = await chromium.launch();
const mk = async (rec) => {
  const ctx = await b.newContext({ viewport: vp, hasTouch: true, isMobile: true, ...(rec ? { recordVideo: { dir: rec, size: vp } } : {}) });
  await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
  await ctx.addInitScript(() => { window.__shared = null; navigator.share = async (d) => { window.__shared = d; }; });
  const p = await ctx.newPage();
  await p.goto(base + '/tenables', { waitUntil: 'load', timeout: 90000 });
  await p.getByPlaceholder('Type a player name...').waitFor({ timeout: 90000 });
  await p.waitForTimeout(600);
  return { ctx, p };
};
const quizOf = async (p) => { const l = (await p.evaluate(() => document.body.innerText)).split('\n').map(s => s.trim()); return api.quizzes.find(z => l.includes(z.label) && l.includes(z.description)); };
const guess = async (p, n, w = 450) => { const i = p.getByPlaceholder('Type a player name...'); await i.fill(n); await p.waitForTimeout(250); await i.press('Enter'); await p.waitForTimeout(w); };
// past date
{ const { ctx, p } = await mk();
  const opts = await p.getByTestId('tq-date').locator('option').evaluateAll(o => o.map(x => x.value));
  await p.getByTestId('tq-date').selectOption(opts[2]); await p.waitForTimeout(600);
  const q = await quizOf(p); await p.getByRole('button', { name: /give up/i }).click(); await p.waitForTimeout(400);
  await p.getByTestId('tq-share').click(); await p.waitForTimeout(200);
  console.log('past', opts[2], q?.label, JSON.stringify(await p.evaluate(() => window.__shared)), (await p.getByTestId('tq-result').innerText()).split('\n')[0]);
  await p.screenshot({ path: `${out}/pastdate-mobile.png` }); await ctx.close(); }
// random
{ const { ctx, p } = await mk();
  await p.getByRole('tab', { name: 'Random' }).click(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/random-mobile.png` });
  for (let i = 0; i < 3; i++) await guess(p, api._allPlayers[200 + i * 41]);
  console.log('random end', (await p.getByTestId('tq-result').innerText()).replace(/\n/g, ' | '), 'share btn:', await p.getByTestId('tq-share').count(), 'replay:', await p.getByRole('button', { name: 'Replay' }).count());
  await p.screenshot({ path: `${out}/random-end-mobile.png` }); await ctx.close(); }
// custom
{ const { ctx, p } = await mk();
  await p.getByRole('tab', { name: 'Build your own' }).click(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/custom-empty-mobile.png` });
  await p.getByRole('button', { name: 'Generate quiz' }).click(); await p.getByPlaceholder('Type a player name...').waitFor({ timeout: 60000 }); await p.waitForTimeout(500);
  console.log('custom share btn:', await p.getByRole('button', { name: 'Share this quiz' }).count());
  await p.screenshot({ path: `${out}/custom-mobile.png` }); await ctx.close(); }
// demo
if (vid) { const { ctx, p } = await mk(vid); const q = await quizOf(p);
  await guess(p, q.answers[0].display, 900); await guess(p, q.answers[3].display, 900); await guess(p, 'Adie Mike', 900);
  await guess(p, q.answers[6].display, 900); await guess(p, api._allPlayers[150], 900); await guess(p, api._allPlayers[260], 1500);
  await p.getByTestId('tq-share').click(); await p.waitForTimeout(1500); await p.mouse.wheel(0, 500); await p.waitForTimeout(1500);
  await ctx.close(); console.log('demo recorded'); }
await b.close();
