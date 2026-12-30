// Football Golf: "Top 5 Leagues" mode. The player picks any of PL, La Liga, Serie A, Bundesliga and
// Ligue 1; every question in the round counts only those leagues.
//
// Ground rules (from what the data actually covers, audited 2026-12-08):
//   - Data starts: PL 92/93 (its first season), La Liga / Serie A / Bundesliga 91/92, Ligue 1 95/96.
//   - Goals, appearances, apps minus goals and yellow cards are complete from each league's start.
//   - Assists (so also G+A) and clean sheets outside the PL are only complete from 00/01.
//   - 26/27 outside the PL is loaded from FBref's season pages (scripts/load-top5-season.mjs), with
//     clean sheets from the goalkeeper page; the loader refuses to write a season without them.
//   - A question counts only seasons that every league in it has data for: it starts at the latest
//     start among its leagues for that stat.
//   - Only a PL-only question that starts at 92/93 may say "all-time"; every other question names its
//     window ("since 91/92", "00/01 to 09/10", "in 04/05"), because the data doesn't reach back to
//     those leagues' real beginnings.
//   - Club questions use the big clubs of the selected leagues; with all five selected, the 20 below.

import { CONTINENT_MAP } from '@/lib/continents'
import { CLUB_THRESHOLD, type ClubType } from '@/lib/golf-logic'
import { surnameInitial } from '@/lib/golf-names'

export const TOP5_LEAGUES = [
  { id: 'pl',         label: 'PL',         name: 'Premier League', start: 1992, fullStart: 1992 },
  { id: 'laliga',     label: 'La Liga',    name: 'La Liga',        start: 1991, fullStart: 2000 },
  { id: 'seriea',     label: 'Serie A',    name: 'Serie A',        start: 1991, fullStart: 2000 },
  { id: 'bundesliga', label: 'Bundesliga', name: 'Bundesliga',     start: 1991, fullStart: 2000 },
  { id: 'ligue1',     label: 'Ligue 1',    name: 'Ligue 1',        start: 1995, fullStart: 2000 },
] as const
export const ALL_TOP5 = TOP5_LEAGUES.map((_, i) => i)

// Last complete season used for single-season questions (26/27 is in progress)
const LAST_SEASON = 2025

// Big clubs per league, used when one or several (but not all) leagues are selected
const LEAGUE_CLUBS: string[][] = [
  ['Manchester United','Liverpool','Arsenal','Chelsea','Manchester City','Tottenham Hotspur','Everton','Aston Villa','Newcastle United','West Ham United','Leicester City','Southampton'],
  ['Real Madrid','Barcelona','Atlético Madrid','Valencia','Sevilla','Athletic Club','Real Sociedad','Villarreal','Real Betis','Espanyol'],
  ['Juventus','AC Milan','Inter Milan','Roma','Napoli','Lazio','Fiorentina','Atalanta','Parma','Udinese'],
  ['Bayern Munich','Borussia Dortmund','Bayer Leverkusen','Schalke 04','Werder Bremen','Stuttgart','Borussia Mönchengladbach','Wolfsburg','Eintracht Frankfurt','Hamburger SV'],
  ['Paris Saint-Germain','Marseille','Lyon','Monaco','Lille','Bordeaux','Rennes','Nice'],
]
// With all five selected: the 20 biggest clubs across them
export const BIG_20 = [
  'Manchester United','Liverpool','Arsenal','Chelsea','Manchester City','Tottenham Hotspur',
  'Juventus','AC Milan','Inter Milan','Roma','Napoli',
  'Real Madrid','Barcelona','Atlético Madrid','Valencia',
  'Bayern Munich','Borussia Dortmund','Bayer Leverkusen',
  'Paris Saint-Germain','Marseille',
]
const CLUB_LEAGUE = new Map<string, number>(LEAGUE_CLUBS.flatMap((cs, l) => cs.map(c => [c, l] as [string, number])))

// ── Data ─────────────────────────────────────────────────────────────────────

// From /api/football-golf/top5?data=1. rows[i] is player i's seasons, 8 numbers each:
// [league index, season start year, club index (-1 = none), games, goals, assists, yellow cards, clean sheets]
export type Top5Data = { names: string[]; nats: string[]; clubs: string[]; rows: number[][] }
const ROW = 8

