import { chromium, makePlayer, buttons, BASE } from './common.mjs'
const out = process.argv[2]
const b = await chromium.launch()
const { page } = await makePlayer(b, { id: 'agent-test-host-0001', vp: { width: 390, height: 844 }, rulesSeen: false })
await page.goto(BASE + '/football-golf'); await page.waitForTimeout(4000)
await page.screenshot({ path: out + '/explore-setup.png', fullPage: true })
console.log((await buttons(page)).join('\n'))
await b.close()
