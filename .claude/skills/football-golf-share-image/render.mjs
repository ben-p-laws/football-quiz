// Render the Football Golf share image (1080x1080 CSS px, saved at 2160x2160).
// Usage, from the repo root:
//   node .claude/skills/football-golf-share-image/render.mjs <data.json> <out.png>
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(here, '../../../package.json'))
const { chromium } = require('playwright')

const [dataPath, outPath] = process.argv.slice(2)
if (!dataPath || !outPath) { console.error('usage: render.mjs <data.json> <out.png>'); process.exit(1) }

const data = JSON.parse(readFileSync(dataPath, 'utf8'))
const holes = JSON.parse(readFileSync(join(here, 'holes/holes.json'), 'utf8'))
const hole = holes[data.hole]
const fail = m => { console.error(m); process.exit(1) }
if (!hole) fail(`unknown hole "${data.hole}". Known: ${Object.keys(holes).join(', ')}`)
if (!data.question || !Number.isInteger(data.target)) fail('data needs question and integer target')
if (!Array.isArray(data.picks) || data.picks.length < 1 || data.picks.length > 3) fail('data needs 1-3 picks')
for (const p of data.picks) if (!p.name || !Number.isInteger(p.value)) fail(`bad pick ${JSON.stringify(p)}`)

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 2 })
await page.addInitScript(([d, h]) => { window.DATA = d; window.HOLE = h }, [data, hole])
await page.goto('file://' + join(here, 'template/index.html'), { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
const check = await page.evaluate(() => {
  const hole = document.getElementById('hole').getBoundingClientRect()
  const card = document.querySelector('.card').getBoundingClientRect()
  const head = document.querySelector('.top h1').getBoundingClientRect()
  return { ready: window.READY === true, gap: Math.round(card.top - hole.bottom), cardTop: Math.round(card.top), headBottom: Math.round(head.bottom) }
})
if (!check.ready) fail('template did not finish (script error?)')
if (check.gap < 0) fail(`hole overlaps the card by ${-check.gap}px: shorten the question`)
await page.screenshot({ path: resolve(outPath) })
await browser.close()
const total = data.picks.reduce((s, p) => s + p.value, 0)
console.log(`ok ${outPath} · ${data.hole} · ${total}/${data.target} · hole-card gap ${check.gap}px`)
