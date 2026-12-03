// Football Golf question logic for the 3D mode (game-designer 014).
// Copied, not moved, from components/FootballGolf.tsx (PL data only, no euro mode):
// category labels, pickCategory, the short-shot club question, bad-lie season questions,
// bunker questions, player value per category, and the autocomplete search.
// The 2D game does not import this file. Keep the two in step by hand until they are merged.
import { CONTINENT_MAP } from '@/lib/continents'
import { type FilterSpec, type FilterKind, type ClubType, CLUB_THRESHOLD, cacheKeyFor } from '@/lib/golf-logic'
import { getClub } from './shot'

export const NAT_LABELS: Record<string, string> = {
  ENG:'English',FRA:'French',IRL:'Irish',SCO:'Scottish',WAL:'Welsh',ESP:'Spanish',
  NED:'Dutch',BRA:'Brazilian',POR:'Portuguese',NOR:'Norwegian',DEN:'Danish',ARG:'Argentine',
  NIR:'N. Irish',BEL:'Belgian',GER:'German',NGA:'Nigerian',JAM:'Jamaican',SWE:'Swedish',
  ITA:'Italian',USA:'American',SEN:'Senegalese',AUS:'Australian',CIV:'Ivorian',CZE:'Czech',
  SRB:'Serbian',CMR:'Cameroonian',GHA:'Ghanaian',SUI:'Swiss',CRO:'Croatian',ISL:'Icelandic',
  ZIM:'Zimbabwean',TRI:'Trinidadian',KOR:'South Korean',URU:'Uruguayan',ALG:'Algerian',
  BUL:'Bulgarian',ROU:'Romanian',EGY:'Egyptian',TUR:'Turkish',RUS:'Russian',UKR:'Ukrainian',
  COL:'Colombian',MLI:'Malian',TGO:'Togolese',TOG:'Togolese',NZL:'New Zealand',ZAF:'South African',RSA:'South African',
  CGO:'Congolese (Rep.)',SEY:'Seychellois',SCG:'Serbian/Montenegrin',GLP:'Guadeloupean',BER:'Bermudian',
  ECU:'Ecuadorian',FIN:'Finnish',JPN:'Japanese',BIH:'Bosnian',SVK:'Slovak',PAR:'Paraguayan',
  GRE:'Greek',TUN:'Tunisian',MAR:'Moroccan',HUN:'Hungarian',ARM:'Armenian',AUT:'Austrian',
  ISR:'Israeli',SVN:'Slovenian',MNE:'Montenegrin',LIB:'Liberian',POL:'Polish',VEN:'Venezuelan',
  COD:'Congolese',GAM:'Gambian',CAN:'Canadian',CHI:'Chilean',GEO:'Georgian',ALB:'Albanian',
  MKD:'Macedonian',KVX:'Kosovar',
}

const CONTINENT_LABELS: Record<string, string> = {
  'Africa':'African','Europe':'European','Asia':'Asian',
  'S. America':'S. American','N. America':'N. American',
}

type SinceYear = 2008|2009|2010|2011|2012|2013|2014|2015|2016|2017|2018
type BeforeYear = 2010|2011|2012|2013|2014|2015|2016|2017|2018|2019
export type StatKey = 'goals'|'assists'|'goals_assists'|'appearances'|'apps_minus_goals'|
  'yellow_cards'|'clean_sheets'|
  `goals_since_${SinceYear}`|`ga_since_${SinceYear}`|
  `goals_before_${BeforeYear}`|`ga_before_${BeforeYear}`
export type Category = { key: StatKey; label: string; statLabel: string; clubFilter?: string; natFilter?: string; continentFilter?: string; seasonFilter?: string; letterFilter?: string }

const SINCE_YEARS = [2008,2009,2010,2011,2012,2013,2014,2015,2016,2017,2018]
const BEFORE_YEARS = [2010,2011,2012,2013,2014,2015,2016,2017,2018,2019]
const SINCE_KEYS: StatKey[] = SINCE_YEARS.flatMap(y => [`goals_since_${y}` as StatKey, `ga_since_${y}` as StatKey])
const BEFORE_KEYS: StatKey[] = BEFORE_YEARS.flatMap(y => [`goals_before_${y}` as StatKey, `ga_before_${y}` as StatKey])
const BASE_LONG: StatKey[]  = ['goals','assists','goals_assists','appearances','apps_minus_goals']
const BASE_SHORT: StatKey[] = ['goals','assists','goals_assists','appearances','apps_minus_goals','yellow_cards','clean_sheets']
const CLUB_STATS: StatKey[] = ['goals','assists','goals_assists','appearances','apps_minus_goals','yellow_cards','clean_sheets']

