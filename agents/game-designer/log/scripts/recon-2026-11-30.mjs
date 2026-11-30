import { chromium } from 'playwright'
const BASE='http://localhost:3000', OUT=process.argv[2]
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:844}})
await ctx.route(/\/api\//, r => r.request().method()==='GET'?r.continue():r.fulfill({status:200,body:'{}'}))
const p=await ctx.newPage()
for (const path of ['/stat-clash','/grid','/around-the-world']) {
  await p.goto(BASE+path); await p.waitForTimeout(5000)
  const n=path.slice(1); await p.screenshot({path:`${OUT}/recon-${n}.png`,fullPage:true})
  console.log('=== '+path+'\n'+(await p.locator('body').innerText()).slice(0,1200))
  console.log('BUTTONS:', (await p.locator('button').allInnerTexts()).map(t=>t.replace(/\n/g,' ')).slice(0,40).join(' || '))
  console.log('INPUTS:', await p.locator('input').evaluateAll(es=>es.map(e=>e.placeholder)))
}
await b.close()
