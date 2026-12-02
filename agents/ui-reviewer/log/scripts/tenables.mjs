// tenables.mjs <base> <outDir> mobile|desktop: daily quiz, mid-play (1 right, 1 wrong), win (all 10), lose (3 wrong). No API writes exist; non-GET blocked anyway.
import { chromium } from 'playwright';
const [base, out, vn] = process.argv.slice(2);
const vp = vn==='mobile'?{width:390,height:844}:{width:1440,height:900};
const api = await (await fetch(base+'/api/tenables')).json();
const b = await chromium.launch();
async function run(kind) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: vn==='mobile', isMobile: vn==='mobile' });
  await ctx.route(/\/api\//, r => r.request().method()==='GET' ? r.continue() : r.fulfill({status:200, body:'{}'}));
  const p = await ctx.newPage();
  await p.goto(base+'/tenables', { waitUntil:'load', timeout:60000 });
  await p.getByPlaceholder('Type a player name...').waitFor({ timeout: 60000 });
  await p.waitForTimeout(800);
  const label = await p.locator('div', { hasText: /./ }).filter({ has: p.locator('xpath=.') }).evaluateAll(() => null).catch(()=>null);
  const quiz = (await p.evaluate(() => document.body.innerText)).split('\n').map(s=>s.trim());
  const q = api.quizzes.find(z => quiz.includes(z.label) && quiz.includes(z.description));
  console.log(kind, 'quiz', q?.label);
  const inp = p.getByPlaceholder('Type a player name...');
  const guess = async (name) => { await inp.fill(name); await p.waitForTimeout(250); await inp.press('Enter'); await p.waitForTimeout(500); };
  if (kind==='first') { await p.screenshot({ path:`${out}/first-${vn}.png` }); await inp.fill(q.answers[0].display.slice(0,4)); await p.waitForTimeout(600); await p.screenshot({ path:`${out}/suggest-${vn}.png` }); }
  if (kind==='mid') { await guess(q.answers[2].display); await guess('Adie Mike'); await p.screenshot({ path:`${out}/mid-${vn}.png` }); await p.screenshot({ path:`${out}/mid-full-${vn}.png`, fullPage:true }); }
  if (kind==='win') { await guess('Adie Mike'); for (const a of q.answers) await guess(a.display); await p.waitForTimeout(800); await p.screenshot({ path:`${out}/win-${vn}.png` }); await p.screenshot({ path:`${out}/win-full-${vn}.png`, fullPage:true }); }
  if (kind==='lose') { await guess(q.answers[0].display); await guess(q.answers[4].display); for (let i=0;i<3;i++) await guess(api._allPlayers[100+i*37]); await p.waitForTimeout(800); await p.screenshot({ path:`${out}/lose-${vn}.png` }); await p.screenshot({ path:`${out}/lose-full-${vn}.png`, fullPage:true }); }
  await ctx.close();
}
for (const k of ['first','mid','win','lose']) { try { await run(k); } catch (e) { console.log(k, 'ERR', e.message.split('\n')[0]); } }
await b.close();
