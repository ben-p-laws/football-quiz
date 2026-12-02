// Clean backgrounds (prototype HUD hidden) from the Game Designer's photoreal 3D prototype.
// Usage: node 3d-bg.mjs <protoDir> <outDir>
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const [dir, out] = process.argv.slice(2)
const types={'.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.hdr':'application/octet-stream','.js':'text/javascript'}
const srv = http.createServer((q,r)=>{ const u=decodeURIComponent(q.url.split('?')[0]); const f=path.join(dir, u==='/'?'index.html':u); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)} }) }).listen(8767)
const b = await chromium.launch({headless:false,args:['--use-angle=metal','--ignore-gpu-blocklist']})
for (const [name,w,h,dpr] of [['mobile',390,844,2],['desktop',1440,900,1]]){
  const p = await b.newPage({viewport:{width:w,height:h}, deviceScaleFactor:dpr})
  await p.goto(`http://localhost:8767/?seed=7&q=high`)
  await p.waitForFunction(()=>window.__ready, null, {timeout:90000})
  await p.addStyleTag({content:'#top,#map,#fps,#panel,#load{display:none!important}'})
  await p.waitForTimeout(5000)
  await p.screenshot({path:`${out}/${name}-tee.png`})
  await p.evaluate(()=>window.__shoot(240)); await p.waitForTimeout(1900); await p.screenshot({path:`${out}/${name}-flight.png`})
  await p.waitForTimeout(4500); await p.screenshot({path:`${out}/${name}-second.png`})
  await p.close()
}
await b.close(); srv.close()
