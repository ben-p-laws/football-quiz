// Camera fix evidence: (1) rig-test.html steps the rig at dt 1/30, 1/60, 1/144; (2) records hud.html at 390x844 through
// a drive, a bounce-back approach, a chip past the pin (camera eases round) and a short putt back to hole out,
// collecting the per-frame behind-the-ball check; (3) index.html, same shots, check only.
// Usage (repo root): /usr/local/bin/node agents/game-designer/log/scripts/camera-2026-12-02.mjs <outDir> [q=med]
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const dir='agents/game-designer/log/prototypes/3d-hole-real'
const [out, q='med'] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true})
const types={'.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.js':'text/javascript'}
const srv=http.createServer((rq,r)=>{ const u=decodeURIComponent(rq.url.split('?')[0]); const f=path.join(dir,u==='/'?'hud.html':u); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)} }) }).listen(8768)
const b=await chromium.launch({headless:false,args:['--use-angle=metal','--ignore-gpu-blocklist']})
const med=a=>{ const s=[...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)] }
const summary = C => ({frames:C.frames, fail:C.fail, minBehind:+C.minBehind.toFixed(2), maxPitchDeg:+C.maxPitchDeg.toFixed(1), maxYawRateDeg:Math.round(C.maxYawRateDeg), maxShotHeadingDevDeg:+C.maxShotHeadingDevDeg.toFixed(1)})
const result={}
{ const p=await b.newPage(); await p.goto('http://localhost:8768/rig-test.html'); await p.waitForFunction(()=>window.__result,null,{timeout:30000}); result.dtTest=await p.evaluate(()=>window.__result); await p.close() }
const SHOTS=[[250,'normal','drive'],[85,'back','approach-bounce-back'],[30,'normal','chip-past-pin'],[13,'normal','putt-back-hole-out']]
async function play(p, page){
  const shots=[]
  for (const [y,spin,name] of SHOTS){
    const f0=await p.evaluate(()=>window.__rig.checkLog.frames)
    if (page==='hud') await p.evaluate(([y,s])=>window.__take(y,s),[y,spin]); else await p.evaluate(([y,s])=>window.__shoot(y,s),[y,spin])
    await p.waitForTimeout(300); await p.screenshot({path:`${out}/${page}-${name}-1-launch.png`})
    await p.waitForFunction(()=>window.__phase==='rest',null,{timeout:20000}); await p.screenshot({path:`${out}/${page}-${name}-2-landed.png`})
    await p.waitForTimeout(3200); await p.screenshot({path:`${out}/${page}-${name}-3-next-view.png`})
    const rows=await p.evaluate(f0=>window.__rig.checkLog.rows.slice(f0),f0)
    const bad=rows.filter(r=>!(r[1]<0) || r[2]<2.45 || r[3]>35.5 || !r[4] || r[5]>240)
    shots.push({shot:name, yards:y, spin, frames:rows.length, failing:bad.length, minBehind:Math.min(...rows.map(r=>r[2])), maxPitch:Math.max(...rows.map(r=>r[3])), maxYawRate:Math.max(...rows.map(r=>r[5])), firstBad:bad.slice(0,3)})
    if (page==='hud') { await p.evaluate(()=>window.__next()); await p.waitForTimeout(1800) }
  }
  return shots
}
for (const page of ['hud','index']){
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3, ...(page==='hud'?{recordVideo:{dir:out,size:{width:390,height:844}}}:{})})
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,200)) })
  await p.goto(`http://localhost:8768/${page}.html?seed=7&q=${q}`)
  await p.waitForFunction(()=>window.__ready,null,{timeout:90000}).catch(()=>errs.push('not ready'))
  await p.waitForTimeout(2500); await p.screenshot({path:`${out}/${page}-0-tee.png`})
  const shots=await play(p,page)
  const C=await p.evaluate(()=>{ const C=window.__rig.checkLog; return {...C, rows:undefined} }), fps=await p.evaluate(()=>window.__fps)
  const rows=await p.evaluate(()=>window.__rig.checkLog.rows); fs.writeFileSync(`${out}/${page}-check-frames.json`, JSON.stringify({cols:['phase','ballViewZ','metresBehindAlongHeading','pitchDegAboveBall','ballOnScreen','yawRateDegPerS','yawVsShotHeadingDeg'],rows}))
  result[page]={ all:summary(C), shots, fpsMedian:med(fps.slice(2)), fpsMin:Math.min(...fps.slice(2)), errs:errs.slice(0,6) }
  const v=p.video(); await ctx.close(); if (v) fs.renameSync(await v.path(), `${out}/camera-390x844-${q}.webm`)
}
fs.writeFileSync(`${out}/check-results.json`, JSON.stringify(result,null,1)); console.log(JSON.stringify(result,null,1))
await b.close(); srv.close()