export type Top5Stat = 'goals'|'assists'|'goals_assists'|'appearances'|'apps_minus_goals'|'yellow_cards'|'clean_sheets'
const FULL_STATS = new Set<Top5Stat>(['assists', 'goals_assists', 'clean_sheets'])
const STAT_LABEL: Record<Top5Stat, string> = {
  goals: 'Goals', assists: 'Assists', goals_assists: 'Goals + Assists', appearances: 'Appearances',
  apps_minus_goals: 'Appearances minus Goals', yellow_cards: 'Yellow Cards', clean_sheets: 'Clean Sheets',
}

// A question: a stat summed over seasons [from, to) in some leagues, optionally narrowed to one club,
// nationality, continent or surname initial.
export type Top5Spec = {
  stat: Top5Stat; leagues: number[]; from: number; to?: number
  club?: string; nat?: string; cont?: string; letter?: string
}

type Player = { name: string; nat: string; cont?: string; letter: string; rows: number[] }
export type Top5Index = {
  leagues: number[]
  players: Player[]
  byName: Map<string, Player>
  groups: Map<string, Player[]>       // 'nat:BRA', 'cont:Africa', 'letter:M', 'club:Juventus'
  clubId: Map<string, number>
  nations: string[]                   // most-capped first
  continents: string[]
  clubPool: string[]
  memo: Map<string, number>
}

export function buildTop5Index(data: Top5Data, leagues: number[]): Top5Index {
  const sel = new Set(leagues)
  const clubId = new Map(data.clubs.map((c, i) => [c, i]))
  const players: Player[] = [], byName = new Map<string, Player>(), groups = new Map<string, Player[]>()
  const natApps: Record<string, number> = {}, contApps: Record<string, number> = {}
  const push = (k: string, p: Player) => { const g = groups.get(k); if (g) g.push(p); else groups.set(k, [p]) }
  data.names.forEach((name, i) => {
    const src = data.rows[i], rows: number[] = []
    let apps = 0
    const clubs = new Set<number>()
    for (let j = 0; j < src.length; j += ROW) {
      if (!sel.has(src[j])) continue
      for (let k = 0; k < ROW; k++) rows.push(src[j + k])
      apps += src[j + 3]
      if (src[j + 2] >= 0) clubs.add(src[j + 2])
    }
    if (!rows.length) return
    const nat = data.nats[i] ?? ''
    const p: Player = { name, nat, cont: CONTINENT_MAP[nat], letter: surnameInitial(name), rows }
    players.push(p); byName.set(name, p)
    if (nat) { push(`nat:${nat}`, p); natApps[nat] = (natApps[nat] ?? 0) + apps }
    if (p.cont) { push(`cont:${p.cont}`, p); contApps[p.cont] = (contApps[p.cont] ?? 0) + apps }
    push(`letter:${p.letter}`, p)
    for (const c of clubs) push(`club:${data.clubs[c]}`, p)
  })
  const clubPool = (leagues.length === TOP5_LEAGUES.length ? BIG_20 : leagues.flatMap(l => LEAGUE_CLUBS[l]))
    .filter(c => clubId.has(c))
  return {
    leagues: [...leagues].sort((a, b) => a - b), players, byName, groups, clubId, clubPool,
    nations: Object.entries(natApps).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([n]) => n),
    continents: Object.entries(contApps).sort((a, b) => b[1] - a[1]).map(([c]) => c).filter(c => c !== 'Oceania'),
    memo: new Map(),
  }
}

// ── Values ───────────────────────────────────────────────────────────────────

export function statStart(stat: Top5Stat, leagues: number[]): number {
  return Math.max(...leagues.map(l => FULL_STATS.has(stat) ? TOP5_LEAGUES[l].fullStart : TOP5_LEAGUES[l].start))
}

function valueOf(ix: Top5Index, p: Player, s: Top5Spec): number {
  if (s.nat && p.nat !== s.nat) return 0
  if (s.cont && p.cont !== s.cont) return 0
  if (s.letter && p.letter !== s.letter) return 0
  const club = s.club != null ? (ix.clubId.get(s.club) ?? -2) : null
  const to = s.to ?? 9999, r = p.rows
  let g = 0, go = 0, a = 0, y = 0, cs = 0
  for (let i = 0; i < r.length; i += ROW) {
    if (!s.leagues.includes(r[i]) || r[i + 1] < s.from || r[i + 1] >= to) continue
    if (club !== null && r[i + 2] !== club) continue
    g += r[i + 3]; go += r[i + 4]; a += r[i + 5]; y += r[i + 6]; cs += r[i + 7]
  }
  switch (s.stat) {
    case 'goals': return go
    case 'assists': return a
    case 'goals_assists': return go + a
    case 'appearances': return g
    case 'apps_minus_goals': return Math.max(0, g - go)
    case 'yellow_cards': return y
    case 'clean_sheets': return cs
  }
}

