// Contact sheet of N evenly spaced frames from a .webm (no ffmpeg needed).
// Usage (repo root): /usr/local/bin/node agents/game-designer/log/scripts/video-sheet.mjs <video.webm> <out.png> [n=32]
import { chromium } from 'playwright'; import fs from 'node:fs'
const [video, out, n='32'] = process.argv.slice(2)
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1600,height:1200}})
const data='data:video/webm;base64,'+fs.readFileSync(video).toString('base64')
await p.setContent(`<body style="margin:0;background:#111"><video id=v muted></video><div id=g style="display:grid;grid-template-columns:repeat(8,195px);gap:4px"></div></body>`)
await p.evaluate(async ([src,n])=>{ const v=document.getElementById('v'); v.src=src; await new Promise(r=>v.onloadeddata=r)
  if (!isFinite(v.duration)){ v.currentTime=1e9; await new Promise(r=>v.ontimeupdate=r) }
  const d=v.duration; v.style.display='none'
  for(let i=0;i<n;i++){ const t=d*(i+0.5)/n; v.currentTime=t; await new Promise(r=>v.onseeked=r)
    const c=document.createElement('canvas'); c.width=195; c.height=422; c.getContext('2d').drawImage(v,0,0,195,422)
    const w=document.createElement('div'); w.style.cssText='color:#fff;font:11px sans-serif'; w.append(c, ' t='+t.toFixed(1)+'s'); document.getElementById('g').append(w) } },[data,Number(n)])
await p.screenshot({path:out,fullPage:true}); await b.close()