function seasonLabel(y: number): string { return `${String(y).slice(2)}/${String(y+1).slice(2)}` }
export function getStatLabel(key: StatKey): string {
  const base: Record<string, string> = {
    goals:'Goals', assists:'Assists', goals_assists:'Goals + Assists',
    appearances:'Appearances', apps_minus_goals:'Appearances minus Goals',
    yellow_cards:'Yellow Cards', clean_sheets:'Clean Sheets',
  }
  if (base[key as string]) return base[key as string]
  const k = key as string
  const sinceM = k.match(/^(goals|ga)_since_(\d+)$/)
  if (sinceM) return `${sinceM[1]==='ga'?'Goals + Assists':'Goals'} (since ${seasonLabel(parseInt(sinceM[2]))})`
  const beforeM = k.match(/^(goals|ga)_before_(\d+)$/)
  if (beforeM) return `${beforeM[1]==='ga'?'Goals + Assists':'Goals'} (before ${seasonLabel(parseInt(beforeM[2]))})`
  return k
}

export type NationEntry = { code: string; label: string }
export const FALLBACK_NATIONS: NationEntry[] = [
  'ENG','FRA','IRL','SCO','WAL','ESP','NED','BRA','POR','NOR','DEN','ARG','NIR','BEL','GER',
  'NGA','JAM','SWE','ITA','USA','SEN','AUS','CIV','CZE','SRB','CMR','GHA','SUI','CRO','ISL',
].map(c => ({ code:c, label:NAT_LABELS[c]??c }))
export const FALLBACK_CLUBS = [
  'Tottenham Hotspur','Manchester United','Everton','Chelsea','Arsenal','Liverpool',
  'West Ham United','Newcastle United','Aston Villa','Manchester City','Southampton',
  'Fulham','Crystal Palace','Leicester City','Sunderland','Blackburn Rovers',
  'Middlesbrough','Leeds United','Wolves','West Bromwich Albion',
]

function filterStr(f: FilterSpec): string {
  if (f.k==='all')    return ''
  if (f.k==='nat')    return f.code
  if (f.k==='club')   return f.name
  if (f.k==='cont')   return f.name
  if (f.k==='letter') return `letter:${f.letter}`
  if (f.k==='cc')     return `${f.continent}:${f.club}`
  return ''
}

export function makeLabel(stat: StatKey, f: FilterSpec): string {
  const sl = getStatLabel(stat)
  if (f.k==='all')    return `All-time PL ${sl}`
  if (f.k==='nat')    return `${f.label} PL ${sl}`
  if (f.k==='club')   return `PL ${sl} for ${f.name}`
  if (f.k==='cont')   return `${CONTINENT_LABELS[f.name]??f.name} PL ${sl}`
  if (f.k==='letter') return `PL ${sl} - Surname ${f.letter}`
  if (f.k==='cc')     return `${CONTINENT_LABELS[f.continent]??f.continent} PL ${sl} for ${f.club}`
  return `All-time PL ${sl}`
}

function typeProbs(club: ClubType): Record<FilterKind, number> {
  if (club === 'driver') return { nat:20, club:20, cc:23, cont:19, all:5, letter:13, comp:0, club_euro:0 }
  if (club === 'iron')   return { nat:22, club:22, cc:21, cont:17, all:5, letter:13, comp:0, club_euro:0 }
  return                        { nat:23, club:23, cc:21, cont:15, all:3, letter:15, comp:0, club_euro:0 }
}

function sampleFilterKind(probs: Record<FilterKind, number>, rnd: () => number): FilterKind {
  const types: FilterKind[] = ['nat','club','cc','cont','all','letter','comp','club_euro']
  const total = types.reduce((s, t) => s + probs[t], 0)
  let r = rnd() * total
  for (const t of types) { r -= probs[t]; if (r <= 0) return t }
  return 'nat'
}

