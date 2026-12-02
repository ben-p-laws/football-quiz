// verify-008-contrast.mjs <base> <mobile|desktop>: picker contrast with the real (composited) panel bg; keyboard from first row with mouse away.
import { chromium } from 'playwright';
const [BASE, vn] = process.argv.slice(2);
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: vp });
await ctx.addInitScript(() => { localStorage.setItem('golf_rules_seen','1') });
await ctx.route(/\/api\//, r => r.request().method()!=='GET' ? r.fulfill({ status:200, contentType:'application/json', body:'{}' }) : r.continue());
const p = await ctx.newPage();
await p.goto(`${BASE}/football-golf`, { waitUntil:'load' });
await p.getByText('Solo round').first().click({ timeout: 120000 });
await p.getByRole('button', { name: 'Real course' }).click();
await p.locator('select').selectOption('augusta');
await p.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 60000 });
const inp = p.locator('input[placeholder^="Player 1"]'); await inp.waitFor({ timeout: 60000 });
const r = await p.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const v = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  // paint the bg stack of the input bottom-up onto the canvas
  const stack = []; let e = document.querySelector('input[placeholder^="Player 1"]').parentElement;
  while (e) { stack.push(getComputedStyle(e).backgroundColor); e = e.parentElement; }
  const over = (layers) => { cv.clearRect(0,0,1,1); cv.fillStyle='#000'; cv.fillRect(0,0,1,1); for (const c of layers) { cv.fillStyle=c; cv.fillRect(0,0,1,1); } return [...cv.getImageData(0,0,1,1).data].slice(0,3); };
  const base = stack.reverse();
  const lum = a => { const f = c => { c /= 255; return c <= .03928 ? c/12.92 : ((c+.055)/1.055)**2.4; }; return .2126*f(a[0])+.7152*f(a[1])+.0722*f(a[2]); };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return +((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2); };
  const panel = over(base), p3 = over([...base, v('--color-paper-3')]), dis = over([...base, 'rgb(255 255 255 / .08)']);
  return { stack: base.filter(c=>!/0, 0, 0, 0\)$/.test(c)), panel, p3,
    'muted on paper-3 (empty placeholder)': cr(over([...base, v('--color-paper-3'), v('--color-muted')]), p3),
    'white35 on panel (inactive placeholder)': cr(over([...base, 'rgb(255 255 255 / .35)']), panel),
    'ink-2 on paper-3 (rows)': cr(over([...base, v('--color-paper-3'), v('--color-ink-2')]), p3),
    'muted on paper-3 (empty state)': cr(over([...base, v('--color-paper-3'), v('--color-muted')]), p3),
    'white35 on white08 (Take Shot disabled)': cr(over([...base, 'rgb(255 255 255 / .08)', 'rgb(255 255 255 / .35)']), dis),
    'error on panel': cr(over([...base, v('--color-error')]), panel),
    'old #dc2626 on panel': cr(over([...base, '#dc2626']), panel),
  };
});
console.log('CONTRAST', JSON.stringify(r));
// keyboard from default (mouse parked away)
await p.mouse.move(2, 2);
for (let t=0;t<10;t++){ await inp.fill(''); await inp.click(); await inp.pressSequentially('Sa',{delay:60}); if (await p.locator('.fg-pick-opt').first().waitFor({timeout:3000}).then(()=>true).catch(()=>false)) break; }
await p.mouse.move(2, 2); await p.waitForTimeout(300);
await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowUp');
const want = await p.locator('.fg-pick-opt').nth(1).textContent();
await p.keyboard.press('Enter'); await p.waitForTimeout(300);
console.log('KEYBOARD', JSON.stringify({ want, got: await inp.inputValue() }));
await b.close();