// A named player's value for a question; 0 if they never played in its leagues
export function top5Value(ix: Top5Index, name: string, s: Top5Spec): number {
  const p = ix.byName.get(name)
  return p ? valueOf(ix, p, s) : 0
}

// The players a question can count: its narrowest group, else everyone
function poolOf(ix: Top5Index, s: Top5Spec): Player[] {
  return (s.club ? ix.groups.get(`club:${s.club}`) : s.nat ? ix.groups.get(`nat:${s.nat}`)
    : s.letter ? ix.groups.get(`letter:${s.letter}`) : s.cont ? ix.groups.get(`cont:${s.cont}`) : ix.players) ?? []
}

// Sum of the best three players' values: the furthest a shot can go (same reach rule as the PL mode)
export function top5Top3(ix: Top5Index, s: Top5Spec): number {
  const key = JSON.stringify(s)
  const hit = ix.memo.get(key)
  if (hit !== undefined) return hit
  let a = 0, b = 0, c = 0
  for (const p of poolOf(ix, s)) {
    const v = valueOf(ix, p, s)
    if (v > a) { c = b; b = a; a = v } else if (v > b) { c = b; b = v } else if (v > c) c = v
  }
  ix.memo.set(key, a + b + c)
  return a + b + c
}

// ── Labels ───────────────────────────────────────────────────────────────────

const seasonText = (y: number) => `${String(y).slice(2)}/${String(y + 1).slice(2)}`
const isPlOnly = (leagues: number[]) => leagues.length === 1 && TOP5_LEAGUES[leagues[0]].id === 'pl'
const leaguePhrase = (leagues: number[]) =>
  leagues.length === TOP5_LEAGUES.length ? 'Top 5 league' : leagues.map(l => TOP5_LEAGUES[l].label).join(' + ')

function windowText(s: Top5Spec): string {
  const allTime = isPlOnly(s.leagues) && s.from <= TOP5_LEAGUES[0].start
  if (s.to && s.to - s.from === 1) return ` in ${seasonText(s.from)}`
  if (s.to) return allTime ? ` (before ${seasonText(s.to)})` : ` (${seasonText(s.from)} to ${seasonText(s.to - 1)})`
  return allTime ? '' : ` (since ${seasonText(s.from)})`
}

type Namer = { nat: (code: string) => string; cont: (name: string) => string }

export function top5Label(s: Top5Spec, n: Namer): string {
  const st = STAT_LABEL[s.stat], lg = leaguePhrase(s.leagues), w = windowText(s)
  if (s.club && s.cont) return `${n.cont(s.cont)} ${lg} ${st} for ${s.club}${w}`
  if (s.club)   return `${lg} ${st} for ${s.club}${w}`
  if (s.nat)    return `${n.nat(s.nat)} ${lg} ${st}${w}`
  if (s.cont)   return `${n.cont(s.cont)} ${lg} ${st}${w}`
  if (s.letter) return `${lg} ${st}${w} - Surname ${s.letter}`
  if (isPlOnly(s.leagues) && !w) return `All-time PL ${st}`
  return `${lg} ${st}${w}`
}

// The question card shows a small context line (leagues and seasons) above the stat and filter:
//   LA LIGA · SINCE 00/01
//   Goals + Assists by Real Betis players
export function top5Context(s: Top5Spec): string {
  const lg = s.leagues.length === TOP5_LEAGUES.length ? 'Top 5 leagues'
    : s.leagues.map(l => TOP5_LEAGUES[l].name).join(' + ')
  let when: string
  if (s.to && s.to - s.from === 1) when = `${seasonText(s.from)} season`
  else if (isPlOnly(s.leagues) && s.from <= TOP5_LEAGUES[0].start) when = s.to ? `Before ${seasonText(s.to)}` : 'All-time'
  else when = s.to ? `${seasonText(s.from)} to ${seasonText(s.to - 1)}` : `Since ${seasonText(s.from)}`
  return `${lg} · ${when}`
}

