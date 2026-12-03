// Drives log/prototypes/3d-hole-real/hud.html: 2D-game HUD over the 3D hole + baked top-down map.
// Usage (repo root): /usr/local/bin/node agents/game-designer/log/scripts/proto-hud-2026-12-02.mjs <outDir> [runs e.g. mobile:med,mobile:low,desktop:high] [--fpsonly]
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const dir='agents/game-designer/log/prototypes/3d-hole-real'
const [out, runArg='mobile:med', flag] = process.argv.slice(2); fs.mkdirSync(out,{recursive:true})
const types={'.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.js':'text/javascript'}
const srv=http.createServer((q,r)=>{ const u=decodeURIComponent(q.url.split('?')[0]); const f=path.join(dir,u==='/'?'hud.html':u); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)} }) }).listen(8767)
const VP={mobile:[390,844,3],desktop:[1440,900,1]}
const b=await chromium.launch({headless:false,args:['--use-angle=metal','--ignore-gpu-blocklist']})
const med=a=>{ const s=[...a].sort((x,y)=>x-y); return s[Math.floor(s.length/2)] }
for (const run of runArg.split(',')){
  const [name,q,extra='']=run.split(':'); const [w,h,dpr]=VP[name]
  const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:dpr})
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(m.text().slice(0,200)); if(m.text().startsWith('map baked')) errs.push(m.text()) })
  await p.goto(`http://localhost:8767/hud.html?seed=7&q=${q}${extra?'&'+extra:''}`)
  await p.waitForFunction(()=>window.__ready,null,{timeout:90000}).catch(()=>errs.push('not ready'))
  await p.waitForTimeout(5000)
  const tag=`${name}-${q}${extra?'-'+extra.replace(/[=&]/g,''):''}`
  const fps0=(await p.evaluate(()=>window.__fps)).slice(-5), fpsBall=await p.evaluate(()=>window.__ball)
  if (flag!=='--fpsonly'){
    await p.screenshot({path:`${out}/hud-${tag}-1-tee.png`})
    await p.click('#mapwrap'); await p.waitForTimeout(500); await p.screenshot({path:`${out}/hud-${tag}-2-map-open.png`}); await p.click('#mapwrap'); await p.waitForTimeout(400)
  }
  await p.evaluate(()=>window.__take()); await p.waitForTimeout(1800)
  if (flag!=='--fpsonly') await p.screenshot({path:`${out}/hud-${tag}-3-flight.png`})
  await p.waitForTimeout(4200)
  if (flag!=='--fpsonly') await p.screenshot({path:`${out}/hud-${tag}-4-result.png`})
  await p.evaluate(()=>window.__next()); await p.waitForTimeout(2500)
  if (flag!=='--fpsonly') await p.screenshot({path:`${out}/hud-${tag}-5-second-shot.png`})
  await p.evaluate(()=>window.__take()); await p.waitForTimeout(4000)
  await p.evaluate(()=>window.__next()); await p.waitForTimeout(600)
  if (flag!=='--fpsonly') await p.screenshot({path:`${out}/hud-${tag}-6-holed.png`})
  const fps=await p.evaluate(()=>window.__fps), mapMs=await p.evaluate(()=>window.__mapMs), ballTee=fpsBall
  console.log(JSON.stringify({tag, ballTee, teeFps:fps0, median:med(fps.slice(2)), min:Math.min(...fps.slice(2)), mapMs, errs:errs.slice(0,6)}))
  await p.close()
}
// map alone vs a 2D course image, same height
if (flag!=='--fpsonly'){ const p=await b.newPage({viewport:{width:600,height:1560},deviceScaleFactor:1})
  await p.goto('http://localhost:8767/hud.html?seed=7&q=high&mapshot=1&mapw=600'); await p.waitForFunction(()=>window.__ready,null,{timeout:90000}); await p.waitForTimeout(300)
  await p.screenshot({path:`${out}/map-baked-seed7.png`}); await p.close() }
await b.close(); srv.close()
