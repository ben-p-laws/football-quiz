import { chromium } from 'playwright';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({status:200, body:'{}'}));
const p = await ctx.newPage();
const errs=[]; p.on('console', m => { if (m.type()==='error') errs.push(m.text().slice(0,200)) });
await p.goto('http://localhost:3000/grid', { waitUntil:'load', timeout:90000 });
await p.getByRole('button', { name: 'Give Up' }).waitFor({ timeout: 90000 });
console.log(await p.evaluate(() => {
  const d = document.documentElement; const cells=[...document.querySelectorAll('button')].filter(b=>/answers/.test(b.innerText));
  const r = cells.map(c=>{const x=c.getBoundingClientRect(); return [Math.round(x.left),Math.round(x.right),Math.round(x.height)]});
  return JSON.stringify({ scrollW: d.scrollWidth, clientW: d.clientWidth, cells: r.slice(0,3) });
}));
console.log(errs.slice(0,3).join('\n'));
await b.close();
