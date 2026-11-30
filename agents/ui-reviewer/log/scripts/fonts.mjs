import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
for (const r of ['/around-the-world','/minimise','/geo','/']) {
  await p.goto('http://localhost:3000'+r, { waitUntil:'load' }); await p.waitForTimeout(2500);
  const info = await p.evaluate(() => {
    const h = document.querySelector('h1,h2'); const cs = h ? getComputedStyle(h) : null;
    return { h: h?.textContent?.slice(0,30), hf: cs?.fontFamily, bodyF: getComputedStyle(document.body).fontFamily, bodyBg: getComputedStyle(document.body).backgroundColor,
      fonts: [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).filter((v,i,a)=>a.indexOf(v)===i) };
  });
  console.log(r, JSON.stringify(info));
}
await b.close();