export function top5FilterLabel(s: Top5Spec, n: Namer): string {
  const noun = s.stat === 'clean_sheets' ? 'goalkeepers' : 'players'
  if (s.club && s.cont) return `${n.cont(s.cont)} ${s.club} ${noun}`
  if (s.club)   return `${s.club} ${noun}`
  if (s.nat)    return `${n.nat(s.nat)} ${noun}`
  if (s.cont)   return `${n.cont(s.cont)} ${noun}`
  if (s.letter) return `${noun} with surname starting with ${s.letter}`
  return ''   // everyone: the context line already says which leagues
}

// ── Picking questions ────────────────────────────────────────────────────────

export type Top5Kind = 'nat' | 'club' | 'cc' | 'cont' | 'all' | 'letter'
export type Top5Pick = {
  spec: Top5Spec; label: string; statLabel: string; context: string; filterLabel: string
  natFilter?: string; continentFilter?: string; clubFilter?: string; letterFilter?: string
}

const BASE_LONG: Top5Stat[]  = ['goals', 'assists', 'goals_assists', 'appearances', 'apps_minus_goals']
const BASE_SHORT: Top5Stat[] = [...BASE_LONG, 'yellow_cards', 'clean_sheets']
const SINCE_YEARS  = [2008, 2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018]
const BEFORE_YEARS = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019]
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
// With several leagues selected, the share of non-club questions about just one of them
const SINGLE_LEAGUE_SHARE = 0.85
// The pickers' random source: Math.random, except while a daily challenge picks with a seeded one
// (withRandom) so every player gets the same question that day
let random: () => number = Math.random
export function withRandom<T>(r: () => number, fn: () => T): T {
  const prev = random
  random = r
  try { return fn() } finally { random = prev }
}
// mulberry32, the same generator the daily API routes use
export function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
export const dateSeed = (date: string) => parseInt(date.replace(/-/g, ''), 10)

// The daily challenges' leagues: random per day, the same for everyone and for every shot that day.
// Mostly one or two leagues, sometimes three or four, sometimes all five.
const DAILY_SIZE_WEIGHTS = [0.4, 0.25, 0.15, 0.05, 0.15]
export function dailyLeagues(date: string): number[] {
  const r = seededRandom(dateSeed(date) ^ 0x7f4a7c15)   // its own stream, apart from the course/distance picks
  let x = r(), size = DAILY_SIZE_WEIGHTS.length
  for (let i = 0; i < DAILY_SIZE_WEIGHTS.length; i++) { x -= DAILY_SIZE_WEIGHTS[i]; if (x < 0) { size = i + 1; break } }
  const order = [...ALL_TOP5]
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  return order.slice(0, size).sort((a, b) => a - b)
}

const rand = <T,>(a: T[]): T => a[Math.floor(random() * a.length)]
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

function pick(ix: Top5Index, s: Top5Spec, n: Namer): Top5Pick {
  return {
    spec: s, label: top5Label(s, n), statLabel: STAT_LABEL[s.stat], context: top5Context(s), filterLabel: top5FilterLabel(s, n),
    natFilter: s.nat, continentFilter: s.cont, clubFilter: s.club, letterFilter: s.letter,
  }
}

