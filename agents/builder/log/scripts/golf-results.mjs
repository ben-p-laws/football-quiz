// ui-reviewer 010 check (adapted from ui-reviewer golf-score.mjs): solo 3-hole round reaching shot result, OOB, gimme, holed, bunker q, lie, hole result.
// For each state logs the continue button colours, subtext contrast inputs, left panel and hole box rects.
// Usage: BASE=http://localhost:3101 SRC=<worktree> [BUNKER=1] node golf-results.mjs <outDir> mobile|desktop
import { chromium } from 'playwright';
import fs from 'fs';
const [out, vn] = process.argv.slice(2);
const BASE = process.env.BASE || 'http://localhost:3000'; fs.mkdirSync(out,{recursive:true});
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const t0 = Date.now(); const log = (...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s', ...a);
const src = fs.readFileSync((process.env.SRC||'/Users/benlaws/Documents/top-bins')+'/components/FootballGolf.tsx', 'utf8');
const lit = (name) => eval('(' + src.match(new RegExp(`const ${name}[^=]*=\\s*(\\{[\\s\\S]*?\\n\\})`))[1] + ')');
const NAT = lit('NAT_LABELS'), CONT = lit('CONTINENT_LABELS');
const csrc = fs.readFileSync((process.env.SRC||'/Users/benlaws/Documents/top-bins')+'/lib/continents.ts', 'utf8');
const CMAP = eval('(' + csrc.match(/CONTINENT_MAP[^=]*=\s*(\{[\s\S]*?\n\})/)[1] + ')');
const PART = new Set(['van','de','der','den','von','du','le','la','di','da','dos','das','del','el','al','bin','binte','y']);
const initial = n => { const w=n.trim().split(/\s+/); let i=w.length-1; while(i>0&&PART.has(w[i-1].toLowerCase())) i--; return (w[i]??'').charAt(0).toUpperCase(); };
const data = (await (await fetch(`${BASE}/api/football-golf?data=1`)).json()).players;
const meta = await (await fetch(`${BASE}/api/football-golf?meta=1`)).json();
const clubs = [...new Set([...(meta.clubs||[]), ...Object.values(data).flatMap(p=>Object.keys(p.clubGoals||{}))])].sort((a,b)=>b.length-a.length);
log('players', Object.keys(data).length);

function statFn(label, club) {
  const g = (k, ck) => p => club ? (p[ck]?.[club]||0) : (p[k]||0);
  const m = label.match(/^(Goals \+ Assists|Goals) \((since|before) (\d\d)\/\d\d\)$/);
  if (m) { const y = 2000+ +m[3]; const f = m[1]==='Goals' ? (m[2]==='since'?'goalsSince':'goalsBefore') : (m[2]==='since'?'gaSince':'gaBefore'); return p => p[f]?.[y] ?? 0; }
  return ({
    'Goals': g('goals','clubGoals'), 'Assists': g('assists','clubAssists'),
    'Goals + Assists': p => g('goals','clubGoals')(p)+g('assists','clubAssists')(p),
    'Appearances': g('games','clubGames'),
    'Appearances minus Goals': p => Math.max(0, g('games','clubGames')(p)-g('goals','clubGoals')(p)),
    'Yellow Cards': g('yellow_cards','clubYellowCards'), 'Clean Sheets': g('clean_sheets','clubCleanSheets'),
  })[label];
}
function candidates(label, filt) {
  filt = filt.replace(/\b(players|goalkeepers)\b/,'').trim();
  let pred = () => true, club = null;
  const lm = filt.match(/surname starting with (\w)/);
  if (lm) pred = n => initial(n)===lm[1];
  else if (/^All PL/.test(filt) || !filt) {}
  else if (/^in \d\d\/\d\d/.test(filt)) return null;
  else {
    const contName = Object.keys(CONT).find(k => filt.startsWith(CONT[k]+' ') || filt===CONT[k]);
    let rest = contName ? filt.slice(CONT[contName].length).trim() : filt;
    if (rest) { club = clubs.find(c => rest===c) || null;
      if (!club) { const code = Object.keys(NAT).find(k => NAT[k]===rest); if (!code) { log('unknown filter', filt); return null; } pred = (n,p) => p.nationality===code; } }
    if (contName) { const p0 = pred; pred = (n,p) => p0(n,p) && CMAP[p.nationality]===contName; }
  }
  const f = statFn(label, club); if (!f) { log('unknown stat', label); return null; }
  return Object.entries(data).filter(([n,p]) => pred(n,p)).map(([n,p]) => [n, f(p)]).filter(([,v]) => v>0);
}
// Best subset (1..3) with total closest to target from below (or exact); `exactOk` within +-tol.
function choose(list, target, mode) {
  list = list.sort((a,b)=>b[1]-a[1]).slice(0, 400);
  let best = null, bd = 1e9;
  const score = (t) => mode==='over' ? (t>target ? t-target : 1e6) : mode==='gimme' ? (t!==target && Math.abs(t-target)<=5 ? 0 : 1e6 + Math.abs(t-target)) : (t<=target ? target-t : 1e6+t);
  const L = list.length;
  for (let i=0;i<L;i++){ const a=list[i][1]; let s=score(a); if(s<bd){bd=s;best=[i]}
    for (let j=i+1;j<L;j++){ const b=a+list[j][1]; s=score(b); if(s<bd){bd=s;best=[i,j]}
      if (L<120) for (let k=j+1;k<L;k++){ s=score(b+list[k][1]); if(s<bd){bd=s;best=[i,j,k]} } } if (bd===0) break; }
  return best ? best.map(i=>list[i]) : [];
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: vn==='mobile', hasTouch: vn==='mobile', deviceScaleFactor: vn==='mobile'?2:1 });
await ctx.addInitScript(() => { localStorage.setItem('golf_device_id','agent-test-host-0001'); localStorage.setItem('golf_rules_seen','1') });
await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({ status:200, contentType:'application/json', body:'{}' }));
const page = await ctx.newPage();
const geo = () => page.evaluate(() => {
  const r = e => { if(!e) return null; const b = e.getBoundingClientRect(); return [b.x,b.y,b.width,b.height].map(v=>+v.toFixed(1)) };
  const img = document.querySelector('img[src*="/holes/"]');
  const btn = [...document.querySelectorAll('button')].find(b => /Next Shot|Finish Hole|Retake|Take Drop|Bunker|bunker|Play from|Pick it up|Finish Challenge/.test(b.textContent));
  let lp = btn || document.querySelector('input[placeholder^="Player "]') || document.querySelector('.fg-res-opt'); while (lp && getComputedStyle(lp).flexGrow !== '13') lp = lp.parentElement;
  const card = btn?.parentElement; const cs = card && getComputedStyle(card);
  const sub = document.querySelector('.fg-res-sub');
  const pop = document.querySelector('.hole-result-pop, [data-testid=golf-hole-result]');
  return { holeBox: r(img?.parentElement), leftPanel: r(lp), card: r(card),
    btn: btn && { text: btn.textContent.trim(), bg: getComputedStyle(btn).backgroundColor, color: getComputedStyle(btn).color, h: +btn.getBoundingClientRect().height.toFixed(1), focused: document.activeElement===btn },
    cardBg: cs?.backgroundColor, cardBorder: cs?.borderTopColor,
    sub: sub && { color: getComputedStyle(sub).color, size: getComputedStyle(sub).fontSize },
    pop: pop && { text: pop.innerText.replace(/\n/g,' | '), label: (pop.querySelector('[data-testid=golf-hole-label]')||pop.children[1])?.textContent, labelColor: getComputedStyle(pop.querySelector('[data-testid=golf-hole-label]')||pop.children[1]).color, border: getComputedStyle(pop).borderTopColor } };
});
const shot = async (name, full=false) => { await page.screenshot({ path: `${out}/${name}-${vn}.png`, fullPage: full }); log('shot', name, JSON.stringify(await geo())); };
await page.goto(`${BASE}/football-golf`, { waitUntil:'load' });
await page.waitForFunction(() => /Solo round/.test(document.body.innerText), null, { timeout: 60000 });
await page.getByText('Solo round').first().click();
await page.waitForFunction(() => /Tee Off/.test(document.body.innerText), null, { timeout: 40000 });
await page.getByRole('button', { name: '3', exact: true }).first().click();
await page.getByText('Tee Off').click();
const inp = (i) => page.locator(`input[placeholder^="Player ${i}"]`);
await inp(1).waitFor({ timeout: 30000 });
await page.waitForFunction(() => !/Loading players/.test(document.body.innerText), null, { timeout: 30000 }).catch(()=>{});
let n=0, hr=0, shots=0; const seen=new Set();
while (Date.now()-t0 < 300000) {
  n++;
  const body = await page.locator('body').innerText();
  if (process.env.BUNKER && seen.has('lie-result')) break;
  if (/Final Score|Round Complete|Play Again/i.test(body) && !(await inp(1).count())) { await page.waitForTimeout(2500); await shot('round-done'); await shot('round-done-full', true); break; }
  if (await page.locator('.hole-result-pop').count()) { hr++; if (hr<=3) { await page.waitForTimeout(600); await shot(`hole-result-${hr}`); } await page.waitForTimeout(3500); continue; }
  const b = page.getByRole('button', { name: /Next Shot|Finish Hole|Retake|Take Drop|Bunker|bunker question|Play from|Pick it up|Accept|Next Hole|See Results|View Result|Finish Round|Continue/ }).first();
  if (await b.count() && await b.isVisible()) {
    const t = (await b.innerText()).trim(); log('btn', t);
    let name = /OOB|out of bounds|Water|Exceeded/i.test(body) ? 'oob-result' : /bunker|sand/i.test(body) && /Bunker|bunker q/.test(t) ? 'bunker-result' : /Gimme|tap-in/i.test(body) ? 'gimme-result' : /Holed|in the hole|HOLE IN/i.test(body) ? 'holed-result' : /Play from|lie/i.test(t) ? 'lie-result' : 'shot-result';
    if (!seen.has(name)) { seen.add(name); await shot(name); }
    await b.click(); await page.waitForTimeout(500); continue;
  }
  if (/sand trap/i.test(body)) {
    if(!seen.has('bunker-q')){seen.add('bunker-q'); await shot('bunker-q');}
    const opts = page.locator('.fg-res-opt, div[style*="grid-template-columns: 1fr 1fr"] button');
    if (await opts.count()) { await opts.first().click(); await page.waitForTimeout(800); continue; }
    log('no bunker opts'); await shot('stuck'); break;
  }
  if (await inp(1).count() && await inp(1).isEnabled() && !(await inp(1).inputValue())) {
    const rem = +(body.match(/Shot \d+\s*·\s*(\d+)\s*yds/)||[])[1];
    const max = +(body.match(/Max (\d+) yds/)||[])[1] || 999;
    const line = (body.match(/^(Goals \+ Assists|Goals|Assists|Appearances minus Goals|Appearances|Yellow Cards|Clean Sheets)( \((since|before) \d\d\/\d\d\))?\b(.*)$/m)||[]);
    const label = (line[1]||'') + (line[2]||''); const filt = (line[4]||'').replace(/^\s*by\s+/,'').trim();
    shots++;
    const mode = !seen.has('oob-result') && shots===3 ? 'over' : !seen.has('gimme-result') && shots===6 && rem<=max ? 'gimme' : 'under';
    const bz = body.match(/(\d+)[–-](\d+)/); const tee = /Shot 1\s*·/.test(body);
    let target = mode==='over' ? Math.max(rem, max)+51 : Math.min(rem, max);
    if (process.env.BUNKER && !seen.has('bunker-q') && tee && bz && mode==='under') { target = Math.round((+bz[1] + +bz[2])/2); log(' aiming for bunker', target); }
    const list = candidates(label, filt);
    log(`shot ${shots}: rem=${rem} max=${max} "${label}" / "${filt}" mode=${mode}`);
    let picks = list ? choose(list, mode==='over'? (max<999? max : rem+50) : target, mode) : [];
    log(' picks', JSON.stringify(picks), 'sum', picks.reduce((s,p)=>s+p[1],0));
    for (let i=0;i<picks.length;i++) {
      const el = inp(i+1); await el.fill(picks[i][0]); await page.waitForTimeout(500);
      const opt = page.locator('[data-testid=golf-pick-opt], [style*="z-index: 50"] > div').filter({ hasText: new RegExp('^'+picks[i][0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$') }).first();
      const o = (await opt.count()) ? opt : page.locator('[data-testid=golf-pick-opt], [style*="z-index: 50"] > div').first();
      if (await o.count()) { await o.dispatchEvent('mousedown'); await page.waitForTimeout(250); } else log(' no option for', picks[i][0]);
    }
    if (!picks.length) { await inp(1).fill('Ha'); await page.waitForTimeout(500); await page.locator('[data-testid=golf-pick-opt], [style*="z-index: 50"] > div').first().dispatchEvent('mousedown'); }
    if (shots===1 && !seen.has('picks')) { seen.add('picks'); await shot('picks'); }
    const take = page.getByRole('button', { name: /Take Shot/ });
    if (await take.isEnabled()) { await take.click(); await page.waitForTimeout(5000); continue; }
    log('could not take shot'); await shot('stuck'); break;
  }
  await page.waitForTimeout(1000);
  if (n%8===0) log('waiting; body:', body.slice(0,200).replace(/\n/g,' | '));
}
log('end', n, [...seen].join(','));
await browser.close();
