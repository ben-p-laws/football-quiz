// Loads the throwaway 3D hole prototype, screenshots tee / flight / landing, logs fps.
// Usage: node proto-3d-2026-12-02.mjs <protoDir> <outDir>
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const [dir, out] = process.argv.slice(2)
const srv = http.createServer((q,r)=>{ const f=path.join(dir, q.url.split('?')[0]==='/'?'index.html':q.url.split('?')[0]); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':'text/html'});r.end(d)} }) }).listen(8765)
const runs = [['mobile',390,844,{headless:false,args:['--use-angle=metal']}],['desktop',1440,900,{headless:false,args:['--use-angle=metal']}]]
for (const [name,w,h,opts] of runs){
  const b = await chromium.launch(opts)
  const p = await b.newPage({viewport:{width:w,height:h}, deviceScaleFactor: name==='mobile'?3:1})
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='error') errs.push(m.text()) })
  await p.goto('http://localhost:8765/?seed=7'); await p.waitForTimeout(3000)
  await p.screenshot({path:`${out}/proto-${name}-tee.png`})
  await p.evaluate(()=>window.__shoot(260)); await p.waitForTimeout(1300)
  await p.screenshot({path:`${out}/proto-${name}-flight.png`})
  await p.waitForTimeout(3000)
  await p.screenshot({path:`${out}/proto-${name}-next-shot.png`})
  const fps = await p.evaluate(()=>window.__fps)
  const gl = await p.evaluate(()=>{ const c=document.createElement('canvas').getContext('webgl2'); const d=c.getExtension('WEBGL_debug_renderer_info'); return d?c.getParameter(d.UNMASKED_RENDERER_WEBGL):'?' })
  const hud = await p.textContent('#fps')
  console.log(JSON.stringify({name, gl, fps, hud, errs}))
  await b.close()
}
srv.close()
