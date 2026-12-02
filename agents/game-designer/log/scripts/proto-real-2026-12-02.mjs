// Drives the photoreal 3D hole prototype: screenshots + fps per viewport and tier.
// Usage: node proto-real-2026-12-02.mjs <protoDir> <outDir> [runs e.g. desktop:high,mobile:med] [extraQuery] [--shots]
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const [dir, out, runArg='desktop:high', extra='', shotsFlag] = process.argv.slice(2)
const types={'.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.hdr':'application/octet-stream','.js':'text/javascript'}
const srv = http.createServer((q,r)=>{ const u=decodeURIComponent(q.url.split('?')[0]); const f=path.join(dir, u==='/'?'index.html':u); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)} }) }).listen(8766)
const VP={mobile:[390,844,3],desktop:[1440,900,1]}
const b = await chromium.launch({headless:false,args:['--use-angle=metal','--ignore-gpu-blocklist']})
for (const run of runArg.split(',')){
  const [name,q]=run.split(':'); const [w,h,dpr]=VP[name]
  const p = await b.newPage({viewport:{width:w,height:h}, deviceScaleFactor:dpr})
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error'||m.type()==='warning') errs.push(m.text().slice(0,200)) })
  const reqs=[]; p.on('requestfinished', async rq=>{ try{ const s=(await rq.sizes()).responseBodySize; reqs.push([rq.url(),s]) }catch{} })
  const t0=Date.now()
  await p.goto(`http://localhost:8766/?seed=7&q=${q}${extra}`)
  try { await p.waitForFunction(()=>window.__ready, null, {timeout:90000}) } catch(e){ errs.push('not ready') }
  const tReady=Date.now()-t0
  await p.waitForTimeout(6000)
  const tag=`${name}-${q}`
  await p.screenshot({path:`${out}/real-${tag}-tee.png`})
  if (shotsFlag){
    await p.evaluate(()=>window.__shoot(240)); await p.waitForTimeout(1900); await p.screenshot({path:`${out}/real-${tag}-flight.png`})
    await p.waitForTimeout(4500); await p.screenshot({path:`${out}/real-${tag}-second.png`})
  }
  const fps = await p.evaluate(()=>window.__fps), info = await p.evaluate(()=>window.__info)
  const gl = await p.evaluate(()=>{ const c=document.createElement('canvas').getContext('webgl2'); const d=c.getExtension('WEBGL_debug_renderer_info'); return d?c.getParameter(d.UNMASKED_RENDERER_WEBGL):'?' })
  const bytes = reqs.reduce((a,[u,s])=>a+s,0), local = reqs.filter(([u])=>u.includes('localhost')).reduce((a,[u,s])=>a+s,0)
  console.log(JSON.stringify({tag, gl, tReadyMs:tReady, fps, info, MB_total:(bytes/1e6).toFixed(1), MB_assets:(local/1e6).toFixed(1), errs:errs.slice(0,8)}))
  await p.close()
}
await b.close(); srv.close()
