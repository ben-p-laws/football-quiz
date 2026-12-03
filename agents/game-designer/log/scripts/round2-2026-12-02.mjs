// Round 2 evidence (Ben's 3 fixes): records hud.html at 390x844 with the keyboard stand-in: tap a pick, type, choose a
// suggestion, all 3 picks, Take Shot, drive, then the same for an approach that lands on the green and rolls forward to the pin.
// Measures per shot: rollback along the shot line (must be 0), offset from the shot line, true yards left vs expected;
// the per-frame camera check (rig.check); the ui 021 typing boxes (question vs list vs keyboard); fps. Also rig-test.html.
// Usage (repo root): /usr/local/bin/node agents/game-designer/log/scripts/round2-2026-12-02.mjs <outDir> [q=med]
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const dir='agents/game-designer/log/prototypes/3d-hole-real'
const [out, q='med'] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true})
const types={'.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.js':'text/javascript','.json':'application/json','.hdr':'application/octet-stream'}
const srv=http.createServer((rq,r)=>{ const u=decodeURIComponent(rq.url.split('?')[0]); const f=path.join(dir,u==='/'?'hud.html':u); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)} }) }).listen(8769)

// ---- the 2D game's search, to choose a short query that puts the target in the first 3 suggestions ----
const NAMES=JSON.parse(fs.readFileSync(`${dir}/data/player-names.json`)).playerNames, STATS=JSON.parse(fs.readFileSync(`${dir}/data/player-stats.json`))
const norm=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/['‘’`]/g,'').toLowerCase()
const search=v=>{ const n=norm(v); return NAMES.filter(x=>norm(x).includes(n)).slice(0,8) }
function query(name){ for (const w of norm(name).split(' ').reverse()) for (let k=3;k<=w.length;k++){ const s=w.slice(0,k), r=search(s); if (r.slice(0,3).includes(name)) return s } return norm(name) }

const result={}
const b=await chromium.launch({headless:false,args:['--use-angle=metal','--ignore-gpu-blocklist']})
{ const p=await b.newPage(); await p.goto('http://localhost:8769/rig-test.html'); await p.waitForFunction(()=>window.__result,null,{timeout:30000}); result.rigDtTest=await p.evaluate(()=>window.__result); await p.close() }

const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,recordVideo:{dir:out,size:{width:390,height:844}}})
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,200)) })
await p.goto(`http://localhost:8769/hud.html?seed=7&q=${q}&kb=sim`)
await p.waitForFunction(()=>window.__ready,null,{timeout:120000}).catch(()=>errs.push('not ready'))
await p.waitForTimeout(2500); await p.screenshot({path:`${out}/0-tee.png`})
const boxes=[]
async function measure(tag){ const m=await p.evaluate(()=>{ const R=e=>{ if(!e) return null; const r=e.getBoundingClientRect(); return r.height? {top:Math.round(r.top),bottom:Math.round(r.bottom)}:null }
    const t=R(document.querySelector('.target')), c=R(document.getElementById('cat')), act=document.querySelector('.prow.active')
    return { question: t&&c? {top:Math.min(t.top,c.top), bottom:Math.max(t.bottom,c.bottom)}:c, field:R(act?.querySelector('input')), list:R(act?.querySelector('.list')),
      rows:act?act.querySelectorAll('.list div[data-n]').length:0, kbTop:Math.round(document.getElementById('kb').getBoundingClientRect().top), panelTop:R(document.getElementById('panel'))?.top } })
  m.tag=tag; m.questionClearOfList = !m.list || m.question.bottom <= m.list.top; m.listBelowField = !m.list || m.list.top >= m.field.bottom
  m.fieldAndListAboveKb = (m.list?m.list.bottom:m.field?.bottom??0) <= m.kbTop; m.questionInView = m.question.top >= 0; boxes.push(m); return m }
