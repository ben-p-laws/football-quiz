// Screenshots the 3D golf HUD mock in every state. Usage: node 3d-hud-mock.mjs <evidenceDir>
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const [dir] = process.argv.slice(2)
const srv = http.createServer((q,r)=>{ const u=decodeURIComponent(q.url.split('?')[0]); const f=path.join(dir,u.endsWith('/')?u+'index.html':u); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':'image/png'});r.end(d)} }) }).listen(8768)
const b = await chromium.launch()
const runs={mobile:[390,844,2,['loading','tee','typing','flight','result','bunker','oob','hole','scorecard','map','lost']],desktop:[1440,900,1,['tee','typing','flight','result','bunker','hole']]}
for (const [vp,[w,h,dpr,states]] of Object.entries(runs)){
  const p = await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:dpr})
  for (const s of states){ await p.goto(`http://localhost:8768/mock/?vp=${vp}&state=${s}`); await p.waitForLoadState('load'); await p.waitForTimeout(300); await p.screenshot({path:`${dir}/${vp}-${s}.png`}) }
  await p.close()
}
await b.close(); srv.close(); console.log('done')
