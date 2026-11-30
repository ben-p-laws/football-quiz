import { chromium } from 'playwright'
export const BASE = process.env.BASE || 'http://localhost:3100'
export const BLOCK = /\/api\/(golf-daily|golf-daily-round|golf-handicap|golf-leaderboard|golf-club|golf-device-link|bingo-leaderboard|roulette-leaderboard)(\?|$)/
export async function makePlayer(browser, { id, vp, videoDir, rulesSeen = true }) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: vp.width < 500, hasTouch: vp.width < 500, recordVideo: videoDir ? { dir: videoDir, size: vp } : undefined })
  await ctx.route(BLOCK, r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }))
  await ctx.addInitScript(([id, rs]) => {
    localStorage.setItem('golf_device_id', id); localStorage.setItem('golf_h2h_pid', id)
    if (rs) localStorage.setItem('golf_rules_seen', '1')
  }, [id, rulesSeen])
  const page = await ctx.newPage()
  page.on('pageerror', e => console.log(`[${id}] pageerror`, e.message))
  return { ctx, page }
}
export async function buttons(page) {
  return page.$$eval('button, a, input', els => els.filter(e => e.offsetParent).map(e => {
    const r = e.getBoundingClientRect(); return `${e.tagName} "${(e.innerText || e.placeholder || e.value || '').replace(/\s+/g, ' ').slice(0, 50)}" ${Math.round(r.width)}x${Math.round(r.height)}` }))
}
export { chromium }
