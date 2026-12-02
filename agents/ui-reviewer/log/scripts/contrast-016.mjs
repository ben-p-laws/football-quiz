// contrast-016.mjs <base> : play a daily loss at 390, then list visible text below 4.5:1 or under 11px.
import { chromium } from 'playwright';
const base = process.argv[2];
const api = await (await fetch(base + '/api/tenables')).json();
const b = await chromium.launch();
for (const stage of ['play', 'end']) {
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.route(/\/api\//, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }));
const p = await ctx.newPage();
await p.goto(base + '/tenables'); const inp = p.getByPlaceholder('Type a player name...'); await inp.waitFor({ timeout: 90000 });
await p.waitForTimeout(800);
const lines = (await p.evaluate(() => document.body.innerText)).split('\n').map(s => s.trim());
const q = api.quizzes.find(z => lines.includes(z.label));
const g = async n => { await inp.fill(n); await p.waitForTimeout(250); await inp.press('Enter'); await p.waitForTimeout(400); };
await g(q.answers[0].display); await g('Adie Mike');
if (stage === 'end') { for (let i = 0; i < 2; i++) await g(api._allPlayers[100 + i * 37]); await p.waitForTimeout(800); }
const sc = p.getByRole('button', { name: /show clues/i }); if (await sc.count()) { await sc.click(); await p.waitForTimeout(300); }
const bad = await p.evaluate(() => {
  const parse = s => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const bg = el => { let cs = [10, 15, 30]; const stack = []; for (let e = el; e; e = e.parentElement) stack.push(e); for (const e of stack.reverse()) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length >= 3) { const a = c.length > 3 ? c[3] : 1; cs = cs.map((v, i) => v * (1 - a) + c[i] * a); } } return cs; };
  const out = [];
  for (const el of document.querySelectorAll('main *, body > div *')) {
    const t = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
    if (!t || !el.offsetParent) continue;
    const s = getComputedStyle(el); const fg = parse(s.color); const op = +s.opacity;
    const B = bg(el); const F = fg.slice(0, 3).map((v, i) => v * (fg[3] ?? 1) * op + B[i] * (1 - (fg[3] ?? 1) * op));
    const L1 = lum(F), L2 = lum(B); const cr = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const fs = parseFloat(s.fontSize);
    if (cr < 4.5 || fs < 11) out.push(`${t.slice(0, 30)} | ${fs}px | ${cr.toFixed(2)}`);
  }
  return [...new Set(out)];
});
console.log(stage, bad.length ? bad.join('\n  ') : 'none');
await ctx.close(); }
await b.close();