export function pickTop5Category(ix: Top5Index, o: {
  dist: number; club: ClubType; used: Set<string>; recentFilters: string[]; recentStats: string[]
  minReach?: number; probs: Record<Top5Kind, number>; namer: Namer
}): Top5Pick {
  const threshold = Math.max(CLUB_THRESHOLD[o.club], o.minReach ?? 0)
  const recent = new Set(o.recentFilters), recentStats = new Set(o.recentStats)
  const base = o.dist > 150 ? BASE_LONG : BASE_SHORT
  const freshBase = base.filter(s => !recentStats.has(s))
  const kinds = Object.keys(o.probs) as Top5Kind[]
  const total = kinds.reduce((s, k) => s + o.probs[k], 0)
  const sampleKind = () => { let r = random() * total; for (const k of kinds) { r -= o.probs[k]; if (r <= 0) return k } return 'nat' as Top5Kind }

  // The candidate filters of one kind, as partial specs (league + window are added per stat)
  const candidates = (kind: Top5Kind): Partial<Top5Spec>[] => {
    if (kind === 'all') return [{}]
    if (kind === 'nat') return ix.nations.filter(c => !recent.has(c) && !(CONTINENT_MAP[c] && recent.has(CONTINENT_MAP[c]))).map(nat => ({ nat }))
    if (kind === 'cont') return ix.continents.filter(c => !recent.has(c)).map(cont => ({ cont }))
    if (kind === 'letter') return LETTERS.filter(l => !recent.has(`letter:${l}`)).map(letter => ({ letter }))
    if (kind === 'club') return ix.clubPool.filter(c => !recent.has(c)).map(club => ({ club }))
    return ix.continents.flatMap(cont => ix.clubPool.map(club => ({ cont, club })))
  }

  const oneLeague = () => ix.leagues.length > 1 && random() < SINGLE_LEAGUE_SHARE ? [rand(ix.leagues)] : ix.leagues

  for (let attempt = 0; attempt < 120; attempt++) {
    const kind = sampleKind()
    const stat = rand(freshBase.length ? freshBase : base)
    const temporal = (kind === 'nat' || kind === 'cont' || kind === 'all') && (stat === 'goals' || stat === 'goals_assists') && random() < 0.4
    for (const f of shuffle(candidates(kind)).slice(0, 12)) {
      // A club question counts only the club's own league; other questions are mostly about one of the
      // selected leagues too (like the PL mode), and sometimes all of them together
      const leagues = f.club ? [CLUB_LEAGUE.get(f.club)!] : oneLeague()
      const start = statStart(stat, leagues)
      let from = start, to: number | undefined
      if (temporal) {
        if (random() < 0.5) from = Math.max(start, rand(SINCE_YEARS))
        else { to = rand(BEFORE_YEARS); if (to - start < 3) continue }
      }
      const s: Top5Spec = { stat, leagues, from, ...(to ? { to } : {}), ...f }
      const p = pick(ix, s, o.namer)
      if (o.used.has(p.label)) continue
      if (top5Top3(ix, s) < threshold) continue
      return p
    }
  }
  // Fallback: everyone, base stat, no reach check
  const stat = rand(freshBase.length ? freshBase : base)
  return pick(ix, { stat, leagues: ix.leagues, from: statStart(stat, ix.leagues) }, o.namer)
}

// Single-season question for a bad lie: goals, assists or yellow cards in one season of the selected leagues
export function pickTop5SeasonCategory(ix: Top5Index, namer: Namer): Top5Pick {
  for (let attempt = 0; attempt < 30; attempt++) {
    const stat = rand<Top5Stat>(['goals', 'assists', 'yellow_cards'])
    const leagues = ix.leagues.length > 1 && random() < SINGLE_LEAGUE_SHARE ? [rand(ix.leagues)] : ix.leagues
    const start = statStart(stat, leagues)
    const y = start + Math.floor(random() * (LAST_SEASON - start + 1))
    const s: Top5Spec = { stat, leagues, from: y, to: y + 1 }
    if (top5Top3(ix, s) >= 10) return pick(ix, s, namer)
  }
  return pick(ix, { stat: 'goals', leagues: ix.leagues, from: LAST_SEASON, to: LAST_SEASON + 1 }, namer)
}

// Putting gauntlet (spec 2026-12-23): one player's value is the putt, so a question only counts if
// enough players land within 1 of the target to make even the ±1 putt fair
const PUTT_STATS: Top5Stat[] = ['goals', 'assists', 'goals_assists', 'yellow_cards']
const PUTT_KINDS: [Top5Kind, number][] = [['all', 0.2], ['nat', 0.3], ['club', 0.3], ['cont', 0.1], ['letter', 0.1]]
export const PUTT_NEAR_MIN = 3
export function puttNearCount(ix: Top5Index, s: Top5Spec, target: number): number {
  let n = 0
  for (const p of poolOf(ix, s)) if (Math.abs(valueOf(ix, p, s) - target) <= 1) n++
  return n
}
// league: the one league this putt asks about (an index into TOP5_LEAGUES, which ix must include)
export function pickTop5PuttCategory(ix: Top5Index, target: number, league: number, namer: Namer, used: Set<string> = new Set()): Top5Pick {
  const clubs = LEAGUE_CLUBS[league].filter(c => ix.clubId.has(c))
  const kindOf = () => { let r = random(); for (const [k, w] of PUTT_KINDS) { r -= w; if (r <= 0) return k } return 'all' as Top5Kind }
  for (let attempt = 0; attempt < 200; attempt++) {
    const kind = kindOf(), stat = rand(PUTT_STATS)
    const f: Partial<Top5Spec> = kind === 'nat' ? { nat: rand(ix.nations.slice(0, 30)) }
      : kind === 'cont' ? { cont: rand(ix.continents) }
      : kind === 'club' ? { club: rand(clubs) }
      : kind === 'letter' ? { letter: rand(LETTERS) } : {}
    if (Object.values(f).some(v => v == null)) continue
    const leagues = [league]
    const start = statStart(stat, leagues)
    // Everyone-questions over a whole career run large, so half of them ask about one season
    let from = start, to: number | undefined
    if (kind === 'all' && random() < 0.5) { from = start + Math.floor(random() * (LAST_SEASON - start + 1)); to = from + 1 }
    const s: Top5Spec = { stat, leagues, from, ...(to ? { to } : {}), ...f }
    const p = pick(ix, s, namer)
    if (used.has(p.label)) continue
    if (puttNearCount(ix, s, target) < PUTT_NEAR_MIN) continue
    return p
  }
  return pick(ix, { stat: 'goals', leagues: [league], from: statStart('goals', [league]) }, namer)
}

