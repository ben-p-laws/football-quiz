// Category-aware player picker for golf bots. Loads PL player data and source label maps,
// parses the category line shown on screen, returns up to 3 names whose stat sum lands near a target.
import fs from 'fs'
import { BASE } from './common.mjs'
const SRC = fs.readFileSync(new URL('../../../../components/FootballGolf.tsx', import.meta.url), 'utf8')
const CONT_SRC = fs.readFileSync(new URL('../../../../lib/continents.ts', import.meta.url), 'utf8')
const NAT = {}; for (const m of SRC.slice(0, 4000).matchAll(/([A-Z]{3}):'([^']+)'/g)) NAT[m[2]] = m[1]
const CONT = {}; for (const m of CONT_SRC.matchAll(/([A-Z]{3}):'([^']+)'/g)) CONT[m[1]] = m[2]
const CONT_ADJ = { African: 'Africa', European: 'Europe', Asian: 'Asia', 'S. American': 'S. America', 'N. American': 'N. America' }
let DATA = null
export async function loadData() { if (!DATA) DATA = (await (await fetch(BASE + '/api/football-golf?data=1')).json()).players; return DATA }
export function categoryLine(text) {
  const lines = text.split('\n').map(s => s.trim()).filter(Boolean)
  const i = lines.findIndex(l => /^Shot \d+ · \d+ yds$/i.test(l)); if (i < 0) return null
  const out = []
  for (const l of lines.slice(i + 1, i + 8)) {
    if (/^(PICK UP|⛳|Player 1|.*lining up|PLAY ALONG)/i.test(l)) break
    if (/^Max \d+ yds$/i.test(l) || /'S SHOT$/i.test(l)) continue
    out.push(l)
  }
  return out.join(' ')
}
export function remainingYds(text) { const m = text.match(/Shot \d+ · (\d+) yds/); return m ? +m[1] : null }
export function maxYds(text) { const m = text.match(/Max (\d+) yds/i); return m ? +m[1] : 300 }
function statFn(label, club) {
  const yr = label.match(/\((since|before) (\d{4})/); const y = yr ? +yr[2] : null
  const C = (k, tot) => p => club ? (p[k]?.[club] ?? 0) : tot(p)
  if (/Appearances minus Goals/i.test(label)) return p => club ? (p.clubGames?.[club] ?? 0) - (p.clubGoals?.[club] ?? 0) : p.games - p.goals
  if (yr && /Goals \+ Assists/i.test(label)) return p => (yr[1] === 'since' ? p.gaSince : p.gaBefore)?.[y] ?? 0
  if (yr) return p => (yr[1] === 'since' ? p.goalsSince : p.goalsBefore)?.[y] ?? 0
  if (/Goals \+ Assists/i.test(label)) return p => club ? (p.clubGoals?.[club] ?? 0) + (p.clubAssists?.[club] ?? 0) : p.goals + p.assists
  if (/Appearances/i.test(label)) return C('clubGames', p => p.games)
  if (/Yellow Cards/i.test(label)) return C('clubYellowCards', p => p.yellow_cards)
  if (/Clean Sheets/i.test(label)) return C('clubCleanSheets', p => p.clean_sheets)
  if (/Assists/i.test(label)) return C('clubAssists', p => p.assists)
  if (/Goals/i.test(label)) return C('clubGoals', p => p.goals)
  return null
}
// mode: 'under' (closest without going over), 'exact' (same, prefers exact), 'over' (aim ~15 past target)
export async function pick(text, { mode = 'under', exclude = [] } = {}) {
  const data = await loadData(); const label = categoryLine(text) || ''
  const rem = remainingYds(text) ?? 300; const max = maxYds(text)
  let target = Math.min(rem, max); if (mode === 'over') target = Math.min(rem + 15, max)
  if (mode === 'short') target = Math.round(target * 0.6)
  if (mode === 'gimme') target = Math.max(1, target - 3)
  const clubs = new Set(); for (const p of Object.values(data)) for (const c of Object.keys(p.clubGames || {})) clubs.add(c)
  const club = [...clubs].sort((a, b) => b.length - a.length).find(c => label.includes(c)) || null
  const natAdj = Object.keys(NAT).sort((a, b) => b.length - a.length).find(a => new RegExp('(^|\\s)' + a.replace('.', '\\.') + ' ').test(label))
  const contAdj = Object.keys(CONT_ADJ).find(a => (' ' + label).includes(' ' + a + ' '))
  const letter = (label.match(/surname starting with ([A-Z])/i) || label.match(/Surname ([A-Z])$/) || [])[1]
  const f = statFn(label, club); if (!f) return { names: [], label, note: 'unparsed stat' }
  let cands = Object.entries(data).filter(([n, p]) => {
    if (exclude.includes(n)) return false
    if (contAdj && CONT[p.nationality] !== CONT_ADJ[contAdj]) return false
    if (!contAdj && natAdj && p.nationality !== NAT[natAdj]) return false
    if (letter && !n.split(' ').slice(-1)[0].toUpperCase().startsWith(letter.toUpperCase())) return false
    return true
  }).map(([n, p]) => [n, f(p)]).filter(([, v]) => v > 0 && v <= target).sort((a, b) => b[1] - a[1]).slice(0, 80)
  let best = { s: 0, names: [] }
  for (let i = 0; i < cands.length; i++) {
    if (cands[i][1] > best.s) best = { s: cands[i][1], names: [cands[i][0]] }
    for (let j = i + 1; j < cands.length; j++) { const s2 = cands[i][1] + cands[j][1]; if (s2 > target) continue
      if (s2 > best.s) best = { s: s2, names: [cands[i][0], cands[j][0]] }
      for (let k = j + 1; k < cands.length; k++) { const s3 = s2 + cands[k][1]; if (s3 <= target && s3 > best.s) best = { s: s3, names: [cands[i][0], cands[j][0], cands[k][0]] } } }
    if (best.s === target) break
  }
  return { names: best.names, sum: best.s, target, label, filters: { club, natAdj, contAdj, letter } }
}