/** Meta from /api/football-golf?meta=1, as the 2D game reads it. */
export type GolfMeta = {
  nations: NationEntry[]; clubs: string[]; continents: string[]; contClubPairs: [string,string][]
  letters: string[]; top3Cache: Record<string, number> | null
}
export const EMPTY_META: GolfMeta = { nations: FALLBACK_NATIONS, clubs: FALLBACK_CLUBS, continents: ['Africa','Europe','Asia','S. America','N. America'], contClubPairs: [], letters: [], top3Cache: null }

export function parseMeta(m: { nations: string[]; clubs: string[]; continents: string[]; contClubPairs: [string,string][]; top3Cache: Record<string,number> }): GolfMeta {
  return {
    nations: m.nations.map(c => ({ code:c, label:NAT_LABELS[c]??c })),
    clubs: m.clubs,
    continents: m.continents.filter(c => c !== 'Oceania'),
    contClubPairs: m.contClubPairs,
    letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(l => CLUB_STATS.some(key => (m.top3Cache[`${key}:letter:${l}`] ?? 0) >= 10)),
    top3Cache: m.top3Cache,
  }
}

/** What the 2D game keeps in refs between questions so they don't repeat. */
export type QuestionMemory = { usedLabels: Set<string>; recentFilters: string[]; recentStats: StatKey[] }
export const newMemory = (): QuestionMemory => ({ usedLabels: new Set(), recentFilters: [], recentStats: [] })


function pickCategory(remaining: number, club: ClubType, mem: QuestionMemory, meta: GolfMeta, minReach: number | undefined, rnd: () => number): Category {
  const recentSet = new Set(mem.recentFilters)
  const recentStatsSet = new Set(mem.recentStats)
  const threshold = Math.max(CLUB_THRESHOLD[club], minReach ?? 0)
  const top3Cache = meta.top3Cache
  if (!top3Cache) {
    const safePool = CLUB_STATS.filter(s => !recentStatsSet.has(s))
    const pool = safePool.length > 0 ? safePool : CLUB_STATS
    const stat = pool[Math.floor(rnd() * pool.length)]
    const sl = getStatLabel(stat)
    mem.usedLabels.add(`All-time PL ${sl}`)
    return { key: stat, label: `All-time PL ${sl}`, statLabel: sl }
  }
  const basePool = remaining > 150 ? BASE_LONG : BASE_SHORT
  const temporalPool = [...SINCE_KEYS, ...BEFORE_KEYS]
  const freshBase = basePool.filter(s => !recentStatsSet.has(s))
  const freshTemporal = temporalPool.filter(s => !recentStatsSet.has(s))
  const probs = typeProbs(club)
  const contClubPairs = meta.contClubPairs
  const filtersByKind: Record<FilterKind, FilterSpec[]> = {
    all: [{ k:'all' }],
    nat: meta.nations.map(n => ({ k:'nat' as const, code:n.code, label:n.label })),
    club: meta.clubs.map(c => ({ k:'club' as const, name:c })),
    cont: meta.continents.map(c => ({ k:'cont' as const, name:c })),
    cc: contClubPairs.map(([cont,cl]) => ({ k:'cc' as const, continent:cont, club:cl })),
    letter: meta.letters.map(l => ({ k:'letter' as const, letter:l })),
    comp: [], club_euro: [],
  }
  function isValidFilter(f: FilterSpec, stat: StatKey): boolean {
    const isClubStat = CLUB_STATS.includes(stat)
    if (!isClubStat && (f.k==='club' || f.k==='cc')) return false
    if (f.k==='letter' && !isClubStat) return false
    const fs = filterStr(f)
    if (fs && recentSet.has(fs)) return false
    if (f.k==='nat') { const cont = CONTINENT_MAP[f.code]; if (cont && recentSet.has(cont)) return false }
    if ((top3Cache![cacheKeyFor(stat, f)] ?? 0) < threshold) return false
    return !mem.usedLabels.has(makeLabel(stat, f))
  }
  for (let attempt = 0; attempt < 120; attempt++) {
    const kind = sampleFilterKind(probs, rnd)
    const canUseTemporal = kind !== 'club' && kind !== 'cc' && kind !== 'letter'
    const useTemporal = canUseTemporal && freshTemporal.length > 0 && rnd() < 0.4
    const pool = useTemporal ? freshTemporal : (freshBase.length > 0 ? freshBase : basePool)
    const stat = pool[Math.floor(rnd() * pool.length)]
    const valid = filtersByKind[kind].filter(f => isValidFilter(f, stat))
    if (valid.length === 0) continue
    const f = valid[Math.floor(rnd() * valid.length)]
    const cat: Category = { key:stat, label:makeLabel(stat, f), statLabel:getStatLabel(stat) }
    if (f.k==='nat') cat.natFilter = f.code
    if (f.k==='club') cat.clubFilter = f.name
    if (f.k==='cont') cat.continentFilter = f.name
    if (f.k==='cc') { cat.continentFilter = f.continent; cat.clubFilter = f.club }
    if (f.k==='letter') cat.letterFilter = f.letter
    return cat
  }
  const fbPool = freshBase.length > 0 ? freshBase : basePool
  const stat = fbPool[Math.floor(rnd() * fbPool.length)]
  const sl = getStatLabel(stat)
  return { key:stat, label:`All-time PL ${sl}`, statLabel:sl }
}