// Chip-on (spec 2026-12-30): one career question for the whole run, with at least CHIP_NEAR_MIN
// players within ±radius of the target so a run of 10 is possible but hard
const CHIP_STATS: Top5Stat[] = ['goals', 'assists', 'goals_assists', 'yellow_cards', 'appearances']
const CHIP_KINDS: [Top5Kind, number][] = [['all', 0.1], ['nat', 0.35], ['club', 0.35], ['cont', 0.1], ['letter', 0.1]]
export const CHIP_NEAR_MIN = 15
export function nearCount(ix: Top5Index, s: Top5Spec, target: number, radius: number): number {
  let n = 0
  for (const p of poolOf(ix, s)) if (Math.abs(valueOf(ix, p, s) - target) <= radius) n++
  return n
}
export function pickTop5ChipCategory(ix: Top5Index, target: number, radius: number, league: number, namer: Namer): Top5Pick {
  const clubs = LEAGUE_CLUBS[league].filter(c => ix.clubId.has(c))
  const kindOf = () => { let r = random(); for (const [k, w] of CHIP_KINDS) { r -= w; if (r <= 0) return k } return 'all' as Top5Kind }
  for (let attempt = 0; attempt < 300; attempt++) {
    const kind = kindOf(), stat = rand(CHIP_STATS)
    const f: Partial<Top5Spec> = kind === 'nat' ? { nat: rand(ix.nations.slice(0, 30)) }
      : kind === 'cont' ? { cont: rand(ix.continents) }
      : kind === 'club' ? { club: rand(clubs) }
      : kind === 'letter' ? { letter: rand(LETTERS) } : {}
    if (Object.values(f).some(v => v == null)) continue
    const leagues = [league]
    const s: Top5Spec = { stat, leagues, from: statStart(stat, leagues), ...f }
    if (nearCount(ix, s, target, radius) < CHIP_NEAR_MIN) continue
    return pick(ix, s, namer)
  }
  return pick(ix, { stat: 'appearances', leagues: [league], from: statStart('appearances', [league]) }, namer)
}

// Bunker quiz: "How many La Liga goals did X score in 04/05?" for a well-known player of the selected leagues
export function top5BunkerQuestion(ix: Top5Index): { q: string; answer: number } | null {
  for (const p of shuffle(ix.players).slice(0, 400)) {
    let games = 0, goals = 0
    const bySeason = new Map<string, number>()
    for (let i = 0; i < p.rows.length; i += ROW) {
      games += p.rows[i + 3]; goals += p.rows[i + 4]
      const k = `${p.rows[i]}:${p.rows[i + 1]}`
      bySeason.set(k, (bySeason.get(k) ?? 0) + p.rows[i + 4])
    }
    if (games < 250 && goals < 60) continue
    const options = [...bySeason].filter(([k, g]) => g >= 1 && +k.split(':')[1] <= LAST_SEASON)
    if (!options.length) continue
    const [k, answer] = rand(options)
    const [l, y] = k.split(':').map(Number)
    return { q: `How many ${TOP5_LEAGUES[l].label} goals did ${p.name} score in ${seasonText(y)}?`, answer }
  }
  return null
}