async function pickThree(shot, names){
  for (let i=0;i<3;i++){ const name=names[i], s=query(name)
    if (i===0){ await p.locator('.prow input').nth(0).click(); await p.waitForTimeout(900) }       // tap pick 1: keyboard opens, panel rises
    await p.keyboard.type(s, {delay:150}); await p.waitForTimeout(700)
    await measure(`shot${shot}-pick${i+1}`); await p.screenshot({path:`${out}/shot${shot}-typing-pick${i+1}.png`})
    await p.locator('.prow.active .list div[data-n]').filter({hasText:new RegExp('^'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')}).first().click(); await p.waitForTimeout(950)
  }
  await p.waitForTimeout(500); await p.screenshot({path:`${out}/shot${shot}-picked.png`})
}
const s1=['Willian','Richarlison','Gabriel Martinelli']
await pickThree(1, s1)
await p.locator('#take').click(); await p.waitForTimeout(1200); await p.screenshot({path:`${out}/shot1-flight.png`})
await p.waitForFunction(()=>window.__phase==='rest',null,{timeout:30000}); await p.waitForTimeout(1600); await p.screenshot({path:`${out}/shot1-result.png`})
await p.locator('#next').click(); await p.waitForTimeout(2600); await p.screenshot({path:`${out}/shot2-address.png`})
// shot 2: Goals by Brazilian players, max 150. Choose 3 real picks totalling 6-9 yds short of the pin (lands on the green, rolls on, no gimme)
const L=(await p.evaluate(()=>window.__state())).left
const pool=Object.entries(STATS).filter(([n,s])=>s[3]==='BRA' && s[2]>=120 && s[0]>=8 && !s1.includes(n)).sort((a,b)=>b[1][2]-a[1][2]).slice(0,30)
let s2=null
for (let a=0;a<pool.length && !s2;a++) for (let c=a+1;c<pool.length && !s2;c++) for (let d=c+1;d<pool.length && !s2;d++){ const t=pool[a][1][0]+pool[c][1][0]+pool[d][1][0]
  if (t>=L-9 && t<=L-6 && t<=150) s2=[pool[a][0],pool[c][0],pool[d][0]] }
result.shot2Plan={ leftBefore:L, picks:s2, goals:s2.map(n=>STATS[n][0]) }
await pickThree(2, s2)
await p.locator('#take').click(); await p.waitForTimeout(1000); await p.screenshot({path:`${out}/shot2-flight.png`})
const land=await p.evaluate(()=>new Promise(r=>{ const t0=performance.now(); const tick=()=>{ if (window.__phase==='hop'||window.__phase==='roll') r(performance.now()-t0); else requestAnimationFrame(tick) }; tick() }))
await p.screenshot({path:`${out}/shot2-landing.png`}); await p.waitForTimeout(350); await p.screenshot({path:`${out}/shot2-rolling.png`})
await p.waitForFunction(()=>window.__phase==='rest',null,{timeout:30000}); await p.screenshot({path:`${out}/shot2-rest.png`})
await p.waitForTimeout(2200); await p.screenshot({path:`${out}/shot2-result.png`}); await p.waitForTimeout(1500)

const C=await p.evaluate(()=>{ const C=window.__rig.checkLog; return {frames:C.frames, fail:C.fail, minBehind:+C.minBehind.toFixed(2), maxPitchDeg:+C.maxPitchDeg.toFixed(1), maxYawRateDeg:Math.round(C.maxYawRateDeg)} })
const fps=await p.evaluate(()=>window.__fps), med=a=>{ const s=[...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)] }
result.hud={ camera:C, shots:await p.evaluate(()=>window.__shots), fpsMedian:med(fps.slice(2)), fpsMin:Math.min(...fps.slice(2)), typingBoxes:boxes, queries:[...s1,...s2].map(n=>[n,query(n)]), errs:errs.slice(0,8) }
fs.writeFileSync(`${out}/check-frames.json`, JSON.stringify({cols:['phase','ballViewZ','metresBehindAlongHeading','pitchDegAboveBall','ballOnScreen','yawRateDegPerS','yawVsShotHeadingDeg'],rows:await p.evaluate(()=>window.__rig.checkLog.rows)}))
const v=p.video(); await ctx.close(); fs.renameSync(await v.path(), `${out}/round2-390x844-${q}.webm`)
fs.writeFileSync(`${out}/results.json`, JSON.stringify(result,null,1)); console.log(JSON.stringify(result,null,1))
await b.close(); srv.close()