/** The 2D game's nextPickedCategory (PL mode): a club question inside 50 yds, otherwise pickCategory. Updates mem. */
export function nextCategory(dist: number, mem: QuestionMemory, meta: GolfMeta, minReach?: number, rnd: () => number = Math.random): Category {
  const club = dist > 0 ? getClub(dist) : 'driver'
  if (dist > 0 && dist < 50 && meta.clubs.length) {
    const SHORT: StatKey[] = ['goals','assists','goals_assists','yellow_cards']
    for (let attempt = 0; attempt < 60; attempt++) {
      const stat = SHORT[Math.floor(rnd() * SHORT.length)]
      const clubName = meta.clubs[Math.floor(rnd() * meta.clubs.length)]
      const label = makeLabel(stat, { k:'club', name:clubName })
      if (mem.usedLabels.has(label)) continue
      if (mem.recentFilters.slice(-3).includes(clubName)) continue
      mem.usedLabels.add(label)
      mem.recentFilters = [...mem.recentFilters.slice(-9), clubName]
      mem.recentStats = [...mem.recentStats.slice(-3), stat]
      return { key:stat, label, statLabel:getStatLabel(stat), clubFilter:clubName }
    }
  }
  const cat = pickCategory(dist, club, mem, { ...meta, contClubPairs: meta.top3Cache ? meta.contClubPairs : [] }, minReach, rnd)
  mem.usedLabels.add(cat.label)
  if (cat.natFilter) {
    const cont = CONTINENT_MAP[cat.natFilter]
    const extras = cont ? [cat.natFilter, cont] : [cat.natFilter]
    mem.recentFilters = [...mem.recentFilters.slice(-(10 - extras.length)), ...extras]
  } else {
    const f = cat.clubFilter || cat.continentFilter || (cat.letterFilter ? `letter:${cat.letterFilter}` : undefined)
    if (f) mem.recentFilters = [...mem.recentFilters.slice(-9), f]
  }
  mem.recentStats = [...mem.recentStats.slice(-3), cat.key]
  return cat
}

// ── Bad lie (wrong bunker answer): a single-season question ────────────────────
export const BAD_LIE_SEASONS = ['2000-2001','2004-2005','2008-2009','2012-2013','2015-2016','2018-2019']
export function pickBadLieCategory(season: string, rnd: () => number = Math.random): Category {
  const keys: StatKey[] = ['goals','assists','yellow_cards']
  const key = keys[Math.floor(rnd() * keys.length)]
  const [y1, y2] = season.split('-')
  const statLabel = key==='goals'?'Goals':key==='assists'?'Assists':'Yellow Cards'
  return { key, label:`${statLabel} in ${y1.slice(2)}/${y2.slice(2)}`, statLabel, seasonFilter: season }
}

// ── Player data and values ──────────────────────────────────────────────────────
export type PlayerData = {
  goals:number; assists:number; games:number; yellow_cards:number; clean_sheets:number; nationality:string
  goalsSince:Record<number,number>; gaSince:Record<number,number>
  goalsBefore:Record<number,number>; gaBefore:Record<number,number>
  clubGoals:Record<string,number>; clubAssists:Record<string,number>; clubGames:Record<string,number>
  clubYellowCards:Record<string,number>; clubCleanSheets:Record<string,number>
}
export type SeasonData = { goals:number; assists:number; yellow_cards:number }

