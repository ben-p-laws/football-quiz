import { chromium } from 'playwright'
const BASE='http://localhost:3000', OUT=process.argv[2]
const vps={mobile:{width:390,height:844},desktop:{width:1440,height:900}}
const b=await chromium.launch(); const log=[]
const txt=async p=>(await p.locator('body').innerText()).replace(/\n+/g,' | ')
for (const [vn,vp] of Object.entries(vps)) {
  const ctx=await b.newContext({viewport:vp})
  await ctx.addInitScript(()=>{ try{localStorage.setItem('topbins_statclash_username','Agent Test A')}catch{} })
  await ctx.route(/\/api\//, r => r.request().method()==='GET'?r.continue():r.fulfill({status:200,body:'{}'}))
  const p=await ctx.newPage()
  if(process.env.SKIP_SC) {} else try {
    await p.goto(BASE+'/stat-clash'); await p.getByRole('button',{name:/Start Game/}).waitFor({timeout:90000})
    await p.screenshot({path:`${OUT}/statclash-lobby-${vn}.png`,fullPage:true})
    await p.getByRole('button',{name:'5',exact:true}).click()
    await p.getByRole('button',{name:/Start Game/}).click(); await p.waitForTimeout(1500)
    const picks=['Wayne Rooney','Frank Lampard','Steven Gerrard','Gareth Barry','James Milner','Ryan Giggs']
    for (let r=0;r<5;r++){
      const inp=p.locator('input[placeholder="Search player..."]'); await inp.waitFor({timeout:15000})
      const head=(await txt(p)).slice(0,160)
      await inp.fill(picks[r].split(' ')[1]); await p.waitForTimeout(500)
      const opt=p.locator('div[style*="cursor: pointer"]').filter({hasText:picks[r]}).first()
      if(await opt.count()) await opt.dispatchEvent('mousedown'); else { await p.locator('div[style*="cursor: pointer"]').first().dispatchEvent('mousedown') }
      await p.waitForTimeout(800)
      if(r===0) await p.screenshot({path:`${OUT}/statclash-reveal-${vn}.png`,fullPage:true})
      log.push(`${vn} statclash r${r+1}: ${head}`)
      await p.getByRole('button',{name:/Next Round|See Results/}).click(); await p.waitForTimeout(800)
    }
    await p.screenshot({path:`${OUT}/statclash-end-${vn}.png`,fullPage:true})
    log.push(`${vn} statclash end: `+(await txt(p)).slice(0,400))
  } catch(e){ log.push(`${vn} statclash ERROR ${e.message.split('\n')[0]}`) }
  // ── Grid daily: try each cell with a few famous names
  try {
    await p.goto(BASE+'/grid'); await p.waitForFunction(()=>!document.body.innerText.includes('Loading Grid'),null,{timeout:120000})
    await p.waitForTimeout(1000); await p.screenshot({path:`${OUT}/grid-start-${vn}.png`,fullPage:true})
    log.push(`${vn} grid start: `+(await txt(p)).slice(0,500))
    const names=['Robin van Persie','Samir Nasri','Sol Campbell','Juan Mata','Frank Lampard','William Gallas','Michael Owen','Raheem Sterling','Robbie Keane']
    for (let i=0;i<9;i++){
      const cells=p.locator('button').filter({hasText:/answers/})
      const n=await cells.count(); if(!n){log.push(`${vn} grid: only ${n} cells`);break}
      await cells.first().click(); await p.waitForTimeout(400)
      const inp=p.locator('input[placeholder="Search for a player..."]'); if(!(await inp.count())){log.push(`${vn} grid: no search after cell click ${i}`);break}
      await inp.fill(names[i]); await p.waitForTimeout(1500)
      await inp.press('Enter'); await p.waitForTimeout(1200)
    }
    await p.screenshot({path:`${OUT}/grid-after-${vn}.png`,fullPage:true})
    log.push(`${vn} grid after guesses: `+(await txt(p)).slice(0,700))
  } catch(e){ log.push(`${vn} grid ERROR ${e.message.split('\n')[0]}`) }
  // ── ATW Higher or Lower free play
  try {
    await p.goto(BASE+'/around-the-world'); await p.getByRole('button',{name:/Free Play/}).nth(4).waitFor({timeout:60000})
    await p.getByRole('button',{name:/Free Play/}).nth(4).click(); await p.waitForTimeout(1000)
    await p.getByRole('button',{name:/^Easy/}).first().click()
    await p.getByRole('button',{name:/Start Game/}).first().waitFor({timeout:150000}); await p.getByRole('button',{name:/Start Game/}).first().click(); await p.waitForTimeout(3000)
    await p.screenshot({path:`${OUT}/atw-hl-start-${vn}.png`,fullPage:true})
    log.push(`${vn} atw hl start: `+(await txt(p)).slice(0,400))
    for (let i=0;i<15;i++){
      const btn=p.getByRole('button',{name:/higher/i}).first()
      if(!(await btn.count())) break
      await btn.click(); await p.waitForTimeout(1800)
    }
    await p.screenshot({path:`${OUT}/atw-hl-end-${vn}.png`,fullPage:true})
    log.push(`${vn} atw hl end: `+(await txt(p)).slice(0,500))
  } catch(e){ log.push(`${vn} atw ERROR ${e.message.split('\n')[0]}`) }
  await ctx.close()
}
await b.close(); console.log(log.join('\n\n'))
