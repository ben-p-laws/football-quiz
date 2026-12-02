// Screenshots reference web-3D scenes for task 007. Usage: node refs-2026-12-02.mjs <outDir>
import { chromium } from 'playwright'
const out = process.argv[2]
const refs = [
  ['al-ro-grass','https://al-ro.github.io/projects/grass/',8000],
  ['three-landscape','https://three-landscape.vercel.app/',15000],
  ['three-water','https://threejs.org/examples/webgl_water.html',6000],
  ['three-sky','https://threejs.org/examples/webgl_shaders_sky.html',5000],
  ['three-ocean','https://threejs.org/examples/webgl_shaders_ocean.html',8000],
  ['terra','https://spacejack.github.io/terra/',10000],
  ['ph-golf-hdri','https://polyhaven.com/a/golf_course_sunrise',6000],
  ['ph-limpopo-hdri','https://polyhaven.com/a/limpopo_golf_course',6000],
]
const b = await chromium.launch({headless:false,args:['--use-angle=metal']})
for (const [name,url,wait] of refs){
  const p = await b.newPage({viewport:{width:1440,height:900}})
  try { await p.goto(url,{timeout:30000}); await p.waitForTimeout(wait); await p.mouse.click(720,450).catch(()=>{}); await p.waitForTimeout(1500); await p.screenshot({path:`${out}/${name}.png`}); console.log('ok',name, await p.title()) }
  catch(e){ console.log('fail',name,e.message.split('\n')[0]) }
  await p.close()
}
await b.close()