const NAME_PARTICLES = new Set(['van','de','der','den','von','du','le','la','di','da','dos','das','del','el','al','bin','binte','y'])
export function getSurnameInitial(fullName: string): string {
  const words = fullName.trim().split(/\s+/)
  let i = words.length - 1
  while (i > 0 && NAME_PARTICLES.has(words[i - 1].toLowerCase())) i--
  return (words[i] ?? '').charAt(0).toUpperCase()
}

/** Yards one player scores for a category (the 2D game's submitShot loop body, PL mode). */
export function playerValue(name: string, q: Category, players: Record<string, PlayerData>, season: Record<string, SeasonData>): number {
  if (q.seasonFilter) {
    const p = season[name]
    if (!p) return 0
    return q.key==='goals' ? p.goals : q.key==='assists' ? p.assists : q.key==='yellow_cards' ? p.yellow_cards : 0
  }
  const p = players[name]
  if (!p) return 0
  if (q.natFilter && p.nationality !== q.natFilter) return 0
  if (q.continentFilter && CONTINENT_MAP[p.nationality] !== q.continentFilter) return 0
  if (q.letterFilter && getSurnameInitial(name) !== q.letterFilter) return 0
  const cf = q.clubFilter
  if (cf) {
    if (q.key==='goals')            return p.clubGoals?.[cf]||0
    if (q.key==='assists')          return p.clubAssists?.[cf]||0
    if (q.key==='goals_assists')    return (p.clubGoals?.[cf]||0)+(p.clubAssists?.[cf]||0)
    if (q.key==='appearances')      return p.clubGames?.[cf]||0
    if (q.key==='apps_minus_goals') return Math.max(0,(p.clubGames?.[cf]||0)-(p.clubGoals?.[cf]||0))
    if (q.key==='yellow_cards')     return p.clubYellowCards?.[cf]||0
    if (q.key==='clean_sheets')     return p.clubCleanSheets?.[cf]||0
    return 0
  }
  if (q.key==='goals')            return p.goals
  if (q.key==='assists')          return p.assists
  if (q.key==='goals_assists')    return p.goals+p.assists
  if (q.key==='appearances')      return p.games
  if (q.key==='apps_minus_goals') return Math.max(0,p.games-p.goals)
  if (q.key==='yellow_cards')     return p.yellow_cards
  if (q.key==='clean_sheets')     return p.clean_sheets
  const k = q.key as string
  let m = k.match(/^goals_since_(\d+)$/); if (m) return p.goalsSince?.[parseInt(m[1])] ?? 0
  m = k.match(/^ga_since_(\d+)$/);        if (m) return p.gaSince?.[parseInt(m[1])] ?? 0
  m = k.match(/^goals_before_(\d+)$/);    if (m) return p.goalsBefore?.[parseInt(m[1])] ?? 0
  m = k.match(/^ga_before_(\d+)$/);       if (m) return p.gaBefore?.[parseInt(m[1])] ?? 0
  return 0
}

