// fonts2.mjs <base> <outDir>: per route x viewport: heading/body font, body bg, loaded fonts, google font requests, screenshot.
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2);
const routes = process.env.ROUTES ? process.env.ROUTES.split(',') : ['/','/football-golf','/around-the-world','/minimise','/geo','/tenables','/grid','/teammates','/perfect10','/countdown','/bingo','/stat-clash','/blackjack','/fpl-draft'];
const b = await chromium.launch();
for (const [vn, vp] of [['mobile',{width:390,height:844}],['desktop',{width:1440,height:900}]]) {
  const ctx = await b.newContext({ viewport: vp });
  await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({status:200, body:'{}'}));
  const p = await ctx.newPage(); let gf = 0; p.on('request', r => { if (/fonts\.(googleapis|gstatic)/.test(r.url())) gf++; });
  for (const r of routes) {
    gf = 0;
    try { await p.goto(base+r, { waitUntil:'load', timeout: 60000 }); } catch(e) { console.log(vn, r, 'ERR', e.message.split('\n')[0]); continue; }
    await p.waitForTimeout(3000);
    const info = await p.evaluate(() => {
      const hs = [...document.querySelectorAll('h1,h2,h3')].map(h => getComputedStyle(h).fontFamily.split(',')[0]);
      const odd = [...document.querySelectorAll('body *')].map(e => getComputedStyle(e).fontFamily).filter(f => !/Inter|inherit|monospace|Geist/i.test(f) && f);
      return { heads: [...new Set(hs)], bodyF: getComputedStyle(document.body).fontFamily.split(',')[0], bodyBg: getComputedStyle(document.body).backgroundColor,
        loaded: [...new Set([...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family))], oddFonts: [...new Set(odd)].slice(0,4) };
    });
    console.log(vn, r, JSON.stringify({...info, googleReqs: gf}));
    await p.screenshot({ path: `${out}/${vn}${r==='/'?'-home':r.replace(/\//g,'-')}.png` });
  }
  await ctx.close();
}
await b.close();
