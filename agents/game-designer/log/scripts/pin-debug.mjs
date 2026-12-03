// Debug: where is the pin vs the ball after a scripted drive + approach. Usage (repo root): node pin-debug.mjs
import { chromium } from 'playwright'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
const dir='agents/game-designer/log/prototypes/3d-hole-real'
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json'}
const srv=http.createServer((rq,r)=>{ const u=decodeURIComponent(rq.url.split('?')[0]); const f=path.join(dir,u); fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end()} else {r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)} }) }).listen(8770)
const b=await chromium.launch({headless:false,args:['--use-angle=metal']}); const p=await b.newPage({viewport:{width:390,height:844}})
await p.goto('http://localhost:8770/hud.html?seed=7&q=low'); await p.waitForFunction(()=>window.__ready,null,{timeout:120000})
const dump=()=>p.evaluate(()=>{ const d=window.__dbg, v=d.pin.position.clone().project(d.camera); return { pin:d.pin.position.toArray().map(x=>+x.toFixed(2)), pinVisible:d.pin.visible, pinParent:!!d.pin.parent, ball:d.ball.position.toArray().map(x=>+x.toFixed(2)), cam:d.camera.position.toArray().map(x=>+x.toFixed(2)), pinNdc:[+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(3)], G:d.G } })
console.log('tee', JSON.stringify(await dump()))
await p.evaluate(()=>window.__take(260)); await p.waitForFunction(()=>window.__phase==='rest'); await p.waitForTimeout(3000)
await p.evaluate(()=>window.__take(84)); await p.waitForFunction(()=>window.__phase==='rest'); await p.waitForTimeout(3000)
console.log('after', JSON.stringify(await dump())); await p.screenshot({path:'/Users/benlaws/.claude/jobs/9505bb2d/tmp/pin-debug.png'})
await b.close(); srv.close()