// ── Autocomplete: the 2D game's search (normSearch, includes, first 8, list order) ──
export function normSearch(s: string) { return s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/['‘’`]/g,'').toLowerCase() }
export function searchNames(names: string[], norm: string[], value: string): string[] {
  if (value.length < 2) return []
  const q = normSearch(value)
  const out: string[] = []
  for (let i = 0; i < names.length && out.length < 8; i++) if (norm[i]?.includes(q)) out.push(names[i])
  return out
}

// ── Bunker questions (the 2D game's static list and the per-season generator) ──
export type BunkerQ = { q: string; opts: string[]; a: number }
export const BUNKER_QUESTIONS: BunkerQ[] = [
  { q:"Who did Nicky Butt make the most PL appearances for?", opts:["Newcastle United","Manchester United","Birmingham City","Fulham"], a:1 },
  { q:"How many PL goals did Alan Shearer score in his career?", opts:["240","250","260","277"], a:2 },
  { q:"Which player has made the most PL appearances of all time?", opts:["Ryan Giggs","Frank Lampard","Gareth Barry","David James"], a:2 },
  { q:"In which season did Chelsea win their first Premier League title?", opts:["2001-02","2003-04","2004-05","2005-06"], a:2 },
  { q:"Who was PL top scorer in Arsenal's Invincibles 2003-04 season?", opts:["Ruud van Nistelrooy","Thierry Henry","Robert Pires","Patrick Vieira"], a:1 },
  { q:"How many Premier League titles has Manchester United won?", opts:["11","12","13","14"], a:2 },
  { q:"Who scored the fastest hat-trick in PL history (2 min 56 sec)?", opts:["Robbie Fowler","Jermain Defoe","Sadio Mané","Michael Owen"], a:2 },
  { q:"Which season did Cantona serve his 8-month ban after the kung-fu kick?", opts:["1993-94","1994-95","1995-96","1996-97"], a:1 },
  { q:"How many PL goals did Cristiano Ronaldo score in 2007-08 (his Golden Boot year)?", opts:["26","31","36","42"], a:1 },
  { q:"Who was Leicester City's top scorer in their 2015-16 title-winning season?", opts:["Riyad Mahrez","Leonardo Ulloa","Shinji Okazaki","Jamie Vardy"], a:3 },
  { q:"Which player has won the most PL Golden Boots?", opts:["Andrew Cole","Alan Shearer","Harry Kane","Thierry Henry"], a:3 },
  { q:"Who scored the first ever Premier League goal?", opts:["Teddy Sheringham","Alan Shearer","Brian Deane","Mark Hughes"], a:2 },
  { q:"In which year did Arsenal complete their unbeaten Invincibles PL season?", opts:["2002","2003","2004","2005"], a:2 },
  { q:"At what age did Wayne Rooney score his first PL goal (for Everton)?", opts:["15","16","17","18"], a:1 },
  { q:"How many PL titles did Man City win between 2017-18 and 2022-23?", opts:["3","4","5","6"], a:2 },
  { q:"Which club did Peter Schmeichel win his 5 PL titles with?", opts:["Aston Villa","Manchester City","Manchester United","Sporting CP"], a:2 },
  { q:"Who holds the record for most PL assists in a single season (20 in 2019-20)?", opts:["Kevin De Bruyne","Ryan Giggs","Cesc Fàbregas","David Beckham"], a:0 },
  { q:"Which team finished runners-up to Leicester in 2015-16?", opts:["Arsenal","Tottenham Hotspur","Manchester City","Chelsea"], a:0 },
]
const BUNKER_SEASON_YEARS = [2009,2010,2011,2012,2013,2014,2015,2016,2017]

function makeBunkerOpts(correct: number, rnd: () => number): string[] {
  const spread = correct <= 4 ? 2 : correct <= 12 ? 3 : 5
  const deltas = [-spread * 2, -spread, spread, spread * 2].sort(() => rnd() - 0.5)
  const wrongs = new Set<number>()
  for (const d of deltas) { const v = correct + d; if (v >= 0 && v !== correct) wrongs.add(v); if (wrongs.size >= 3) break }
  for (let i = 1; wrongs.size < 3; i++) {
    if (!wrongs.has(correct + i)) wrongs.add(correct + i)
    if (wrongs.size < 3 && correct - i >= 0 && !wrongs.has(correct - i)) wrongs.add(correct - i)
  }
  return [correct, ...Array.from(wrongs).slice(0, 3)].sort((a, b) => a - b).map(String)
}

export function bunkerQuestion(players: Record<string, PlayerData>, rnd: () => number = Math.random): BunkerQ {
  const eligible = Object.entries(players).filter(([, p]) => p.games >= 250 || p.goals >= 60)
  for (const [name, p] of [...eligible].sort(() => rnd() - 0.5).slice(0, 30)) {
    for (const y of [...BUNKER_SEASON_YEARS].sort(() => rnd() - 0.5)) {
      const g = (p.goalsSince?.[y] ?? 0) - (p.goalsSince?.[y + 1] ?? 0)
      const ga = (p.gaSince?.[y] ?? 0) - (p.gaSince?.[y + 1] ?? 0)
      if (g < 0 || ga < 0) continue
      const useGA = g < 3 && ga >= 4
      const answer = useGA ? ga : g
      if (answer < 1) continue
      const opts = makeBunkerOpts(answer, rnd)
      const a = opts.indexOf(String(answer))
      if (a === -1) continue
      return { q:`How many ${useGA ? 'goal contributions (G+A)' : 'PL goals'} did ${name} have in ${seasonLabel(y)}?`, opts, a }
    }
  }
  return BUNKER_QUESTIONS[Math.floor(rnd() * BUNKER_QUESTIONS.length)]
}
