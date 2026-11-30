import { chromium } from '/Users/benlaws/Documents/top-bins/node_modules/playwright/index.mjs'
const [course='wii-golf', hole='9'] = process.argv.slice(2)
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } })
await ctx.addInitScript(() => localStorage.setItem('golf_rules_seen', '1'))
await ctx.route(/\/api\/(golf-daily|golf-daily-round|golf-handicap|golf-leaderboard|golf-club|golf-device-link|bingo-leaderboard|roulette-leaderboard)(\?|$)/, r =>
  r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }))
const p = await ctx.newPage()
await p.goto('http://localhost:3101/football-golf', { timeout: 120000 })
await p.getByText('Solo round').first().click()
await p.locator('select').selectOption(course)
for (let i = 1; i < Number(hole); i++) await p.getByRole('button', { name: '›' }).click()
await p.getByRole('button', { name: 'Tee Off →' }).click({ timeout: 60000 })
await p.waitForTimeout(2000)
const info = await p.evaluate(() => [...document.querySelectorAll('img')].filter(i => i.src.includes('/holes/')).map(i => {
  const inner = i.parentElement, outer = inner.parentElement, svg = inner.querySelector(':scope > svg')
  const r = e => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(v => Math.round(v * 10) / 10) }
  return { src: i.getAttribute('src'), inner: r(inner), outer: r(outer), svg: svg && r(svg), vb: svg?.getAttribute('viewBox') }
}))
console.log(JSON.stringify(info, null, 1))
await p.screenshot({ path: `/tmp/claude-501/probe-${course}-${hole}.png` })
await b.close()
