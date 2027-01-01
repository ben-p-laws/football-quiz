'use client'
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react'
import NavBar from '@/components/NavBar'
import GolfRulesDialog from '@/components/GolfRulesDialog'
import { CONTINENT_MAP } from '@/lib/continents'
import { isNameAllowed } from '@/lib/name-filter'
import { type FilterSpec, type FilterKind, type ClubType, type CompScope, CLUB_THRESHOLD, cacheKeyFor } from '@/lib/golf-logic'
import { londonDate, streakFrom, missedDays, holesToRecord, DECAY_RATE, type HoleScore } from '@/lib/golf/weekly'
import { PIN_HOLES, pinFormat, shotYards, pinTotal, countedShots } from '@/lib/golf/pin'
import { driveSeed, driveRanks } from '@/lib/golf/drive'
import { CHIP_ROUNDS, CHIP_ZONE, CHIP_MISS, chipTarget, chipSeed, scoreChip, chipTotals, chipRanks } from '@/lib/golf/chip'
import { PUTT_ROUNDS, PUTT_MISS, PUTT_MAX_POINTS, puttPoints, puttZone, puttTarget, puttSeed, scorePutt, puttTotals, puttRanks } from '@/lib/golf/putt'
import { markPlayed, playedDays, queueHoles, flushPending, recordedMark, setRecordedMark } from '@/lib/golf/weeklyClient'
import { fillEmptyName } from '@/lib/daily-run/name'
import { RunBar } from './daily-run/RunBar'
import { clearDailyCover } from './daily-run/DailyLinkCover'
import { RunPopout } from './daily-run/RunPopout'
import { TOP5_LEAGUES, ALL_TOP5, buildTop5Index, withRandom, seededRandom, dateSeed, pickTop5Category, pickTop5SeasonCategory, pickTop5PuttCategory, pickTop5ChipCategory, top5Top3, top5BunkerQuestion, top5Value, type Top5Data, type Top5Index, type Top5Pick, type Top5Spec } from '@/lib/golf-top5'

// ── Categories ───────────────────────────────────────────────────────────────

// Nationality labels for display
const NAT_LABELS: Record<string, string> = {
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


// Adjective form for category labels e.g. "African PL Goals"
const CONTINENT_LABELS: Record<string, string> = {
  'Africa':'African','Europe':'European','Asia':'Asian',
  'S. America':'S. American','N. America':'N. American',
}

const COMP_LABELS: Record<string, string> = {
  pl: 'PL', cl: 'CL', 'La Liga': 'La Liga', 'Serie A': 'Serie A',
  'Bundesliga': 'Bundesliga', 'Ligue 1': 'Ligue 1',
}

type SinceYear = 2008|2009|2010|2011|2012|2013|2014|2015|2016|2017|2018
type BeforeYear = 2010|2011|2012|2013|2014|2015|2016|2017|2018|2019
type StatKey = 'goals'|'assists'|'goals_assists'|'appearances'|'apps_minus_goals'|
               'yellow_cards'|'clean_sheets'|
               `goals_since_${SinceYear}`|`ga_since_${SinceYear}`|
               `goals_before_${BeforeYear}`|`ga_before_${BeforeYear}`
type Category = { key: StatKey; label: string; statLabel: string; clubFilter?: string; natFilter?: string; continentFilter?: string; seasonFilter?: string; letterFilter?: string; competitionFilter?: string; clubScope?: CompScope; top5?: Top5Spec; filterLabel?: string; context?: string }

const SINCE_YEARS = [2008,2009,2010,2011,2012,2013,2014,2015,2016,2017,2018]
const BEFORE_YEARS = [2010,2011,2012,2013,2014,2015,2016,2017,2018,2019]
const SINCE_KEYS: StatKey[] = SINCE_YEARS.flatMap(y => [`goals_since_${y}` as StatKey, `ga_since_${y}` as StatKey])
const BEFORE_KEYS: StatKey[] = BEFORE_YEARS.flatMap(y => [`goals_before_${y}` as StatKey, `ga_before_${y}` as StatKey])

const BASE_LONG: StatKey[]  = ['goals','assists','goals_assists','appearances','apps_minus_goals']
const BASE_SHORT: StatKey[] = ['goals','assists','goals_assists','appearances','apps_minus_goals','yellow_cards','clean_sheets']
// kept for fallback path only
const LONG_STATS: StatKey[]  = [...BASE_LONG,  ...SINCE_KEYS, ...BEFORE_KEYS]
const SHORT_STATS: StatKey[] = [...BASE_SHORT, ...SINCE_KEYS, ...BEFORE_KEYS]

// Names for Top 5 Leagues labels, from the same tables as the PL mode
const TOP5_NAMER = { nat: (c: string) => NAT_LABELS[c] ?? c, cont: (c: string) => CONTINENT_LABELS[c] ?? c }

// Top 5 Leagues data (~0.7 MB gzipped) is fetched once per page load and shared: the setup screen
// starts it in the background so it's usually ready by the time the player picks Top 5. A failed
// fetch is forgotten so Retry fetches again.
// "Top 5 Leagues", one league's name, or the picked ones: "PL + Serie A"
function leaguesText(leagues: number[]): string {
  if (leagues.length === TOP5_LEAGUES.length) return 'Top 5 Leagues'
  return leagues.length === 1 ? TOP5_LEAGUES[leagues[0]].name : leagues.map(i => TOP5_LEAGUES[i].label).join(' + ')
}
let top5Load: Promise<Top5Data> | null = null
function loadTop5Data(): Promise<Top5Data> {
  if (!top5Load) {
    top5Load = fetch('/api/football-golf/top5?data=1')
      .then(r => { if (!r.ok) throw new Error(`data ${r.status}`); return r.json() })
      .then((d: Top5Data) => { if (!d.names?.length) throw new Error('no players'); return d })
    top5Load.catch(() => { top5Load = null })
  }
  return top5Load
}

function seasonLabel(y: number): string { return `${String(y).slice(2)}/${String(y+1).slice(2)}` }
function getStatLabel(key: StatKey): string {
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

// Stats that support per-club and continent+club queries (2010/2015 stats do not)
const CLUB_STATS: StatKey[] = ['goals','assists','goals_assists','appearances','apps_minus_goals','yellow_cards','clean_sheets']


type NationEntry = { code: string; label: string }

// Fallback nation list (used before meta loads)
const FALLBACK_NATIONS: NationEntry[] = [
  'ENG','FRA','IRL','SCO','WAL','ESP','NED','BRA','POR','NOR','DEN','ARG','NIR','BEL','GER',
  'NGA','JAM','SWE','ITA','USA','SEN','AUS','CIV','CZE','SRB','CMR','GHA','SUI','CRO','ISL',
].map(c => ({ code:c, label:NAT_LABELS[c]??c }))

const FALLBACK_CLUBS = [
  'Tottenham Hotspur','Manchester United','Everton','Chelsea','Arsenal','Liverpool',
  'West Ham United','Newcastle United','Aston Villa','Manchester City','Southampton',
  'Fulham','Crystal Palace','Leicester City','Sunderland','Blackburn Rovers',
  'Middlesbrough','Leeds United','Wolves','West Bromwich Albion',
]


function filterStr(f: FilterSpec): string {
  if (f.k==='all')       return ''
  if (f.k==='nat')       return f.code
  if (f.k==='club')      return f.name
  if (f.k==='cont')      return f.name
  if (f.k==='letter')    return `letter:${f.letter}`
  if (f.k==='comp')      return `comp:${f.comp}`
  if (f.k==='club_euro') return `${f.name}:${f.scope}`
  return `${f.continent}:${f.club}`
}

// ── Share helpers ──────────────────────────────────────────────────────────────

type SharePayload = { n: string; h: number; sp: number; st: number; b: number[] }

function encodeShare(p: SharePayload): string {
  return btoa(JSON.stringify(p)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

function decodeShare(s: string): SharePayload | null {
  try { return JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))) } catch { return null }
}

function shareEmoji(diff: number): string {
  if (diff <= -2) return '🦅'
  if (diff === -1) return '🐦'
  if (diff === 0)  return '⭕'
  if (diff === 1)  return '🟡'
  return '🔴'
}

function buildShareText(p: SharePayload, url: string): string {
  const label = p.sp === 0 ? 'E' : p.sp > 0 ? `+${p.sp}` : String(p.sp)
  const emoji = p.b.map(shareEmoji).join('')
  return `${p.n} scored ${label} on Top Bins Golf (${p.h} holes)\n${emoji}\nCan you beat it? ${url}`
}

// ── Label helper ───────────────────────────────────────────────────────────────

function makeLabel(stat: StatKey, f: FilterSpec, isEuro = false): string {
  const sl = getStatLabel(stat)
  if (f.k==='all')       return isEuro ? `All-time League + CL ${sl}` : `All-time PL ${sl}`
  if (f.k==='nat')       return isEuro ? `${f.label} League + CL ${sl}` : `${f.label} PL ${sl}`
  if (f.k==='club')      return `PL ${sl} for ${f.name}`
  if (f.k==='cont')      return isEuro ? `${CONTINENT_LABELS[f.name]??f.name} League + CL ${sl}` : `${CONTINENT_LABELS[f.name]??f.name} PL ${sl}`
  if (f.k==='letter')    return isEuro ? `League + CL ${sl} - Surname ${f.letter}` : `PL ${sl} - Surname ${f.letter}`
  if (f.k==='comp') {
    const cn = COMP_LABELS[f.comp] ?? f.comp
    return `All-time ${cn} ${sl}`
  }
  if (f.k==='club_euro') {
    const scopeLabel = f.scope==='both' ? 'League + CL' : f.scope==='cl' ? 'CL' : (COMP_LABELS[f.comp] ?? f.comp)
    return `${scopeLabel} ${sl} at ${f.name}`
  }
  return isEuro
    ? `${CONTINENT_LABELS[f.continent]??f.continent} League + CL ${sl} for ${f.club}`
    : `${CONTINENT_LABELS[f.continent]??f.continent} PL ${sl} for ${f.club}`
}

function makeCategoryLabel(stat: StatKey, f: FilterSpec, isEuro = false): { label: string; statLabel: string } {
  return { label: makeLabel(stat, f, isEuro), statLabel: getStatLabel(stat) }
}

function makeFilterLabel(cat: Category): string {
  if (cat.filterLabel !== undefined) return cat.filterLabel
  const noun = cat.key === 'clean_sheets' ? 'goalkeepers' : 'players'
  if (cat.seasonFilter) {
    const [y1, y2] = cat.seasonFilter.split('-')
    return `in ${y1.slice(2)}/${y2.slice(2)}`
  }
  if (cat.clubFilter && cat.clubScope) {
    const scopeLabel = cat.clubScope==='both' ? 'League + CL' : cat.clubScope==='cl' ? 'CL' : (COMP_LABELS[cat.competitionFilter ?? ''] ?? 'League')
    return `${cat.clubFilter} ${scopeLabel} ${noun}`
  }
  if (cat.continentFilter && cat.clubFilter) {
    return `${CONTINENT_LABELS[cat.continentFilter] ?? cat.continentFilter} ${cat.clubFilter} ${noun}`
  }
  if (cat.continentFilter) return `${CONTINENT_LABELS[cat.continentFilter] ?? cat.continentFilter} ${noun}`
  if (cat.competitionFilter) return `${COMP_LABELS[cat.competitionFilter] ?? cat.competitionFilter} ${noun}`
  if (cat.clubFilter)      return `${cat.clubFilter} ${noun}`
  if (cat.natFilter)       return `${NAT_LABELS[cat.natFilter] ?? cat.natFilter} ${noun}`
  if (cat.letterFilter)    return `${noun} with surname starting with ${cat.letterFilter}`
  return `All PL ${noun}`
}


function typeProbs(club: ClubType, isEuro = false): Record<FilterKind, number> {
  if (isEuro) {
    if (club === 'driver') return { nat:17, club:0, club_euro:20, cc:20, cont:16, all:0, letter:10, comp:17 }
    if (club === 'iron')   return { nat:18, club:0, club_euro:22, cc:18, cont:14, all:0, letter:10, comp:18 }
    return                        { nat:19, club:0, club_euro:22, cc:18, cont:12, all:0, letter:11, comp:18 }
  }
  if (club === 'driver') return { nat:20, club:20, cc:23, cont:19, all:5, letter:13, comp:0, club_euro:0 }
  if (club === 'iron')   return { nat:22, club:22, cc:21, cont:17, all:5, letter:13, comp:0, club_euro:0 }
  return                        { nat:23, club:23, cc:21, cont:15, all:3, letter:15, comp:0, club_euro:0 }
}

function sampleFilterKind(probs: Record<FilterKind, number>): FilterKind {
  const types: FilterKind[] = ['nat','club','cc','cont','all','letter','comp','club_euro']
  const total = types.reduce((s, t) => s + probs[t], 0)
  let r = Math.random() * total
  for (const t of types) { r -= probs[t]; if (r <= 0) return t }
  return 'nat'
}

function pickCategory(
  remaining: number,
  club: ClubType,
  usedLabels: Set<string>,
  recentFilters: string[],
  recentStats: StatKey[],
  nations: NationEntry[],
  clubs: string[],
  continents: string[],
  contClubPairs: [string,string][],
  top3Cache: Record<string,number> | null,
  minReach?: number,
  letters?: string[],
  isEuro?: boolean,
  euroClClubs?: string[],
  euroClubComp?: Record<string,string>,
  euroTop5Comps?: string[],
): Category {
  const recentSet      = new Set(recentFilters)
  const recentStatsSet = new Set(recentStats)
  const threshold = Math.max(CLUB_THRESHOLD[club], minReach ?? 0)

  // top3Cache not yet loaded — use only safe all-time base stats with no filter
  if (!top3Cache) {
    const safePool = CLUB_STATS.filter(s => !recentStatsSet.has(s))
    const stat = (safePool.length > 0 ? safePool : CLUB_STATS)[Math.floor(Math.random() * Math.max(safePool.length, CLUB_STATS.length))]
    const sl = getStatLabel(stat)
    usedLabels.add(`All-time PL ${sl}`)
    return { key: stat, label: `All-time PL ${sl}`, statLabel: sl }
  }

  const isLong = remaining > 150
  const basePool     = isLong ? BASE_LONG  : BASE_SHORT
  const temporalPool = [...SINCE_KEYS, ...BEFORE_KEYS]
  const freshBase     = basePool.filter(s => !recentStatsSet.has(s))
  const freshTemporal = temporalPool.filter(s => !recentStatsSet.has(s))

  const probs = typeProbs(club, !!isEuro)

  const clClubSet = new Set(euroClClubs ?? [])
  const compPool = isEuro ? ['pl', 'cl', ...(euroTop5Comps ?? [])] : []

  const filtersByKind: Record<FilterKind, FilterSpec[]> = {
    all:       [{ k:'all' }],
    nat:       nations.map(n => ({ k:'nat' as const, code:n.code, label:n.label })),
    club:      clubs.map(c => ({ k:'club' as const, name:c })),
    cont:      continents.map(c => ({ k:'cont' as const, name:c })),
    cc:        contClubPairs.map(([cont,cl]) => ({ k:'cc' as const, continent:cont, club:cl })),
    letter:    (letters ?? []).map(l => ({ k:'letter' as const, letter:l })),
    comp:      compPool.map(comp => ({ k:'comp' as const, comp })),
    club_euro: isEuro ? clubs.flatMap(name => {
      const comp = euroClubComp?.[name] ?? 'pl'
      const specs: FilterSpec[] = [{ k:'club_euro' as const, name, scope:'league', comp }]
      if (clClubSet.has(name)) {
        specs.push({ k:'club_euro' as const, name, scope:'cl', comp:'CL' })
        specs.push({ k:'club_euro' as const, name, scope:'both', comp })
      }
      return specs
    }) : [],
  }

  function isValidFilter(f: FilterSpec, stat: StatKey): boolean {
    const isClubStat = CLUB_STATS.includes(stat)
    if (!isClubStat && (f.k==='club' || f.k==='cc' || f.k==='club_euro')) return false
    if (f.k==='letter' && !CLUB_STATS.includes(stat)) return false
    const fs = filterStr(f)
    if (fs && recentSet.has(fs)) return false
    if (f.k==='nat') {
      const cont = CONTINENT_MAP[f.code]
      if (cont && recentSet.has(cont)) return false
    }
    if ((top3Cache![cacheKeyFor(stat, f)] ?? 0) < threshold) return false
    return !usedLabels.has(makeLabel(stat, f, !!isEuro))
  }

  for (let attempt = 0; attempt < 120; attempt++) {
    const kind = sampleFilterKind(probs)
    // Club/cc/letter/comp filters don't support temporal stats
    const canUseTemporal = kind !== 'club' && kind !== 'cc' && kind !== 'letter' && kind !== 'club_euro' && kind !== 'comp'
    const useTemporal = canUseTemporal && freshTemporal.length > 0 && Math.random() < 0.4
    const pool = useTemporal
      ? (freshTemporal.length > 0 ? freshTemporal : temporalPool)
      : (freshBase.length > 0 ? freshBase : basePool)
    const stat = pool[Math.floor(Math.random() * pool.length)]

    const valid = filtersByKind[kind].filter(f => isValidFilter(f, stat))
    if (valid.length === 0) continue

    const f = valid[Math.floor(Math.random() * valid.length)]
    const { label, statLabel } = makeCategoryLabel(stat, f, !!isEuro)
    const cat: Category = { key:stat, label, statLabel }
    if (f.k==='nat') cat.natFilter = f.code
    if (f.k==='club') cat.clubFilter = f.name
    if (f.k==='cont') cat.continentFilter = f.name
    if (f.k==='cc') { cat.continentFilter = f.continent; cat.clubFilter = f.club }
    if (f.k==='letter') cat.letterFilter = f.letter
    if (f.k==='comp') cat.competitionFilter = f.comp
    if (f.k==='club_euro') { cat.clubFilter = f.name; cat.clubScope = f.scope; cat.competitionFilter = f.comp }
    return cat
  }

  // Fallback — base stat only, no filter
  const fbPool = freshBase.length > 0 ? freshBase : basePool
  const stat = fbPool[Math.floor(Math.random() * fbPool.length)]
  const sl = getStatLabel(stat)
  const fbLabel = isEuro ? `All-time ${sl}` : `All-time PL ${sl}`
  return { key:stat, label:fbLabel, statLabel:sl }
}

const BAD_LIE_SEASONS = ['2000-2001','2004-2005','2008-2009','2012-2013','2015-2016','2018-2019']

function pickBadLieCategory(season: string): Category {
  const keys: StatKey[] = ['goals','assists','yellow_cards']
  const key = keys[Math.floor(Math.random() * keys.length)]
  const [y1, y2] = season.split('-')
  const statLabel = key==='goals'?'Goals':key==='assists'?'Assists':'Yellow Cards'
  const label = `${statLabel} in ${y1.slice(2)}/${y2.slice(2)}`
  return { key, label, statLabel, seasonFilter: season }
}

// Single-season question for green/short-wedge shots — all 6 stats supported
const SEASON_STATS: StatKey[] = ['goals','goals_assists','assists','appearances','yellow_cards','clean_sheets']

function pickSeasonCategory(season: string): Category {
  const key = SEASON_STATS[Math.floor(Math.random() * SEASON_STATS.length)]
  const [y1, y2] = season.split('-')
  const statLabel = getStatLabel(key)
  const label = `${statLabel} in ${y1.slice(2)}/${y2.slice(2)}`
  return { key, label, statLabel, seasonFilter: season }
}


// ── Bunker questions ──────────────────────────────────────────────────────────

type BunkerQ = { q: string; opts: string[]; a: number }

const BUNKER_QUESTIONS: BunkerQ[] = [
  { q:"Who did Nicky Butt make the most PL appearances for?",
    opts:["Newcastle United","Manchester United","Birmingham City","Fulham"], a:1 },
  { q:"How many PL goals did Alan Shearer score in his career?",
    opts:["240","250","260","277"], a:2 },
  { q:"Which player has made the most PL appearances of all time?",
    opts:["Ryan Giggs","Frank Lampard","Gareth Barry","David James"], a:2 },
  { q:"In which season did Chelsea win their first Premier League title?",
    opts:["2001-02","2003-04","2004-05","2005-06"], a:2 },
  { q:"Who was PL top scorer in Arsenal's Invincibles 2003-04 season?",
    opts:["Ruud van Nistelrooy","Thierry Henry","Robert Pires","Patrick Vieira"], a:1 },
  { q:"How many Premier League titles has Manchester United won?",
    opts:["11","12","13","14"], a:2 },
  { q:"Who scored the fastest hat-trick in PL history (2 min 56 sec)?",
    opts:["Robbie Fowler","Jermain Defoe","Sadio Mané","Michael Owen"], a:2 },
  { q:"Which season did Cantona serve his 8-month ban after the kung-fu kick?",
    opts:["1993-94","1994-95","1995-96","1996-97"], a:1 },
  { q:"How many PL goals did Cristiano Ronaldo score in 2007-08 (his Golden Boot year)?",
    opts:["26","31","36","42"], a:1 },
  { q:"Who was Leicester City's top scorer in their 2015-16 title-winning season?",
    opts:["Riyad Mahrez","Leonardo Ulloa","Shinji Okazaki","Jamie Vardy"], a:3 },
  { q:"Which player has won the most PL Golden Boots?",
    opts:["Andrew Cole","Alan Shearer","Harry Kane","Thierry Henry"], a:3 },
  { q:"Who scored the first ever Premier League goal?",
    opts:["Teddy Sheringham","Alan Shearer","Brian Deane","Mark Hughes"], a:2 },
  { q:"In which year did Arsenal complete their unbeaten Invincibles PL season?",
    opts:["2002","2003","2004","2005"], a:2 },
  { q:"At what age did Wayne Rooney score his first PL goal (for Everton)?",
    opts:["15","16","17","18"], a:1 },
  { q:"How many PL titles did Man City win between 2017-18 and 2022-23?",
    opts:["3","4","5","6"], a:2 },
  { q:"Which club did Peter Schmeichel win his 5 PL titles with?",
    opts:["Aston Villa","Manchester City","Manchester United","Sporting CP"], a:2 },
  { q:"Who holds the record for most PL assists in a single season (20 in 2019-20)?",
    opts:["Kevin De Bruyne","Ryan Giggs","Cesc Fàbregas","David Beckham"], a:0 },
  { q:"Which team finished runners-up to Leicester in 2015-16?",
    opts:["Arsenal","Tottenham Hotspur","Manchester City","Chelsea"], a:0 },
]

// Seasons available for per-season bunker Qs (goalsSince[Y] - goalsSince[Y+1])
const BUNKER_SEASON_YEARS = [2009,2010,2011,2012,2013,2014,2015,2016,2017]

function generateDBBunkerQ(playerData: Record<string, PlayerDataLocal>): BunkerQ | null {
  const eligible = Object.entries(playerData).filter(([, p]) => p.games >= 250 || p.goals >= 60)
  if (eligible.length === 0) return null

  // Shuffle eligible players and try until we find a good question
  const shuffledPlayers = [...eligible].sort(() => Math.random() - 0.5)
  for (const [name, p] of shuffledPlayers.slice(0, 30)) {
    const shuffledYears = [...BUNKER_SEASON_YEARS].sort(() => Math.random() - 0.5)
    for (const y of shuffledYears) {
      const goalsInSeason = (p.goalsSince?.[y] ?? 0) - (p.goalsSince?.[y + 1] ?? 0)
      const gaInSeason    = (p.gaSince?.[y]    ?? 0) - (p.gaSince?.[y + 1]    ?? 0)
      if (goalsInSeason < 0 || gaInSeason < 0) continue
      // Use G+A if goals alone is too low to make an interesting question
      const useGA = goalsInSeason < 3 && gaInSeason >= 4
      const answer = useGA ? gaInSeason : goalsInSeason
      if (answer < 1) continue
      const sl = `${String(y).slice(2)}/${String(y + 1).slice(2)}`
      const statWord = useGA ? 'goal contributions (G+A)' : 'PL goals'
      const q = `How many ${statWord} did ${name} have in ${sl}?`
      const opts = makeBunkerOpts(answer)
      const aIdx = opts.indexOf(String(answer))
      if (aIdx === -1) continue
      return { q, opts, a: aIdx }
    }
  }
  return null
}

function makeBunkerOpts(correct: number): string[] {
  const spread = correct <= 4 ? 2 : correct <= 12 ? 3 : 5
  const deltas = [-spread * 2, -spread, spread, spread * 2].sort(() => Math.random() - 0.5)
  const wrongs = new Set<number>()
  for (const d of deltas) {
    const v = correct + d
    if (v >= 0 && v !== correct) wrongs.add(v)
    if (wrongs.size >= 3) break
  }
  // Pad if needed
  for (let i = 1; wrongs.size < 3; i++) {
    if (!wrongs.has(correct + i) && correct + i !== correct) wrongs.add(correct + i)
    if (wrongs.size < 3 && correct - i >= 0 && !wrongs.has(correct - i)) wrongs.add(correct - i)
  }
  return [correct, ...Array.from(wrongs).slice(0, 3)].sort((a, b) => a - b).map(String)
}

// ── Hole shapes ────────────────────────────────────────────────────────────────

type Tee = 'Blue'|'White'|'Red'
type Pt  = {x:number; y:number}
// HolePath: 2pts = straight line, 3pts = quadratic bezier, 4pts = cubic bezier
// Tee is always pts[0] (y≈148), green is always pts[last] (y≈17)
// Optional postFork: piecewise second segment, used when a hole's path branches mid-round
//   (e.g. Wii Golf hole 9 sub-route picks). pts covers yards [0, atYards], postFork.pts covers [atYards, total]
type HolePath = {pts: Pt[]; postFork?: {atYards: number; pts: Pt[]}}

function bezierAt(t:number, pts:Pt[]): Pt {
  const u=1-t
  if(pts.length===2) return {x:u*pts[0].x+t*pts[1].x, y:u*pts[0].y+t*pts[1].y}
  if(pts.length===3) return {x:u*u*pts[0].x+2*u*t*pts[1].x+t*t*pts[2].x, y:u*u*pts[0].y+2*u*t*pts[1].y+t*t*pts[2].y}
  return {
    x:u*u*u*pts[0].x+3*u*u*t*pts[1].x+3*u*t*t*pts[2].x+t*t*t*pts[3].x,
    y:u*u*u*pts[0].y+3*u*u*t*pts[1].y+3*u*t*t*pts[2].y+t*t*t*pts[3].y,
  }
}

function bezierTangent(t:number, pts:Pt[]): Pt {
  const u=1-t
  if(pts.length===2) return {x:pts[1].x-pts[0].x, y:pts[1].y-pts[0].y}
  if(pts.length===3) return {x:2*(u*(pts[1].x-pts[0].x)+t*(pts[2].x-pts[1].x)), y:2*(u*(pts[1].y-pts[0].y)+t*(pts[2].y-pts[1].y))}
  return {
    x:3*(u*u*(pts[1].x-pts[0].x)+2*u*t*(pts[2].x-pts[1].x)+t*t*(pts[3].x-pts[2].x)),
    y:3*(u*u*(pts[1].y-pts[0].y)+2*u*t*(pts[2].y-pts[1].y)+t*t*(pts[3].y-pts[2].y)),
  }
}

function bezierSegmentD(pts:Pt[]): string {
  if(pts.length===2) return `M ${pts[0].x},${pts[0].y} L ${pts[1].x},${pts[1].y}`
  if(pts.length===3) return `M ${pts[0].x},${pts[0].y} Q ${pts[1].x},${pts[1].y} ${pts[2].x},${pts[2].y}`
  return `M ${pts[0].x},${pts[0].y} C ${pts[1].x},${pts[1].y} ${pts[2].x},${pts[2].y} ${pts[3].x},${pts[3].y}`
}

// Catmull-Rom interpolation that PASSES THROUGH every control point (unlike bezier where
// interior points are pull-toward control points). Used for branched holes where the user
// expects the path to visit each calibrated waypoint exactly.
// Tension factor (0..1): scales how strongly the curve sweeps past each waypoint.
// 1 = standard Catmull-Rom (can overshoot when waypoints are near edges or unevenly spaced).
// 0.5 = tighter curve, less overshoot, still passes through every waypoint.
const CR_TENSION = 0.5

function catmullRomAt(t:number, pts:Pt[]): Pt {
  if (pts.length < 2) return pts[0] ?? {x:0, y:0}
  if (pts.length === 2) return {x:(1-t)*pts[0].x+t*pts[1].x, y:(1-t)*pts[0].y+t*pts[1].y}
  const segs = pts.length - 1
  let seg = Math.floor(t * segs); if (seg >= segs) seg = segs - 1; if (seg < 0) seg = 0
  const localT = t * segs - seg
  const p0 = pts[Math.max(0, seg-1)], p1 = pts[seg], p2 = pts[seg+1], p3 = pts[Math.min(pts.length-1, seg+2)]
  // Cubic Bezier with tension-scaled Catmull-Rom control points
  const c1x = p1.x + CR_TENSION * (p2.x - p0.x) / 6, c1y = p1.y + CR_TENSION * (p2.y - p0.y) / 6
  const c2x = p2.x - CR_TENSION * (p3.x - p1.x) / 6, c2y = p2.y - CR_TENSION * (p3.y - p1.y) / 6
  const u = 1 - localT
  return {
    x: u*u*u*p1.x + 3*u*u*localT*c1x + 3*u*localT*localT*c2x + localT*localT*localT*p2.x,
    y: u*u*u*p1.y + 3*u*u*localT*c1y + 3*u*localT*localT*c2y + localT*localT*localT*p2.y,
  }
}

function catmullRomToD(pts:Pt[]): string {
  if (pts.length < 2) return ''
  if (pts.length === 2) return `M ${pts[0].x},${pts[0].y} L ${pts[1].x},${pts[1].y}`
  let d = `M ${pts[0].x},${pts[0].y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i-1)], p1 = pts[i], p2 = pts[i+1], p3 = pts[Math.min(pts.length-1, i+2)]
    const c1x = p1.x + CR_TENSION * (p2.x - p0.x) / 6, c1y = p1.y + CR_TENSION * (p2.y - p0.y) / 6
    const c2x = p2.x - CR_TENSION * (p3.x - p1.x) / 6, c2y = p2.y - CR_TENSION * (p3.y - p1.y) / 6
    d += ` C ${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`
  }
  return d
}

function pathToD(pts:Pt[], postFork?: HolePath['postFork']): string {
  if (postFork) return catmullRomToD(pts) + ' ' + catmullRomToD(postFork.pts)
  return bezierSegmentD(pts)
}

function yardToSVG(yards:number, total:number, path:HolePath): Pt {
  if (path.postFork) {
    // Piecewise paths use Catmull-Rom so the curve actually visits each calibrated waypoint.
    const {atYards, pts: postPts} = path.postFork
    if (yards <= atYards) {
      const t = atYards > 0 ? Math.max(0, Math.min(1, yards / atYards)) : 0
      return catmullRomAt(t, path.pts)
    } else if (yards <= total) {
      const span = Math.max(1, total - atYards)
      const t = Math.max(0, Math.min(1, (yards - atYards) / span))
      return catmullRomAt(t, postPts)
    }
    // Past the pin — extrapolate along the last sub-segment's direction
    const end = postPts[postPts.length-1], prev = postPts[postPts.length-2]
    const dx = end.x - prev.x, dy = end.y - prev.y
    const len = Math.sqrt(dx*dx + dy*dy) || 1
    const start = postPts[0]
    const svgSpan = Math.sqrt((end.x-start.x)**2+(end.y-start.y)**2)||131
    const extra = (yards - total) / Math.max(1, total - atYards) * svgSpan
    return {x: end.x + dx/len * extra, y: end.y + dy/len * extra}
  }
  if(yards <= total) return bezierAt(Math.max(0, yards/total), path.pts)
  // extrapolate past the hole along the end tangent
  const start = path.pts[0], end = path.pts[path.pts.length-1]
  const svgSpan = Math.sqrt((end.x-start.x)**2+(end.y-start.y)**2)||131
  const tan = bezierTangent(1, path.pts)
  const tanLen = Math.sqrt(tan.x*tan.x+tan.y*tan.y)||1
  const extra = (yards-total)/total*svgSpan
  return {x:end.x+tan.x/tanLen*extra, y:end.y+tan.y/tanLen*extra}
}

function holeXY(path:HolePath): Pt {
  return bezierAt(1, path.postFork ? path.postFork.pts : path.pts)
}

function fairwayNormal(yards:number, total:number, path:HolePath): {lx:number;ly:number;rx:number;ry:number} {
  // Piecewise paths use Catmull-Rom (no closed-form tangent helper here),
  // so derive the tangent numerically — works for both bezier and Catmull-Rom paths.
  if (path.postFork) {
    const eps = Math.max(1, total * 0.01)
    const y1 = Math.max(0, Math.min(total - eps, yards))
    const p1 = yardToSVG(y1, total, path)
    const p2 = yardToSVG(y1 + eps, total, path)
    const dx = p2.x - p1.x, dy = p2.y - p1.y
    const len = Math.sqrt(dx*dx+dy*dy)||1
    const nx = -dy/len, ny = dx/len
    return {lx:nx, ly:ny, rx:-nx, ry:-ny}
  }
  const t = Math.max(0.01, Math.min(0.99, yards/total))
  const tang = bezierTangent(t, path.pts)
  const len = Math.sqrt(tang.x*tang.x+tang.y*tang.y)
  const nx=-tang.y/len, ny=tang.x/len
  return {lx:nx, ly:ny, rx:-nx, ry:-ny}
}

function pathEndAngle(path:HolePath): number {
  const tang = bezierTangent(0, path.pts)
  return Math.atan2(tang.x, -tang.y) * 180 / Math.PI
}

// ── Course data ───────────────────────────────────────────────────────────────

type Hazard  = { start:number; end:number }
type Bunker  = { start:number; end:number; side?:'left'|'right' }
type Hole    = { number:number; par:number; distance:number; hazards:Hazard[]; bunkers:Bunker[]; path:HolePath; isIsland?:boolean; dropZoneYards?:number }
type HoleDef = { number:number; par:number; yardages:Record<Tee,number>; path:HolePath; hazardFrac:{startFrac:number;endFrac:number}|null; bunkerCount:number }

function randBetween(min:number,max:number){ return min+Math.floor(Math.random()*(max-min+1)) }

function shuffle<T>(arr:T[]):T[]{
  const a=[...arr]
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]] }
  return a
}

const RANDOM_PATHS: HolePath[] = [
  {pts:[{x:50,y:148},{x:50,y:17}]},                           // straight
  {pts:[{x:42,y:148},{x:74,y:82},{x:42,y:17}]},               // bend-right
  {pts:[{x:58,y:148},{x:26,y:82},{x:58,y:17}]},               // bend-left
]

function generateHoles(count:3|6|9|18): Hole[] {
  const holes: Hole[] = []
  const groups = count / 3
  const pathPool = shuffle([...RANDOM_PATHS,...RANDOM_PATHS,...RANDOM_PATHS,...RANDOM_PATHS])
  for (let g = 0; g < groups; g++) {
    for (const par of shuffle([3,4,5])) {
      const isIslandCandidate = par===3 && Math.random() < 1/3
      const distance = par===3
        ? (isIslandCandidate ? randBetween(120,170) : randBetween(160,240))
        : par===4 ? randBetween(320,380) : randBetween(430,500)
      let hazard: Hazard|null = null
      const PIN_CLEAR = 20
      if (par===3) {
        const start = Math.round(distance*(0.60+Math.random()*0.12)/5)*5
        hazard = {start, end:Math.min(start+40, distance-PIN_CLEAR)}
      } else if (par===5) {
        const start = randBetween(36,46)*5
        hazard = {start, end:Math.min(start+40, distance-PIN_CLEAR)}
      } else {
        const fromHole = Math.round(randBetween(40,100)/5)*5
        const start = distance-fromHole
        hazard = {start, end:Math.min(start+40, distance-PIN_CLEAR)}
      }
      const isIsland = isIslandCandidate
      const path = isIsland ? RANDOM_PATHS[0] : pathPool[holes.length % pathPool.length]
      const bunkers = isIsland ? [] : generateBunkers(distance, hazard ? [hazard] : [], 1)
      const dropZoneYards = isIsland ? Math.round(distance * 0.34) : undefined
      const finalHazard = isIsland ? {start: 25, end: distance - 20} : hazard
      holes.push({number:holes.length+1, par, distance, hazards: finalHazard ? [finalHazard] : [], bunkers, path, isIsland, dropZoneYards})
    }
  }
  return holes
}

// Paths derived from Pebble Beach aerial images.
// pts[0]=tee, pts[last]=green. y-values mapped from actual image positions.
// SVG viewBox "0 0 100 260": y = imageFraction*260  (matches 600×1560 image ratio 5:13)
// Path pts derived from aerial image analysis.
// For real-course mode these are remapped to HOLE_POSITIONS tee/green;
// the intermediate control points define the fairway bend shape.
const PEBBLE_BEACH: HoleDef[] = [
  { number:1,  par:4, yardages:{Blue:378,White:337,Red:310}, path:{pts:[{x:59.8,y:228.6},{x:37.6,y:104.0},{x:46,y:156.0},{x:70.8,y:26.3}]},   hazardFrac:null, bunkerCount:2 },
  { number:2,  par:5, yardages:{Blue:509,White:458,Red:358}, path:{pts:[{x:57.5,y:243.8},{x:50.7,y:116.6},{x:47.9,y:168.6},{x:32.4,y:40.5}]}, hazardFrac:null, bunkerCount:2 },
  { number:3,  par:4, yardages:{Blue:397,White:340,Red:285}, path:{pts:[{x:67.7,y:191.1},{x:58.4,y:104.0},{x:59.7,y:143.4},{x:54.1,y:47.0}]}, hazardFrac:null, bunkerCount:3 },
  { number:4,  par:4, yardages:{Blue:333,White:295,Red:197}, path:{pts:[{x:40,y:221.2},{x:49.7,y:130.8},{x:50.8,y:168.6},{x:73.3,y:66.7}]},   hazardFrac:null, bunkerCount:2 },
  { number:5,  par:3, yardages:{Blue:189,White:134,Red:111}, path:{pts:[{x:55.2,y:226.3},{x:48.8,y:116.6},{x:50,y:168.6},{x:56.1,y:64.1}]},   hazardFrac:null, bunkerCount:2 },
  { number:6,  par:5, yardages:{Blue:498,White:465,Red:420}, path:{pts:[{x:42.4,y:243.8},{x:43.1,y:104.0},{x:60.2,y:168.6},{x:33.4,y:17.2}]}, hazardFrac:null, bunkerCount:2 },
  { number:7,  par:3, yardages:{Blue:107,White:94, Red:87},  path:{pts:[{x:35.8,y:203.4},{x:56,y:116.6},{x:39.6,y:156.0},{x:73.9,y:56.1}]},   hazardFrac:null, bunkerCount:2 },
  { number:8,  par:4, yardages:{Blue:416,White:364,Red:349}, path:{pts:[{x:60.5,y:216.7},{x:24.8,y:104.0},{x:46.2,y:156.0},{x:20,y:50.4}]},   hazardFrac:null, bunkerCount:2 },
  { number:9,  par:4, yardages:{Blue:483,White:436,Red:350}, path:{pts:[{x:40,y:218.4},{x:37.9,y:104.0},{x:42.2,y:156.0},{x:58.2,y:37.0}]},   hazardFrac:null, bunkerCount:2 },
  { number:10, par:4, yardages:{Blue:444,White:408,Red:338}, path:{pts:[{x:34.6,y:229.1},{x:33.1,y:104.0},{x:38.4,y:156.0},{x:33.8,y:33.7}]}, hazardFrac:null, bunkerCount:2 },
  { number:11, par:4, yardages:{Blue:370,White:338,Red:298}, path:{pts:[{x:57.6,y:231.5},{x:45.4,y:104.0},{x:49,y:156.0},{x:32.9,y:36.6}]},   hazardFrac:null, bunkerCount:2 },
  { number:12, par:3, yardages:{Blue:202,White:176,Red:126}, path:{pts:[{x:25.8,y:168.6},{x:41.6,y:104.0},{x:43.5,y:130.8},{x:42.8,y:64.9}]}, hazardFrac:null, bunkerCount:2 },
  { number:13, par:4, yardages:{Blue:401,White:370,Red:295}, path:{pts:[{x:60.5,y:241.3},{x:50.7,y:116.6},{x:44.5,y:168.6},{x:68.6,y:40.3}]}, hazardFrac:null, bunkerCount:3 },
  { number:14, par:5, yardages:{Blue:559,White:490,Red:446}, path:{pts:[{x:44.8,y:218.7},{x:43.2,y:104.0},{x:40.4,y:156.0},{x:49.5,y:38.8}]}, hazardFrac:null, bunkerCount:3 },
  { number:15, par:4, yardages:{Blue:393,White:338,Red:247}, path:{pts:[{x:29.5,y:236.2},{x:43.2,y:104.0},{x:53.1,y:168.6},{x:33.3,y:26.9}]}, hazardFrac:null, bunkerCount:2 },
  { number:16, par:4, yardages:{Blue:400,White:368,Red:312}, path:{pts:[{x:45.7,y:208.5},{x:44.1,y:116.6},{x:60.8,y:156.0},{x:56.3,y:60.8}]}, hazardFrac:null, bunkerCount:2 },
  { number:17, par:3, yardages:{Blue:182,White:166,Red:142}, path:{pts:[{x:70,y:235.9},{x:55.3,y:143.4},{x:54.1,y:182.8},{x:44.1,y:84.8}]},  hazardFrac:null, bunkerCount:2 },
  { number:18, par:5, yardages:{Blue:541,White:506,Red:454}, path:{pts:[{x:70.3,y:208.6},{x:70,y:130.8},{x:67.7,y:168.6},{x:47.7,y:81.0}]},  hazardFrac:null, bunkerCount:3 },
]

const AUGUSTA_HOLES: HoleDef[] = [
  { number:1,  par:4, yardages:{Blue:455,White:414,Red:369}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:2,  par:5, yardages:{Blue:575,White:523,Red:466}, path:{pts:[{x:50,y:230},{x:45,y:156},{x:55,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:3,  par:4, yardages:{Blue:350,White:319,Red:284}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:1 },
  { number:4,  par:3, yardages:{Blue:240,White:218,Red:194}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:5,  par:4, yardages:{Blue:495,White:450,Red:401}, path:{pts:[{x:50,y:230},{x:55,y:156},{x:45,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:6,  par:3, yardages:{Blue:180,White:164,Red:146}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:3 },
  { number:7,  par:4, yardages:{Blue:450,White:410,Red:365}, path:{pts:[{x:50,y:230},{x:45,y:156},{x:55,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:8,  par:5, yardages:{Blue:570,White:519,Red:462}, path:{pts:[{x:50,y:230},{x:55,y:156},{x:45,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:9,  par:4, yardages:{Blue:460,White:419,Red:373}, path:{pts:[{x:50,y:230},{x:45,y:156},{x:55,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:10, par:4, yardages:{Blue:495,White:450,Red:401}, path:{pts:[{x:50,y:230},{x:55,y:156},{x:45,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:11, par:4, yardages:{Blue:505,White:460,Red:409}, path:{pts:[{x:50,y:230},{x:45,y:156},{x:55,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:1 },
  { number:12, par:3, yardages:{Blue:155,White:141,Red:126}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:13, par:5, yardages:{Blue:510,White:464,Red:413}, path:{pts:[{x:50,y:230},{x:45,y:156},{x:55,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:14, par:4, yardages:{Blue:440,White:400,Red:356}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:15, par:5, yardages:{Blue:530,White:482,Red:429}, path:{pts:[{x:50,y:230},{x:55,y:156},{x:45,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:16, par:3, yardages:{Blue:170,White:155,Red:138}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:17, par:4, yardages:{Blue:440,White:400,Red:356}, path:{pts:[{x:50,y:230},{x:45,y:156},{x:55,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
  { number:18, par:4, yardages:{Blue:465,White:423,Red:377}, path:{pts:[{x:50,y:230},{x:55,y:156},{x:45,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:2 },
]

const WII_GOLF_HOLES: HoleDef[] = [
  { number:1, par:4, yardages:{Blue:370,White:370,Red:370}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:2, par:3, yardages:{Blue:134,White:134,Red:134}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:3, par:5, yardages:{Blue:465,White:465,Red:465}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:4, par:3, yardages:{Blue:142,White:142,Red:142}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:5, par:5, yardages:{Blue:461,White:461,Red:461}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:6, par:4, yardages:{Blue:345,White:345,Red:345}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:7, par:4, yardages:{Blue:327,White:327,Red:327}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:8, par:3, yardages:{Blue:223,White:223,Red:223}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
  { number:9, par:5, yardages:{Blue:455,White:455,Red:455}, path:{pts:[{x:50,y:230},{x:50,y:156},{x:50,y:104},{x:50,y:30}]}, hazardFrac:null, bunkerCount:0 },
]

const AUGUSTA_HAZARDS: Record<number, { hazards?: {start:number;end:number}[]; bunkers?: {start:number;end:number;side?:'left'|'right'}[] }> = {
   1: {bunkers:[{start:215,end:258}]},
   3: {bunkers:[{start:166,end:222}]},
   4: {bunkers:[{start:214,end:230}]},
   5: {bunkers:[{start:252,end:271},{start:277,end:292}]},
   6: {bunkers:[{start:144,end:165}]},
   7: {bunkers:[{start:416,end:434}]},
   8: {bunkers:[{start:173,end:213}]},
  10: {bunkers:[{start:371,end:424}]},
  12: {hazards:[{start:107,end:136}], bunkers:[{start:140,end:146}]},
  13: {hazards:[{start:71,end:92},{start:481,end:491}]},
  15: {hazards:[{start:451,end:496}]},
  16: {hazards:[{start:32,end:124}]},
  17: {bunkers:[{start:414,end:425}]},
  18: {bunkers:[{start:415,end:440}]},
}

// Tee/green positions as [xFrac, yFrac] in portrait images (tee-bottom, green-top).
// Images were rotated from landscape: CCW for tee-left holes, CW for holes 6, 7, 13.
// y-fracs kept inward (0.20–0.85) so flag/ball clear the SVG slice clip on all screen sizes.
const AUGUSTA_POSITIONS: Record<number, {teeFrac:[number,number]; greenFrac:[number,number]; waypointFracs?:[number,number][]}> = {
   1: {teeFrac:[0.482,0.902], greenFrac:[0.575,0.144], waypointFracs:[[0.43,0.445],[0.466,0.311]]},
   2: {teeFrac:[0.215,0.924], greenFrac:[0.449,0.107], waypointFracs:[[0.961,0.324]]},
   3: {teeFrac:[0.577,0.917], greenFrac:[0.637,0.12], waypointFracs:[[0.38,0.427],[0.303,0.247]]},
   4: {teeFrac:[0.506,0.847], greenFrac:[0.523,0.168]},
   5: {teeFrac:[0.426,0.895], greenFrac:[0.358,0.132], waypointFracs:[[0.705,0.414]]},
   6: {teeFrac:[0.484,0.87],  greenFrac:[0.448,0.178]},
   7: {teeFrac:[0.479,0.9],   greenFrac:[0.527,0.108], waypointFracs:[[0.497,0.611],[0.521,0.262]]},
   8: {teeFrac:[0.618,0.917], greenFrac:[0.492,0.107], waypointFracs:[[0.574,0.447],[0.602,0.195]]},
   9: {teeFrac:[0.28,0.907],  greenFrac:[0.369,0.093], waypointFracs:[[0.916,0.402]]},
  10: {teeFrac:[0.289,0.907], greenFrac:[0.339,0.106], waypointFracs:[[0.634,0.46]]},
  11: {teeFrac:[0.565,0.92],  greenFrac:[0.531,0.146], waypointFracs:[[0.452,0.357],[0.492,0.249]]},
  12: {teeFrac:[0.513,0.854], greenFrac:[0.487,0.257], waypointFracs:[[0.498,0.474]]},
  13: {teeFrac:[0.176,0.92],  greenFrac:[0.357,0.135], waypointFracs:[[0.969,0.621],[0.923,0.394]]},
  14: {teeFrac:[0.306,0.918], greenFrac:[0.406,0.128], waypointFracs:[[0.718,0.525]]},
  15: {teeFrac:[0.52,0.931],  greenFrac:[0.514,0.114], waypointFracs:[[0.537,0.548],[0.514,0.238]]},
  16: {teeFrac:[0.419,0.855], greenFrac:[0.509,0.173], waypointFracs:[[0.462,0.494],[0.487,0.327]]},
  17: {teeFrac:[0.389,0.918], greenFrac:[0.446,0.09],  waypointFracs:[[0.56,0.496]]},
  18: {teeFrac:[0.696,0.915], greenFrac:[0.627,0.095], waypointFracs:[[0.116,0.421]]},
}

// Manually calibrated hazards/bunkers for real course mode (yards from tee, Blue distances)
// Populated via /golf-calibrate tool
const REAL_COURSE_HAZARDS: Record<number, { hazards?: {start:number;end:number}[]; bunkers?: {start:number;end:number;side?:'left'|'right'}[] }> = {
   2: {hazards:[{start:399,end:414}]},
   3: {bunkers:[{start:372,end:385}]},
   4: {bunkers:[{start:175,end:189}]},
   5: {bunkers:[{start:166,end:177}]},
   6: {hazards:[{start:249,end:354}]},
   7: {bunkers:[{start:83,end:93}]},
   8: {hazards:[{start:209,end:297}], bunkers:[{start:324,end:340}]},
  11: {bunkers:[{start:301,end:353}]},
  12: {bunkers:[{start:114,end:127},{start:167,end:187}]},
  13: {bunkers:[{start:138,end:159}]},
  14: {bunkers:[{start:173,end:227},{start:244,end:281}]},
  15: {bunkers:[{start:343,end:355}]},
  16: {bunkers:[{start:151,end:187},{start:345,end:368}]},
  17: {bunkers:[{start:151,end:173}]},
  18: {bunkers:[{start:390,end:444}]},
}

function generateBunkers(distance: number, hazards: Hazard[], count: number): Bunker[] {
  const bunkers: Bunker[] = []
  const HOLE_RANGE  = 100
  const minStart    = distance - HOLE_RANGE
  const maxStart    = distance - 40
  if (minStart >= maxStart) return bunkers
  for (let i = 0; i < count; i++) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const start = Math.round(randBetween(minStart, maxStart) / 5) * 5
      const end   = start + 20
      if (hazards.some(h => start < h.end + 10 && end > h.start - 10)) continue
      if (bunkers.some(b => start < b.end + 20 && end > b.start - 20)) continue
      bunkers.push({ start, end })
      break
    }
  }
  return bunkers
}

// Sudden-death hole per course: a par 3 from that course's own data.
const SUDDEN_DEATH_HOLE: Record<string, number> = { 'pebble-beach': 7, augusta: 12, 'wii-golf': 2 }

function buildCourse(tee: Tee, count: number, start = 1, courseId = 'pebble-beach'): Hole[] {
  const holeDefs = courseId === 'augusta' ? AUGUSTA_HOLES : courseId === 'wii-golf' ? WII_GOLF_HOLES : PEBBLE_BEACH
  const hazardMap = courseId === 'augusta' ? AUGUSTA_HAZARDS : courseId === 'wii-golf' ? WII_GOLF_HAZARDS : REAL_COURSE_HAZARDS
  return Array.from({length: count}, (_, i) => {
    const def = holeDefs[((start - 1 + i) % holeDefs.length)]
    const distance = def.yardages['Blue']
    const realHaz = hazardMap[def.number]
    const hazards = realHaz?.hazards ?? []
    const bunkers = realHaz?.bunkers ?? []
    return { number: def.number, par: def.par, distance, hazards, bunkers, path: def.path }
  })
}

function buildCourseFromHoles(holeNums: number[], courseId: string): Hole[] {
  const holeDefs = courseId === 'augusta' ? AUGUSTA_HOLES : PEBBLE_BEACH
  const hazardMap = courseId === 'augusta' ? AUGUSTA_HAZARDS : REAL_COURSE_HAZARDS
  return holeNums.map(num => {
    const def = holeDefs.find(h => h.number === num) ?? holeDefs[0]
    const distance = def.yardages['Blue']
    const realHaz = hazardMap[def.number]
    return { number: def.number, par: def.par, distance, hazards: realHaz?.hazards ?? [], bunkers: realHaz?.bunkers ?? [], path: def.path }
  })
}

// ── Handicap system ────────────────────────────────────────────────────────────

type GolfRound = { date:string; holes:number; strokes:number; par:number }

const USERNAME_KEY = 'golf_username'
function getSavedUsername(){ return typeof window!=='undefined' ? localStorage.getItem(USERNAME_KEY)??'' : '' }
function setSavedUsername(name:string){ if(typeof window!=='undefined') localStorage.setItem(USERNAME_KEY, name) }

function getDeviceId():string{
  if(typeof window==='undefined') return ''
  let id = localStorage.getItem('golf_device_id')
  if(!id){ id = Math.random().toString(36).slice(2)+Date.now().toString(36); localStorage.setItem('golf_device_id', id) }
  return id
}


async function upsertHandicap(){
  const hcp = getHandicapData()
  const username = getSavedUsername()
  const deviceId = getDeviceId()
  if(!hcp || !username || !deviceId) return
  const localRounds:GolfRound[] = typeof window!=='undefined'?JSON.parse(localStorage.getItem('golf_rounds')?? '[]'):[]
  const streak = getStreak([...localRounds,...getServerRounds()])
  fetch('/api/golf-handicap',{
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({deviceId, username, handicapIndex:hcp.index, tier:hcp.tier, totalRounds:hcp.totalRounds, rounds:hcp.top5, streak}),
  }).catch(()=>{})
}

function saveGolfRound(holes:number, strokes:number, par:number){
  if(typeof window==='undefined') return
  const rounds:GolfRound[] = JSON.parse(localStorage.getItem('golf_rounds')?? '[]')
  rounds.push({ date:londonDate(new Date()), holes, strokes, par })
  localStorage.setItem('golf_rounds', JSON.stringify(rounds))
}

function normalisedScore(r:GolfRound){
  const raw = r.strokes - r.par
  if(raw === 0) return 0
  // Under par: compress goodness for short rounds (good 3-hole scores barely count)
  if(raw < 0) return raw * Math.pow(r.holes / 18, 0.7)
  // Over par: partially normalise bad scores (worse than raw, but not fully scaled to 18)
  return raw * Math.pow(18 / r.holes, 0.5)
}

type HandicapData = { index:number; tier:string; color:string; top5:GolfRound[]; totalRounds:number; fromCache?:boolean }

function getHandicapTier(idx:number):[string,string]{
  if(idx > 2)   return ['Tour Pro',      '#22c55e']
  if(idx >= 0)  return ['Scratch',       '#86efac']
  if(idx >= -5) return ['Club Pro',      '#60a5fa']
  if(idx >= -10) return ['Decent',   '#fbbf24']
  if(idx >= -20) return ['Amateur',  '#f97316']
  return               ['Hacker',   '#ef4444']
}

const HCP_CACHE_KEY = 'golf_hcp_cache'
function getCachedHcp():HandicapData|null{
  if(typeof window==='undefined') return null
  try{
    const raw = localStorage.getItem(HCP_CACHE_KEY)
    if(!raw) return null
    const d = JSON.parse(raw)
    const [tier,color] = getHandicapTier(d.index)
    return { index:d.index, tier, color, top5:[], totalRounds:d.totalRounds, fromCache:true }
  }catch{ return null }
}
function setCachedHcp(index:number, totalRounds:number){
  if(typeof window!=='undefined') localStorage.setItem(HCP_CACHE_KEY, JSON.stringify({index, totalRounds}))
}

const SERVER_ROUNDS_KEY = 'golf_rounds_server'
function getServerRounds():GolfRound[]{
  if(typeof window==='undefined') return []
  try{ return JSON.parse(localStorage.getItem(SERVER_ROUNDS_KEY)?? '[]') }catch{ return [] }
}
function setServerRounds(rounds:GolfRound[]){
  if(typeof window!=='undefined') localStorage.setItem(SERVER_ROUNDS_KEY, JSON.stringify(rounds))
}

async function syncServerRounds(){
  const deviceId = getDeviceId()
  if(!deviceId) return
  try{
    const d = await fetch(`/api/golf-handicap?deviceId=${deviceId}`).then(r=>r.json())
    if(d.entry?.rounds?.length) setServerRounds(d.entry.rounds)
  }catch{}
}

function getRealRounds(rounds:GolfRound[]){ return rounds.filter(r=>r.date!=='2000-01-01') }

// Played days come from every counted mode (golf_played_days) plus saved Solo/Tournament rounds.
// London dates; no upper limit (spec 2026-12-10).
function allPlayedDays(rounds:GolfRound[]):string[]{
  if(typeof window==='undefined') return []
  return [...playedDays(localStorage), ...getRealRounds(rounds).map(r=>r.date)]
}

function getStreak(rounds:GolfRound[]):number{
  return streakFrom(allPlayedDays(rounds), londonDate(new Date()))
}

// Handicap decay counts missed days from the same played days as the streak (1 day of grace)
function getDecayDays(rounds:GolfRound[]):number{
  return missedDays(allPlayedDays(rounds), londonDate(new Date()))
}

// ── Weekly board ─────────────────────────────────────────────────────────
function postWeekly(holes:HoleScore[]):Promise<number>{
  return fetch('/api/golf-weekly',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({deviceId:getDeviceId(),username:getSavedUsername(),holes})}).then(r=>r.status)
}
function flushWeekly():Promise<void>{
  if(typeof window==='undefined') return Promise.resolve()
  return flushPending(localStorage, postWeekly, getSavedUsername())
}
// A finished counted game: today becomes a streak day and its holes go to the weekly board
// (queued first, so nothing is lost without a name, when rate-limited or offline)
function recordFinishedGame(holes:HoleScore[]){
  if(typeof window==='undefined') return
  markPlayed(localStorage, londonDate(new Date()))
  if(holes.length) queueHoles(localStorage, holes)
  void flushWeekly()
}

function getHandicapData():HandicapData|null{
  if(typeof window==='undefined') return null
  const localRounds:GolfRound[] = JSON.parse(localStorage.getItem('golf_rounds')?? '[]')
  const serverRounds = getServerRounds()
  // Merge and deduplicate by content
  const seen = new Set<string>()
  const allRounds = [...localRounds, ...serverRounds].filter(r=>{
    const key=`${r.date}|${r.holes}|${r.strokes}|${r.par}`
    if(seen.has(key)) return false
    seen.add(key); return true
  })
  if(allRounds.length >= 5){
    const sorted = [...allRounds].sort((a,b)=>normalisedScore(a)-normalisedScore(b))
    const top5 = sorted.slice(0,5)
    const avg = top5.reduce((s,r)=>s+normalisedScore(r),0)/5
    const base = Math.round(-avg*10)/10
    const decay = getDecayDays(allRounds) * DECAY_RATE
    const rounded = Math.round((base - decay)*10)/10
    const [tier,color] = getHandicapTier(rounded)
    return { index:rounded, tier, color, top5, totalRounds:allRounds.length }
  }
  return getCachedHcp()
}

// ── Club types ─────────────────────────────────────────────────────────────────

function getClub(remaining:number):ClubType{
  if(remaining>260) return 'driver'
  if(remaining>70)  return 'iron'
  if(remaining>20)  return 'wedge'
  return 'putter'
}

const CLUB_RANGES:Record<ClubType,[number,number]>={driver:[250,300],iron:[120,999],wedge:[20,999],putter:[0,999]}
const CLUB_LABEL:Record<ClubType,string>={driver:'Driver',iron:'Iron',wedge:'Wedge',putter:'Putter'}

// ── Types ──────────────────────────────────────────────────────────────────────

type ShotResult={
  total:number; breakdown:{name:string;value:number}[]
  isOOB:boolean; isHoled:boolean; isGimme:boolean
  isInBunker:boolean; penaltyReason:string
  waterDropRemaining?:number  // set when OOB was a water hazard; new remaining after drop
}

type PlayerDataLocal = {
  goals:number; assists:number; games:number; yellow_cards:number; clean_sheets:number; nationality:string
  goalsSince:Record<number,number>; gaSince:Record<number,number>
  goalsBefore:Record<number,number>; gaBefore:Record<number,number>
  clubGoals:Record<string,number>; clubAssists:Record<string,number>; clubGames:Record<string,number>
  clubYellowCards:Record<string,number>; clubCleanSheets:Record<string,number>
  // euro mode extras (absent in PL-only data)
  plGoals?:number; plAssists?:number; plGames?:number; plYellowCards?:number; plCleanSheets?:number
  clGoals?:number; clAssists?:number; clGames?:number; clYellowCards?:number; clCleanSheets?:number
  compGoals?:Record<string,number>; compAssists?:Record<string,number>; compGames?:Record<string,number>
  compYellowCards?:Record<string,number>; compCleanSheets?:Record<string,number>
  clubClGoals?:Record<string,number>; clubClAssists?:Record<string,number>; clubClGames?:Record<string,number>
  clubClYellowCards?:Record<string,number>; clubClCleanSheets?:Record<string,number>
}

function normSearch(s:string){return s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/['''`]/g,'').toLowerCase()}

type H2HStep = 'off'|'create'|'join'|'waiting-host'|'waiting-guest'|'lobby'|'playing'
type PinResult = {distanceFromPin:number|null;isOob:boolean;shots?:number[]}
type DriveEntry = {player_name:string;distance:number}
type DriveResult = {distance:number;picks:{name:string;value:number}[]}
type PuttEntry = {player_name:string;made:number;points?:number|null;total_distance:number}
type PuttShotRec = {name:string;value:number;distance:number;made:boolean}
type PuttResult = {made:number;points?:number;totalDistance:number;shots:PuttShotRec[]}
// Points since 2026-12-26 (putt n is worth n); results saved before then only have putts made
const puttScoreText = (r:{made:number;points?:number|null}) => r.points!=null ? `${r.points} pts` : `${r.made}/${PUTT_ROUNDS}`
type PuttGame = {date:string;putts:{target:number;zone:number;cat:Category}[];shots:PuttShotRec[]}
// Chip-on (spec 2026-12-30): one question, 10 chips onto an island green
type ChipEntry = {player_name:string;made:number;total_distance:number}
type ChipShotRec = {name:string;value:number;distance:number;made:boolean}
type ChipResult = {made:number;totalDistance:number;shots:ChipShotRec[]}
type ChipGame = {date:string;target:number;cat:Category}
const chipScoreText = (r:{made:number}) => `${r.made}/${CHIP_ROUNDS}`
type SetupStep = 'home'|'solo'|'vs-friend'|'tournament'|'pin'|'drive'|'putt'|'chip'|'handicap'|'weekly'

// This device's place in a started 1v1 match, so a reload can resume it
const H2H_ACTIVE_KEY = 'golf_h2h_active'
const H2H_ACTIVE_MAX_AGE_MS = 3 * 60 * 60 * 1000
type H2HActive = {roomId:string;isHost:boolean;holeIdx:number;strokes:number;remaining:number;pastPin:boolean;at:number}
function readH2HActive():H2HActive|null{
  try{
    const a=JSON.parse(localStorage.getItem(H2H_ACTIVE_KEY)||'null') as H2HActive|null
    if(!a?.roomId||Date.now()-(a.at||0)>H2H_ACTIVE_MAX_AGE_MS) return null
    return a
  }catch{ return null }
}
// Disconnect notice thresholds (seconds without a heartbeat from the opponent)
const H2H_OPP_QUIET_BANNER_S = 20
const H2H_OPP_QUIET_LEAVE_S = 60
// Rows returned by the golf-room resume action
type H2HShotRow = {player_id:string;hole_idx:number;shot_idx:number;remaining_after:number;past_pin:boolean;holed_out:boolean;hole_strokes:number;player_names?:{name:string;value:number}[];question_label?:string}
type H2HRoomRow = {id:string;host_id:string;host_name:string;guest_id:string;guest_name:string;holes:Hole[];tee_categories:Category[];config?:{courseMode?:'real'|'random';selectedCourse?:string;tee?:Tee;numHoles?:3|6|9|18;gameMode?:string;sdHole?:Hole;sdCategory?:Category;dataMode?:'top5';leagues?:number[]}}
type H2HResume = {room:H2HRoomRow;role:'host'|'guest';shots:H2HShotRow[];snap:H2HActive|null}

// Shots a player has taken this hole once this shot row is in. shot_idx already counts
// earlier penalty strokes; hole_strokes is the final count once holed.
function shotsTakenAfter(s:{shot_idx:number;holed_out?:boolean;hole_strokes?:number|null}):number{
  return s.holed_out&&s.hole_strokes!=null?s.hole_strokes:s.shot_idx+1
}

// An auto-concede is posted as holed out with the ball's real distance; a real hole-out posts 0, a gimme sets is_gimme.
function isConcededShot(s:{holed_out?:boolean;is_gimme?:boolean;remaining_after?:number|null}):boolean{
  return !!s.holed_out&&!s.is_gimme&&(s.remaining_after??0)>0
}

// 1v1 pick-up rule: the most you can score on a hole is triple par (12 on a par 4).
// Miss with your last shot before that and the ball is picked up for the max.
function h2hStrokeCap(par:number|undefined){ return 3*(par??4) }

function plural(n:number,w:string){ return `${n} ${w}${n===1?'':'s'}` }

function initials(name:string){
  const parts=name.trim().split(/\s+/).filter(Boolean)
  if(parts.length===0) return 'OPP'
  if(parts.length===1) return parts[0].slice(0,3).toUpperCase()
  return parts.slice(0,3).map(p=>p[0]).join('').toUpperCase()
}

function calcNewBallState(result:ShotResult, remaining:number, pastPin:boolean):{remaining:number;pastPin:boolean}{
  if(result.isOOB) return {remaining:result.waterDropRemaining??remaining,pastPin}
  if(result.isHoled||result.isGimme) return {remaining:0,pastPin:false}
  const overshoot=result.total-remaining
  if(overshoot>0) return {remaining:overshoot,pastPin:!pastPin}
  return {remaining:remaining-result.total,pastPin}
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function FootballGolf(){
  const [phase,setPhase]                 = useState<'setup'|'playing'|'done'|'daily-done'|'daily-round-done'|'drive-done'|'putt'|'putt-done'|'chip'|'chip-done'|'h2h-done'>('setup')
  const [tournamentMode,setTournamentMode]       = useState(false)
  const [tournamentId,setTournamentId]           = useState<string|null>(null)
  const [tournamentStartScore,setTournamentStartScore] = useState(-11)
  const [showTournamentLeaderboard,setShowTournamentLeaderboard] = useState(false)
  const [courseMode,setCourseMode]       = useState<'random'|'real'>('real')
  const [selectedCourse,setSelectedCourse] = useState<string>('augusta')
  const [numHoles,setNumHoles]           = useState<3|6|9|18>(3)
  const [tee,setTee]                     = useState<Tee>('White')
  const [startHole,setStartHole]         = useState(1)
  const [holes,setHoles]                 = useState<Hole[]>([])
  const [holeIdx,setHoleIdx]             = useState(0)
  const [remaining,setRemaining]         = useState(0)
  const [strokes,setStrokes]             = useState(0)
  const strokesRef                       = useRef(0)
  const [scores,setScores]               = useState<(number|null)[]>([])
  const [question,setQuestion]           = useState<Category|null>(null)
  const usedLabels    = useRef<Set<string>>(new Set())
  const recentFilters = useRef<string[]>([])
  const recentStats   = useRef<StatKey[]>([])
  const metaNations      = useRef<NationEntry[]>(FALLBACK_NATIONS)
  const metaClubs        = useRef<string[]>(FALLBACK_CLUBS)
  const metaContinents   = useRef<string[]>(['Africa','Europe','Asia','S. America','N. America'])
  const metaContClubPairs = useRef<[string,string][]>([])
  const metaLetters      = useRef<string[]>([])
  const top3CacheRef     = useRef<Record<string,number>|null>(null)
  const metaEuroClClubs   = useRef<string[]>([])
  const metaEuroClubComp  = useRef<Record<string,string>>({})
  const metaEuroTop5Comps = useRef<string[]>([])
  const [dataMode, setDataMode]   = useState<'pl'|'top5'>('pl')
  const [top5Leagues, setTop5Leagues] = useState<number[]>(ALL_TOP5)
  const top5DataRef = useRef<Top5Data|null>(null)
  const top5IxRef   = useRef<Top5Index|null>(null)
  // True while the current (or last) game plays Top 5 Leagues data, whatever the setup screen's dataset says
  // (the daily challenges always do, and a guest plays whatever the H2H host picked)
  const [top5Game, setTop5Game] = useState(false)
  // H2H: the room's leagues (null = Premier League data), kept for rematches
  const h2hLeaguesRef = useRef<number[]|null>(null)
  const [metaReady, setMetaReady] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [sharedResult, setSharedResult] = useState<SharePayload|null>(null)
  const [playerInputs,setPlayerInputs]   = useState(['','',''])
  const [suggestions,setSuggestions]     = useState<string[][]>([[],[],[]])
  const [confirmedPlayers,setConfirmedPlayers] = useState<(string|null)[]>([null,null,null])
  const [shotResult,setShotResult]       = useState<ShotResult|null>(null)
  const [inputError,setInputError]       = useState('')
  const [playAlongInputs,setPlayAlongInputs]           = useState(['','',''])
  const [playAlongConfirmed,setPlayAlongConfirmed]     = useState<(string|null)[]>([null,null,null])
  const [playAlongSuggestions,setPlayAlongSuggestions] = useState<string[][]>([[],[],[]])
  const [playAlongResult,setPlayAlongResult]           = useState<ShotResult|null>(null)
  const [playAlongError,setPlayAlongError]             = useState('')
  const [allPlayerNames,setAllPlayerNames] = useState<string[]>([])
  const [playerData,setPlayerData]       = useState<Record<string,PlayerDataLocal>>({})
  const [namesLoading,setNamesLoading]   = useState(true)
  // Animation
  const [isAnimating,setIsAnimating]     = useState(false)
  const [animBallPos,setAnimBallPos]     = useState(0)   // yards from tee
  const [preAnimBallPos,setPreAnimBallPos] = useState(0) // ball pos before shot started (for swing graphic)
  const [arcOffset,setArcOffset]         = useState(0)   // lateral arc during flight
  const [pendingResult,setPendingResult] = useState<ShotResult|null>(null)
  const [shotOverlay,setShotOverlay]     = useState(false) // stays true 1s after animation ends
  const animFrameRef       = useRef<number|null>(null)
  const oobDir             = useRef<0|1|-1>(0)
  const oobTargetArcOffset = useRef<number>(0)
  const [bunkerQ,setBunkerQ]             = useState<BunkerQ|null>(null)
  const [bunkerLieResult,setBunkerLieResult] = useState<'good'|'bad'|null>(null)
  const [badLiePlayerData,setBadLiePlayerData] = useState<Record<string,{goals:number;assists:number;yellow_cards:number}>>({})
  const badLieSeason = useRef<string>('')
  const [pastPin,setPastPin]             = useState(false)
  const [holeResult,setHoleResult]       = useState<{label:string;color:string;diff:number;note?:string}|null>(null)
  const normalisedNames = useRef<string[]>([])

  // ── Daily challenge state ───────────────────────────────────────────────────
  type DailyEntry = { player_name:string; distance_from_pin:number|null; is_oob:boolean }
  const [dailyMode, setDailyMode]     = useState(false)
  const [dailyDate, setDailyDate]     = useState('')
  const [dailyPlayerName, setDailyPlayerName] = useState('')
  const [dailyLeaderboard, setDailyLeaderboard] = useState<DailyEntry[]>([])
  const [dailyResult, setDailyResult] = useState<PinResult|null>(null)
  // Five-shot pin days: each hole's question, and the yards of every shot so far
  const dailyCatsRef = useRef<Category[]>([])
  const dailyShotsRef = useRef<number[]>([])

  type DailyRoundEntry = { player_name:string; total_strokes:number; score_to_par:number }
  const [dailyRoundMode, setDailyRoundMode]       = useState(false)
  const [dailyRoundDate, setDailyRoundDate]       = useState('')
  const [dailyRoundPlayerName, setDailyRoundPlayerName] = useState('')
  const [dailyRoundLeaderboard, setDailyRoundLeaderboard] = useState<DailyRoundEntry[]>([])
  const [dailyRoundResult, setDailyRoundResult]   = useState<{totalStrokes:number;scoreToPar:number}|null>(null)

  // Longest drive (spec 2026-12-23): one shot, highest combined total wins
  const [driveMode, setDriveMode]                 = useState(false)
  const [driveDate, setDriveDate]                 = useState('')
  const [drivePlayerName, setDrivePlayerName]     = useState('')
  const [driveLeaderboard, setDriveLeaderboard]   = useState<DriveEntry[]>([])
  const [driveResult, setDriveResult]             = useState<DriveResult|null>(null)
  // The pin and the drive both play on a plain drawn hole, never a course photo
  const anyDaily = dailyMode || driveMode

  // Putting gauntlet (spec 2026-12-23): 10 putts, own screen
  const [puttGame, setPuttGame]                   = useState<PuttGame|null>(null)
  const [puttLeaderboard, setPuttLeaderboard]     = useState<PuttEntry[]>([])
  const [puttResult, setPuttResult]               = useState<PuttResult|null>(null)
  const [puttPlayerName, setPuttPlayerName]       = useState('')
  const [chipGame, setChipGame]                   = useState<ChipGame|null>(null)
  const [chipLeaderboard, setChipLeaderboard]     = useState<ChipEntry[]>([])
  const [chipResult, setChipResult]               = useState<ChipResult|null>(null)
  const [chipPlayerName, setChipPlayerName]       = useState('')

  // ── Multiplayer mode ───────────────────────────────────────────────────────
  const [multiMode, setMultiMode] = useState<MultiMode>('h2h-1v1')
  const h2hGameModeRef = useRef<MultiMode>('h2h-1v1')

  // ── H2H multiplayer state ───────────────────────────────────────────────────
  const [h2hStep, setH2HStep] = useState<H2HStep>('off')
  const [h2hRoomId, setH2HRoomId] = useState('')
  const [h2hJoinInput, setH2HJoinInput] = useState('')
  const [h2hCodeFromUrl, setH2HCodeFromUrl] = useState(false)
  // Room config shown on the join and lobby screens (ux-tester 011)
  const [h2hRoomCfg, setH2HRoomCfg] = useState<{gameMode?:MultiMode;courseMode?:'random'|'real';selectedCourse?:string;numHoles?:number;hostName?:string;leagues?:number[]|null}|null>(null)
  const [h2hPlayerName, setH2HPlayerNameRaw] = useState(getSavedUsername)
  // Remember the name as it's typed, so Head to head, the dailies and score saving all share one name
  const setH2HPlayerName=(n:string)=>{ setH2HPlayerNameRaw(n); if(n.trim()) setSavedUsername(n.trim()) }
  const [h2hOppName, setH2HOppName] = useState('')
  const [h2hWaiting, setH2HWaiting] = useState(false)
  const [h2hOppRemaining, setH2HOppRemaining] = useState<number|null>(null)
  const [h2hOppPastPin, setH2HOppPastPin] = useState(false)
  const [h2hOppHoledOut, setH2HOppHoledOut] = useState(false)
  // Who picked up this hole (auto-concede) and from how far out
  const [h2hConcede, setH2HConcede] = useState<{me?:number;opp?:number}|null>(null) // yds out when each player picked up
  const [matchScore, setMatchScore] = useState(0)
  const [h2hHoleResults, setH2HHoleResults] = useState<('W'|'L'|'H')[]>([])
  const [h2hHoleStrokes, setH2HHoleStrokes] = useState<{me:number;opp:number}[]>([]) // per finished hole
  const [h2hResultCopied, setH2HResultCopied] = useState(false)
  const [h2hSdBanner, setH2HSdBanner] = useState(false)
  const [h2hError, setH2HError] = useState('')
  // Which SetupScreen step to open on next mount (ux-tester 008: full/started room → own game)
  // Which lobby page is showing. Lives here (not in SetupScreen) so browser back can see it.
  const [setupStep, setSetupStep] = useState<SetupStep>('home')
  // Leaving the lobby for a game or H2H screen always comes back to the lobby home
  useEffect(()=>{ if(phase!=='setup'||h2hStep!=='off') setSetupStep('home') },[phase,h2hStep])
  // ── Weekly board: record each finished counted game once ─────────────────
  // Solo/Tournament end at 'done', the 3-hole shootout at 'daily-round-done', Head to head at
  // 'h2h-done'. Closest to the pin ('daily-done') never counts. Sudden death adds holes and ends
  // at 'h2h-done' again, so only holes past recordedThrough are recorded; a new game resets it.
  // For Head to head the mark is also kept per room in localStorage, so a reload mid sudden death
  // doesn't re-post the regulation holes. Conceded H2H holes have no score: use the per-hole strokes.
  const recordedThrough = useRef(0)
  const prevPhase = useRef(phase)
  useEffect(()=>{
    const markKey = h2hRoomIdRef.current ? 'h2h:'+h2hRoomIdRef.current : ''
    if(phase==='playing'&&holeIdx===0){
      recordedThrough.current=0
      if(markKey) setRecordedMark(localStorage, markKey, 0)
    }
    const from=prevPhase.current
    prevPhase.current=phase
    if(from!=='playing'||(phase!=='done'&&phase!=='daily-round-done'&&phase!=='h2h-done')) return
    const isH2H = phase==='h2h-done'&&!!markKey
    const start = isH2H ? Math.max(recordedThrough.current, recordedMark(localStorage, markKey)) : recordedThrough.current
    const played = holesToRecord(scores, holes.map(h=>h?.par), start, phase==='h2h-done'?h2hHoleStrokes:undefined)
    recordedThrough.current=Math.max(start, scores.length)
    if(isH2H) setRecordedMark(localStorage, markKey, recordedThrough.current)
    recordFinishedGame(played)
  },[phase,holeIdx]) // eslint-disable-line react-hooks/exhaustive-deps
  // Back at the lobby: post anything still queued (e.g. a name was just saved)
  useEffect(()=>{ if(phase==='setup') void flushWeekly() },[phase])
  // Pick up a name saved elsewhere this visit (e.g. a daily challenge) when back at the lobby
  useEffect(()=>{ if(phase==='setup'&&!h2hPlayerName.trim()){ const n=getSavedUsername(); if(n) setH2HPlayerNameRaw(n) } },[phase]) // eslint-disable-line react-hooks/exhaustive-deps
  const [h2hLinkCopied, setH2HLinkCopied] = useState(false)
  const [h2hFinishHoleReady, setH2HFinishHoleReady] = useState(false)
  const [h2hIsMyTurn, setH2HIsMyTurn] = useState(true)
  const [h2hOppShotCount, setH2HOppShotCount] = useState(0) // shots opp has taken this hole
  // Trigger states
  const [h2hOppShotReady, setH2HOppShotReady] = useState<any>(null) // tee shot sync
  const [h2hOppTurnShot, setH2HOppTurnShot] = useState<any>(null)   // non-tee opp shot
  const [h2hOppShots, setH2HOppShots] = useState<{shot:number;question:string;picks:{name:string;value:number}[]}[]>([])
  const [showOppGuesses, setShowOppGuesses] = useState(false)
  const [h2hOppLastQuestion, setH2HOppLastQuestion] = useState<string|null>(null)
  // Opponent's live question (full category), used for play-along while it's their turn
  const [h2hOppQ, setH2HOppQ] = useState<(Category&{_hole?:number;_shot?:number})|null>(null)
  // Resume after a reload, and opponent connection
  const [h2hResuming, setH2HResuming] = useState(false)
  const [h2hResumePayload, setH2HResumePayload] = useState<H2HResume|null>(null)
  const [h2hOppQuietSecs, setH2HOppQuietSecs] = useState(0)
  // Refs
  const h2hPlayerId    = useRef('')
  const h2hIsHost      = useRef(false)
  const h2hOppId       = useRef('')
  const h2hRoomIdRef   = useRef('')
  const h2hRoomData    = useRef<{holes:Hole[];teeCategories:Category[]}>({holes:[],teeCategories:[]})
  const h2hMyHoleStrokes = useRef(0)
  const h2hOppHoleStrokesRef = useRef<number|null>(null)
  const h2hOppRemainingRef = useRef<number|null>(null)
  const h2hOppPastPinRef = useRef(false)
  const h2hOppShotIdxRef = useRef(-1)
  const h2hIFinishedRef  = useRef(false)
  const h2hOppFinishedRef = useRef(false)
  const h2hCapNoteRef = useRef<string|null>(null) // set when I pick up at the stroke cap, shown on the hole card
  const h2hResolvedHoleRef = useRef(-1) // last hole index scored, so a hole is never scored twice
  const h2hMyRemainingRef = useRef(0)
  const h2hPendingShot = useRef<{result:ShotResult;toPos:number}|null>(null)
  const h2hPollRef     = useRef<ReturnType<typeof setInterval>|null>(null)
  const h2hTeamBestRef = useRef<{remaining:number;pastPin:boolean;holedStrokes?:number}|null>(null)
  const h2hAltHostTurnRef = useRef(true) // alt shot: true = host's turn

  // ── Play again / SD state ──────────────────────────────────────────────────
  const [h2hRematchWaiting, setH2HRematchWaiting] = useState(false)
  const rematchPollRef = useRef<ReturnType<typeof setInterval>|null>(null)
  const h2hSeenSdRef = useRef<string|null>(null)

  // ── 2v2 state & refs ───────────────────────────────────────────────────────
  const [h2hPendingPlayers, setH2HPendingPlayers] = useState<{id:string;name:string}[]>([])
  const [h2hPartnerName, setH2HPartnerName] = useState('')
  const [h2hOppTeamTurnShot, setH2HOppTeamTurnShot] = useState<any>(null)
  const [h2hSlots, setH2HSlots] = useState<{host_partner?:string;guest?:string;guest_partner?:string}>({})

  const h2hMySlotRef = useRef<'host'|'host_partner'|'guest'|'guest_partner'|null>('host')
  const h2hIsTeamFirstPlayerRef = useRef(true)   // true for host + guest slots
  const h2hPartnerId = useRef('')
  const h2hOppTeamIds = useRef<[string,string]>(['',''])
  const h2hActiveTeamRef = useRef<'A'|'B'>('A')  // which team is furthest (goes next)
  const h2hOppTeamAltTurnRef = useRef(true)       // true = opp team's player1 is up
  const h2hOppTeamRemainingRef = useRef(0)
  const h2hOppTeamHoleStrokesRef = useRef<number|null>(null)
  const h2hOppTeamFinishedRef = useRef(false)
  const h2hOppTeamShotsRef = useRef<[any,any]>([null,null])
  const h2hRoomPlayersRef = useRef<{hostId:string;hostPartnerId:string;guestId:string;guestPartnerId:string}|null>(null)

  const [playerDataError,setPlayerDataError] = useState(false)
  const [playerDataTry,setPlayerDataTry] = useState(0)
  // Name search covers every Top 5 Leagues player when that data is picked or being played
  const top5Names = dataMode === 'top5' || top5Game
  useEffect(()=>{
    setNamesLoading(true)
    // Top 5 Leagues: the names come with the (usually prefetched) season data, no second request
    const load: Promise<string[]> = top5Names
      ? loadTop5Data().then(d=>[...d.names].sort())
      : fetch('/api/football-golf?names=1').then(r=>r.json()).then(d=>d.playerNames||[])
    load.then(names=>{
      setAllPlayerNames(names)
      normalisedNames.current=names.map(normSearch)
      setNamesLoading(false)
    }).catch(()=>setNamesLoading(false))
  },[top5Names,playerDataTry])

  // Warm up Top 5 Leagues data in the background once the page has settled (see loadTop5Data)
  useEffect(()=>{
    const t = setTimeout(()=>{ loadTop5Data().catch(()=>{}) }, 1500)
    return ()=>clearTimeout(t)
  },[])

  // ux-tester 018: a failed or empty ?data=1 used to leave playerData empty, so every shot went 0 yds.
  // Now it flags an error, the setup screen offers Retry, and Tee Off stays disabled.
  useEffect(()=>{
    let live = true
    setPlayerDataError(false)
    if (dataMode === 'top5') {
      // Top 5 Leagues: season rows for every player; questions are built from them on the client
      setMetaReady(false)
      loadTop5Data().then(d=>{
        if(!live) return
        top5DataRef.current = d
        setMetaReady(true)
      }).catch(()=>{ if(live){ setPlayerDataError(true); setMetaReady(true) } })
      return ()=>{ live=false }
    }
    const base = '/api/football-golf'
    fetch(`${base}?data=1`).then(r=>{ if(!r.ok) throw new Error(`data ${r.status}`); return r.json() }).then(d=>{
      if(!live) return
      const players = d.players||{}
      if(Object.keys(players).length===0) throw new Error('no players')
      setPlayerData(players)
    }).catch(()=>{ if(live) setPlayerDataError(true) })
    return ()=>{ live=false }
  },[dataMode,playerDataTry])

  useEffect(()=>{
    if (dataMode === 'top5') return   // the data effect above sets metaReady for Top 5 Leagues
    const base = '/api/football-golf'
    const ver  = '&v=15'
    // A slow PL meta reply must not mark Top 5 Leagues ready after the player has switched to it
    let live = true
    setMetaReady(false)
    top3CacheRef.current = null
    fetch(`${base}?meta=1${ver}`).then(r=>r.json())
      .then((m:any)=>{
        if (!live) return
        metaNations.current       = m.nations.map((c:string)=>({code:c,label:NAT_LABELS[c]??c}))
        metaClubs.current         = m.clubs
        metaContinents.current    = m.continents.filter((c: string) => c !== 'Oceania')
        metaContClubPairs.current = m.contClubPairs
        metaLetters.current = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(letter =>
          CLUB_STATS.some(key => (m.top3Cache[`${key}:letter:${letter}`] ?? 0) >= 10)
        )
        top3CacheRef.current = m.top3Cache
        setMetaReady(true)
      }).catch(()=>{ if (live) { setMetaReady(true); setPlayerDataError(true) } })
    return ()=>{ live=false }
  },[dataMode,playerDataTry])

  useEffect(()=>{
    const p = new URLSearchParams(window.location.search).get('s')
    if (p) { const d = decodeShare(p); if (d) setSharedResult(d) }
  },[])

  useEffect(()=>{
    const s = BAD_LIE_SEASONS[Math.floor(Math.random()*BAD_LIE_SEASONS.length)]
    badLieSeason.current = s
    fetch(`/api/football-golf?season=${s}`).then(r=>r.json()).then(d=>setBadLiePlayerData(d.players||{})).catch(()=>{})
  },[])

  useEffect(()=>{ void syncServerRounds() },[])

  useEffect(()=>()=>{ if(animFrameRef.current) cancelAnimationFrame(animFrameRef.current) },[])

  useEffect(()=>{ strokesRef.current=strokes },[strokes])

  // Broadcast current question to opponent as soon as it's set (before submission)
  useEffect(()=>{
    if(h2hStep!=='playing'||!question||h2hWaiting||!h2hRoomIdRef.current||!h2hPlayerId.current) return
    void fetch('/api/golf-room',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'previewQuestion',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,questionLabel:question.label,question:{...question,_hole:holeIdx,_shot:strokesRef.current}}),
    }).then(()=>{},()=>{})
  },[question,h2hStep,h2hWaiting])

  // Opponent moved on to a new question: start the play-along afresh
  useEffect(()=>{
    setPlayAlongInputs(['','',''])
    setPlayAlongConfirmed([null,null,null])
    setPlayAlongSuggestions([[],[],[]])
    setPlayAlongResult(null)
    setPlayAlongError('')
  },[h2hOppQ?.label,h2hOppQ?._shot])

  useEffect(()=>{
    if(!h2hWaiting){
      setH2HOppQ(null)
      setPlayAlongInputs(['','',''])
      setPlayAlongConfirmed([null,null,null])
      setPlayAlongSuggestions([[],[],[]])
      setPlayAlongResult(null)
      setPlayAlongError('')
    }
  },[h2hWaiting])

  // Your turn starts: short buzz + banner pulse, so a player who looked away notices
  const myTurnLive = h2hStep==='playing' && h2hIsMyTurn && !h2hWaiting
  const prevMyTurnLive = useRef(myTurnLive)
  const [turnPulse, setTurnPulse] = useState(0)
  useEffect(()=>{
    if(myTurnLive&&!prevMyTurnLive.current){
      try{navigator.vibrate?.(30)}catch{}
      setTurnPulse(n=>n+1)
    }
    prevMyTurnLive.current=myTurnLive
  },[myTurnLive])

  // Guest from a shared link: load the room's mode, course and holes for the join screen (ux-tester 011)
  useEffect(()=>{
    if(h2hStep!=='join'||!h2hCodeFromUrl||h2hJoinInput.length!==6) return
    let live=true
    setH2HRoomCfg(null)
    fetch(`/api/golf-room?roomId=${encodeURIComponent(h2hJoinInput)}`).then(r=>r.json()).then(d=>{
      const room=d?.room
      if(!live||!room) return
      const cfg=room.config||{}
      setH2HRoomCfg({gameMode:cfg.gameMode??'h2h-1v1',courseMode:cfg.courseMode,selectedCourse:cfg.selectedCourse,numHoles:room.holes?.length??cfg.numHoles,hostName:room.host_name,leagues:cfg.dataMode==='top5'&&Array.isArray(cfg.leagues)?cfg.leagues:null})
    }).catch(()=>{})
    return ()=>{live=false}
  },[h2hStep,h2hCodeFromUrl,h2hJoinInput])

  // Read ?room=XXX from URL (guest) or the saved active match (host) → resume a started
  // 1v1 match this device is already in, otherwise show the join screen as before
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search)
    const room=(params.get('room')||'').toUpperCase()
    const active=readH2HActive()
    const pid=localStorage.getItem('golf_h2h_pid')
    const target=room||active?.roomId||''
    const showJoin=()=>{ if(room){ setH2HJoinInput(room); setH2HCodeFromUrl(true); setH2HStep('join') } }
    if(!pid||!target){ showJoin(); return }
    setH2HResuming(true)
    fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'resume',roomId:target,playerId:pid})})
      .then(r=>r.json())
      .then(d=>{
        if(d?.resume&&(d.room?.config?.gameMode??'h2h-1v1')==='h2h-1v1'){
          setH2HResumePayload({...d,snap:active?.roomId===target?active:null})
          return
        }
        if(active?.roomId===target) localStorage.removeItem(H2H_ACTIVE_KEY)
        setH2HResuming(false); showJoin()
      })
      .catch(()=>{ setH2HResuming(false); showJoin() })
  },[])

  // Apply the resume once player metadata is loaded (needed to pick the next question)
  useEffect(()=>{
    if(!h2hResumePayload||!metaReady) return
    const d=h2hResumePayload
    setH2HResumePayload(null)
    // A Top 5 Leagues room needs that data before the match can be rebuilt
    const ready=d.room?.config?.dataMode==='top5'?ensureTop5Data():Promise.resolve()
    ready.then(()=>{
      try{ resumeH2HMatch(d.room,d.role==='host',d.shots||[],d.snap) }
      catch(err){ console.error('H2H resume failed',err); cancelH2HResume(); return }
      setH2HResuming(false)
    }).catch(err=>{ console.error('H2H resume failed',err); cancelH2HResume() })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[h2hResumePayload,metaReady])

  // ?daily=pin|drive|putt|chip opens that daily once, after the metadata loads. A known name
  // (or one shared by the Daily Run) starts it straight away, otherwise the name gate opens.
  // The start functions show the already-played result themselves. Other params (run) stay.
  const dailyLinkDone=useRef(false)
  useEffect(()=>{
    if(!metaReady||dailyLinkDone.current) return
    dailyLinkDone.current=true
    const params=new URLSearchParams(window.location.search)
    const kind=params.get('daily')
    if(kind!=='pin'&&kind!=='drive'&&kind!=='putt'&&kind!=='chip'){ clearDailyCover(); return }
    if(params.get('room')){ clearDailyCover(); return }
    if(params.get('run')==='1') fillEmptyName(USERNAME_KEY,k=>localStorage.getItem(k),(k,v)=>localStorage.setItem(k,v))
    const name=getSavedUsername().trim()
    if(!name){ setSetupStep(kind); clearDailyCover(); return }
    const start=kind==='pin'?startDailyChallenge:kind==='drive'?startDailyDrive:kind==='putt'?startDailyPutt:startDailyChip
    // The lobby stays covered until the daily (or its result) is on screen
    Promise.resolve(start(name)).catch(()=>setSetupStep(kind)).finally(clearDailyCover)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[metaReady])

  // Never leave a player on "Rejoining your match…": give up after 30s (golf data can be slow after a deploy)
  useEffect(()=>{
    if(!h2hResuming) return
    const id=setTimeout(cancelH2HResume,30000)
    return ()=>clearTimeout(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[h2hResuming])

  // Drop the saved match and go back to the golf lobby
  function cancelH2HResume(){
    localStorage.removeItem(H2H_ACTIVE_KEY)
    setH2HResumePayload(null)
    setH2HResuming(false)
    stopH2HPoll()
    setH2HStep('off')
    setPhase('setup')
    const url=new URL(window.location.href)
    if(url.searchParams.has('room')){ url.searchParams.delete('room'); window.history.replaceState(null,'',url.toString()) }
  }

  // Save this device's place in a 1v1 match so a reload can resume it; forget it when the match ends or is left
  const h2hPrevStepRef=useRef<H2HStep>('off')
  useEffect(()=>{
    const wasPlaying=h2hPrevStepRef.current==='playing'
    h2hPrevStepRef.current=h2hStep
    if(h2hStep!=='playing'){ if(wasPlaying) localStorage.removeItem(H2H_ACTIVE_KEY); return }
    if(h2hGameModeRef.current!=='h2h-1v1'||!h2hRoomIdRef.current) return
    if(phase==='h2h-done'){ localStorage.removeItem(H2H_ACTIVE_KEY); return }
    if(phase!=='playing') return
    const snap:H2HActive={roomId:h2hRoomIdRef.current,isHost:h2hIsHost.current,holeIdx,strokes,remaining,pastPin,at:Date.now()}
    localStorage.setItem(H2H_ACTIVE_KEY,JSON.stringify(snap))
  },[h2hStep,phase,holeIdx,strokes,remaining,pastPin])

  // 1v1 heartbeat: ping every 4s, track how long since the opponent's beat last changed
  useEffect(()=>{
    if(h2hStep!=='playing'||phase!=='playing'||h2hGameModeRef.current!=='h2h-1v1'){ setH2HOppQuietSecs(0); return }
    let lastBeat:unknown=undefined
    let changedAt=Date.now()
    let stopped=false
    const beat=async()=>{
      const d=await fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'ping',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,oppId:h2hOppId.current})})
        .then(r=>r.json()).catch(()=>null)
      if(stopped||!d) return
      if(d.oppBeat!==null&&d.oppBeat!==lastBeat){ lastBeat=d.oppBeat; changedAt=Date.now() }
    }
    beat()
    const pingId=setInterval(beat,4000)
    const tickId=setInterval(()=>setH2HOppQuietSecs(Math.floor((Date.now()-changedAt)/1000)),1000)
    return ()=>{ stopped=true; clearInterval(pingId); clearInterval(tickId) }
  },[h2hStep,phase])

  // Simultaneous shot reveal: teammate (scramble) or opp captain (alt tee)
  useEffect(()=>{
    if(!h2hOppShotReady||!h2hPendingShot.current) return
    // A late reply from the previous hole's poll must not land on this hole
    if(typeof h2hOppShotReady.hole_idx==='number'&&h2hOppShotReady.hole_idx!==holeIdx){setH2HOppShotReady(null);return}
    const oRem=h2hOppShotReady.remaining_after
    const oPP=h2hOppShotReady.past_pin
    const oHoledOut=h2hOppShotReady.holed_out
    const isTeamScramble = h2hGameModeRef.current==='team-scramble'||h2hGameModeRef.current==='h2h-scramble'
    const is2v2Alt = h2hGameModeRef.current==='h2h-alt'
    h2hOppRemainingRef.current=oHoledOut?0:oRem
    h2hOppPastPinRef.current=oPP
    h2hOppShotIdxRef.current=isTeamScramble?strokes:0
    setH2HWaiting(false)
    setH2HOppRemaining(oHoledOut?0:oRem)
    setH2HOppPastPin(oPP)
    if(oHoledOut){setH2HOppHoledOut(true);h2hOppHoleStrokesRef.current=h2hOppShotReady.hole_strokes;h2hOppFinishedRef.current=true}
    setH2HOppShotCount(c=>isTeamScramble?c+1:shotsTakenAfter(h2hOppShotReady))
    if(isTeamScramble){
      // h2hOppShotReady = teammate's shot — compute team best ball
      const {result:myResult}=h2hPendingShot.current
      const myHoledOut=myResult.isHoled||myResult.isGimme
      const {remaining:myRA,pastPin:myPP}=calcNewBallState(myResult,remaining,pastPin)
      if(myHoledOut||oHoledOut){
        const teamStrokes=myHoledOut?(myResult.isGimme?strokes+2:strokes+1):h2hOppShotReady.hole_strokes
        h2hTeamBestRef.current={remaining:0,pastPin:false,holedStrokes:teamStrokes}
      } else {
        h2hTeamBestRef.current=myRA<=oRem?{remaining:myRA,pastPin:myPP}:{remaining:oRem,pastPin:oPP}
      }
      if(h2hGameModeRef.current==='h2h-scramble'){
        // Also store opp team best ball for active-team determination (done in advanceFromResult)
        const [os1,os2]=h2hOppTeamShotsRef.current
        if(os1||os2){
          const r1=os1?.holed_out?0:(os1?.remaining_after??9999)
          const r2=os2?.holed_out?0:(os2?.remaining_after??9999)
          h2hOppTeamRemainingRef.current=Math.min(r1,r2)
        }
      }
    }
    if(is2v2Alt){
      // h2hOppShotReady = opp captain's shot — store opp team position
      h2hOppTeamRemainingRef.current=oHoledOut?0:oRem
    }
    const {result,toPos}=h2hPendingShot.current
    h2hPendingShot.current=null
    animateShot(ballPos,toPos,result)
    setH2HOppShotReady(null)
    // Active team determination happens in advanceFromResult after user clicks through
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[h2hOppShotReady])

  // Non-tee opp shot arrives while we wait for their turn
  useEffect(()=>{
    if(!h2hOppTurnShot) return
    setH2HOppTurnShot(null)
    // A late reply from the previous hole's poll must not land on this hole
    if(typeof h2hOppTurnShot.hole_idx==='number'&&h2hOppTurnShot.hole_idx!==holeIdx) return
    setH2HWaiting(false)
    const oRem=h2hOppTurnShot.remaining_after
    const oPP=h2hOppTurnShot.past_pin
    const oHoledOut=h2hOppTurnShot.holed_out
    const oConceded=isConcededShot(h2hOppTurnShot)
    h2hOppRemainingRef.current=oHoledOut&&!oConceded?0:oRem
    h2hOppPastPinRef.current=oPP
    h2hOppShotIdxRef.current=h2hOppTurnShot.shot_idx
    setH2HOppShotCount(shotsTakenAfter(h2hOppTurnShot))
    setH2HOppRemaining(oHoledOut&&!oConceded?0:oRem)
    if(oConceded) setH2HConcede(c=>({...c,opp:oRem}))
    setH2HOppPastPin(oPP)

    // Alt shot (team-alt or h2h-alt): inherit partner's position, flip turn
    if(h2hGameModeRef.current==='team-alt'||h2hGameModeRef.current==='h2h-alt'){
      const newStrokes=h2hOppTurnShot.shot_idx+1
      h2hAltHostTurnRef.current=!h2hAltHostTurnRef.current
      if(oHoledOut){
        setStrokes(newStrokes)
        finishHole(h2hOppTurnShot.hole_strokes)
      } else {
        const newRem=oHoledOut?0:oRem
        setRemaining(newRem);setPastPin(oPP);setStrokes(newStrokes)
        h2hMyRemainingRef.current=newRem
        setQuestion(nextPickedCategory(newRem));resetInputs()
        setShotResult(null);setBunkerQ(null)
        if(h2hGameModeRef.current==='h2h-alt'){
          const oppRem=h2hOppTeamRemainingRef.current
          const isHostTeam=h2hMySlotRef.current==='host'||h2hMySlotRef.current==='host_partner'
          if(newRem>oppRem||(newRem===oppRem&&isHostTeam)){setH2HIsMyTurn(true)}
          else{h2hActiveTeamRef.current=isHostTeam?'B':'A';setH2HIsMyTurn(false);setH2HWaiting(true);startOppTeamPoll(holeIdx)}
        } else {
          setH2HIsMyTurn(true)
        }
      }
      return
    }

    if(oHoledOut){
      setH2HOppHoledOut(true)
      h2hOppHoleStrokesRef.current=h2hOppTurnShot.hole_strokes
      h2hOppFinishedRef.current=true
      if(h2hIFinishedRef.current){
        resolveH2HHole(h2hMyHoleStrokes.current,h2hOppTurnShot.hole_strokes,oConceded?(h2hCapNoteRef.current?`You both picked up at the ${h2hMyHoleStrokes.current}-shot limit`:`${h2hOppName||'Your opponent'} picked up`):h2hCapNoteRef.current??undefined)
      } else {
        const oppFinal=h2hOppTurnShot.hole_strokes
        if(strokesRef.current>=oppFinal){
          // Already taken as many shots as opp's total — can't tie or beat them, auto-concede
          const finishStrokes=strokesRef.current+1
          h2hIFinishedRef.current=true
          h2hMyHoleStrokes.current=finishStrokes
          const yds=h2hMyRemainingRef.current
          fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
              holeIdx,shotIdx:strokesRef.current,remainingAfter:yds,pastPin:false,holedOut:true,
              holeStrokes:finishStrokes,isGimme:false})})
          setH2HConcede(c=>({...c,me:yds}))
          resolveH2HHole(finishStrokes,oppFinal,concedeNote(oppFinal))
        } else {
          setH2HIsMyTurn(true) // opp finished, I keep playing
        }
      }
    } else {
      const myRem=h2hMyRemainingRef.current
      if(myRem>oRem) setH2HIsMyTurn(true)
      else if(myRem<oRem){setH2HIsMyTurn(false);setH2HWaiting(true);startOppPoll(holeIdx)}
      else{const myTurn=h2hIsHost.current;setH2HIsMyTurn(myTurn);if(!myTurn){setH2HWaiting(true);startOppPoll(holeIdx)}}
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[h2hOppTurnShot])

  // Waiting team receives opp team's shot (2v2 modes only)
  useEffect(()=>{
    if(!h2hOppTeamTurnShot) return
    setH2HOppTeamTurnShot(null)
    setH2HWaiting(false)
    const oRem=h2hOppTeamTurnShot.remaining_after
    const oPP=h2hOppTeamTurnShot.past_pin
    const oHoledOut=h2hOppTeamTurnShot.holed_out
    h2hOppTeamRemainingRef.current=oHoledOut?0:oRem
    const isHostTeam=h2hMySlotRef.current==='host'||h2hMySlotRef.current==='host_partner'
    if(oHoledOut){
      h2hOppTeamHoleStrokesRef.current=h2hOppTeamTurnShot.hole_strokes
      h2hOppTeamFinishedRef.current=true
      if(h2hIFinishedRef.current){resolveH2HHole(h2hMyHoleStrokes.current,h2hOppTeamTurnShot.hole_strokes);return}
      // opp done — my team is now "active" and must finish
      const myTurnWithinTeam=h2hGameModeRef.current==='h2h-scramble'||(h2hAltHostTurnRef.current===h2hIsTeamFirstPlayerRef.current)
      setH2HIsMyTurn(myTurnWithinTeam)
      if(!myTurnWithinTeam) startPartnerPoll(holeIdx)
      return
    }
    if(h2hGameModeRef.current==='h2h-alt') h2hOppTeamAltTurnRef.current=!h2hOppTeamAltTurnRef.current
    const myRem=h2hMyRemainingRef.current
    const myTeamActive=myRem>oRem||(myRem===oRem&&isHostTeam)
    if(myTeamActive){
      h2hActiveTeamRef.current=isHostTeam?'A':'B'
      if(h2hGameModeRef.current==='h2h-scramble'){
        setH2HIsMyTurn(true)
      } else {
        const myTurnWithinTeam=h2hAltHostTurnRef.current===h2hIsTeamFirstPlayerRef.current
        setH2HIsMyTurn(myTurnWithinTeam)
        if(!myTurnWithinTeam){setH2HWaiting(true);startPartnerPoll(holeIdx)}
      }
    } else {
      h2hActiveTeamRef.current=isHostTeam?'B':'A'
      setH2HWaiting(true)
      startOppTeamPoll(holeIdx)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[h2hOppTeamTurnShot])

  const currentHole  = holes[holeIdx]

  // ── Branch routing (Wii Golf hole 9) ──
  const [branchChoice, setBranchChoice] = useState<BranchChoice>({})
  const [branchPicker, setBranchPicker] = useState<'tee'|'sub'|null>(null)
  const wiiActiveLookup = (courseMode==='real' && selectedCourse==='wii-golf' && currentHole)
    ? { ...WII_GOLF_POSITIONS, [currentHole.number]: getWiiEffectiveGeometry(currentHole.number, branchChoice) ?? WII_GOLF_POSITIONS[currentHole.number] }
    : WII_GOLF_POSITIONS

  // For sub-picked branched holes, compute the post-fork SVG segment to feed to CourseView
  const wiiRealPostFork = (() => {
    if (courseMode !== 'real' || selectedCourse !== 'wii-golf' || !currentHole) return undefined
    const data = getWiiPostForkFracs(currentHole.number, branchChoice, currentHole.distance)
    if (!data) return undefined
    const ys = WII_GOLF_YSCALE[currentHole.number] ?? 260
    return {
      atYards: data.atYards,
      fork: fracToSVG(data.forkFrac, ys),
      waypoints: data.waypointFracs.map(f => fracToSVG(f, ys)),
    }
  })()

  // First-time H2H guest: show the rules in the lobby while they wait for the host (ux-tester 007)
  useEffect(() => {
    if ((h2hStep === 'lobby' || h2hStep === 'waiting-guest') && !h2hIsHost.current && !localStorage.getItem('golf_rules_seen')) setShowRules(true)
  }, [h2hStep])

  // Reset + open tee picker when entering a branched hole
  useEffect(() => {
    if (!currentHole || courseMode !== 'real' || selectedCourse !== 'wii-golf' || dailyMode || driveMode) { setBranchPicker(null); setBranchChoice({}); return }
    setBranchChoice({})
    setBranchPicker(WII_GOLF_BRANCHES[currentHole.number] ? 'tee' : null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holeIdx, currentHole?.number, courseMode, selectedCourse, dailyMode, driveMode])

  // Mid-fork detection: Route A only, fire when ball lands in trigger range
  useEffect(() => {
    if (!currentHole) return
    const branch = getWiiBranch(currentHole.number)
    if (!branch?.midFork) return
    if (branchChoice.teeRoute !== 'A') return
    if (branchChoice.subRoute) return
    if (branchPicker) return
    if (remaining <= 0 || remaining >= currentHole.distance) return
    const ballPos = currentHole.distance - remaining
    const [s, ] = branch.midFork.triggerYardRange
    // Fire as long as the ball is past the trigger start and there's still meaningful distance
    // left to play (>= 60 yds) — more forgiving than the strict [start, end] band so a long
    // tee shot that overshoots the trigger island still gets the sub-route choice.
    if (ballPos >= s && ballPos <= currentHole.distance - 60) setBranchPicker('sub')
  }, [remaining, currentHole, branchChoice, branchPicker])

  const pickTeeRoute = (routeId: string) => {
    if (!currentHole) return
    const branch = WII_GOLF_BRANCHES[currentHole.number]; if (!branch) return
    const route = branch.teeRoutes.find(r => r.id === routeId); if (!route) return
    setBranchChoice({ teeRoute: routeId })
    setBranchPicker(null)
    setHoles(hs => hs.map((h, i) => i === holeIdx ? { ...h, hazards: [...route.hazards], bunkers: [...route.bunkers] } : h))
  }

  const pickSubRoute = (subId: string) => {
    if (!currentHole) return
    const branch = WII_GOLF_BRANCHES[currentHole.number]; if (!branch?.midFork) return
    const teeRoute = branch.teeRoutes.find(r => r.id === branchChoice.teeRoute)
    const sub = branch.midFork.subRoutes.find(r => r.id === subId)
    if (!teeRoute || !sub) return
    const cut = wiiSubStartYards(branch)
    const mergedHaz = teeRoute.hazards.filter(h => h.end <= cut).concat(sub.hazards)
    const mergedBnk = teeRoute.bunkers.filter(b => b.end <= cut).concat(sub.bunkers)
    setBranchChoice(c => ({ ...c, subRoute: subId }))
    setBranchPicker(null)
    setHoles(hs => hs.map((h, i) => i === holeIdx ? { ...h, hazards: mergedHaz, bunkers: mergedBnk } : h))
  }

  const club         = remaining>0 ? getClub(remaining) : 'driver'
  const [,clubMax]   = CLUB_RANGES[club]
  const completedScores = scores.filter(s=>s!==null) as number[]
  const completedPar    = holes.slice(0,completedScores.length).reduce((s,h)=>s+h.par,0)
  const totalStrokes    = completedScores.reduce((s,n)=>s+n,0)
  const vsPar           = totalStrokes-completedPar
  const vsParStr        = vsPar===0?'E':vsPar>0?`+${vsPar}`:String(vsPar)

  // H2H standings: shots TAKEN this hole. My shot counts once its result shows,
  // the same moment the opponent's phone gets it from the poll.
  const myHoledN:number|null = h2hHoleStrokes[holeIdx]?.me ?? scores[holeIdx]
    ?? (shotResult&&(shotResult.isHoled||shotResult.isGimme) ? strokes+1+(shotResult.isGimme?1:0) : null)
  const myShotsTaken = shotResult ? strokes+1+(shotResult.isOOB?1:0) : strokes
  const myYdsNow     = shotResult ? calcNewBallState(shotResult,remaining,pastPin).remaining : remaining
  const myHudLine    = h2hConcede?.me!=null ? `Picked up · ${h2hConcede.me} yds` : myHoledN!=null ? `Holed · ${myHoledN}` : `${plural(myShotsTaken,'shot')} · ${myYdsNow} yds`
  const oppHudLine   = h2hConcede?.opp!=null ? `Picked up · ${h2hConcede.opp} yds` : h2hOppHoledOut ? `Holed · ${h2hOppShotCount}` : `${plural(h2hOppShotCount,'shot')} · ${h2hOppRemaining!==null?`${h2hOppRemaining} yds`:'—'}`

  // Absolute ball pos in yards from tee — >distance means ball is past the pin
  const ballPos = currentHole
    ? (pastPin ? currentHole.distance + remaining : currentHole.distance - remaining)
    : 0

  function top5Category(p: Top5Pick): Category {
    return { key: p.spec.stat, label: p.label, statLabel: p.statLabel, context: p.context, filterLabel: p.filterLabel, top5: p.spec,
      natFilter: p.natFilter, continentFilter: p.continentFilter, clubFilter: p.clubFilter, letterFilter: p.letterFilter,
      seasonFilter: p.spec.to && p.spec.to - p.spec.from === 1 ? `${p.spec.from}-${p.spec.to}` : undefined }
  }

  function nextPickedCategory(dist: number, minReach?: number): Category {
    const clubForDist = dist > 0 ? getClub(dist) : 'driver'
    if (top5IxRef.current) {
      const { comp: _c, club_euro: _e, ...probs } = typeProbs(clubForDist)
      const cat = top5Category(pickTop5Category(top5IxRef.current, {
        dist, club: clubForDist, used: usedLabels.current, recentFilters: recentFilters.current,
        recentStats: recentStats.current, minReach, probs, namer: TOP5_NAMER,
      }))
      usedLabels.current.add(cat.label)
      const f = cat.natFilter ?? cat.clubFilter ?? cat.continentFilter ?? (cat.letterFilter ? `letter:${cat.letterFilter}` : undefined)
      if (f) recentFilters.current = [...recentFilters.current.slice(-9), f]
      recentStats.current = [...recentStats.current.slice(-3), cat.key]
      return cat
    }
    if (dataMode === 'pl' && dist > 0 && dist < 50 && metaClubs.current.length) {
      const SHORT_STATS: StatKey[] = ['goals','assists','goals_assists','yellow_cards']
      for (let attempt = 0; attempt < 60; attempt++) {
        const stat = SHORT_STATS[Math.floor(Math.random() * SHORT_STATS.length)]
        const club = metaClubs.current[Math.floor(Math.random() * metaClubs.current.length)]
        const label = makeLabel(stat, { k:'club', name:club })
        if (usedLabels.current.has(label)) continue
        if (recentFilters.current.slice(-3).includes(club)) continue
        usedLabels.current.add(label)
        recentFilters.current = [...recentFilters.current.slice(-9), club]
        recentStats.current   = [...recentStats.current.slice(-3), stat]
        const { label: l, statLabel } = makeCategoryLabel(stat, { k:'club', name:club })
        return { key:stat, label:l, statLabel, clubFilter:club }
      }
    }
    // Only include cont+club pairs when top3Cache is loaded — they require threshold enforcement
    const contClubPairs = top3CacheRef.current ? metaContClubPairs.current : []
    const cat = pickCategory(
      dist, clubForDist, usedLabels.current, recentFilters.current, recentStats.current,
      metaNations.current, metaClubs.current,
      metaContinents.current, contClubPairs,
      top3CacheRef.current,
      minReach,
      metaLetters.current,
      false,
      metaEuroClClubs.current,
      metaEuroClubComp.current,
      metaEuroTop5Comps.current,
    )
    usedLabels.current.add(cat.label)
    if (cat.natFilter) {
      const cont = CONTINENT_MAP[cat.natFilter]
      const extras = cont ? [cat.natFilter, cont] : [cat.natFilter]
      recentFilters.current = [...recentFilters.current.slice(-(10 - extras.length)), ...extras]
    } else {
      const f = cat.clubFilter
        ? (cat.clubScope ? `${cat.clubFilter}:${cat.clubScope}` : cat.clubFilter)
        : cat.competitionFilter ? `comp:${cat.competitionFilter}`
        : cat.continentFilter || (cat.letterFilter ? `letter:${cat.letterFilter}` : undefined)
      if (f) recentFilters.current = [...recentFilters.current.slice(-9), f]
    }
    recentStats.current = [...recentStats.current.slice(-3), cat.key]
    return cat
  }

  // Every game start says which data it plays: a list of leagues for Top 5 Leagues, null for the PL
  // data. The question pickers, scoring and bunker questions use the Top 5 engine whenever this index
  // exists. A fresh index per game also means a fresh reach cache.
  // All three dailies ask Premier League questions only (2026-12-26): the player search only offers
  // the Premier League's pool, so other leagues' answers couldn't be found
  const DAILY_LEAGUES = [0]
  function setGameLeagues(leagues: number[]|null){
    top5IxRef.current = leagues && top5DataRef.current ? buildTop5Index(top5DataRef.current, leagues) : null
    setTop5Game(!!top5IxRef.current)
  }
  async function ensureTop5Data(){ top5DataRef.current = await loadTop5Data() }

  function startGame(){
    const hs = courseMode === 'real' ? buildCourse(tee, numHoles, startHole, selectedCourse) : generateHoles(numHoles)
    setGameLeagues(dataMode === 'top5' ? top5Leagues : null)
    usedLabels.current    = new Set()
    recentFilters.current = []
    recentStats.current   = []
    setHoles(hs)
    setScores(new Array(numHoles).fill(null))
    setHoleIdx(0)
    setRemaining(hs[0].distance)
    setStrokes(0)
    setShotResult(null)
    setPastPin(false)
    setQuestion(nextPickedCategory(hs[0].distance, hs[0].isIsland ? hs[0].distance - 20 : undefined))
    resetInputs()
    if (!localStorage.getItem('golf_rules_seen')) setShowRules(true)
    setTournamentMode(false)
    setPhase('playing')
  }

  function startTournamentGame(tId: string) {
    const t = TOURNAMENTS.find(t => t.id === tId)!
    const hs = buildCourse('White', 18, 1, t.course)
    setGameLeagues(dataMode === 'top5' ? top5Leagues : null)
    usedLabels.current    = new Set()
    recentFilters.current = []
    recentStats.current   = []
    setHoles(hs)
    setSelectedCourse(t.course)
    setCourseMode('real')
    setScores(new Array(18).fill(null))
    setHoleIdx(0)
    setRemaining(hs[0].distance)
    setStrokes(0)
    setShotResult(null)
    setPastPin(false)
    setQuestion(nextPickedCategory(hs[0].distance, hs[0].isIsland ? hs[0].distance - 20 : undefined))
    resetInputs()
    setTournamentMode(true)
    setTournamentId(tId)
    setTournamentStartScore(t.r3LeaderScore)
    setShowTournamentLeaderboard(false)
    if (!localStorage.getItem('golf_rules_seen')) setShowRules(true)
    setPhase('playing')
  }


  async function startDailyChallenge(playerName: string) {
    const today = new Date().toISOString().slice(0,10)
    const deviceId = getDeviceId()
    // Check localStorage first — no network round-trip needed for already-played
    const stored = localStorage.getItem(`golf_daily_${today}`)
    const resp = await fetch(`/api/golf-daily?date=${today}`)
    const data = await resp.json()
    setDailyDate(today)
    setDailyPlayerName(playerName)
    setDailyLeaderboard(data.leaderboard ?? [])
    if (stored) {
      setDailyResult(JSON.parse(stored))
      setPhase('daily-done')
      return
    }
    // Five par 3s from PIN5_FROM (spec 2026-12-22), else the one-shot day; each hole's question seeded so everyone gets the same ones
    const specs: {distance:number;category:Category}[] = data.holes?.length ? data.holes : [{distance:data.distance, category:data.category}]
    const five = pinFormat(today)==='five' && specs.length===PIN_HOLES
    let ix: Top5Index | null = null
    try { await ensureTop5Data(); setGameLeagues(DAILY_LEAGUES); ix = top5IxRef.current } catch { setGameLeagues(null) }
    const cats = specs.map((h, i) => {
      if (!ix) return h.category
      const dist = h.distance, club = getClub(dist)
      const { comp: _c, club_euro: _e, ...probs } = typeProbs(club)
      return withRandom(seededRandom(five ? dateSeed(today) * 10 + i + 1 : dateSeed(today)), () => top5Category(pickTop5Category(ix!, {
        dist, club, used: new Set(), recentFilters: [], recentStats: [], minReach: dist - 20, probs, namer: TOP5_NAMER,
      })))
    })
    const builtHoles: Hole[] = specs.map((h, i) => ({
      number:i+1, par:3, distance:h.distance,
      hazards:[{start:25, end:h.distance-20}],
      bunkers:[], path:RANDOM_PATHS[0],
      isIsland:true, dropZoneYards:Math.round(h.distance * 0.34),
    }))
    dailyCatsRef.current = cats
    dailyShotsRef.current = []
    const dist = builtHoles[0].distance
    const dailyCat = cats[0]
    setHoles(builtHoles)
    setHoleIdx(0)
    setScores([])
    setRemaining(dist)
    setStrokes(0)
    setShotResult(null)
    setPastPin(false)
    setDailyResult(null)
    setDailyMode(true)
    setQuestion(dailyCat)
    resetInputs()
    if (!localStorage.getItem('golf_rules_seen')) setShowRules(true)
    setPhase('playing')
  }

  async function startDailyDrive(playerName: string) {
    const today = new Date().toISOString().slice(0,10)
    const stored = localStorage.getItem(`golf_daily_drive_${today}`)
    const data = await fetch(`/api/golf-daily-drive?date=${today}`).then(r=>r.json()).catch(()=>({}))
    setDriveDate(today)
    setDrivePlayerName(playerName)
    setDriveLeaderboard(data.leaderboard ?? [])
    if (stored) { setDriveResult(JSON.parse(stored)); setPhase('drive-done'); return }
    // Today's question, the same for everyone: a driver-length category from today's leagues
    await ensureTop5Data()
    setGameLeagues(DAILY_LEAGUES)
    const ix = top5IxRef.current
    if (!ix) throw new Error('no data')
    const { comp: _c, club_euro: _e, ...probs } = typeProbs('driver')
    const pick = withRandom(seededRandom(driveSeed(today)), () => pickTop5Category(ix, {
      dist: 300, club: 'driver', used: new Set(), recentFilters: [], recentStats: [], minReach: 250, probs, namer: TOP5_NAMER,
    }))
    const cat = top5Category(pick)
    // The hole runs to the best possible drive (the top three's total), so no pick can go past it
    const reach = Math.max(250, top5Top3(ix, pick.spec))
    const hole: Hole = { number:1, par:4, distance:reach, hazards:[], bunkers:[], path:RANDOM_PATHS[0] }
    setHoles([hole])
    setHoleIdx(0)
    setScores([])
    setRemaining(reach)
    setStrokes(0)
    setShotResult(null)
    setPastPin(false)
    setDriveResult(null)
    setDriveMode(true)
    setQuestion(cat)
    resetInputs()
    if (!localStorage.getItem('golf_rules_seen')) setShowRules(true)
    setPhase('playing')
  }

  async function startDailyPutt(playerName: string) {
    const today = new Date().toISOString().slice(0,10)
    const stored = localStorage.getItem(`golf_daily_putt_${today}`)
    const data = await fetch(`/api/golf-daily-putt?date=${today}`).then(r=>r.json()).catch(()=>({}))
    setPuttPlayerName(playerName)
    setPuttLeaderboard(data.leaderboard ?? [])
    if (stored) { setPuttResult(JSON.parse(stored)); setPhase('putt-done'); return }
    await ensureTop5Data()
    setGameLeagues(DAILY_LEAGUES)
    const ix = top5IxRef.current
    if (!ix) throw new Error('no data')
    // Ten putts, each with its own seeded target, league and question, the same for everyone
    const used = new Set<string>()
    const putts = Array.from({length:PUTT_ROUNDS}, (_, i) => {
      const target = puttTarget(today, i)
      const pick = withRandom(seededRandom(puttSeed(today, i)), () => pickTop5PuttCategory(ix, target, DAILY_LEAGUES[0], TOP5_NAMER, used))
      used.add(pick.label)
      return { target, zone: puttZone(i), cat: top5Category(pick) }
    })
    setPuttResult(null)
    setPuttGame({ date: today, putts, shots: [] })
    setPhase('putt')
  }

  async function startDailyChip(playerName: string) {
    const today = new Date().toISOString().slice(0,10)
    const stored = localStorage.getItem(`golf_daily_chip_${today}`)
    const data = await fetch(`/api/golf-daily-chip?date=${today}`).then(r=>r.json()).catch(()=>({}))
    setChipPlayerName(playerName)
    setChipLeaderboard(data.leaderboard ?? [])
    if (stored) { setChipResult(JSON.parse(stored)); setPhase('chip-done'); return }
    await ensureTop5Data()
    setGameLeagues(DAILY_LEAGUES)
    const ix = top5IxRef.current
    if (!ix) throw new Error('no data')
    // One question and target for the whole run, the same for everyone
    const target = chipTarget(today)
    const pick = withRandom(seededRandom(chipSeed(today)), () => pickTop5ChipCategory(ix, target, CHIP_ZONE, DAILY_LEAGUES[0], TOP5_NAMER))
    setChipResult(null)
    setChipGame({ date: today, target, cat: top5Category(pick) })
    setPhase('chip')
  }

  function finishChip(shots: ChipShotRec[]) {
    const g = chipGame
    if (!g) return
    const { made, totalDistance } = chipTotals(shots)
    const res: ChipResult = { made, totalDistance, shots }
    setChipResult(res)
    localStorage.setItem(`golf_daily_chip_${g.date}`, JSON.stringify(res))
    fetch('/api/golf-daily-chip',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({date:g.date,playerName:chipPlayerName,deviceId:getDeviceId(),made,totalDistance})
    }).then(r=>r.json()).then(d=>{ if(d.leaderboard) setChipLeaderboard(d.leaderboard) }).catch(()=>{})
    setChipGame(null)
    setPhase('chip-done')
  }

  function finishPutt(shots: PuttShotRec[]) {
    const g = puttGame
    if (!g) return
    const { made, points, totalDistance } = puttTotals(shots)
    const res: PuttResult = { made, points, totalDistance, shots }
    setPuttResult(res)
    localStorage.setItem(`golf_daily_putt_${g.date}`, JSON.stringify(res))
    fetch('/api/golf-daily-putt',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({date:g.date,playerName:puttPlayerName,deviceId:getDeviceId(),made,points,totalDistance})
    }).then(r=>r.json()).then(d=>{ if(d.leaderboard) setPuttLeaderboard(d.leaderboard) }).catch(()=>{})
    setPuttGame(null)
    setPhase('putt-done')
  }

  function resetInputs(){
    setPlayerInputs(['','',''])
    setConfirmedPlayers([null,null,null])
    setSuggestions([[],[],[]])
    setInputError('')
  }

  function onInputChange(idx:number,val:string){
    setPlayerInputs(prev=>{ const n=[...prev];n[idx]=val;return n })
    setConfirmedPlayers(prev=>{ const n=[...prev];n[idx]=null;return n })
    if(val.length<2){ setSuggestions(prev=>{ const n=[...prev];n[idx]=[];return n });return }
    const q=normSearch(val)
    const matches=allPlayerNames.filter((_,i)=>normalisedNames.current[i]?.includes(q)).slice(0,8)
    setSuggestions(prev=>{ const n=[...prev];n[idx]=matches;return n })
  }

  function confirmSuggestion(idx:number,name:string){
    setPlayerInputs(prev=>{ const n=[...prev];n[idx]=name;return n })
    setConfirmedPlayers(prev=>{ const n=[...prev];n[idx]=name;return n })
    setSuggestions(prev=>{ const n=[...prev];n[idx]=[];return n })
  }

  function onPlayAlongInputChange(idx:number,val:string){
    setPlayAlongInputs(prev=>{ const n=[...prev];n[idx]=val;return n })
    setPlayAlongConfirmed(prev=>{ const n=[...prev];n[idx]=null;return n })
    if(val.length<2){ setPlayAlongSuggestions(prev=>{ const n=[...prev];n[idx]=[];return n });return }
    const q=normSearch(val)
    const matches=allPlayerNames.filter((_,i)=>normalisedNames.current[i]?.includes(q)).slice(0,8)
    setPlayAlongSuggestions(prev=>{ const n=[...prev];n[idx]=matches;return n })
  }

  function confirmPlayAlongSuggestion(idx:number,name:string){
    setPlayAlongInputs(prev=>{ const n=[...prev];n[idx]=name;return n })
    setPlayAlongConfirmed(prev=>{ const n=[...prev];n[idx]=name;return n })
    setPlayAlongSuggestions(prev=>{ const n=[...prev];n[idx]=[];return n })
  }

  function computePlayAlongShot(){
    const q=h2hOppQ
    if(!q||!currentHole) return
    // Score from where the opponent is playing, with the club they'd have
    const rem=h2hOppRemaining??remaining
    const pp=h2hOppRemaining!==null?h2hOppPastPin:pastPin
    const pClub=rem>0?getClub(rem):'driver'
    const pMax=CLUB_RANGES[pClub][1]
    const named=playAlongConfirmed.filter(Boolean) as string[]
    if(named.length===0){ setPlayAlongError('Select at least one player');return }
    setPlayAlongError('')
    const breakdown:{name:string;value:number}[]=[]
    let total=0
    for(const name of named){
      let value=0
      if(q.top5){
        value=top5IxRef.current?top5Value(top5IxRef.current,name,q.top5):0
      }else if(q.seasonFilter){
        const p=badLiePlayerData[name]
        if(p){
          if(q.key==='goals')             value=p.goals
          else if(q.key==='assists')      value=p.assists
          else if(q.key==='yellow_cards') value=p.yellow_cards
        }
      }else{
        const p=playerData[name]
        if(!p){ breakdown.push({name,value:0});continue }
        if(q.natFilter && p.nationality!==q.natFilter){ breakdown.push({name,value:0});continue }
        if(q.continentFilter && !q.clubScope && CONTINENT_MAP[p.nationality]!==q.continentFilter){ breakdown.push({name,value:0});continue }
        if(q.letterFilter){ const initial=getSurnameInitial(name); if(initial!==q.letterFilter){ breakdown.push({name,value:0});continue } }
        const cf=q.clubFilter
        const scope=q.clubScope
        const comp=q.competitionFilter
        if(cf && scope){
          const lg=(k:string)=>scope==='league'?(p as any)[k]?.[cf]||0:scope==='cl'?(p as any)['clubCl'+k.slice(4)]?.[cf]||0:((p as any)[k]?.[cf]||0)+((p as any)['clubCl'+k.slice(4)]?.[cf]||0)
          if(q.key==='goals')              value=lg('clubGoals')
          else if(q.key==='assists')       value=lg('clubAssists')
          else if(q.key==='goals_assists') value=lg('clubGoals')+lg('clubAssists')
          else if(q.key==='appearances')   value=lg('clubGames')
          else if(q.key==='apps_minus_goals') value=Math.max(0,lg('clubGames')-lg('clubGoals'))
          else if(q.key==='yellow_cards')  value=lg('clubYellowCards')
          else if(q.key==='clean_sheets')  value=lg('clubCleanSheets')
        }else if(cf){
          if(q.key==='goals')              value=p.clubGoals[cf]||0
          else if(q.key==='assists')       value=p.clubAssists[cf]||0
          else if(q.key==='goals_assists') value=(p.clubGoals[cf]||0)+(p.clubAssists[cf]||0)
          else if(q.key==='appearances')   value=p.clubGames[cf]||0
          else if(q.key==='apps_minus_goals') value=Math.max(0,(p.clubGames[cf]||0)-(p.clubGoals[cf]||0))
          else if(q.key==='yellow_cards')  value=p.clubYellowCards[cf]||0
          else if(q.key==='clean_sheets')  value=p.clubCleanSheets[cf]||0
        }else if(comp){
          const getComp=(base:'Goals'|'Assists'|'Games'|'YellowCards'|'CleanSheets')=>{
            if(comp==='pl') return (p as any)[`pl${base}`]??0
            if(comp==='cl') return (p as any)[`cl${base}`]??0
            return (p as any)[`comp${base}`]?.[comp]??0
          }
          if(q.key==='goals')              value=getComp('Goals')
          else if(q.key==='assists')       value=getComp('Assists')
          else if(q.key==='goals_assists') value=getComp('Goals')+getComp('Assists')
          else if(q.key==='appearances')   value=getComp('Games')
          else if(q.key==='apps_minus_goals') value=Math.max(0,getComp('Games')-getComp('Goals'))
          else if(q.key==='yellow_cards')  value=getComp('YellowCards')
          else if(q.key==='clean_sheets')  value=getComp('CleanSheets')
        }else{
          if(q.key==='goals')              value=p.goals
          else if(q.key==='assists')       value=p.assists
          else if(q.key==='goals_assists') value=p.goals+p.assists
          else if(q.key==='appearances')   value=p.games
          else if(q.key==='apps_minus_goals') value=Math.max(0,p.games-p.goals)
          else if(q.key==='yellow_cards')  value=p.yellow_cards
          else if(q.key==='clean_sheets')  value=p.clean_sheets
          else{
            const qk=q.key as string
            const sgm=qk.match(/^goals_since_(\d+)$/);  if(sgm)  value=p.goalsSince?.[parseInt(sgm[1])]??0
            const sgam=qk.match(/^ga_since_(\d+)$/);    if(sgam) value=p.gaSince?.[parseInt(sgam[1])]??0
            const bgm=qk.match(/^goals_before_(\d+)$/); if(bgm)  value=p.goalsBefore?.[parseInt(bgm[1])]??0
            const bgam=qk.match(/^ga_before_(\d+)$/);   if(bgam) value=p.gaBefore?.[parseInt(bgam[1])]??0
          }
        }
      }
      breakdown.push({name,value})
      total+=value
    }
    const isClubMaxOOB=total>pMax
    let isOOB=isClubMaxOOB
    let penaltyReason=isClubMaxOOB?`Exceeded ${CLUB_LABEL[pClub]} max of ${pMax} yds`:''
    let waterDropRemaining:number|undefined
    if(!isOOB&&!pp&&currentHole.hazards.length){
      const approachPos=currentHole.distance-rem
      const newPos=approachPos+total
      const hit=currentHole.hazards.find(h=>newPos>=h.start&&newPos<=h.end)
      if(hit){
        isOOB=true
        if(currentHole.isIsland&&currentHole.dropZoneYards){
          waterDropRemaining=currentHole.dropZoneYards
          penaltyReason=`Water! Drop zone — ${currentHole.dropZoneYards} yds from pin (+1 stroke)`
        }else{
          const dropYards=hit.start-1
          waterDropRemaining=currentHole.distance-dropYards
          penaltyReason=`Water hazard! Drop at ${dropYards} yds from tee (+1 stroke)`
        }
      }
    }
    const overshoot=total-rem
    if(!isOOB&&currentHole.isIsland&&currentHole.dropZoneYards&&overshoot>20){isOOB=true;waterDropRemaining=currentHole.dropZoneYards;penaltyReason=`Water! Drop zone — ${currentHole.dropZoneYards} yds from pin (+1 stroke)`}
    if(!isOOB&&overshoot>50){isOOB=true;penaltyReason=`${overshoot} yds past the flag — out of bounds!`}
    const isHoled=!isOOB&&total===rem
    const isGimme=!isOOB&&!isHoled&&Math.abs(overshoot)<=5
    const approachPosNow=currentHole.distance-rem
    const approachPosNew=approachPosNow+total
    const wasInBunker=!pp&&currentHole.bunkers.some(b=>approachPosNow>=b.start&&approachPosNow<=b.end)
    const isInBunker=!isOOB&&!isHoled&&!isGimme&&!pp&&!wasInBunker&&currentHole.bunkers.some(b=>approachPosNew>=b.start&&approachPosNew<=b.end)
    setPlayAlongResult({total,breakdown,isOOB,isHoled,isGimme,isInBunker,penaltyReason,waterDropRemaining})
  }

  function animateShot(fromPos:number, toPos:number, result:ShotResult){
    if(animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    setIsAnimating(true)
    setShotOverlay(true)
    setPreAnimBallPos(fromPos)
    setPendingResult(result)
    setAnimBallPos(fromPos)
    setArcOffset(0)
    const startTime = performance.now()
    const duration  = 3000
    const dir = oobDir.current
    const tick = (now:number)=>{
      const t     = Math.min(1,(now-startTime)/duration)
      const eased = t<0.5 ? 2*t*t : 1-Math.pow(-2*t+2,2)/2
      setAnimBallPos(fromPos+(toPos-fromPos)*eased)
      if(dir!==0){
        setArcOffset(oobTargetArcOffset.current*eased)
      }else{
        setArcOffset(Math.sin(Math.PI*eased)*7)
      }
      if(t<1){
        animFrameRef.current=requestAnimationFrame(tick)
      }else{
        setIsAnimating(false)
        if(dir===0) setArcOffset(0)
        setShotResult(result)
        setPendingResult(null)
        setTimeout(()=>setShotOverlay(false), 1000)
      }
    }
    animFrameRef.current=requestAnimationFrame(tick)
  }

  function submitShot(){
    if(!question||!currentHole) return
    const named=confirmedPlayers.filter(Boolean) as string[]
    if(named.length===0){ setInputError('Select at least one player');return }
    setInputError('')

    const breakdown:{name:string;value:number}[]=[]
    let total=0
    for(const name of named){
      let value=0
      if(question.top5){
        value=top5IxRef.current?top5Value(top5IxRef.current,name,question.top5):0
      }else if(question.seasonFilter){
        const p=badLiePlayerData[name]
        if(p){
          if(question.key==='goals')             value=p.goals
          else if(question.key==='assists')      value=p.assists
          else if(question.key==='yellow_cards') value=p.yellow_cards
        }
      }else{
        const p=playerData[name]
        if(!p){ breakdown.push({name,value:0});continue }
        if(question.natFilter && p.nationality!==question.natFilter){ breakdown.push({name,value:0});continue }
        if(question.continentFilter && !question.clubScope && CONTINENT_MAP[p.nationality]!==question.continentFilter){ breakdown.push({name,value:0});continue }
        if(question.letterFilter){ const initial=getSurnameInitial(name); if(initial!==question.letterFilter){ breakdown.push({name,value:0});continue } }
        const cf=question.clubFilter
        const scope=question.clubScope
        const comp=question.competitionFilter
        if(cf && scope){
          // euro club-scoped question
          const lg=(k:string)=>scope==='league'?(p as any)[k]?.[cf]||0:scope==='cl'?(p as any)['clubCl'+k.slice(4)]?.[cf]||0:((p as any)[k]?.[cf]||0)+((p as any)['clubCl'+k.slice(4)]?.[cf]||0)
          if(question.key==='goals')              value=lg('clubGoals')
          else if(question.key==='assists')       value=lg('clubAssists')
          else if(question.key==='goals_assists') value=lg('clubGoals')+lg('clubAssists')
          else if(question.key==='appearances')   value=lg('clubGames')
          else if(question.key==='apps_minus_goals') value=Math.max(0,lg('clubGames')-lg('clubGoals'))
          else if(question.key==='yellow_cards')  value=lg('clubYellowCards')
          else if(question.key==='clean_sheets')  value=lg('clubCleanSheets')
        }else if(cf){
          if(question.key==='goals')              value=p.clubGoals[cf]||0
          else if(question.key==='assists')       value=p.clubAssists[cf]||0
          else if(question.key==='goals_assists') value=(p.clubGoals[cf]||0)+(p.clubAssists[cf]||0)
          else if(question.key==='appearances')   value=p.clubGames[cf]||0
          else if(question.key==='apps_minus_goals') value=Math.max(0,(p.clubGames[cf]||0)-(p.clubGoals[cf]||0))
          else if(question.key==='yellow_cards')  value=p.clubYellowCards[cf]||0
          else if(question.key==='clean_sheets')  value=p.clubCleanSheets[cf]||0
        }else if(comp){
          // euro competition-scoped question
          const getComp=(base:'Goals'|'Assists'|'Games'|'YellowCards'|'CleanSheets')=>{
            if(comp==='pl') return (p as any)[`pl${base}`]??0
            if(comp==='cl') return (p as any)[`cl${base}`]??0
            return (p as any)[`comp${base}`]?.[comp]??0
          }
          if(question.key==='goals')              value=getComp('Goals')
          else if(question.key==='assists')       value=getComp('Assists')
          else if(question.key==='goals_assists') value=getComp('Goals')+getComp('Assists')
          else if(question.key==='appearances')   value=getComp('Games')
          else if(question.key==='apps_minus_goals') value=Math.max(0,getComp('Games')-getComp('Goals'))
          else if(question.key==='yellow_cards')  value=getComp('YellowCards')
          else if(question.key==='clean_sheets')  value=getComp('CleanSheets')
        }else{
          if(question.key==='goals')              value=p.goals
          else if(question.key==='assists')       value=p.assists
          else if(question.key==='goals_assists') value=p.goals+p.assists
          else if(question.key==='appearances')   value=p.games
          else if(question.key==='apps_minus_goals') value=Math.max(0,p.games-p.goals)
          else if(question.key==='yellow_cards')  value=p.yellow_cards
          else if(question.key==='clean_sheets')  value=p.clean_sheets
          else {
            const qk = question.key as string
            const sgm = qk.match(/^goals_since_(\d+)$/)
            if (sgm) value = p.goalsSince?.[parseInt(sgm[1])] ?? 0
            const sgam = qk.match(/^ga_since_(\d+)$/)
            if (sgam) value = p.gaSince?.[parseInt(sgam[1])] ?? 0
            const bgm = qk.match(/^goals_before_(\d+)$/)
            if (bgm) value = p.goalsBefore?.[parseInt(bgm[1])] ?? 0
            const bgam = qk.match(/^ga_before_(\d+)$/)
            if (bgam) value = p.gaBefore?.[parseInt(bgam[1])] ?? 0
          }
        }
      }
      breakdown.push({name,value})
      total+=value
    }

    let isOOB=false
    let penaltyReason=''

    // Club max exceeded
    const isClubMaxOOB = !driveMode && total > clubMax
    if(isClubMaxOOB){
      isOOB=true
      penaltyReason=`Exceeded ${CLUB_LABEL[club]} max of ${clubMax} yds`
      const dir: 1|-1 = Math.random()<0.5 ? 1 : -1
      oobDir.current = dir
      // offset ~50% of fairway width (strokeWidth=24) past the fairway edge = 24 units from centre
      oobTargetArcOffset.current = dir * 24
    }else{
      oobDir.current = 0
      oobTargetArcOffset.current = 0
    }

    // Water hazard — only on approach (not when going back from past the pin)
    let waterDropRemaining: number|undefined
    if(!isOOB && !pastPin && currentHole.hazards.length){
      const approachPos = currentHole.distance - remaining
      const newPos = approachPos + total
      const hit = currentHole.hazards.find(h => newPos>=h.start && newPos<=h.end)
      if(hit){
        isOOB=true
        if(currentHole.isIsland && currentHole.dropZoneYards){
          waterDropRemaining = currentHole.dropZoneYards
          penaltyReason=`Water! Drop zone — ${currentHole.dropZoneYards} yds from pin (+1 stroke)`
        } else {
          const dropYards = hit.start - 1
          waterDropRemaining = currentHole.distance - dropYards
          penaltyReason=`Water hazard! Drop at ${dropYards} yds from tee (+1 stroke)`
        }
      }
    }

    const overshoot = total - remaining     // positive = went past hole (or back past on pastPin side)

    // Island green: anything more than 20 yds past the pin splashes into water behind the green
    if(!isOOB && currentHole.isIsland && currentHole.dropZoneYards && overshoot>20){
      isOOB=true
      waterDropRemaining = currentHole.dropZoneYards
      penaltyReason=`Water! Drop zone — ${currentHole.dropZoneYards} yds from pin (+1 stroke)`
    }

    // >50 yards past hole = OOB (pin is centre of green; green extends 20 yds each way, OOB is 30 yds beyond the back)
    if(!isOOB && overshoot>50){
      isOOB=true
      penaltyReason=`${overshoot} yds past the flag — out of bounds!`
    }

    // Exact match = holed on this shot
    const isHoled = !driveMode && !isOOB && total === remaining
    // Within 5 yds but not exact = gimme (tap-in conceded, +1 stroke added on advance)
    const isGimme = !driveMode && !isOOB && !isHoled && Math.abs(overshoot) <= 5

    // Bunker: ball lands in one of this hole's bunker zones (approach side only)
    const approachPosNow = currentHole.distance - remaining  // tee-relative position before shot
    const approachPosNew = approachPosNow + total             // where ball lands (tee-relative)
    const wasInBunker = !pastPin && currentHole.bunkers.some(b => approachPosNow >= b.start && approachPosNow <= b.end)
    const isInBunker  = !isOOB && !isHoled && !isGimme && !pastPin && !wasInBunker &&
      currentHole.bunkers.some(b => approachPosNew >= b.start && approachPosNew <= b.end)

    const result:ShotResult={ total,breakdown,isOOB,isHoled,isGimme,isInBunker,penaltyReason,waterDropRemaining }

    // Animation: when pastPin ball flies BACK toward hole (decreasing absolute pos)
    const toPos = pastPin
      ? (isOOB ? ballPos - clubMax : ballPos - total)   // going back
      : isClubMaxOOB
          ? Math.min(ballPos + 300, currentHole.distance + 10)  // flies 300 yds but off to side
          : (isOOB && penaltyReason.includes('past')
              ? currentHole.distance + Math.min(overshoot, 55)
              : Math.min(ballPos + total, currentHole.distance + 50))

    // H2H tee shot: synchronized — both/all submit then reveal together
    // Skipped for team-alt (turn-based from start) and for h2h-alt player 2 (they wait, not tee-ing)
    const is2v2AltPlayer2=h2hGameModeRef.current==='h2h-alt'&&!h2hIsTeamFirstPlayerRef.current
    if(h2hStep==='playing'&&strokes===0&&h2hGameModeRef.current!=='team-alt'&&!is2v2AltPlayer2){
      h2hPendingShot.current={result,toPos}
      const penaltyStrokes=result.isOOB?1:0
      const newStrokes=1+penaltyStrokes
      const holedOut=result.isHoled||result.isGimme
      const {remaining:ra,pastPin:pp}=calcNewBallState(result,remaining,pastPin)
      setH2HWaiting(true)
      setShowOppGuesses(false)
      fetch('/api/golf-room',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
          holeIdx,shotIdx:0,
          remainingAfter:holedOut?0:ra,pastPin:pp,holedOut,
          holeStrokes:holedOut?(result.isGimme?newStrokes+1:newStrokes):null,
          isGimme:result.isGimme??false,
          playerNames:breakdown,
          questionLabel:question?.label,
        }),
      }).then(r=>r.json()).then(d=>{
        if(h2hGameModeRef.current==='h2h-scramble'){
          // All 4 must submit before reveal
          if(d.allFourReady){h2hOppTeamShotsRef.current=d.oppTeamShots??[null,null];setH2HOppShotReady(d.opponentShot)}
          else startSimultaneousPoll(holeIdx,0)
        } else if(h2hGameModeRef.current==='h2h-alt'){
          // Both captains must submit
          const oppCaptainShot=d.oppTeamShots?.[0]
          if(oppCaptainShot){h2hOppTeamShotsRef.current=[oppCaptainShot,null];setH2HOppShotReady(oppCaptainShot)}
          else startSimultaneousPoll(holeIdx,0)
        } else {
          if(d.bothReady){
            if(d.opponentShot?.player_names){setH2HOppShots(prev=>{const e={shot:1,question:d.opponentShot.question_label||'—',picks:d.opponentShot.player_names};const i=prev.findIndex(s=>s.shot===1);return i>=0?[...prev.slice(0,i),e,...prev.slice(i+1)]:[...prev,e].sort((a,b)=>a.shot-b.shot)})}
            if(d.opponentShot?.question_label) setH2HOppLastQuestion(d.opponentShot.question_label)
            setH2HOppShotReady(d.opponentShot)
          } else startSimultaneousPoll(holeIdx,0)
        }
      }).catch(()=>startSimultaneousPoll(holeIdx,0))
      return
    }

    // H2H non-tee shot
    if(h2hStep==='playing'){
      const isTeamScramble = h2hGameModeRef.current==='team-scramble'||h2hGameModeRef.current==='h2h-scramble'
      const penaltyStrokes=result.isOOB?1:0
      const newStrokes=strokes+1+penaltyStrokes
      const holedOut=result.isHoled||result.isGimme
      const {remaining:ra,pastPin:pp}=calcNewBallState(result,remaining,pastPin)
      setShowOppGuesses(false)

      if(isTeamScramble){
        // Scramble: all team shots simultaneous
        h2hPendingShot.current={result,toPos}
        setH2HWaiting(true)
        fetch('/api/golf-room',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
            holeIdx,shotIdx:strokes,
            remainingAfter:holedOut?0:ra,pastPin:pp,holedOut,
            holeStrokes:holedOut?(result.isGimme?newStrokes+1:newStrokes):null,
            isGimme:result.isGimme??false,
            playerNames:breakdown,
            questionLabel:question?.label,
          }),
        }).then(r=>r.json()).then(d=>{
          if(h2hGameModeRef.current==='h2h-scramble'){
            if(d.bothReady){h2hOppTeamShotsRef.current=d.oppTeamShots??[null,null];setH2HOppShotReady(d.opponentShot)}
            else startSimultaneousPoll(holeIdx,strokes)
          } else {
            if(d.bothReady){
              if(d.opponentShot?.player_names){setH2HOppShots(prev=>{const shotN=strokes+1;const e={shot:shotN,question:d.opponentShot.question_label||'—',picks:d.opponentShot.player_names};const i=prev.findIndex((s:any)=>s.shot===shotN);return i>=0?[...prev.slice(0,i),e,...prev.slice(i+1)]:[...prev,e].sort((a:any,b:any)=>a.shot-b.shot)})}
              if(d.opponentShot?.question_label) setH2HOppLastQuestion(d.opponentShot.question_label)
              setH2HOppShotReady(d.opponentShot)
            } else startSimultaneousPoll(holeIdx,strokes)
          }
        }).catch(()=>startSimultaneousPoll(holeIdx,strokes))
        return
      }

      if(h2hGameModeRef.current==='team-alt'||h2hGameModeRef.current==='h2h-alt'){
        fetch('/api/golf-room',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
            holeIdx,shotIdx:strokes,
            remainingAfter:holedOut?0:ra,pastPin:pp,holedOut,
            holeStrokes:holedOut?(result.isGimme?newStrokes+1:newStrokes):null,
            isGimme:result.isGimme??false,
            playerNames:breakdown,
            questionLabel:question?.label,
          }),
        })
        animateShot(ballPos,toPos,result)
        return
      }

      // 1v1: fire-and-forget, turn-based
      fetch('/api/golf-room',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
          holeIdx,shotIdx:strokes,
          remainingAfter:holedOut?0:ra,pastPin:pp,holedOut,
          holeStrokes:holedOut?(result.isGimme?newStrokes+1:newStrokes):null,
          isGimme:result.isGimme??false,
          playerNames:breakdown,
          questionLabel:question?.label,
        }),
      })
      animateShot(ballPos,toPos,result)
      return
    }

    animateShot(ballPos, toPos, result)
  }

  function advanceFromResult(){
    if(!shotResult||!currentHole) return

    if(driveMode){
      const res: DriveResult = { distance: shotResult.total, picks: shotResult.breakdown }
      setDriveResult(res)
      setShotResult(null)
      localStorage.setItem(`golf_daily_drive_${driveDate}`, JSON.stringify(res))
      fetch('/api/golf-daily-drive',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({date:driveDate,playerName:drivePlayerName,deviceId:getDeviceId(),distance:res.distance})
      }).then(r=>r.json()).then(d=>{ if(d.leaderboard) setDriveLeaderboard(d.leaderboard) }).catch(()=>{})
      setDriveMode(false)
      setPhase('drive-done')
      return
    }

    if(dailyMode){
      const distFromPin = shotResult.isOOB ? null : Math.abs(remaining - shotResult.total)
      const isOob = shotResult.isOOB
      const five = holes.length===PIN_HOLES
      if(five){
        // One tee shot per hole; OOB counts as 100 yds. Next hole until all five are played
        const shots=[...dailyShotsRef.current, shotYards(isOob?null:Math.round(distFromPin!), isOob)]
        dailyShotsRef.current=shots
        if(shots.length<PIN_HOLES){
          const nextIdx=shots.length
          setHoleIdx(nextIdx)
          setRemaining(holes[nextIdx].distance)
          setPastPin(false)
          setStrokes(0)
          setShotResult(null)
          setBunkerQ(null)
          oobDir.current = 0
          setArcOffset(0)
          setQuestion(dailyCatsRef.current[nextIdx])
          resetInputs()
          return
        }
      }
      const res: PinResult = five
        ? {distanceFromPin: pinTotal(dailyShotsRef.current), isOob:false, shots:dailyShotsRef.current}
        : {distanceFromPin: isOob ? null : Math.round(distFromPin!), isOob}
      setDailyResult(res)
      setShotResult(null)
      localStorage.setItem(`golf_daily_${dailyDate}`, JSON.stringify(res))
      const deviceId = getDeviceId()
      fetch('/api/golf-daily',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({date:dailyDate,playerName:dailyPlayerName,deviceId,distanceFromPin:res.distanceFromPin,isOob:res.isOob})
      }).then(r=>r.json()).then(d=>{ if(d.leaderboard) setDailyLeaderboard(d.leaderboard) }).catch(()=>{})
      setDailyMode(false)
      setPhase('daily-done')
      return
    }

    const penaltyStrokes = shotResult.isOOB ? 1 : 0
    const newStrokes=strokes+1+penaltyStrokes

    const lieResult = bunkerLieResult
    setBunkerLieResult(null)

    // Keep season-specific question if: this was a bad-lie shot, OR OOB on a bad-lie shot (ball still in bunker)
    const keepBadLie = lieResult === 'bad' || (shotResult.isOOB && !!question?.seasonFilter)
    function nextCat(nextRemaining: number): Category {
      if (keepBadLie) {
        if (top5IxRef.current)
          return question?.top5 && question.seasonFilter ? question : top5Category(pickTop5SeasonCategory(top5IxRef.current, TOP5_NAMER))
        return pickBadLieCategory(badLieSeason.current)
      }
      return nextPickedCategory(nextRemaining)
    }

    if(shotResult.isOOB){
      const newRemaining = shotResult.waterDropRemaining ?? remaining
      setRemaining(newRemaining)
      setStrokes(newStrokes)
      setShotResult(null)
      setBunkerQ(null)
      setQuestion(nextCat(newRemaining))
      resetInputs()
      oobDir.current = 0
      setArcOffset(0)
      if(h2hStep==='playing'){
        const isTeamScramble=h2hGameModeRef.current==='team-scramble'||h2hGameModeRef.current==='h2h-scramble'
        if(isTeamScramble&&h2hTeamBestRef.current){
          const tb=h2hTeamBestRef.current;h2hTeamBestRef.current=null
          if(tb.remaining===0){finishHole(tb.holedStrokes??newStrokes);return}
          setRemaining(tb.remaining);setPastPin(tb.pastPin);setStrokes(newStrokes)
          setShotResult(null);setBunkerQ(null);setQuestion(nextCat(tb.remaining));resetInputs()
          h2hMyRemainingRef.current=tb.remaining
          if(h2hGameModeRef.current==='h2h-scramble'){
            // Determine which team is active after both teams' best balls
            const isHostTeam=h2hMySlotRef.current==='host'||h2hMySlotRef.current==='host_partner'
            const oppRem=h2hOppTeamRemainingRef.current
            const myTeamActive=tb.remaining>oppRem||(tb.remaining===oppRem&&isHostTeam)
            if(myTeamActive){h2hActiveTeamRef.current=isHostTeam?'A':'B';setH2HWaiting(false);setH2HIsMyTurn(true)}
            else{h2hActiveTeamRef.current=isHostTeam?'B':'A';setH2HWaiting(true);startOppTeamPoll(holeIdx)}
          } else {
            setH2HWaiting(false);setH2HIsMyTurn(true)
          }
          return
        }
        if(h2hGameModeRef.current==='team-alt'||h2hGameModeRef.current==='h2h-alt'){
          h2hAltHostTurnRef.current=!h2hAltHostTurnRef.current
          h2hMyRemainingRef.current=newRemaining
          if(h2hGameModeRef.current==='h2h-alt'){
            const isHostTeam=h2hMySlotRef.current==='host'||h2hMySlotRef.current==='host_partner'
            const oppRem=h2hOppTeamRemainingRef.current
            if(newRemaining>oppRem||(newRemaining===oppRem&&isHostTeam)){
              // My team still active — but partner goes next within team (just flipped alt turn)
              const partnerGoesNext=true // I just shot, so partner is up
              setH2HIsMyTurn(false);setH2HWaiting(true);startPartnerPoll(holeIdx)
            } else {
              h2hActiveTeamRef.current=isHostTeam?'B':'A'
              setH2HIsMyTurn(false);setH2HWaiting(true);startOppTeamPoll(holeIdx)
            }
          } else {
            setH2HIsMyTurn(false);setH2HWaiting(true);startOppPoll(holeIdx)
          }
          return
        }
        h2hMyRemainingRef.current=newRemaining
        if(h2hGameModeRef.current==='h2h-1v1'&&newStrokes>=h2hStrokeCap(currentHole.par)-1){pickUpAtCap(newStrokes,newRemaining);return}
        if(h2hOppFinishedRef.current){
          const oppFinal=h2hOppHoleStrokesRef.current!
          if(newStrokes+1>oppFinal){
            const finishStrokes=newStrokes+1
            h2hIFinishedRef.current=true
            h2hMyHoleStrokes.current=finishStrokes
            fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
                holeIdx,shotIdx:newStrokes,remainingAfter:newRemaining,pastPin:false,holedOut:true,
                holeStrokes:finishStrokes,isGimme:false})})
            setH2HConcede(c=>({...c,me:newRemaining}))
            resolveH2HHole(finishStrokes,oppFinal,concedeNote(oppFinal))
            return
          }
        } else {
          determineTurn(newRemaining,h2hOppRemainingRef.current??newRemaining,holeIdx)
        }
      }
      return
    }

    if(shotResult.isHoled || shotResult.isGimme){
      if(h2hStep==='playing'&&(h2hGameModeRef.current==='team-alt'||h2hGameModeRef.current==='h2h-alt')){
        h2hAltHostTurnRef.current=!h2hAltHostTurnRef.current
      }
      finishHole(shotResult.isGimme ? newStrokes + 1 : newStrokes)
      return
    }

    const overshoot = shotResult.total - remaining
    let newRemaining: number
    let newPastPin: boolean

    if(overshoot > 0){
      newRemaining = overshoot
      newPastPin   = !pastPin
    } else {
      newRemaining = remaining - shotResult.total
      newPastPin   = pastPin
    }

    if(h2hStep==='playing'&&(h2hGameModeRef.current==='team-scramble'||h2hGameModeRef.current==='h2h-scramble')&&h2hTeamBestRef.current){
      const tb=h2hTeamBestRef.current;h2hTeamBestRef.current=null
      if(tb.remaining===0){finishHole(tb.holedStrokes??newStrokes);return}
      setRemaining(tb.remaining);setPastPin(tb.pastPin);setStrokes(newStrokes)
      setShotResult(null);setBunkerQ(null);setQuestion(nextCat(tb.remaining));resetInputs()
      h2hMyRemainingRef.current=tb.remaining
      if(h2hGameModeRef.current==='h2h-scramble'){
        const isHostTeam=h2hMySlotRef.current==='host'||h2hMySlotRef.current==='host_partner'
        const oppRem=h2hOppTeamRemainingRef.current
        const myTeamActive=tb.remaining>oppRem||(tb.remaining===oppRem&&isHostTeam)
        if(myTeamActive){h2hActiveTeamRef.current=isHostTeam?'A':'B';setH2HWaiting(false);setH2HIsMyTurn(true)}
        else{h2hActiveTeamRef.current=isHostTeam?'B':'A';setH2HWaiting(true);startOppTeamPoll(holeIdx)}
      } else {
        setH2HWaiting(false);setH2HIsMyTurn(true)
      }
      return
    }
    setRemaining(newRemaining)
    setPastPin(newPastPin)
    setStrokes(newStrokes)
    setShotResult(null)
    setBunkerQ(null)
    setQuestion(nextCat(newRemaining))
    resetInputs()
    if(h2hStep==='playing'){
      h2hMyRemainingRef.current=newRemaining
      if(h2hGameModeRef.current==='team-alt'||h2hGameModeRef.current==='h2h-alt'){
        h2hAltHostTurnRef.current=!h2hAltHostTurnRef.current
        if(h2hGameModeRef.current==='h2h-alt'){
          const isHostTeam=h2hMySlotRef.current==='host'||h2hMySlotRef.current==='host_partner'
          const oppRem=h2hOppTeamRemainingRef.current
          if(newRemaining>oppRem||(newRemaining===oppRem&&isHostTeam)){
            setH2HIsMyTurn(false);setH2HWaiting(true);startPartnerPoll(holeIdx)
          } else {
            h2hActiveTeamRef.current=isHostTeam?'B':'A'
            setH2HIsMyTurn(false);setH2HWaiting(true);startOppTeamPoll(holeIdx)
          }
          return
        }
        setH2HIsMyTurn(false);setH2HWaiting(true);startOppPoll(holeIdx)
        return
      }
      if(h2hGameModeRef.current==='h2h-1v1'&&newStrokes>=h2hStrokeCap(currentHole.par)-1){pickUpAtCap(newStrokes,newRemaining);return}
      if(h2hOppFinishedRef.current){
        const oppFinal=h2hOppHoleStrokesRef.current!
        if(newStrokes+1>oppFinal){
          const finishStrokes=newStrokes+1
          h2hIFinishedRef.current=true
          h2hMyHoleStrokes.current=finishStrokes
          fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
              holeIdx,shotIdx:newStrokes,remainingAfter:newRemaining,pastPin:false,holedOut:true,
              holeStrokes:finishStrokes,isGimme:false})})
          setH2HConcede(c=>({...c,me:newRemaining}))
          resolveH2HHole(finishStrokes,oppFinal,concedeNote(oppFinal))
          return
        }
      } else {
        determineTurn(newRemaining,h2hOppRemainingRef.current??newRemaining,holeIdx)
      }
    }
  }

  // Triple-par pick-up (1v1). shotIdx follows my last real shot; posted as holed out with the ball's
  // distance, so the opponent's phone reads it as a pick-up (isConcededShot) and moves on with us.
  function pickUpAtCap(shotIdx:number,rem:number,hi:number=holeIdx,par:number|undefined=currentHole?.par){
    const cap=h2hStrokeCap(par)
    const note=h2hOppFinishedRef.current&&h2hConcede?.opp!=null?`You both picked up at the ${cap}-shot limit`:`You picked up at the ${cap}-shot limit`
    h2hCapNoteRef.current=note
    h2hIFinishedRef.current=true
    h2hMyHoleStrokes.current=cap
    h2hMyRemainingRef.current=0 // out of the hole: turn order must never hand me the ball again (HUD keeps the yds via h2hConcede)
    setStrokes(shotIdx)
    setScores(prev=>{const n=[...prev];n[hi]=cap;return n})
    fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'shot',roomId:h2hRoomIdRef.current,playerId:h2hPlayerId.current,
        holeIdx:hi,shotIdx,remainingAfter:rem,pastPin:false,holedOut:true,holeStrokes:cap,isGimme:false})})
    setH2HConcede(c=>({...c,me:rem}))
    if(h2hOppFinishedRef.current){
      resolveH2HHole(cap,h2hOppHoleStrokesRef.current??cap,note)
    } else {
      setHoleResult({label:'Picked up',color:'#94a3b8',diff:cap-(par??4),note})
      setH2HIsMyTurn(false)
      setH2HWaiting(true)
      startOppPoll(hi)
    }
  }

  function answerBunkerQ(idx:number){
    if(!bunkerQ) return
    const correct = idx === bunkerQ.a
    setBunkerQ(null)
    setBunkerLieResult(correct ? 'good' : 'bad')
  }

  function triggerBunkerQuestion(){
    if (top5IxRef.current) {
      const t = top5BunkerQuestion(top5IxRef.current)
      if (t) { const opts = makeBunkerOpts(t.answer); setBunkerQ({ q: t.q, opts, a: opts.indexOf(String(t.answer)) }); return }
    }
    const dbQ = Object.keys(playerData).length > 0 ? generateDBBunkerQ(playerData) : null
    const q = dbQ ?? BUNKER_QUESTIONS[Math.floor(Math.random() * BUNKER_QUESTIONS.length)]
    setBunkerQ(q)
  }

  function finishHole(finalStrokes:number){
    const newScores=[...scores]
    newScores[holeIdx]=finalStrokes
    setScores(newScores)
    setShotResult(null)
    setBunkerQ(null)
    setBunkerLieResult(null)
    resetInputs()

    const par=currentHole?.par??4
    const diff=finalStrokes-par
    const resultMap:{[k:number]:{label:string;color:string}}={
      [-3]:{label:'Albatross',color:'var(--color-success)'},
      [-2]:{label:'Eagle',color:'var(--color-success)'},
      [-1]:{label:'Birdie',color:'var(--color-success)'},
      [0]: {label:'Par',color:'var(--color-ink)'},
      [1]: {label:'Bogey',color:'var(--color-warning)'},
      [2]: {label:'Double Bogey',color:'var(--color-error)'},
      [3]: {label:'Triple Bogey',color:'var(--color-error)'},
    }
    const res=resultMap[diff]??(diff<0?{label:'Albatross',color:'var(--color-success)'}:{label:`+${diff}`,color:'var(--color-error)'})
    setHoleResult({...res,diff})

    if(h2hStep==='playing'){
      setRemaining(0)
      h2hMyRemainingRef.current=0
      h2hMyHoleStrokes.current=finalStrokes
      h2hIFinishedRef.current=true
      if(h2hGameModeRef.current==='team-scramble'||h2hGameModeRef.current==='team-alt'){
        // Cooperative team mode: no match play, advance when done
        setTimeout(()=>{
          setHoleResult(null)
          if(holeIdx+1>=holes.length){stopH2HPoll();setPhase('h2h-done');return}
          advanceH2HHole()
        },3000)
        return
      }
      if(h2hGameModeRef.current==='h2h-scramble'||h2hGameModeRef.current==='h2h-alt'){
        // 2v2: wait for opp team to finish, then compare
        if(h2hOppTeamFinishedRef.current){
          resolveH2HHole(finalStrokes,h2hOppTeamHoleStrokesRef.current??finalStrokes)
        } else {
          setH2HWaiting(true)
          startOppTeamHolePoll(holeIdx)
        }
        return
      }
      if(h2hOppFinishedRef.current){
        resolveH2HHole(finalStrokes,h2hOppHoleStrokesRef.current??finalStrokes)
      }else{
        setH2HWaiting(true)
        startOppPoll(holeIdx)
      }
      return
    }

    if(tournamentMode){
      setShowTournamentLeaderboard(true)
      return
    }

    setTimeout(()=>{
      setHoleResult(null)
      if(holeIdx+1>=holes.length){
        if(dailyRoundMode){
          const totalStrokes = newScores.reduce((s:number,n)=>s+(n??0), 0)
          const totalPar = holes.reduce((s,h)=>s+h.par, 0)
          const scoreToPar = totalStrokes - totalPar
          const res = { totalStrokes, scoreToPar }
          setDailyRoundResult(res)
          const today = new Date().toISOString().slice(0,10)
          localStorage.setItem(`golf_daily_round_${today}`, JSON.stringify(res))
          fetch('/api/golf-daily-round',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({date:dailyRoundDate,playerName:dailyRoundPlayerName,deviceId:getDeviceId(),totalStrokes,scoreToPar})
          }).then(r=>r.json()).then(d=>{ if(d.leaderboard) setDailyRoundLeaderboard(d.leaderboard) }).catch(()=>{})
          setDailyRoundMode(false)
          setPhase('daily-round-done')
        } else {
          setPhase('done')
        }
      }else{
        const nextIdx=holeIdx+1
        setHoleIdx(nextIdx)
        const dist=holes[nextIdx].distance
        setRemaining(dist)
        setPastPin(false)
        setStrokes(0)
        setQuestion(nextPickedCategory(dist, holes[nextIdx].isIsland ? holes[nextIdx].distance - 20 : undefined))
      }
    },3000)
  }

  function advanceTournamentHole(){
    setShowTournamentLeaderboard(false)
    setHoleResult(null)
    setShotResult(null)
    setBunkerQ(null)
    if(holeIdx+1>=holes.length){
      setPhase('done')
      return
    }
    const nextIdx=holeIdx+1
    setHoleIdx(nextIdx)
    const dist=holes[nextIdx].distance
    setRemaining(dist)
    setPastPin(false)
    setStrokes(0)
    setQuestion(nextPickedCategory(dist, holes[nextIdx].isIsland ? holes[nextIdx].distance - 20 : undefined))
    resetInputs()
  }

  // ── H2H functions ───────────────────────────────────────────────────────────

  function stopH2HPoll(){
    if(h2hPollRef.current){clearInterval(h2hPollRef.current);h2hPollRef.current=null}
  }

  // Start the one H2H poll. Like startLobbyPoll: skip a tick while a fetch is in flight, and the tick
  // gets isCurrent() to check after each await, so a reply that lands after this poll was stopped or
  // replaced (next hole, turn change) can't write into the new hole or stop the new poll.
  function runH2HPoll(tick:(isCurrent:()=>boolean)=>Promise<void>,ms=1500){
    stopH2HPoll()
    let inFlight=false
    const poll:ReturnType<typeof setInterval>=setInterval(async()=>{
      if(inFlight) return
      inFlight=true
      try{await tick(()=>h2hPollRef.current===poll)}finally{inFlight=false}
    },ms)
    h2hPollRef.current=poll
  }

  function mergeOppShot(s:any){
    if(!s?.player_names) return
    const shotNum=s.shot_idx+1
    const q=s.question_label||'—'
    setH2HOppShots(prev=>{
      const e={shot:shotNum,question:q,picks:s.player_names}
      const i=prev.findIndex(x=>x.shot===shotNum)
      return i>=0?[...prev.slice(0,i),e,...prev.slice(i+1)]:[...prev,e].sort((a,b)=>a.shot-b.shot)
    })
  }

  function startSimultaneousPoll(hi:number, shotIdx:number){
    runH2HPoll(async(isCurrent)=>{
      const d=await fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}&holeIdx=${hi}`).then(r=>r.json()).catch(()=>null)
      if(!isCurrent()||!d) return
      const shots:any[]=d.shots||[]

      if(h2hGameModeRef.current==='h2h-scramble'){
        const atIdx=shots.filter((s:any)=>s.shot_idx===shotIdx)
        const teammateShot=atIdx.find((s:any)=>s.player_id===h2hPartnerId.current)
        const oppShots=h2hOppTeamIds.current.map(id=>atIdx.find((s:any)=>s.player_id===id)??null)
        // Tee shot: all 4 must submit; subsequent shots: active team only (opp team waits via startOppTeamPoll)
        const ready = shotIdx===0 ? (atIdx.length>=4 && !!teammateShot) : !!teammateShot
        if(ready){
          stopH2HPoll()
          h2hOppTeamShotsRef.current=oppShots as [any,any]
          setH2HOppShotReady(teammateShot)
        }
        return
      }
      if(h2hGameModeRef.current==='h2h-alt'&&shotIdx===0){
        // Wait for opp team captain's tee shot
        const oppCaptainId=h2hOppTeamIds.current[0]
        const oppCaptainShot=shots.find((s:any)=>s.player_id===oppCaptainId&&s.shot_idx===0)
        if(oppCaptainShot){stopH2HPoll();h2hOppTeamShotsRef.current=[oppCaptainShot,null];setH2HOppShotReady(oppCaptainShot)}
        return
      }

      // 1v1 / team-scramble
      shots.filter((s:any)=>s.player_id===h2hOppId.current&&s.player_names).forEach(mergeOppShot)
      const oppShot=shots.find((s:any)=>s.player_id===h2hOppId.current&&s.shot_idx===shotIdx)
      if(oppShot){stopH2HPoll();if(oppShot.question_label) setH2HOppLastQuestion(oppShot.question_label);setH2HOppShotReady(oppShot)}
    },1500)
  }

  // Waiting team polls for active opp team's shot(s) (2v2)
  function startOppTeamPoll(hi:number){
    const lastSeen=h2hOppShotIdxRef.current
    runH2HPoll(async(isCurrent)=>{
      const d=await fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}&holeIdx=${hi}`).then(r=>r.json()).catch(()=>null)
      if(!isCurrent()||!d) return
      const shots:any[]=d.shots||[]
      if(h2hGameModeRef.current==='h2h-scramble'){
        const nextIdx=lastSeen+1
        const oppShots=h2hOppTeamIds.current.map(id=>shots.find((s:any)=>s.player_id===id&&s.shot_idx===nextIdx)??null)
        if(oppShots[0]&&oppShots[1]){
          stopH2HPoll()
          h2hOppShotIdxRef.current=nextIdx
          h2hOppTeamShotsRef.current=oppShots as [any,any]
          const r1=oppShots[0].holed_out?0:oppShots[0].remaining_after
          const r2=oppShots[1].holed_out?0:oppShots[1].remaining_after
          const bestRem=Math.min(r1,r2)
          const bestShot=r1<=r2?oppShots[0]:oppShots[1]
          setH2HOppTeamTurnShot({...bestShot,remaining_after:bestRem})
        }
      } else {
        // h2h-alt: poll for opp team's current active player
        const oppActiveId=h2hOppTeamAltTurnRef.current?h2hOppTeamIds.current[0]:h2hOppTeamIds.current[1]
        const newShot=shots.find((s:any)=>s.player_id===oppActiveId&&s.shot_idx>lastSeen)
        if(newShot){stopH2HPoll();h2hOppShotIdxRef.current=newShot.shot_idx;setH2HOppTeamTurnShot(newShot)}
      }
    },1500)
  }

  // Active team's inactive player polls for their partner's shot (2v2)
  function startPartnerPoll(hi:number){
    const lastSeen=h2hOppShotIdxRef.current
    runH2HPoll(async(isCurrent)=>{
      const d=await fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}&holeIdx=${hi}`).then(r=>r.json()).catch(()=>null)
      if(!isCurrent()||!d) return
      const shots:any[]=d.shots||[]
      const newShot=shots.find((s:any)=>s.player_id===h2hPartnerId.current&&s.shot_idx>lastSeen)
      if(newShot){stopH2HPoll();h2hOppShotIdxRef.current=newShot.shot_idx;setH2HOppTurnShot(newShot)}
    },1500)
  }

  // Waiting team polls for opp team's hole completion (2v2)
  function startOppTeamHolePoll(hi:number){
    runH2HPoll(async(isCurrent)=>{
      const d=await fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}&holeIdx=${hi}`).then(r=>r.json()).catch(()=>null)
      if(!isCurrent()||!d) return
      const shots:any[]=d.shots||[]
      const oppFinished=shots.find((s:any)=>s.holed_out&&(s.player_id===h2hOppTeamIds.current[0]||s.player_id===h2hOppTeamIds.current[1]))
      if(oppFinished){
        stopH2HPoll()
        h2hOppTeamFinishedRef.current=true
        h2hOppTeamHoleStrokesRef.current=oppFinished.hole_strokes
        setH2HWaiting(false)
        resolveH2HHole(h2hMyHoleStrokes.current,oppFinished.hole_strokes??h2hMyHoleStrokes.current)
      }
    },1500)
  }

  function startOppPoll(hi:number){
    const lastSeen=h2hOppShotIdxRef.current
    runH2HPoll(async(isCurrent)=>{
      const [d,roomD]=await Promise.all([
        fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}&holeIdx=${hi}`).then(r=>r.json()).catch(()=>null),
        fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}`).then(r=>r.json()).catch(()=>null),
      ])
      if(!isCurrent()) return
      // Update opp's current question from room config even before they submit
      const previewQ=roomD?.room?.config?.[`currentQ_${h2hOppId.current}`]
      if(previewQ) setH2HOppLastQuestion(previewQ)
      // Only accept the opponent's question for the shot they're about to play on this hole
      // (the room can still hold their previous one for a few seconds)
      const previewObj=roomD?.room?.config?.[`currentQObj_${h2hOppId.current}`] as (Category&{_hole?:number;_shot?:number})|undefined
      if(previewObj?.label&&previewObj._hole===hi&&(previewObj._shot??-1)>h2hOppShotIdxRef.current)
        setH2HOppQ(prev=>prev?.label===previewObj.label&&prev?._shot===previewObj._shot?prev:previewObj)
      if(!d) return
      const shots:any[]=d.shots||[]
      // Backfill picks for ALL opp shots (catches race-condition misses and simultaneous-shot gaps)
      shots.filter((s:any)=>s.player_id===h2hOppId.current&&s.player_names).forEach(mergeOppShot)
      const newer=shots
        .filter((s:any)=>s.player_id===h2hOppId.current&&s.shot_idx>lastSeen)
        .sort((a:any,b:any)=>b.shot_idx-a.shot_idx)
      if(newer.length>0){stopH2HPoll();if(newer[0].question_label) setH2HOppLastQuestion(newer[0].question_label);setH2HOppTurnShot(newer[0])}
    },1500)
  }

  function determineTurn(myRem:number,oppRem:number,hi:number){
    if(h2hOppFinishedRef.current){setH2HIsMyTurn(true);return}
    if(myRem>oppRem) setH2HIsMyTurn(true)
    else if(myRem<oppRem){setH2HIsMyTurn(false);setH2HWaiting(true);startOppPoll(hi)}
    else{
      // Tied: host always goes first — same decision on both devices, no random divergence
      const myTurn=h2hIsHost.current
      setH2HIsMyTurn(myTurn)
      if(!myTurn){setH2HWaiting(true);startOppPoll(hi)}
    }
  }

  function startLobbyPoll(){
    stopH2HPoll()
    // On a slow network a fetch can resolve after this poll was stopped (guest found, game started).
    // Skip ticks while one is in flight, and drop any response once this interval is no longer the
    // current poll, so a stale lobby response can't send the host back to the lobby or kill the match poll.
    let inFlight=false
    const poll:ReturnType<typeof setInterval>=setInterval(async()=>{
      if(inFlight) return
      inFlight=true
      const d=await fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}`).then(r=>r.json()).catch(()=>null)
      inFlight=false
      if(h2hPollRef.current!==poll) return
      if(!d?.room) return
      const room=d.room
      const gm=room.config?.gameMode as string|undefined
      const is2v2=gm==='h2h-scramble'||gm==='h2h-alt'

      if(is2v2){
        // Update pending + assigned slots state for host
        if(h2hIsHost.current){
          setH2HPendingPlayers(room.pending_players??[])
          setH2HSlots({host_partner:room.host_partner_name,guest:room.guest_name,guest_partner:room.guest_partner_name})
        } else {
          // Guest: update my slot assignment
          const myId=h2hPlayerId.current
          if(room.host_partner_id===myId) h2hMySlotRef.current='host_partner'
          else if(room.guest_id===myId) h2hMySlotRef.current='guest'
          else if(room.guest_partner_id===myId) h2hMySlotRef.current='guest_partner'
        }
        // Store player assignments for startH2HGame
        if(room.host_partner_id&&room.guest_id&&room.guest_partner_id){
          h2hRoomPlayersRef.current={hostId:room.host_id,hostPartnerId:room.host_partner_id,guestId:room.guest_id,guestPartnerId:room.guest_partner_id}
        }
        // All 4 assigned and status=playing → start game
        if(room.status==='playing'&&room.host_id&&room.host_partner_id&&room.guest_id&&room.guest_partner_id){
          stopH2HPoll()
          startH2HGame()
        }
        return
      }

      // 1v1
      if(h2hIsHost.current&&room.guest_id&&room.guest_name){
        stopH2HPoll()
        setH2HOppName(room.guest_name)
        h2hOppId.current=room.guest_id
        setH2HStep('lobby')
      }else if(!h2hIsHost.current&&room.status==='playing'){
        stopH2HPoll()
        startH2HGame()
      }
    },2000)
    h2hPollRef.current=poll
  }

  function concedeNote(oppFinal:number){
    return `${h2hOppName||'Your opponent'} holed in ${oppFinal}, you can't beat that now`
  }

  function resolveH2HHole(myStrokes:number,oppStrokes:number,note?:string){
    // A hole can be reached from several paths (poll, opp-shot effect, my last shot); score it once.
    if(h2hResolvedHoleRef.current===holeIdx) return
    h2hResolvedHoleRef.current=holeIdx
    let delta=0,label='Halved',color='var(--color-ink)'
    if(myStrokes<oppStrokes){delta=1;label='Hole Won';color='var(--color-success)'}
    else if(myStrokes>oppStrokes){delta=-1;label='Hole Lost';color='var(--color-error)'}
    setMatchScore(prev=>prev+delta)
    setH2HHoleResults(prev=>[...prev, delta===1?'W':delta===-1?'L':'H'])
    setH2HHoleStrokes(prev=>{const n=[...prev];n[holeIdx]={me:myStrokes,opp:oppStrokes};return n})
    setHoleResult({label,color,diff:0,note})
    setH2HFinishHoleReady(true)
  }

  function advanceH2HHole(){
    stopH2HPoll()
    setH2HFinishHoleReady(false)
    setHoleResult(null)
    setShotResult(null)
    setBunkerQ(null)
    setBunkerLieResult(null)
    setH2HOppHoledOut(false)
    setH2HConcede(null)
    setH2HOppRemaining(null)
    setH2HOppPastPin(false)
    setH2HOppShotCount(0)
    setH2HOppShots([])
    setShowOppGuesses(false)
    setH2HOppLastQuestion(null)
    h2hOppHoleStrokesRef.current=null
    h2hOppRemainingRef.current=null
    h2hOppShotIdxRef.current=-1
    h2hIFinishedRef.current=false
    h2hOppFinishedRef.current=false
    h2hMyHoleStrokes.current=0
    h2hCapNoteRef.current=null
    h2hTeamBestRef.current=null
    // 2v2 resets
    const gm=h2hGameModeRef.current
    const is2v2=gm==='h2h-scramble'||gm==='h2h-alt'
    if(is2v2){
      h2hOppTeamFinishedRef.current=false
      h2hOppTeamHoleStrokesRef.current=null
      h2hActiveTeamRef.current='A'
      h2hOppTeamAltTurnRef.current=true
      h2hAltHostTurnRef.current=true
    }
    const nextIsMyTurn = is2v2 ? true : gm==='team-alt' ? (h2hAltHostTurnRef.current===h2hIsHost.current) : true
    setH2HIsMyTurn(nextIsMyTurn)
    if(gm==='team-alt'&&!nextIsMyTurn){setH2HWaiting(true)}
    if(holeIdx+1>=holes.length){
      stopH2HPoll()
      setPhase('h2h-done')
      return
    }
    const nextIdx=holeIdx+1
    setHoleIdx(nextIdx)
    const dist=holes[nextIdx].distance
    setRemaining(dist)
    h2hMyRemainingRef.current=dist
    setPastPin(false)
    setStrokes(0)
    const teeCat=h2hRoomData.current.teeCategories[nextIdx]
    if(teeCat){
      usedLabels.current.add(teeCat.label)
      const tf=teeCat.natFilter||teeCat.clubFilter||teeCat.continentFilter||(teeCat.letterFilter?`letter:${teeCat.letterFilter}`:undefined)
      if(teeCat.natFilter){const cont=CONTINENT_MAP[teeCat.natFilter];const extras=cont?[teeCat.natFilter,cont]:[teeCat.natFilter];recentFilters.current=[...recentFilters.current.slice(-(10-extras.length)),...extras]}
      else if(tf) recentFilters.current=[...recentFilters.current.slice(-9),tf]
      recentStats.current=[...recentStats.current.slice(-3),teeCat.key]
      setQuestion(teeCat)
    }else{
      setQuestion(nextPickedCategory(dist, holes[nextIdx]?.isIsland ? holes[nextIdx].distance - 20 : undefined))
    }
    resetInputs()
    if(gm==='team-alt'&&!nextIsMyTurn) startOppPoll(nextIdx)
  }

  // Tee-shot questions for every hole of an H2H room, picked up front so both players get the same ones
  function buildTeeCats(hs:Hole[]):Category[]{
    const tmpUsed=new Set<string>()
    const tmpRecentF:string[]=[]
    const tmpRecentS:StatKey[]=[]
    const ix=top5IxRef.current
    if(ix) return hs.map(hole=>{
      const club=getClub(hole.distance)
      const { comp: _c, club_euro: _e, ...probs } = typeProbs(club)
      const cat=top5Category(pickTop5Category(ix,{dist:hole.distance,club,used:tmpUsed,recentFilters:tmpRecentF,recentStats:tmpRecentS,probs,namer:TOP5_NAMER}))
      tmpUsed.add(cat.label)
      tmpRecentS.push(cat.key)
      const f=cat.natFilter??cat.clubFilter??cat.continentFilter??(cat.letterFilter?`letter:${cat.letterFilter}`:undefined)
      if(f) tmpRecentF.push(f)
      return cat
    })
    const ccPairs=top3CacheRef.current?metaContClubPairs.current:[]
    return hs.map(hole=>{
      const cl=getClub(hole.distance)
      const cat=pickCategory(hole.distance,cl,tmpUsed,tmpRecentF,tmpRecentS,metaNations.current,metaClubs.current,metaContinents.current,ccPairs,top3CacheRef.current,undefined,metaLetters.current,false,metaEuroClClubs.current,metaEuroClubComp.current,metaEuroTop5Comps.current)
      tmpUsed.add(cat.label)
      tmpRecentS.push(cat.key)
      if (cat.natFilter) {
        const cont = CONTINENT_MAP[cat.natFilter]
        tmpRecentF.push(cat.natFilter)
        if (cont) tmpRecentF.push(cont)
      } else if (cat.clubFilter && cat.clubScope) {
        tmpRecentF.push(`${cat.clubFilter}:${cat.clubScope}`)
      } else if (cat.clubFilter && !cat.continentFilter) {
        tmpRecentF.push(cat.clubFilter)
      } else if (cat.competitionFilter) {
        tmpRecentF.push(`comp:${cat.competitionFilter}`)
      } else if (cat.continentFilter) {
        tmpRecentF.push(cat.continentFilter)
      } else if (cat.letterFilter) {
        tmpRecentF.push(`letter:${cat.letterFilter}`)
      }
      return cat
    })
  }

  async function createH2HRoom(){
    if(!metaReady) return
    const pid=h2hPlayerId.current||(()=>{
      const stored=localStorage.getItem('golf_h2h_pid')
      if(stored) return stored
      const id=Math.random().toString(36).slice(2,12)
      localStorage.setItem('golf_h2h_pid',id)
      return id
    })()
    h2hPlayerId.current=pid
    h2hIsHost.current=true
    setH2HError('')
    const hs=courseMode==='real'?buildCourse(tee,numHoles,startHole,selectedCourse):generateHoles(numHoles)
    // The room plays the dataset picked here; the guest takes it from the room config
    const leagues=dataMode==='top5'?top5Leagues:null
    h2hLeaguesRef.current=leagues
    setGameLeagues(leagues)
    // Pre-generate tee categories for all holes (same for both players)
    const teeCats=buildTeeCats(hs)
    const res=await fetch('/api/golf-room',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'create',hostId:pid,hostName:h2hPlayerName||'Host',config:{courseMode,numHoles,tee,selectedCourse,gameMode:multiMode,...(leagues?{dataMode:'top5',leagues}:{})},holes:hs,teeCategories:teeCats}),
    }).then(r=>r.json())
    if(res.error){setH2HError(res.error);return}
    setSavedUsername(h2hPlayerName)
    setH2HRoomId(res.roomId)
    h2hRoomIdRef.current=res.roomId
    h2hGameModeRef.current=multiMode
    setH2HRoomCfg({gameMode:multiMode,courseMode,selectedCourse,numHoles:hs.length,leagues})
    h2hRoomData.current={holes:hs,teeCategories:teeCats}
    setH2HStep('waiting-host')
    startLobbyPoll()
  }

  async function joinH2HRoom(){
    const code=(h2hJoinInput||'').toUpperCase().trim()
    if(code.length!==6){setH2HError('Room codes are 6 characters');return}
    const pid=h2hPlayerId.current||(()=>{
      const stored=localStorage.getItem('golf_h2h_pid')
      if(stored) return stored
      const id=Math.random().toString(36).slice(2,12)
      localStorage.setItem('golf_h2h_pid',id)
      return id
    })()
    h2hPlayerId.current=pid
    h2hIsHost.current=false
    setH2HError('')
    const res=await fetch('/api/golf-room',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'join',roomId:code,guestId:pid,guestName:h2hPlayerName||'Guest'}),
    }).then(r=>r.json())
    if(res.error){setH2HError(res.error);return}
    if(res.resume){
      if((res.room?.config?.gameMode??'h2h-1v1')!=='h2h-1v1'){setH2HError('Game already started');return}
      if(res.room?.config?.dataMode==='top5'){
        try{ await ensureTop5Data() }
        catch{ setH2HError("Couldn't load the Top 5 Leagues stats. Try again."); return }
      }
      resumeH2HMatch(res.room,res.role==='host',res.shots||[],null)
      return
    }
    const room=res.room
    const cfg=room.config
    // A Top 5 Leagues room: this device needs that data before the match starts
    const leagues:number[]|null=cfg?.dataMode==='top5'&&Array.isArray(cfg.leagues)?cfg.leagues:null
    h2hLeaguesRef.current=leagues
    if(leagues){
      try{ await ensureTop5Data() }
      catch{ setH2HError("Couldn't load the Top 5 Leagues stats. Try again."); return }
      setGameLeagues(leagues)
    }
    setSavedUsername(h2hPlayerName)
    const gm=cfg?.gameMode
    const is2v2=gm==='h2h-scramble'||gm==='h2h-alt'
    if(cfg){
      if(cfg.courseMode) setCourseMode(cfg.courseMode)
      if(cfg.selectedCourse) setSelectedCourse(cfg.selectedCourse)
      if(cfg.tee) setTee(cfg.tee)
      if(gm) { h2hGameModeRef.current=gm; setMultiMode(gm) }
    }
    setH2HRoomCfg({gameMode:gm??'h2h-1v1',courseMode:cfg?.courseMode,selectedCourse:cfg?.selectedCourse,numHoles:room.holes?.length??cfg?.numHoles,hostName:room.host_name,leagues})
    h2hRoomData.current={holes:room.holes,teeCategories:room.tee_categories}
    setH2HRoomId(code)
    h2hRoomIdRef.current=code
    if(is2v2){
      // 2v2: myId may differ from original pid if host collision
      h2hPlayerId.current=room.myId??pid
      h2hMySlotRef.current=room.mySlot??null  // null = still in pending, waiting for assignment
      setH2HOppName(room.host_name)
      h2hOppId.current=room.host_id
      setH2HStep('waiting-guest')
      startLobbyPoll()
    } else {
      // 1v1
      h2hPlayerId.current=room.guest_id
      setH2HOppName(room.host_name)
      h2hOppId.current=room.host_id
      setH2HStep('lobby')
      startLobbyPoll()
    }
  }

  async function assignPlayer(playerId:string, slot:'host_partner'|'guest'|'guest_partner'){
    const player=h2hPendingPlayers.find(p=>p.id===playerId)
    if(!player) return
    await fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'assign',roomId:h2hRoomIdRef.current,hostId:h2hPlayerId.current,playerId,slot}),
    }).then(r=>r.json())
    // Optimistic update
    setH2HPendingPlayers(prev=>prev.filter(p=>p.id!==playerId))
    setH2HSlots(prev=>({...prev,[slot]:player.name}))
  }

  function startH2HGame(){
    // New match (first start or rematch): nothing from the previous match may still run or count.
    stopH2HPoll()
    if(rematchPollRef.current){clearInterval(rematchPollRef.current);rematchPollRef.current=null}
    const rd=h2hRoomData.current
    const hs=rd.holes
    setGameLeagues(h2hLeaguesRef.current)
    usedLabels.current=new Set()
    recentFilters.current=[]
    recentStats.current=[]
    setHoles(hs)
    setScores(new Array(hs.length).fill(null))
    setHoleIdx(0)
    setRemaining(hs[0].distance)
    setStrokes(0)
    setShotResult(null)
    setPastPin(false)
    h2hMyHoleStrokes.current=0
    h2hOppHoleStrokesRef.current=null
    h2hOppRemainingRef.current=null
    h2hOppPastPinRef.current=false
    h2hOppShotIdxRef.current=-1
    h2hIFinishedRef.current=false
    h2hOppFinishedRef.current=false
    h2hResolvedHoleRef.current=-1
    h2hPendingShot.current=null
    h2hTeamBestRef.current=null
    h2hMyRemainingRef.current=hs[0].distance
    h2hAltHostTurnRef.current=true
    setHoleResult(null)
    setH2HFinishHoleReady(false)
    setBunkerQ(null)
    setBunkerLieResult(null)
    setH2HWaiting(false)
    setH2HOppShotReady(null)
    setH2HOppTurnShot(null)
    setH2HOppShots([])
    setShowOppGuesses(false)
    setH2HOppLastQuestion(null)
    setH2HOppQ(null)
    // 2v2 init
    const gm=h2hGameModeRef.current
    const is2v2=gm==='h2h-scramble'||gm==='h2h-alt'
    if(is2v2){
      const rp=h2hRoomPlayersRef.current
      if(rp){
        const myId=h2hPlayerId.current
        const slot=myId===rp.hostId?'host':myId===rp.hostPartnerId?'host_partner':myId===rp.guestId?'guest':'guest_partner'
        h2hMySlotRef.current=slot as any
        const isHostTeam=slot==='host'||slot==='host_partner'
        h2hIsTeamFirstPlayerRef.current=slot==='host'||slot==='guest'
        h2hPartnerId.current=isHostTeam
          ?(slot==='host'?rp.hostPartnerId:rp.hostId)
          :(slot==='guest'?rp.guestPartnerId:rp.guestId)
        h2hOppTeamIds.current=isHostTeam?[rp.guestId,rp.guestPartnerId]:[rp.hostId,rp.hostPartnerId]
        h2hActiveTeamRef.current='A' // both tied at start, A=host team goes first on tee
        h2hOppTeamAltTurnRef.current=true
        h2hOppTeamFinishedRef.current=false
        h2hOppTeamHoleStrokesRef.current=null
      }
    }
    const isMyTurnFirst = is2v2 ? true : gm==='team-alt' ? h2hIsHost.current : true
    setH2HIsMyTurn(isMyTurnFirst)
    if(gm==='team-alt'&&!isMyTurnFirst){setH2HWaiting(true);startOppPoll(0)}
    setH2HOppShotCount(0)
    setH2HOppRemaining(null)
    setH2HOppPastPin(false)
    setH2HOppHoledOut(false)
    setH2HConcede(null)
    setMatchScore(0)
    setH2HHoleResults([])
    setH2HHoleStrokes([])
    const firstTeeCat=rd.teeCategories[0]
    usedLabels.current.add(firstTeeCat.label)
    const firstTeeF=firstTeeCat.natFilter||firstTeeCat.clubFilter||firstTeeCat.continentFilter||(firstTeeCat.letterFilter?`letter:${firstTeeCat.letterFilter}`:undefined)
    if(firstTeeF){
      if(firstTeeCat.natFilter){const cont=CONTINENT_MAP[firstTeeCat.natFilter];recentFilters.current=cont?[firstTeeCat.natFilter,cont]:[firstTeeCat.natFilter]}
      else recentFilters.current=[firstTeeF]
    }
    recentStats.current=[firstTeeCat.key]
    setQuestion(firstTeeCat)
    resetInputs()
    if(h2hIsHost.current){
      fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'start',roomId:h2hRoomIdRef.current})})
    }
    setH2HStep('playing')
    setPhase('playing')
  }

  // Rebuild a 1v1 match from the room and its shots after this page reloaded.
  // `snap` is this device's last saved place (exact strokes incl. penalties), when it has one.
  function resumeH2HMatch(room:H2HRoomRow,isHost:boolean,shots:H2HShotRow[],snap:H2HActive|null){
    stopH2HPoll()
    const cfg=room.config||{}
    if(cfg.courseMode) setCourseMode(cfg.courseMode)
    if(cfg.selectedCourse) setSelectedCourse(cfg.selectedCourse)
    if(cfg.tee) setTee(cfg.tee)
    if(cfg.numHoles) setNumHoles(cfg.numHoles)
    // Callers load the Top 5 data first for a Top 5 Leagues room
    h2hLeaguesRef.current=cfg.dataMode==='top5'&&Array.isArray(cfg.leagues)?cfg.leagues:null
    setGameLeagues(h2hLeaguesRef.current)
    h2hGameModeRef.current='h2h-1v1'; setMultiMode('h2h-1v1')
    const myId:string=isHost?room.host_id:room.guest_id
    const oppId:string=isHost?room.guest_id:room.host_id
    h2hPlayerId.current=myId
    h2hIsHost.current=isHost
    h2hOppId.current=oppId
    setH2HOppName((isHost?room.guest_name:room.host_name)||'')
    if(!h2hPlayerName) setH2HPlayerName((isHost?room.host_name:room.guest_name)||'')
    setH2HRoomId(room.id)
    h2hRoomIdRef.current=room.id
    const hs:Hole[]=[...(room.holes||[])]
    const tc:Category[]=[...(room.tee_categories||[])]
    if(cfg.sdHole&&cfg.sdCategory){hs.push(cfg.sdHole);tc.push(cfg.sdCategory)}
    h2hRoomData.current={holes:hs,teeCategories:tc}
    setHoles(hs)
    usedLabels.current=new Set(tc.map(c=>c.label))
    recentFilters.current=[]
    recentStats.current=[]

    const byIdx=(a:H2HShotRow,b:H2HShotRow)=>a.shot_idx-b.shot_idx
    const mine=(h:number)=>shots.filter(s=>s.player_id===myId&&s.hole_idx===h).sort(byIdx)
    const theirs=(h:number)=>shots.filter(s=>s.player_id===oppId&&s.hole_idx===h).sort(byIdx)

    // Holes both players finished: rebuild scores and the match
    const newScores:(number|null)[]=new Array(hs.length).fill(null)
    const results:('W'|'L'|'H')[]=[]
    const holeStrokes:{me:number;opp:number}[]=[]
    let score=0
    let hi=0
    for(;hi<hs.length;hi++){
      const myOut=mine(hi).find(s=>s.holed_out)
      const oppOut=theirs(hi).find(s=>s.holed_out)
      if(!myOut||!oppOut) break
      newScores[hi]=myOut.hole_strokes
      const r=myOut.hole_strokes<oppOut.hole_strokes?'W':myOut.hole_strokes>oppOut.hole_strokes?'L':'H'
      results.push(r)
      holeStrokes.push({me:myOut.hole_strokes,opp:oppOut.hole_strokes})
      score+=r==='W'?1:r==='L'?-1:0
    }
    setMatchScore(score)
    setH2HHoleResults(results)
    setH2HHoleStrokes(holeStrokes)
    setShotResult(null);setBunkerQ(null);setBunkerLieResult(null);setHoleResult(null)
    setH2HFinishHoleReady(false)
    setH2HOppShots([]);setShowOppGuesses(false);setH2HOppLastQuestion(null);setH2HOppQ(null)
    setH2HOppTurnShot(null);setH2HOppShotReady(null)
    h2hTeamBestRef.current=null
    h2hPendingShot.current=null
    setH2HStep('playing')
    if(hi>=hs.length){
      setScores(newScores)
      setHoleIdx(hs.length-1)
      setPhase('h2h-done')
      return
    }

    // Current hole: my ball
    const hole=hs[hi]
    const my=mine(hi), op=theirs(hi)
    const myLast=my[my.length-1]
    const snapHere=snap&&snap.holeIdx===hi?snap:null
    let rem=hole.distance, pp=false, st=0
    if(myLast){
      if(snapHere&&snapHere.strokes>myLast.shot_idx){
        rem=snapHere.remaining; pp=snapHere.pastPin; st=snapHere.strokes
      }else{
        rem=myLast.holed_out?0:myLast.remaining_after
        pp=!!myLast.past_pin
        // Out of bounds leaves the ball where it was and costs a penalty stroke
        const oob=!myLast.holed_out&&!!snapHere&&snapHere.remaining===myLast.remaining_after&&snapHere.pastPin===!!myLast.past_pin
        st=myLast.shot_idx+1+(oob?1:0)
      }
    }
    const iDone=!!myLast?.holed_out
    if(iDone) newScores[hi]=myLast.hole_strokes
    setScores(newScores)
    setHoleIdx(hi)
    setRemaining(rem)
    setPastPin(pp)
    setStrokes(st)
    h2hMyRemainingRef.current=rem
    h2hIFinishedRef.current=iDone
    h2hMyHoleStrokes.current=iDone?myLast.hole_strokes:0

    // Opponent's ball. Before my tee shot, keep theirs hidden: the tee shots reveal together.
    const opLast=myLast?op[op.length-1]:undefined
    const oppRem:number|null=opLast?(opLast.holed_out&&!isConcededShot(opLast)?0:opLast.remaining_after):null
    const oppDone=!!opLast?.holed_out
    h2hOppRemainingRef.current=oppRem
    h2hOppPastPinRef.current=!!opLast?.past_pin
    h2hOppShotIdxRef.current=opLast?opLast.shot_idx:-1
    h2hOppFinishedRef.current=oppDone
    h2hOppHoleStrokesRef.current=oppDone?opLast.hole_strokes:null
    setH2HOppRemaining(oppRem)
    setH2HOppPastPin(!!opLast?.past_pin)
    setH2HOppHoledOut(oppDone)
    const myPick=iDone&&isConcededShot(myLast)?myLast.remaining_after:undefined
    const oppPick=oppDone&&isConcededShot(opLast)?opLast.remaining_after:undefined
    setH2HConcede(myPick!=null||oppPick!=null?{me:myPick,opp:oppPick}:null)
    setH2HOppShotCount(opLast?shotsTakenAfter(opLast):0)
    if(myLast) op.forEach(mergeOppShot)

    const teeCat=tc[hi]
    if(st===0&&teeCat) setQuestion(teeCat)
    else setQuestion(nextPickedCategory(rem))
    resetInputs()
    setPhase('playing')

    // Whose turn
    setH2HWaiting(false)
    setH2HIsMyTurn(true)
    if(!myLast) return                                  // my tee shot to play
    if(!iDone&&st>=h2hStrokeCap(hole.par)-1){           // missed my last shot, then left before picking up
      pickUpAtCap(st,rem,hi,hole.par); return
    }
    if(iDone||!opLast){                                 // waiting on their tee shot, or on them to finish
      setH2HIsMyTurn(false); setH2HWaiting(true); startOppPoll(hi); return
    }
    if(oppDone){
      const oppFinal=opLast.hole_strokes
      if(st>=oppFinal){                                 // can't tie any more: concede, as in normal play
        const finishStrokes=st+1
        h2hIFinishedRef.current=true
        h2hMyHoleStrokes.current=finishStrokes
        fetch('/api/golf-room',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'shot',roomId:room.id,playerId:myId,holeIdx:hi,shotIdx:st,remainingAfter:rem,pastPin:false,holedOut:true,holeStrokes:finishStrokes,isGimme:false})})
        setH2HConcede(c=>({...c,me:rem}))
        resolveH2HHole(finishStrokes,oppFinal,concedeNote(oppFinal))
      }
      return
    }
    determineTurn(rem,oppRem??rem,hi)
  }

  // Full or started room: leave the join screen for the vs Friend setup or solo, name kept (ux-tester 008)
  function leaveDeadJoin(step:'solo'|'vs-friend'){
    const url=new URL(window.location.href)
    if(url.searchParams.has('room')){ url.searchParams.delete('room'); window.history.replaceState(null,'',url.toString()) }
    setH2HError('')
    setH2HCodeFromUrl(false)
    setH2HJoinInput('')
    setH2HRoomCfg(null)
    if(step==='vs-friend') setMultiMode('h2h-1v1')
    setSetupStep(step)
    setH2HStep('off')
    setPhase('setup')
  }

  function leaveH2HMatch(){
    stopH2HPoll()
    localStorage.removeItem(H2H_ACTIVE_KEY)
    // Drop ?room= too, or a reload would rejoin the same match
    const url=new URL(window.location.href)
    if(url.searchParams.has('room')){ url.searchParams.delete('room'); window.history.replaceState(null,'',url.toString()) }
    setH2HWaiting(false)
    setH2HStep('off')
    setPhase('setup')
  }

  // ── Sudden death ──────────────────────────────────────────────────────────

  function setupSdHole(sdHole: Hole, cat: Category) {
    const newHoles = [...h2hRoomData.current.holes, sdHole]
    const newTeeCats = [...h2hRoomData.current.teeCategories, cat]
    h2hRoomData.current = { holes: newHoles, teeCategories: newTeeCats }
    setHoles(newHoles)
    setScores(prev => [...prev, null])
    const nextIdx = newHoles.length - 1
    setHoleIdx(nextIdx)
    setRemaining(sdHole.distance)
    h2hMyRemainingRef.current = sdHole.distance
    setPastPin(false)
    setStrokes(0)
    setShotResult(null)
    setBunkerQ(null)
    setBunkerLieResult(null)
    setHoleResult(null)
    setH2HFinishHoleReady(false)
    setH2HOppHoledOut(false)
    setH2HConcede(null)
    setH2HOppRemaining(null)
    setH2HOppPastPin(false)
    setH2HIsMyTurn(true)
    setH2HOppShotCount(0)
    setH2HOppShots([])
    setShowOppGuesses(false)
    setH2HOppLastQuestion(null)
    h2hOppHoleStrokesRef.current = null
    h2hOppRemainingRef.current = null
    h2hOppShotIdxRef.current = -1
    h2hIFinishedRef.current = false
    h2hOppFinishedRef.current = false
    h2hMyHoleStrokes.current = 0
    usedLabels.current.add(cat.label)
    recentStats.current = [...recentStats.current.slice(-3), cat.key]
    if (cat.natFilter) { const cont = CONTINENT_MAP[cat.natFilter]; recentFilters.current = cont ? [cat.natFilter, cont] : [cat.natFilter] }
    else if (cat.continentFilter) recentFilters.current = [cat.continentFilter]
    else if (cat.clubFilter) recentFilters.current = [cat.clubFilter]
    else if (cat.letterFilter) recentFilters.current = [`letter:${cat.letterFilter}`]
    setQuestion(cat)
    resetInputs()
    setPhase('playing')
    setH2HSdBanner(true)
    setTimeout(() => setH2HSdBanner(false), 4000)
  }

  async function startSuddenDeath() {
    // Real courses: replay a fixed par 3 so the hole exists in the position tables
    // (a made-up hole number crashed the real-course renderer, ux-tester 012).
    let sdHole: Hole
    if (courseMode === 'real') {
      const sdNum = SUDDEN_DEATH_HOLE[selectedCourse] ?? 7
      sdHole = buildCourse(tee, 1, sdNum, selectedCourse)[0]
    } else {
      const dist = 150
      sdHole = {
        number: 99, par: 3, distance: dist,
        hazards: [{start: 25, end: dist - 20}],
        bunkers: [], path: RANDOM_PATHS[0],
        isIsland: true, dropZoneYards: Math.round(dist * 0.34),
      }
    }
    const cat = nextPickedCategory(sdHole.distance)
    await fetch('/api/golf-room', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ action: 'startSD', roomId: h2hRoomIdRef.current, sdHole, sdCategory: cat }),
    })
    setupSdHole(sdHole, cat)
  }

  async function hostPlayAgain(){
    if (!metaReady) return
    setH2HRematchWaiting(true)
    const hs = courseMode === 'real'
      ? buildCourse(tee, numHoles, startHole, selectedCourse)
      : generateHoles(numHoles)
    setGameLeagues(h2hLeaguesRef.current)
    const teeCats = buildTeeCats(hs)
    await fetch('/api/golf-room', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({action:'rematch', roomId: h2hRoomIdRef.current, holes: hs, teeCategories: teeCats}),
    })
    h2hRoomData.current = {holes: hs, teeCategories: teeCats}
    setH2HRematchWaiting(false)
    startH2HGame()
  }

  function startRematchPoll(){
    if (rematchPollRef.current) clearInterval(rematchPollRef.current)
    rematchPollRef.current = setInterval(async () => {
      const d = await fetch(`/api/golf-room?roomId=${h2hRoomIdRef.current}`).then(r=>r.json()).catch(()=>null)
      if (!d?.room) return
      const room = d.room
      // SD hole posted by host (skip one we already set up: config keeps the last SD hole)
      const sdCat = room.config?.sdCategory as Category | undefined
      if (room.config?.sdHole && sdCat && sdCat.label !== h2hSeenSdRef.current) {
        clearInterval(rematchPollRef.current!)
        rematchPollRef.current = null
        h2hSeenSdRef.current = sdCat.label
        setupSdHole(room.config.sdHole as Hole, sdCat)
        return
      }
      // Full rematch: the room stays 'playing' all match, so only start one when the
      // host has posted new tee categories (rematch action), not on the first poll.
      const labels = (cats: Category[] | undefined) => (cats ?? []).map(c => c.label).join('|')
      const roomCats = room.tee_categories as Category[] | undefined
      const isNewMatch = labels(roomCats) !== labels(h2hRoomData.current.teeCategories.slice(0, roomCats?.length ?? 0))
      if (room.status === 'playing' && isNewMatch) {
        clearInterval(rematchPollRef.current!)
        rematchPollRef.current = null
        h2hRoomData.current = { holes: room.holes, teeCategories: room.tee_categories }
        startH2HGame()
      }
    }, 2000)
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  // H2H screens (take priority over setup)
  const h2hScreenStyle:React.CSSProperties={minHeight:'calc(100dvh - 56px)',background:'#0a0f1e',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:20,fontFamily:'inherit',padding:'24px'}
  const h2hInputStyle:React.CSSProperties={background:'#1e2d4a',border:'1px solid #2d3f5e',borderRadius:10,padding:'12px 16px',color:'white',fontSize:16,fontWeight:600,width:'100%',maxWidth:300,fontFamily:'inherit'}
  const h2hBtnStyle:React.CSSProperties={background:'#dc2626',color:'white',border:'none',borderRadius:10,padding:'13px 36px',fontSize:14,fontWeight:900,cursor:'pointer',fontFamily:'inherit'}
  const h2hSecBtnStyle:React.CSSProperties={...h2hBtnStyle,background:'#1e2d4a'}

  // Mode, course and hole count line for the join and lobby screens (ux-tester 011)
  const h2hModeLabel:Record<MultiMode,string>={'h2h-1v1':'1v1','team-scramble':'Team Scramble','team-alt':'Team Alt Shot','h2h-scramble':'2v2 Scramble','h2h-alt':'2v2 Alt Shot'}
  const h2hCfgLine=h2hRoomCfg?[
    h2hRoomCfg.gameMode?h2hModeLabel[h2hRoomCfg.gameMode]:null,
    h2hRoomCfg.courseMode==='random'?'Random course':(REAL_COURSES.find(c=>c.id===h2hRoomCfg.selectedCourse)?.name??null),
    h2hRoomCfg.numHoles?plural(h2hRoomCfg.numHoles,'hole'):null,
    h2hRoomCfg.leagues?leaguesText(h2hRoomCfg.leagues):null,
  ].filter(Boolean).join(' · '):''
  const h2hCfgEl=h2hCfgLine?<div data-testid="h2h-room-config" style={{fontSize:14,fontWeight:800,color:'#22c55e',marginTop:6}}>{h2hCfgLine}</div>:null
  // Team Scramble / Team Alt Shot: the other player is on your team
  const h2hCoop=(h2hRoomCfg?.gameMode??multiMode)==='team-scramble'||(h2hRoomCfg?.gameMode??multiMode)==='team-alt'
  const oppWord=h2hCoop?'Partner':'Opponent'

  // Rules overlay, shared by the game screen and the H2H lobby screens
  // ── Browser back ─────────────────────────────────────────────────────────
  // Every view shares one URL, so swipe-back used to leave Football Golf. Any view off the
  // lobby home now pushes one history entry; back (or the header link) returns to the lobby.
  const atLobby = phase==='setup'&&h2hStep==='off'&&setupStep==='home'&&!h2hResuming
  const histPushed = useRef(false)
  const lobbyUrl = useRef<string|null>(null)
  const goLobbyRef = useRef<()=>void>(()=>{})
  goLobbyRef.current = ()=>{
    const live = phase==='playing' || phase==='putt' || phase==='chip' || h2hStep==='playing' || h2hStep==='lobby' || h2hStep==='waiting-host' || h2hStep==='waiting-guest'
    if(live && !window.confirm('Leave this game and go back to the golf lobby?')){
      window.history.pushState(null,'',window.location.href); histPushed.current=true; return
    }
    if(rematchPollRef.current){clearInterval(rematchPollRef.current);rematchPollRef.current=null}
    if(phase==='daily-done'){setDailyResult(null);setDailyLeaderboard([])}
    if(phase==='daily-round-done'){setDailyRoundResult(null);setDailyRoundLeaderboard([])}
    if(phase==='drive-done'){setDriveResult(null);setDriveLeaderboard([])}
    if(phase==='putt-done'||phase==='putt'){setPuttResult(null);setPuttLeaderboard([]);setPuttGame(null)}
    if(phase==='chip-done'||phase==='chip'){setChipResult(null);setChipLeaderboard([]);setChipGame(null)}
    if(driveMode) setDriveMode(false)
    if(h2hResuming) cancelH2HResume()
    else if(h2hStep!=='off'||phase==='h2h-done') leaveH2HMatch()
    else setPhase('setup')
    setSetupStep('home')
  }
  useEffect(()=>{
    if(!atLobby&&!histPushed.current){
      window.history.pushState(null,'',window.location.href); histPushed.current=true
    } else if(atLobby&&histPushed.current){
      // Back to the lobby by a button: drop our entry so the next back leaves the page as expected
      histPushed.current=false; lobbyUrl.current=window.location.href; window.history.back()
    }
  },[atLobby])
  useEffect(()=>{
    const onPop=()=>{
      if(lobbyUrl.current){
        // Our own history.back(): keep the URL the lobby had (e.g. without ?room=)
        const keep=lobbyUrl.current; lobbyUrl.current=null
        if(window.location.href!==keep) window.history.replaceState(null,'',keep)
        return
      }
      if(!histPushed.current) return
      histPushed.current=false
      const url=new URL(window.location.href)
      if(url.searchParams.has('room')){ url.searchParams.delete('room'); window.history.replaceState(null,'',url.toString()) }
      goLobbyRef.current()
    }
    window.addEventListener('popstate',onPop)
    return ()=>window.removeEventListener('popstate',onPop)
  },[])
  const navBack = atLobby ? undefined : {label:'Football Golf',onClick:()=>{ if(histPushed.current) window.history.back(); else goLobbyRef.current() }}

  const rulesOverlay = showRules && (
    <GolfRulesDialog onClose={seen=>{setShowRules(false);if(seen)localStorage.setItem('golf_rules_seen','1')}} />
  )

  if(h2hResuming){
    return(<><NavBar back={navBack} />
      <div style={h2hScreenStyle}>
        <div style={{fontSize:18,fontWeight:900,color:'white'}}>Rejoining your match…</div>
        <button onClick={cancelH2HResume} style={{...h2hSecBtnStyle,marginTop:20}}>Back to golf lobby</button>
      </div>
    </>)
  }

  if(h2hStep==='join'){
    const codeFromUrl = h2hCodeFromUrl
    const joinDeadEnd = h2hError==='Room is full'||h2hError==='Game already started'
    return(<><NavBar back={navBack} />
      <div style={h2hScreenStyle}>
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:24,fontWeight:900,color:'white'}}>{codeFromUrl?(h2hCoop&&h2hRoomCfg?.hostName?`Join ${h2hRoomCfg.hostName}'s team`:'Join game'):'Join Room'}</div>
          {codeFromUrl&&h2hCfgEl}
          <div style={{fontSize:13,color:'rgba(255,255,255,0.4)',marginTop:6,marginBottom:4}}>
            {codeFromUrl?`Joining room ${h2hJoinInput}`:'Enter your name and the room code from your friend'}
          </div>
        </div>
        <input style={h2hInputStyle} placeholder="Your name" value={h2hPlayerName} onChange={e=>setH2HPlayerName(e.target.value)} maxLength={20}/>
        {!codeFromUrl&&(
          <input style={{...h2hInputStyle,textTransform:'uppercase',letterSpacing:'0.15em',fontSize:18,fontWeight:900,textAlign:'center'}} placeholder="ROOM CODE" value={h2hJoinInput} onChange={e=>{setH2HJoinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''));setH2HError('')}} onKeyDown={e=>e.key==='Enter'&&joinH2HRoom()} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false}/>
        )}
        {h2hError&&<div style={{fontSize:12,color:'#ef4444',fontWeight:700}}>{h2hError}</div>}
        {joinDeadEnd?(
          <div data-testid="h2h-join-dead-end" style={{display:'flex',flexDirection:'column',alignItems:'center',gap:10,width:'100%',maxWidth:300}}>
            <div style={{fontSize:14,color:'rgba(255,255,255,0.7)',textAlign:'center'}}>This game is already going.</div>
            <button data-testid="h2h-start-own" style={{...h2hBtnStyle,width:'100%',padding:'13px 0'}} onClick={()=>leaveDeadJoin('vs-friend')}>Start your own head to head game →</button>
            <button data-testid="h2h-play-solo" style={{...h2hSecBtnStyle,width:'100%',padding:'13px 0'}} onClick={()=>leaveDeadJoin('solo')}>Play solo</button>
          </div>
        ):(
        <div style={{display:'flex',gap:10}}>
          <button style={h2hSecBtnStyle} onClick={()=>setH2HStep('off')}>← Back</button>
          <button style={h2hBtnStyle} onClick={joinH2HRoom}>Join →</button>
        </div>
        )}
      </div>
    </>)
  }

  if(h2hStep==='waiting-host'){
    const shareUrl=typeof window!=='undefined'?`${window.location.origin}${window.location.pathname}?room=${h2hRoomId}`:''
    const is2v2Lobby=h2hGameModeRef.current==='h2h-scramble'||h2hGameModeRef.current==='h2h-alt'
    const allSlotsAssigned=!!(h2hSlots.host_partner&&h2hSlots.guest&&h2hSlots.guest_partner)
    const slotLabels:{slot:'host_partner'|'guest'|'guest_partner';team:string;label:string}[]=[
      {slot:'host_partner',team:'A',label:'Team A P2'},
      {slot:'guest',team:'B',label:'Team B P1'},
      {slot:'guest_partner',team:'B',label:'Team B P2'},
    ]
    const handleCopy=()=>{
      navigator.clipboard?.writeText(shareUrl).then(()=>{
        setH2HLinkCopied(true)
        setTimeout(()=>setH2HLinkCopied(false),2500)
      })
    }
    const whatsappUrl=`https://wa.me/?text=${encodeURIComponent('I\'ve set up a Football Golf game — tap to join: '+shareUrl)}`
    return(<><NavBar back={navBack} />
      <div style={h2hScreenStyle}>
        <div style={{textAlign:'center',maxWidth:340,width:'100%'}}>
          <div style={{fontSize:22,fontWeight:900,color:'white',marginBottom:4}}>Game ready</div>
          {h2hCfgEl&&<div style={{marginBottom:8}}>{h2hCfgEl}</div>}
          <div style={{fontSize:13,color:'rgba(255,255,255,0.4)',marginBottom:16}}>{h2hCoop?'Send the link to your partner — they tap it to join your team':'Send the link to your friend — they tap it to join'}</div>

          {/* URL display — tappable to copy */}
          <div onClick={handleCopy}
            style={{background:'#0d1627',border:'1px solid rgba(255,255,255,0.1)',borderRadius:4,padding:'10px 14px',marginBottom:12,cursor:'pointer',textAlign:'left'}}>
            <div style={{fontSize:10,fontWeight:700,color:'rgba(255,255,255,0.3)',marginBottom:3}}>Game link</div>
            <div style={{fontSize:12,color:'rgba(255,255,255,0.6)',wordBreak:'break-all',lineHeight:1.4}}>{shareUrl}</div>
          </div>

          <button onClick={handleCopy}
            style={{width:'100%',background:h2hLinkCopied?'rgba(34,197,94,0.1)':'#22c55e',color:h2hLinkCopied?'#22c55e':'#0a0f1e',border:h2hLinkCopied?'2px solid rgba(34,197,94,0.5)':'none',borderRadius:4,padding:'14px 0',fontSize:15,fontWeight:900,cursor:'pointer',fontFamily:'inherit',marginBottom:10,boxShadow:h2hLinkCopied?'none':'4px 4px 0 rgba(34,197,94,0.2)'}}>
            {h2hLinkCopied?'Copied!':'Copy link'}
          </button>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"
            style={{display:'block',width:'100%',background:'#0d1627',color:'rgba(255,255,255,0.6)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:4,padding:'12px 0',fontSize:14,fontWeight:700,cursor:'pointer',fontFamily:'inherit',textDecoration:'none',marginBottom:16,boxSizing:'border-box'}}>
            Open WhatsApp
          </a>
          <div style={{fontSize:11,color:'rgba(255,255,255,0.2)'}}>Room code: <span style={{fontWeight:900,letterSpacing:'0.1em'}}>{h2hRoomId}</span></div>
        </div>
        {is2v2Lobby ? (
          <div style={{width:'100%',maxWidth:340,display:'flex',flexDirection:'column',gap:12}}>
            {/* Team A always includes host */}
            <div style={{background:'#111827',border:'1px solid #1e2d4a',borderRadius:10,padding:'12px 16px'}}>
              <div style={{fontSize:10,fontWeight:700,color:'#3b82f6',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:8}}>Team A</div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                <span style={{fontSize:13,fontWeight:700,color:'white'}}>{h2hPlayerName||'You'}</span>
                <span style={{fontSize:10,color:'rgba(255,255,255,0.3)'}}>Host · P1</span>
              </div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <span style={{fontSize:13,fontWeight:700,color:h2hSlots.host_partner?'white':'rgba(255,255,255,0.3)'}}>{h2hSlots.host_partner||'Empty'}</span>
                <span style={{fontSize:10,color:'rgba(255,255,255,0.3)'}}>P2</span>
              </div>
            </div>
            <div style={{background:'#111827',border:'1px solid #1e2d4a',borderRadius:10,padding:'12px 16px'}}>
              <div style={{fontSize:10,fontWeight:700,color:'#f59e0b',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:8}}>Team B</div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                <span style={{fontSize:13,fontWeight:700,color:h2hSlots.guest?'white':'rgba(255,255,255,0.3)'}}>{h2hSlots.guest||'Empty'}</span>
                <span style={{fontSize:10,color:'rgba(255,255,255,0.3)'}}>P1</span>
              </div>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <span style={{fontSize:13,fontWeight:700,color:h2hSlots.guest_partner?'white':'rgba(255,255,255,0.3)'}}>{h2hSlots.guest_partner||'Empty'}</span>
                <span style={{fontSize:10,color:'rgba(255,255,255,0.3)'}}>P2</span>
              </div>
            </div>
            {h2hPendingPlayers.length>0&&(
              <div style={{background:'#111827',border:'1px solid #1e2d4a',borderRadius:10,padding:'12px 16px'}}>
                <div style={{fontSize:10,fontWeight:700,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:8}}>Lobby ({h2hPendingPlayers.length})</div>
                {h2hPendingPlayers.map(p=>(
                  <div key={p.id} style={{marginBottom:8}}>
                    <div style={{fontSize:13,fontWeight:700,color:'white',marginBottom:4}}>{p.name}</div>
                    <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                      {slotLabels.filter(sl=>!h2hSlots[sl.slot]).map(sl=>(
                        <button key={sl.slot} onClick={()=>assignPlayer(p.id,sl.slot)}
                          style={{background:`${sl.team==='A'?'#1d3a6e':'#4c2c00'}`,border:`1px solid ${sl.team==='A'?'#3b82f6':'#f59e0b'}`,borderRadius:6,padding:'4px 8px',color:sl.team==='A'?'#3b82f6':'#f59e0b',fontSize:11,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}}>
                          {sl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {allSlotsAssigned
              ? <button style={h2hBtnStyle} onClick={startH2HGame}>Start Game →</button>
              : <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <div style={{width:8,height:8,borderRadius:'50%',background:'#f59e0b',animation:'pulse 1.5s ease-in-out infinite'}}/>
                  <div style={{fontSize:14,color:'rgba(255,255,255,0.5)'}}>Waiting for all 3 players to join…</div>
                </div>
            }
          </div>
        ) : (
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <div style={{width:8,height:8,borderRadius:'50%',background:'#f59e0b',animation:'pulse 1.5s ease-in-out infinite'}}/>
            <div style={{fontSize:14,color:'rgba(255,255,255,0.5)'}}>{h2hCoop?'Waiting for your partner to join…':'Waiting for opponent to join…'}</div>
          </div>
        )}
      </div>
    </>)
  }

  if(h2hStep==='waiting-guest'){
    const is2v2=h2hGameModeRef.current==='h2h-scramble'||h2hGameModeRef.current==='h2h-alt'
    const slotName=h2hMySlotRef.current
    const slotDisplay:Record<string,string>={host_partner:'Team A · P2',guest:'Team B · P1',guest_partner:'Team B · P2'}
    const assigned=slotName&&slotName!=='host'
    return(<><NavBar back={navBack} />
      <div style={h2hScreenStyle}>
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:24,fontWeight:900,color:'white',marginBottom:4}}>Room {h2hRoomId}</div>
          <div style={{fontSize:13,color:'rgba(255,255,255,0.4)'}}>{is2v2?'4-player match':'Connected'}</div>
          {h2hCfgEl}
        </div>
        <div style={{background:'#111827',border:'1px solid #1e2d4a',borderRadius:10,padding:'20px',textAlign:'center',maxWidth:300,width:'100%'}}>
          {assigned
            ? <>
                <div style={{fontSize:11,fontWeight:700,color:'#22c55e',textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:6}}>Assigned</div>
                <div style={{fontSize:20,fontWeight:900,color:'white'}}>{slotDisplay[slotName!]??slotName}</div>
              </>
            : <>
                <div style={{fontSize:11,fontWeight:700,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:6}}>In Lobby</div>
                <div style={{fontSize:14,color:'rgba(255,255,255,0.5)'}}>Waiting for host to assign you to a team…</div>
              </>
          }
        </div>
        <div style={{display:'flex',alignItems:'center',gap:8}}>
          <div style={{width:8,height:8,borderRadius:'50%',background:'#f59e0b',animation:'pulse 1.5s ease-in-out infinite'}}/>
          <div style={{fontSize:14,color:'rgba(255,255,255,0.5)'}}>Waiting for host to start…</div>
        </div>
      </div>
      {rulesOverlay}
    </>)
  }

  if(h2hStep==='lobby'){
    return(<><NavBar back={navBack} />
      <div style={h2hScreenStyle}>
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:24,fontWeight:900,color:'white',marginBottom:4}}>Room {h2hRoomId}</div>
          <div style={{fontSize:13,color:'rgba(255,255,255,0.4)'}}>Both players connected</div>
          {h2hCfgEl}
        </div>
        <div style={{display:'flex',gap:12}}>
          {[{name:h2hPlayerName||'You',isYou:true},{name:h2hOppName||oppWord,isYou:false}].map(({name,isYou})=>(
            <div key={name} style={{background:'#111827',border:`1px solid ${isYou?'#22c55e':'#1e2d4a'}`,borderRadius:10,padding:'14px 20px',textAlign:'center',minWidth:120}}>
              <div style={{fontSize:11,color:isYou?'#22c55e':'#6b7fa3',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:4}}>{isYou?'You':oppWord}</div>
              <div style={{fontSize:16,fontWeight:800,color:'white'}}>{name}</div>
            </div>
          ))}
        </div>
        {h2hIsHost.current
          ? <button style={h2hBtnStyle} onClick={startH2HGame}>Start Game →</button>
          : <div style={{display:'flex',alignItems:'center',gap:8}}>
              <div style={{width:8,height:8,borderRadius:'50%',background:'#f59e0b'}}/>
              <div style={{fontSize:14,color:'rgba(255,255,255,0.5)'}}>Waiting for host to start…</div>
            </div>
        }
      </div>
      {rulesOverlay}
    </>)
  }

  if(phase==='h2h-done'){
    const gm2=h2hGameModeRef.current
    const isTeamScramble = gm2 === 'team-scramble' || gm2 === 'team-alt'
    const is2v2Done = gm2 === 'h2h-scramble' || gm2 === 'h2h-alt'
    const mySlot=h2hMySlotRef.current
    const isHostTeamDone=mySlot==='host'||mySlot==='host_partner'
    const myName = is2v2Done ? (isHostTeamDone ? 'Team A' : 'Team B') : h2hPlayerName || 'You'
    const oppName = is2v2Done ? (isHostTeamDone ? 'Team B' : 'Team A') : h2hOppName || (isTeamScramble?'Partner':'Opponent')
    const iWon = is2v2Done ? (isHostTeamDone ? matchScore>0 : matchScore<0) : matchScore > 0
    const theyWon = is2v2Done ? (isHostTeamDone ? matchScore<0 : matchScore>0) : matchScore < 0
    const isHalved = matchScore === 0
    const abs = Math.abs(matchScore)
    const resultText = iWon ? `${myName} wins ${abs} up` : theyWon ? `${oppName} wins ${abs} up` : 'Match halved'
    if (!h2hIsHost.current && !rematchPollRef.current && !isTeamScramble && !is2v2Done) startRematchPoll()
    // Match result scorecard (ux-tester 013): one row per decided hole, plus totals and a share line.
    const mrRows = h2hHoleResults.map((r,i)=>({i,h:holes[i],st:h2hHoleStrokes[i],r})).filter(x=>x.h)
    const mrMyTotal = mrRows.reduce((t,x)=>t+(x.st?.me??0),0)
    const mrOppTotal = mrRows.reduce((t,x)=>t+(x.st?.opp??0),0)
    const mrCols = '34px 28px 1fr 1fr 28px'
    const mrPlayed = mrRows.length
    const mrStanding = isHalved ? `All square after ${mrPlayed}` : `${abs} ${iWon?'up':'down'} after ${mrPlayed}`
    const mrCourse = courseMode==='real' ? (REAL_COURSES.find(c=>c.id===selectedCourse)?.name ?? 'Top Bins Golf') : 'a random course'
    const mrShareHead = isHalved
      ? `Halved with ${oppName} on ${mrCourse} (${mrPlayed} holes, ${mrMyTotal}-${mrOppTotal} strokes)`
      : iWon
        ? `Beat ${oppName} ${abs} up on ${mrCourse} (${mrPlayed} holes, ${mrMyTotal}-${mrOppTotal} strokes)`
        : `Lost to ${oppName} ${abs} down on ${mrCourse} (${mrPlayed} holes, ${mrMyTotal}-${mrOppTotal} strokes)`

    if(isTeamScramble){
      const totalStrokes=scores.reduce((s:number,n)=>s+(n??0),0)
      const totalPar=holes.reduce((s:number,h)=>s+h.par,0)
      const vsPar=totalStrokes-totalPar
      const vsParStr=vsPar===0?'E':vsPar>0?`+${vsPar}`:String(vsPar)
      return (<><NavBar back={navBack} />
        <div style={{...h2hScreenStyle,gap:24}}>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:13,fontWeight:700,color:'rgba(255,255,255,0.4)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:8}}>{h2hGameModeRef.current==='team-alt'?'Alt Shot Result':'Team Scramble Result'}</div>
            <div style={{fontSize:48,fontWeight:900,color:vsPar<0?'#22c55e':vsPar>0?'#ef4444':'#94a3b8'}}>{vsParStr}</div>
            <div style={{fontSize:14,color:'rgba(255,255,255,0.45)',marginTop:4}}>{totalStrokes} strokes · {numHoles} holes</div>
          </div>
          <div style={{width:'100%',maxWidth:340,background:'#111827',border:'1px solid #1e2d4a',borderRadius:12,padding:'12px 14px'}}>
            <div style={{fontSize:10,fontWeight:800,color:'rgba(255,255,255,0.3)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:8}}>Scorecard</div>
            {holes.map((h,i)=>{
              const s=scores[i]??0;const d=s-h.par
              return(<div key={i} style={{display:'flex',alignItems:'center',gap:8,paddingBottom:5,borderBottom:i<holes.length-1?'1px solid rgba(255,255,255,0.04)':'none',marginBottom:5}}>
                <div style={{fontSize:11,fontWeight:800,color:'rgba(255,255,255,0.3)',width:18}}>H{i+1}</div>
                <div style={{fontSize:11,color:'rgba(255,255,255,0.4)',flex:1}}>Par {h.par}</div>
                <div style={{fontSize:13,fontWeight:900,color:d<0?'#22c55e':d>0?'#ef4444':'#94a3b8'}}>{s}</div>
                <div style={{fontSize:10,fontWeight:700,color:d<0?'#22c55e':d>0?'#ef4444':'#94a3b8',width:22,textAlign:'right'}}>{d===0?'E':d>0?`+${d}`:d}</div>
              </div>)
            })}
          </div>
          <button style={h2hBtnStyle} onClick={()=>{setH2HStep('off');setPhase('setup')}}>Back to Menu</button>
        </div>
      </>)
    }

    return (<><NavBar back={navBack} />
      <div style={{...h2hScreenStyle,gap:24}}>
        <div style={{textAlign:'center'}}>
          <div style={{fontSize:13,fontWeight:700,color:'rgba(255,255,255,0.4)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:8}}>Match Result</div>
          <div style={{fontSize:32,fontWeight:900,color:iWon?'#22c55e':theyWon?'#ef4444':'#94a3b8'}}>{resultText}</div>
          <div style={{fontSize:14,color:'rgba(255,255,255,0.45)',marginTop:6}}>{numHoles}-hole match play · {mrStanding}</div>
          <div data-testid="h2h-result-totals" style={{fontSize:13,fontWeight:700,color:'rgba(255,255,255,0.7)',marginTop:6}}>{myName} {mrMyTotal} · {oppName} {mrOppTotal}</div>
        </div>
        <div style={{width:'100%',maxWidth:340,background:'#111827',border:'1px solid #1e2d4a',borderRadius:12,overflow:'hidden'}}>
          <div style={{display:'grid',gridTemplateColumns:mrCols,gap:6,padding:'8px 12px',borderBottom:'1px solid rgba(255,255,255,0.08)',alignItems:'center'}}>
            {['Hole','Par',myName,oppName,''].map((h,k)=>(
              <div key={k} style={{fontSize:9,fontWeight:800,color:k===2?'#22c55e':'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.04em',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textAlign:k>=2?'center':'left'}}>{h}</div>
            ))}
          </div>
          {mrRows.map(({i,h,st,r})=>(
            <div key={i} data-testid="h2h-result-row" style={{display:'grid',gridTemplateColumns:mrCols,gap:6,padding:'6px 12px',borderBottom:'1px solid rgba(255,255,255,0.04)',alignItems:'center'}}>
              <div style={{fontSize:12,fontWeight:800,color:'rgba(255,255,255,0.5)'}}>{i>=numHoles?'SD':h.number}</div>
              <div style={{fontSize:12,fontWeight:700,color:'rgba(255,255,255,0.5)'}}>{h.par}</div>
              <div style={{fontSize:13,fontWeight:900,color:'white',textAlign:'center'}}>{st?.me ?? '·'}</div>
              <div style={{fontSize:13,fontWeight:900,color:'white',textAlign:'center'}}>{st?.opp ?? '·'}</div>
              <div style={{display:'flex',justifyContent:'center'}}>
                <span style={{fontSize:10,fontWeight:900,borderRadius:4,padding:'2px 0',width:20,textAlign:'center',color:r==='W'?'#052e16':r==='L'?'white':'#0f172a',background:r==='W'?'#22c55e':r==='L'?'#ef4444':'#94a3b8'}}>{r}</span>
              </div>
            </div>
          ))}
          <div style={{display:'grid',gridTemplateColumns:mrCols,gap:6,padding:'8px 12px',alignItems:'center',background:'rgba(255,255,255,0.03)'}}>
            <div style={{fontSize:10,fontWeight:800,color:'rgba(255,255,255,0.4)',textTransform:'uppercase',gridColumn:'1 / span 2'}}>Total</div>
            <div style={{fontSize:14,fontWeight:900,color:'white',textAlign:'center'}}>{mrMyTotal}</div>
            <div style={{fontSize:14,fontWeight:900,color:'white',textAlign:'center'}}>{mrOppTotal}</div>
            <div/>
          </div>
        </div>
        <button data-testid="h2h-share-result" onClick={()=>{
          const text=`${mrShareHead}\n${mrRows.map(x=>x.r==='W'?'🟩':x.r==='L'?'🟥':'⬜').join('')}\nPlay Top Bins Golf: ${window.location.origin}/football-golf`
          navigator.clipboard.writeText(text).then(()=>{setH2HResultCopied(true);setTimeout(()=>setH2HResultCopied(false),2000)}).catch(()=>{})
        }} style={{...h2hSecBtnStyle,width:'100%',maxWidth:340}}>
          {h2hResultCopied?'✓ Result copied!':'Share result'}
        </button>
        <div style={{width:'100%',maxWidth:340}}>
          <ShareTargets testId="h2h-share-targets" url={`${window.location.origin}/football-golf`} text={`${mrShareHead}\n${mrRows.map(x=>x.r==='W'?'🟩':x.r==='L'?'🟥':'⬜').join('')}\nPlay Top Bins Golf:`} />
        </div>
        {!is2v2Done && h2hIsHost.current ? (
          <div style={{display:'flex',flexDirection:'column',gap:10,width:'100%',maxWidth:340}}>
            {isHalved && (
              <button style={h2hBtnStyle} onClick={startSuddenDeath}>
                ⚡ Sudden Death →
              </button>
            )}
            <button style={isHalved?h2hSecBtnStyle:h2hBtnStyle} onClick={hostPlayAgain} disabled={h2hRematchWaiting}>
              {h2hRematchWaiting?'Setting up…':'Play Again →'}
            </button>
          </div>
        ) : !is2v2Done ? (
          <div style={{display:'flex',alignItems:'center',gap:8}}>
            <div style={{width:8,height:8,borderRadius:'50%',background:'#f59e0b',animation:'pulse 1.5s ease-in-out infinite'}}/>
            <div style={{fontSize:14,color:'rgba(255,255,255,0.5)'}}>{isHalved?'Waiting for host — sudden death or rematch…':'Waiting for host to start a rematch…'}</div>
          </div>
        ) : null}
        <button style={h2hSecBtnStyle} onClick={()=>{
          if(rematchPollRef.current){clearInterval(rematchPollRef.current);rematchPollRef.current=null}
          setH2HStep('off');setPhase('setup')
        }}>Exit to Menu</button>
      </div>
    </>)
  }

  if(phase==='setup') return(<><NavBar back={navBack} />{atLobby&&<RunPopout />}<SetupScreen courseMode={courseMode} setCourseMode={setCourseMode} selectedCourse={selectedCourse} setSelectedCourse={setSelectedCourse} numHoles={numHoles} setNumHoles={setNumHoles} tee={tee} setTee={setTee} startHole={startHole} setStartHole={setStartHole} onStart={startGame} onH2H={createH2HRoom} onJoin={()=>{setH2HCodeFromUrl(false);setH2HJoinInput('');setH2HStep('join')}} onDaily={startDailyChallenge} onDrive={startDailyDrive} onPutt={startDailyPutt} onChip={startDailyChip} sharedResult={sharedResult} onDismissShare={()=>setSharedResult(null)} multiMode={multiMode} setMultiMode={setMultiMode} metaReady={metaReady&&!playerDataError} dataError={playerDataError} onRetryData={()=>setPlayerDataTry(t=>t+1)} onTournament={(id)=>startTournamentGame(id)} playerName={h2hPlayerName} setPlayerName={setH2HPlayerName} dataMode={dataMode} setDataMode={setDataMode} top5Leagues={top5Leagues} setTop5Leagues={setTop5Leagues} step={setupStep} setStep={setSetupStep} /></>)
  if(phase==='done')  return <><NavBar back={navBack} /><DoneScreen holes={holes} scores={scores as number[]} numHoles={holes.length} onRestart={()=>setPhase('setup')} /></>
  if(phase==='daily-done')  return <><NavBar back={navBack} /><DailyDoneScreen result={dailyResult} leaderboard={dailyLeaderboard} playerName={dailyPlayerName} distance={holes[0]?.distance??150} onBack={()=>{setDailyResult(null);setDailyLeaderboard([]);setPhase('setup')}} /></>
  if(phase==='drive-done')  return <><NavBar back={navBack} /><DriveDoneScreen result={driveResult} leaderboard={driveLeaderboard} playerName={drivePlayerName} /></>
  if(phase==='putt'&&puttGame)  return <><NavBar back={navBack} /><PuttScreen game={puttGame} loading={namesLoading} onFinish={finishPutt}
    search={q=>{ const n=normSearch(q); return allPlayerNames.filter((_,i)=>normalisedNames.current[i]?.includes(n)).slice(0,8) }}
    valueOf={(name,cat)=>cat.top5&&top5IxRef.current?top5Value(top5IxRef.current,name,cat.top5):0} /></>
  if(phase==='chip'&&chipGame)  return <><NavBar back={navBack} /><ChipScreen game={chipGame} loading={namesLoading} onFinish={finishChip}
    search={q=>{ const n=normSearch(q); return allPlayerNames.filter((_,i)=>normalisedNames.current[i]?.includes(n)).slice(0,12) }}
    valueOf={(name,cat)=>cat.top5&&top5IxRef.current?top5Value(top5IxRef.current,name,cat.top5):0} /></>
  if(phase==='chip-done')  return <><NavBar back={navBack} /><ChipDoneScreen result={chipResult} leaderboard={chipLeaderboard} playerName={chipPlayerName} /></>
  if(phase==='putt-done')  return <><NavBar back={navBack} /><PuttDoneScreen result={puttResult} leaderboard={puttLeaderboard} playerName={puttPlayerName} /></>
  if(phase==='daily-round-done')  return <><NavBar back={navBack} /><DailyRoundDoneScreen result={dailyRoundResult} leaderboard={dailyRoundLeaderboard} playerName={dailyRoundPlayerName} onBack={()=>{setDailyRoundResult(null);setDailyRoundLeaderboard([]);setPhase('setup')}} /></>
  if(!currentHole) return null

  // Keep ball at landing spot while result/bunker panel is open; only reset to actual pos after advancing
  const displayPos = (isAnimating || !!shotResult || !!bunkerQ || !!bunkerLieResult) ? animBallPos : ballPos

  return (
    <div style={{minHeight:'100dvh',background:'#0a0f1e',fontFamily:'inherit'}}>
      <style>{`
        * { box-sizing:border-box; }
        input::placeholder { color:rgba(255,255,255,0.35); }
        ${PICK_CSS}
        ${RESULT_CSS}
        input:focus::placeholder { color:transparent; }
        input:focus { outline:none; }
        @keyframes clubSwing {
          0%   { transform: rotate(52deg); }
          40%  { transform: rotate(0deg); }
          58%  { transform: rotate(-58deg); }
          100% { transform: rotate(-52deg); }
        }
        .club-swing { animation: clubSwing 0.65s cubic-bezier(0.15,0,0.35,1) forwards; transform-origin: 0 0; }
        @keyframes impactFlash {
          0%,37% { opacity:0; transform:scale(0); }
          44%    { opacity:1; transform:scale(1); }
          68%    { opacity:0; transform:scale(2.2); }
          100%   { opacity:0; }
        }
        .impact-flash { animation: impactFlash 0.65s ease-out forwards; transform-origin: center; }
        @keyframes holeResultIn {
          0%   { opacity:0; transform:translate(-50%,-50%) scale(0.5); }
          15%  { opacity:1; transform:translate(-50%,-50%) scale(1.12); }
          30%  { transform:translate(-50%,-50%) scale(1); }
          80%  { opacity:1; transform:translate(-50%,-50%) scale(1); }
          100% { opacity:0; transform:translate(-50%,-50%) scale(0.9); }
        }
        .hole-result-pop { animation: holeResultIn 3s ease-in-out forwards; }
        @keyframes holeResultFade {
          0%   { opacity:0; }
          15%  { opacity:1; }
          80%  { opacity:1; }
          100% { opacity:0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .hole-result-pop { animation: holeResultFade 2s linear forwards; }
        }
        @keyframes turnPulse {
          0%   { filter:brightness(1); }
          40%  { filter:brightness(1.8); }
          100% { filter:brightness(1); }
        }
        .turn-pulse { animation: turnPulse 0.3s ease-out; }
      `}</style>
      <NavBar back={navBack} />

      {/* ── Sudden death banner (fixed overlay, doesn't move the hole box) ── */}
      {h2hSdBanner && (
        <div role="status" style={{position:'fixed',top:72,left:'50%',transform:'translateX(-50%)',zIndex:60,background:'#dc2626',color:'white',fontWeight:900,fontSize:15,letterSpacing:'0.04em',textTransform:'uppercase',padding:'10px 18px',borderRadius:10,boxShadow:'0 6px 24px rgba(0,0,0,0.45)',whiteSpace:'nowrap',pointerEvents:'none'}}>
          ⚡ Sudden death: next hole wins
        </div>
      )}

      {rulesOverlay}

      {/* Tournament leaderboard overlay — shown after each hole */}
      {showTournamentLeaderboard&&tournamentId&&(()=>{
        const t=TOURNAMENTS.find(x=>x.id===tournamentId)!
        const completedScoresNow=(scores.filter(s=>s!==null) as number[])
        const completedParNow=holes.slice(0,completedScoresNow.length).reduce((s,h)=>s+h.par,0)
        const vsParNow=completedScoresNow.reduce((s,n)=>s+n,0)-completedParNow
        const userTournamentScore=tournamentStartScore+vsParNow
        const {rows,userPos}=getTournamentLeaderboard(t.standings,userTournamentScore)
        const isLast=holeIdx+1>=holes.length
        return(
          <div style={{position:'fixed',inset:0,zIndex:1000,background:'rgba(0,0,0,0.85)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
            <div style={{background:'#0d1f38',border:'2px solid #c9a84c',borderRadius:20,padding:'20px 18px',width:'100%',maxWidth:340}}>
              <div style={{textAlign:'center',marginBottom:14}}>
                <div style={{fontSize:10,fontWeight:800,color:'#c9a84c',textTransform:'uppercase',letterSpacing:'0.12em',marginBottom:3}}>{TOURNAMENTS.find(t=>t.id===tournamentId)?.name??'Tournament'} · Hole {holeIdx+1} of 18</div>
                <div style={{fontSize:18,fontWeight:900,color:'white'}}>Leaderboard</div>
              </div>
              {/* Header */}
              <div style={{display:'grid',gridTemplateColumns:'28px 1fr 32px',gap:'0 8px',marginBottom:4}}>
                <div style={{fontSize:9,fontWeight:800,color:'rgba(255,255,255,0.3)',textTransform:'uppercase',letterSpacing:'0.07em'}}>Pos</div>
                <div style={{fontSize:9,fontWeight:800,color:'rgba(255,255,255,0.3)',textTransform:'uppercase',letterSpacing:'0.07em'}}>Player</div>
                <div style={{fontSize:9,fontWeight:800,color:'rgba(255,255,255,0.3)',textTransform:'uppercase',letterSpacing:'0.07em',textAlign:'right'}}>Total</div>
              </div>
              {rows.map((row,i)=>{
                const scoreStr=row.total===0?'E':row.total>0?`+${row.total}`:String(row.total)
                const scoreColor=row.total<0?'#22c55e':row.total>0?'#ef4444':'#94a3b8'
                const isUser=row.isUser
                const isGap=!isLast&&i===5&&rows.length===7&&!rows[5].isUser
                return(
                  <div key={i}>
                    {isGap&&<div style={{height:1,background:'rgba(255,255,255,0.07)',margin:'3px 0'}}/>}
                    <div style={{display:'grid',gridTemplateColumns:'28px 1fr 32px',gap:'0 8px',padding:'5px 0',borderRadius:8,background:isUser?'rgba(201,168,76,0.1)':'transparent',paddingLeft:isUser?6:0,paddingRight:isUser?6:0,marginLeft:isUser?-6:0,marginRight:isUser?-6:0}}>
                      <div style={{fontSize:12,fontWeight:800,color:isUser?'#c9a84c':'rgba(255,255,255,0.4)'}}>{row.pos}</div>
                      <div style={{fontSize:12,fontWeight:isUser?900:600,color:isUser?'#c9a84c':'white',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                        {isUser?'You ⛳':row.name}
                        {!isUser&&isLast&&<span style={{fontSize:10,color:'rgba(255,255,255,0.3)',marginLeft:4}}>F</span>}
                      </div>
                      <div style={{fontSize:13,fontWeight:900,color:scoreColor,textAlign:'right'}}>{scoreStr}</div>
                    </div>
                  </div>
                )
              })}
              <button onClick={advanceTournamentHole} style={{width:'100%',background:'#c9a84c',color:'#0a0f1e',border:'none',borderRadius:10,padding:'11px 0',fontSize:14,fontWeight:900,cursor:'pointer',fontFamily:'inherit',marginTop:14}}>
                {isLast?'View Final Result →':'Next Hole →'}
              </button>
            </div>
          </div>
        )
      })()}

      {holeResult && (
        <div style={{position:'fixed',inset:0,zIndex:999,pointerEvents:h2hFinishHoleReady?'auto':'none',background:h2hFinishHoleReady?'rgba(0,0,0,0.6)':'transparent',display:'flex',alignItems:'center',justifyContent:'center'}}>
          <div data-testid="golf-hole-result" className={h2hFinishHoleReady?'fg-hole-pop':'fg-hole-pop hole-result-pop'} style={{
            position:h2hFinishHoleReady?'relative':'absolute',
            top:h2hFinishHoleReady?undefined:'50%',
            left:h2hFinishHoleReady?undefined:'50%',
            transform:h2hFinishHoleReady?undefined:'translate(-50%,-50%)',
            ['--hr' as string]:holeResult.color,
          } as React.CSSProperties}>
            <div className="fg-hole-eyebrow">
              Hole {currentHole?.number}{currentHole?.par ? ` · Par ${currentHole.par}` : ''}
            </div>
            <div className="fg-hole-label" data-testid="golf-hole-label">
              {holeResult.label}
            </div>
            {h2hFinishHoleReady ? (
              <>
                {holeResult.note&&(
                  <div data-testid="h2h-hole-note" style={{fontSize:14,fontWeight:600,color:'var(--color-ink-2)',marginTop:8,maxWidth:260,marginLeft:'auto',marginRight:'auto'}}>
                    {holeResult.note}
                  </div>
                )}
                {h2hHoleStrokes[holeIdx]&&(
                  <div data-testid="h2h-hole-totals" style={{fontSize:15,fontWeight:700,color:'var(--color-ink-2)',marginTop:10,fontVariantNumeric:'tabular-nums'}}>
                    You {h2hHoleStrokes[holeIdx].me} · {h2hOppName||oppWord} {h2hHoleStrokes[holeIdx].opp}
                  </div>
                )}
                <div style={{fontSize:16,fontWeight:700,color:'var(--color-ink)',marginTop:10}}>
                  {matchScore===0?'All Square':matchScore>0?`${matchScore} UP`:`${Math.abs(matchScore)} DOWN`}
                </div>
                <button className="fg-hole-btn" autoFocus onClick={advanceH2HHole}>
                  {holeIdx+1>=holes.length?'View Result':'Next Hole →'}
                </button>
              </>
            ) : holeResult.diff>=4 ? null : (
              <div className="fg-hole-diff" data-testid="golf-hole-diff">
                {holeResult.diff===0?'E':holeResult.diff>0?`+${holeResult.diff}`:holeResult.diff}
              </div>
            )}
          </div>
        </div>
      )}
      <div style={{maxWidth:560,margin:'0 auto',width:'100%',padding:'0 20px'}}>
        {/* H2H HUD */}
        {h2hStep==='playing'&&currentHole&&(
          <div style={{borderBottom:'1px solid #1e2d4a',marginBottom:4}}>
            <div style={{display:'flex',justifyContent:'flex-end',paddingTop:6}}>
              <button onClick={()=>{ if(window.confirm('Exit this game and go back to the golf lobby?')) leaveH2HMatch() }}
                style={{background:'transparent',color:'rgba(255,255,255,0.55)',border:'1px solid rgba(255,255,255,0.15)',borderRadius:6,padding:'4px 10px',fontSize:11,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}}>
                Exit game
              </button>
            </div>
            <div style={{display:'flex',alignItems:'center',gap:8,padding:'8px 0 6px'}}>
              <div style={{flex:1,display:'flex',flexDirection:'column',gap:1}}>
                <div style={{display:'flex',alignItems:'center',gap:5}}>
                  <div style={{width:8,height:8,borderRadius:'50%',background:'white',boxShadow:'0 0 0 2px #22c55e',flexShrink:0}}/>
                  <div style={{fontSize:10,fontWeight:800,color:'#0a0f1e',background:'#22c55e',borderRadius:4,padding:'1px 5px',textTransform:'uppercase',letterSpacing:'0.04em',flexShrink:0}}>You</div>
                  <div style={{fontSize:12,fontWeight:h2hIsMyTurn?900:600,color:h2hIsMyTurn?'white':'rgba(255,255,255,0.45)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{h2hPlayerName||'You'}</div>
                  {h2hIsMyTurn&&<div style={{fontSize:10,fontWeight:800,color:'#22c55e'}}>▶</div>}
                </div>
                <div data-testid="h2h-hud-me" style={{fontSize:13,fontWeight:800,color:h2hConcede?.me!=null?'rgba(255,255,255,0.55)':myHoledN!=null||h2hIsMyTurn?'#22c55e':'rgba(255,255,255,0.55)',paddingLeft:13,whiteSpace:'nowrap'}}>{myHudLine}</div>
              </div>
              <div style={{textAlign:'center',flexShrink:0}}>
                {(multiMode==='team-scramble'||multiMode==='team-alt') ? (
                  <div data-testid="h2h-hud-team" style={{fontSize:13,fontWeight:900,color:vsPar<0?'#22c55e':vsPar>0?'#ef4444':'#94a3b8'}}>
                    <span style={{fontSize:10,fontWeight:800,color:'rgba(255,255,255,0.45)',textTransform:'uppercase',letterSpacing:'0.04em',marginRight:4}}>Team</span>{vsParStr}
                  </div>
                ) : (
                  <div style={{fontSize:13,fontWeight:900,color:matchScore>0?'#22c55e':matchScore<0?'#ef4444':'#94a3b8'}}>
                    {matchScore===0?'AS':matchScore>0?`${matchScore} UP`:`${Math.abs(matchScore)} DN`}
                  </div>
                )}
                <div style={{fontSize:9,color:'rgba(255,255,255,0.2)',marginTop:1}}>Hole {holeIdx+1}{dailyMode&&holes.length>1?` of ${holes.length}`:''} · Par {currentHole.par}</div>
              </div>
              <div style={{flex:1,display:'flex',flexDirection:'column',gap:1,alignItems:'flex-end'}}>
                <div style={{display:'flex',alignItems:'center',gap:5}}>
                  {!h2hIsMyTurn&&<div style={{fontSize:10,fontWeight:800,color:'#22c55e'}}>▶</div>}
                  <div style={{fontSize:12,fontWeight:!h2hIsMyTurn?900:600,color:!h2hIsMyTurn?'white':'rgba(255,255,255,0.45)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{h2hOppName||(h2hCoop?'Partner':'Opp')}</div>
                  {h2hCoop&&<div data-testid="h2h-hud-partner" style={{fontSize:10,fontWeight:800,color:'#0a0f1e',background:'#fbbf24',borderRadius:4,padding:'1px 5px',textTransform:'uppercase',letterSpacing:'0.04em',flexShrink:0}}>Partner</div>}
                  <div style={{width:8,height:8,borderRadius:'50%',background:'#fbbf24',flexShrink:0}}/>
                </div>
                <div data-testid="h2h-hud-opp" style={{fontSize:13,fontWeight:800,color:h2hConcede?.opp!=null?'rgba(255,255,255,0.55)':h2hOppHoledOut?'#22c55e':!h2hIsMyTurn?'#fbbf24':'rgba(255,255,255,0.55)',paddingRight:13,whiteSpace:'nowrap'}}>
                  {oppHudLine}
                </div>
              </div>
            </div>
            {/* Turn banner + opp picks toggle. Keep this row's height fixed: the hole box sits directly below. */}
            <div style={{paddingBottom:6}}>
              {(()=>{
                const oppN=h2hOppName||oppWord
                const simultaneousTee=strokes===0&&h2hGameModeRef.current!=='team-alt'
                const lockedIn=h2hWaiting&&h2hIsMyTurn
                const kind:'mine'|'theirs'|'locked'=lockedIn?'locked':h2hIsMyTurn?'mine':'theirs'
                // Opponent is in and this is my last shot that can still halve: miss and the hole is conceded
                const lastChance=h2hGameModeRef.current==='h2h-1v1'&&h2hOppHoledOut&&!h2hConcede&&!shotResult&&strokes+1===h2hOppShotCount
                // Next shot is the last before the triple-par pick-up
                const capShot=h2hGameModeRef.current==='h2h-1v1'&&h2hConcede?.me==null&&!shotResult&&strokes+1>=h2hStrokeCap(currentHole?.par)-1
                const text=kind==='locked'
                  ? (strokes===0?`Your tee shot is in. Waiting for ${oppN}…`:`Your shot is in. Waiting for ${oppN}…`)
                  : kind==='mine'
                    ? (simultaneousTee?(h2hGameModeRef.current==='h2h-1v1'?'TEE SHOT · you both play at once':'TEE SHOT · everyone plays at once'):lastChance?'LAST CHANCE · hole this to halve':capShot?'LAST SHOT BEFORE YOU PICK UP':'YOUR SHOT')
                    : h2hIFinishedRef.current
                      ? `YOU'RE IN · ${oppN} still playing`
                      : `${oppN} IS PLAYING${h2hOppRemaining!==null?` · ${h2hOppRemaining} yds to pin`:''}`
                const tint=kind==='mine'
                  ? {background:'rgba(34,197,94,0.18)',border:'1px solid rgba(34,197,94,0.55)',color:'#4ade80'}
                  : kind==='theirs'
                    ? {background:'rgba(251,191,36,0.16)',border:'1px solid rgba(251,191,36,0.5)',color:'#fbbf24'}
                    : {background:'rgba(255,255,255,0.06)',border:'1px solid rgba(255,255,255,0.14)',color:'rgba(255,255,255,0.8)'}
                return (
                  <div
                    key={kind==='mine'?`mine-${turnPulse}`:kind}
                    data-testid="h2h-turn-banner"
                    data-turn={kind}
                    className={kind==='mine'&&turnPulse>0?'turn-pulse':undefined}
                    style={{...tint,height:TURN_BANNER_H,borderRadius:7,display:'flex',alignItems:'center',gap:6,padding:'0 4px 0 10px',boxSizing:'border-box'}}
                  >
                    <div style={{flex:1,minWidth:0,fontSize:kind==='locked'?13:text.length>30?13:15,fontWeight:kind==='locked'?700:900,textTransform:kind==='locked'?'none':'uppercase',letterSpacing:kind==='locked'?0:'0.02em',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',lineHeight:1}}>{text}</div>
                    <button
                      onClick={()=>setShowOppGuesses(v=>!v)}
                      aria-label={`${oppN}'s picks`}
                      style={{flexShrink:0,height:TURN_BANNER_H-8,background:'rgba(0,0,0,0.25)',border:'none',borderRadius:5,padding:'0 7px',display:'flex',alignItems:'center',gap:4,cursor:'pointer',fontFamily:'inherit',fontSize:11,fontWeight:700,color:'rgba(255,255,255,0.6)',textTransform:'uppercase',letterSpacing:'0.04em'}}
                    >
                      👀 <span style={{color:'rgba(255,255,255,0.4)'}}>{showOppGuesses?'▲':'▼'}</span>
                    </button>
                  </div>
                )
              })()}
              {showOppGuesses&&(
                <div style={{background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.08)',borderTop:'none',borderRadius:'0 0 7px 7px',padding:'6px 10px 8px'}}>
                  {h2hOppShots.length>0?(
                    h2hOppShots.map(s=>(
                      <div key={s.shot} style={{marginBottom:s.shot<h2hOppShots.length?8:0}}>
                        <div style={{fontSize:10,fontWeight:700,color:'#6b7fa3',textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:3}}>Shot {s.shot} · {s.question}</div>
                        {s.picks.map(p=>{
                          const name=typeof p==='string'?p:(p as any).name
                          const val=typeof p==='string'?null:(p as any).value
                          return(
                            <div key={name} style={{display:'flex',justifyContent:'space-between',alignItems:'center',paddingTop:2}}>
                              <span style={{fontSize:13,fontWeight:700,color:'rgba(255,255,255,0.85)'}}>{name}</span>
                              {val!==null&&<span style={{fontSize:13,fontWeight:800,color:'#f59e0b',marginLeft:8}}>{val}</span>}
                            </div>
                          )
                        })}
                      </div>
                    ))
                  ):(
                    <div style={{fontSize:12,color:'rgba(255,255,255,0.3)'}}>Not available yet</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
        <div style={{display:'flex',alignItems:'stretch',height:'calc(50dvh + 172px)',position:'relative'}}>
          {/* Branch picker modal — forced overlay across full game row (centered card, question shown inline) */}
          {branchPicker && currentHole && WII_GOLF_BRANCHES[currentHole.number] && (() => {
            const br = WII_GOLF_BRANCHES[currentHole.number]
            const teeR = branchChoice.teeRoute ? br.teeRoutes.find(r => r.id === branchChoice.teeRoute) : null
            const ballFrac: [number,number] | null = (branchPicker === 'sub' && teeR)
              ? bezierFracAt((currentHole.distance - remaining) / currentHole.distance, [br.teeFrac, ...teeR.waypointFracs, br.greenFrac])
              : null
            return (
              <BranchPickerModal
                hole={currentHole}
                type={branchPicker}
                branch={br}
                teeRouteId={branchChoice.teeRoute}
                ballPosFrac={ballFrac}
                questionStat={question?.statLabel}
                questionFilter={question ? (makeFilterLabel(question) || question.context) : undefined}
                onPick={branchPicker === 'tee' ? pickTeeRoute : pickSubRoute}
              />
            )
          })()}
          {/* Shot animation overlay — same position as background, full brightness */}
          {shotOverlay && currentHole && (() => {
            const animYScale = courseMode==='real' && !anyDaily ? (selectedCourse==='augusta' ? AUGUSTA_YSCALE[currentHole.number] : selectedCourse==='wii-golf' ? WII_GOLF_YSCALE[currentHole.number] : PEBBLE_YSCALE[currentHole.number]) : undefined
            return (
              <div style={{position:'absolute',inset:0,zIndex:10,background:'#0a0f1e',display:'flex',flexDirection:'column'}}>
                {driveMode ? <DriveFairway pos={displayPos} landed={shotResult?shotResult.total:null} max={Math.max(DRIVE_SCALE, Math.ceil(currentHole.distance/50)*50)} /> : <CourseView
                  hole={currentHole}
                  displayBallPos={displayPos}
                  preAnimBallPos={preAnimBallPos}
                  arcOffset={arcOffset}
                  isAnimating={isAnimating}
                  strokes={strokes}
                  useMeet={courseMode!=='real' || anyDaily}
                  imageUrl={courseMode==='real' && !anyDaily ? (
                    selectedCourse==='augusta' ? `/holes/augusta/hole_${String(currentHole.number).padStart(2,'0')}.png?v=21` :
                    selectedCourse==='wii-golf' ? `/holes/wii-golf/wii-golf-${currentHole.number}.png` :
                    `/holes/hole_${String(currentHole.number).padStart(2,'0')}.png`
                  ) : undefined}
                  imageRotation={courseMode==='real' && !anyDaily ? (PEBBLE_PHOTO_ROTATIONS[currentHole.number] ?? 0) : undefined}
                  realYScale={animYScale}
                  realTeePos={courseMode==='real' && !anyDaily ? fracToSVG((selectedCourse==='augusta'?AUGUSTA_POSITIONS:selectedCourse==='wii-golf'?wiiActiveLookup:HOLE_POSITIONS)[currentHole.number].teeFrac, animYScale!) : undefined}
                  realGreenPos={courseMode==='real' && !anyDaily ? fracToSVG((selectedCourse==='augusta'?AUGUSTA_POSITIONS:selectedCourse==='wii-golf'?wiiActiveLookup:HOLE_POSITIONS)[currentHole.number].greenFrac, animYScale!) : undefined}
                  hidePin={driveMode || (selectedCourse==='wii-golf' && WII_GOLF_HIDEPIN.has(currentHole.number))}
                  realWaypoints={courseMode==='real' && !anyDaily ? ((selectedCourse==='augusta'?AUGUSTA_POSITIONS:selectedCourse==='wii-golf'?wiiActiveLookup:HOLE_POSITIONS)[currentHole.number].waypointFracs ?? []).map(f=>fracToSVG(f, animYScale!)) : undefined}
                  realPostFork={selectedCourse==='wii-golf' && !dailyMode ? wiiRealPostFork : undefined}
                  imageZoom={courseMode==='real' && !anyDaily && selectedCourse==='wii-golf' ? (WII_GOLF_IMAGEZOOM[currentHole.number] ?? 1) : 1}
                  imageShiftX={courseMode==='real' && !anyDaily && selectedCourse==='wii-golf' ? (WII_GOLF_IMAGESHIFTX[currentHole.number] ?? 0) : 0}
                  imageShiftY={courseMode==='real' && !anyDaily && selectedCourse==='wii-golf' ? (WII_GOLF_IMAGESHIFTY[currentHole.number] ?? 0) : 0}
                  oppBallPos={h2hStep==='playing'&&h2hOppRemaining!==null ? (h2hOppPastPin?currentHole.distance+h2hOppRemaining:currentHole.distance-h2hOppRemaining) : undefined}
                  myBallColor={h2hStep==='playing'?'white':undefined}
                  myBallRing={h2hStep==='playing'?'#22c55e':undefined}
                  oppBallColor={h2hStep==='playing'?'#fbbf24':undefined}
                />}
                <div style={{position:'absolute',bottom:16,left:16,background:'rgba(0,0,0,0.65)',backdropFilter:'blur(8px)',borderRadius:14,padding:'8px 16px',textAlign:'left',minWidth:100}}>
                  <div style={{fontSize:10,fontWeight:800,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.1em',marginBottom:2}}>Shot</div>
                  <div style={{fontSize:40,fontWeight:900,color:'white',lineHeight:1,fontVariantNumeric:'tabular-nums'}}>
                    {Math.abs(Math.round(animBallPos - preAnimBallPos))}
                  </div>
                  {!driveMode&&<div style={{fontSize:11,fontWeight:700,color:'rgba(255,255,255,0.4)',marginTop:3}}>
                    <span style={{color:'rgba(255,255,255,0.25)'}}>pin </span>{currentHole.distance - preAnimBallPos} yds
                  </div>}
                </div>
              </div>
            )
          })()}

          {/* Left panel */}
          <div style={{flex:13,padding:'12px 8px 20px',display:'flex',flexDirection:'column',gap:10,minWidth:0,position:'relative',zIndex:1}}>
            {dailyMode&&<PinStrip shots={dailyShotsRef.current} current={holeIdx} total={holes.length} />}
            {!driveMode&&!dailyMode&&<Scorecard holes={holes} scores={scores} currentIdx={holeIdx} course={courseMode === 'real' ? selectedCourse : 'random'} h2hHoleResults={h2hStep==='playing'?h2hHoleResults:undefined} h2hHoleStrokes={h2hStep==='playing'?h2hHoleStrokes:undefined} oppLabel={initials(h2hOppName)} />}
            {/* Hole info */}
            <div style={{display:'flex',flexDirection:'column',gap:4,padding:'2px 0 4px',borderBottom:'1px solid var(--color-rule)',paddingBottom:10}}>
              <div style={{display:'flex',alignItems:'center'}}>
                <div style={{fontSize:10,fontWeight:700,color:'var(--color-muted)',textTransform:'uppercase',letterSpacing:'.08em'}}>
                  {driveMode?'Daily challenge':`Hole ${currentHole.number} · Par ${currentHole.par}`}
                </div>
              </div>
              {(()=>{
                const approachPos = pastPin ? -1 : currentHole.distance - remaining
                const inBunker = !pastPin && currentHole.bunkers.some(b => approachPos >= b.start && approachPos <= b.end)
                // H2H, I've holed out and the opponent is still playing
                if(h2hStep==='playing'&&myHoledN!=null&&!h2hOppHoledOut&&!holeResult&&!isAnimating) return (
                  <div data-testid="h2h-holed-header" style={{display:'flex',flexDirection:'column',gap:2}}>
                    <span style={{fontSize:22,fontWeight:900,color:'#22c55e',lineHeight:1}}>You holed out in {myHoledN}</span>
                    <span style={{fontSize:12,fontWeight:700,color:'#fbbf24'}}>{h2hOppName||oppWord} is on {plural(h2hOppShotCount,'shot')}{h2hOppRemaining!==null?`, ${h2hOppRemaining} yds out`:''}</span>
                  </div>
                )
                // H2H, opponent's turn: the header shows their shot, not yours
                if(h2hStep==='playing'&&h2hWaiting&&!h2hIsMyTurn&&!shotResult&&!isAnimating&&!bunkerQ&&!bunkerLieResult) return (
                  <div style={{display:'flex',flexDirection:'column',gap:2}}>
                    <span style={{fontSize:12,fontWeight:800,color:'#fbbf24',textTransform:'uppercase',letterSpacing:'0.04em',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{h2hOppName||oppWord}</span>
                    <span style={{fontSize:22,fontWeight:800,letterSpacing:'-0.03em',fontVariantNumeric:'tabular-nums',color:'var(--color-ink)',lineHeight:1}}>Shot {h2hOppShotCount+1} · {h2hOppRemaining!==null?`${h2hOppRemaining} yds`:'—'}</span>
                  </div>
                )
                if(driveMode) return (
                  <div style={{display:'flex',flexDirection:'column',gap:2}}>
                    <span style={{fontSize:22,fontWeight:800,letterSpacing:'-0.03em',color:'var(--color-ink)',lineHeight:1}}>Longest drive</span>
                    <span style={{fontSize:12,fontWeight:700,color:'var(--color-accent-2-text)'}}>No limit · go as far as you can</span>
                  </div>
                )
                return (
                  <>
                    <div style={{display:'flex',alignItems:'baseline',gap:6,flexWrap:'wrap'}}>
                      <span style={{fontSize:22,fontWeight:800,letterSpacing:'-0.03em',fontVariantNumeric:'tabular-nums',color:'var(--color-ink)',lineHeight:1}}>Shot {strokes+1} · {remaining} yds</span>
                      {inBunker && <span style={{fontSize:13,fontWeight:700,color:'var(--color-warning)'}}>🏖️ In bunker</span>}
                    </div>
                    {club==='driver' && (
                      <div style={{fontSize:12,fontWeight:700,color:'var(--color-warning)'}}>Max {clubMax} yds</div>
                    )}
                  </>
                )
              })()}
            </div>

            {/* Stat + Filter strip */}
            {question&&(()=>{
              // While the opponent is playing, show their category; mine stays hidden until it's my turn
              const waitingOnOpp = h2hWaiting && !shotResult && !isAnimating && !bunkerQ && !bunkerLieResult
              const shownQ = waitingOnOpp ? h2hOppQ : question
              if(!shownQ) return (
                <div style={{padding:'4px 0 8px',borderBottom:'1px solid var(--color-rule)',flexShrink:0,fontSize:17,lineHeight:1.3,fontWeight:600,color:'rgba(255,255,255,0.45)'}}>
                  {h2hIsMyTurn?'Your shot is locked in.':`Waiting for ${h2hOppName||`your ${oppWord.toLowerCase()}`}'s category…`}
                </div>
              )
              const filterText = makeFilterLabel(shownQ)
              const showBy = !!filterText && !filterText.startsWith('in ') && !filterText.startsWith('All ')
              return (
                <div style={{padding:'4px 0 8px',borderBottom:'1px solid var(--color-rule)',flexShrink:0,fontSize:17,lineHeight:1.3}}>
                  {waitingOnOpp&&<div style={{fontSize:10,fontWeight:700,color:'var(--color-muted)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:2}}>{h2hOppName||oppWord}'s shot</div>}
                  {shownQ.context&&<div data-testid="golf-question-context" style={{fontSize:11,fontWeight:700,color:'var(--color-accent-2-text)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:3}}>{shownQ.context}</div>}
                  <span style={{fontWeight:800,color:'white'}}>{shownQ.statLabel}</span>
                  {showBy && <span style={{fontWeight:500,color:'rgba(255,255,255,0.6)'}}> by </span>}
                  <span style={{fontWeight:500,color:'rgba(255,255,255,0.6)'}}>{showBy ? filterText : ` ${filterText}`}</span>
                </div>
              )
            })()}

            {/* Bottom section — flex:1 so left panel height stays constant regardless of content */}
            <div style={{flex:1,display:'flex',flexDirection:'column',gap:8,minHeight:0}}>

            {/* Bunker MC question → lie result → shot result */}
            {bunkerLieResult ? (
              <LieResultPanel result={bunkerLieResult} onContinue={advanceFromResult} />
            ) : bunkerQ ? (
              <BunkerPanel bq={bunkerQ} onAnswer={answerBunkerQ} />
            ) : shotResult ? (
              <>
                <ShotResultPanel
                  result={shotResult}
                  club={club}
                  remaining={remaining}
                  onContinue={shotResult.isInBunker ? triggerBunkerQuestion : advanceFromResult}
                  isBunker={shotResult.isInBunker}
                  isDaily={dailyMode||driveMode}
                  drive={driveMode}
                  dailyNext={dailyMode&&holes.length===PIN_HOLES&&holeIdx<PIN_HOLES-1}
                />
              </>
            ) : isAnimating ? (
              <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:4}}>
                <div style={{fontSize:11,fontWeight:700,color:'rgba(255,255,255,0.4)',textTransform:'uppercase',letterSpacing:'0.1em'}}>Distance</div>
                <div style={{fontSize:52,fontWeight:900,color:'white',lineHeight:1,fontVariantNumeric:'tabular-nums'}}>
                  {Math.abs(Math.round(animBallPos - preAnimBallPos))}
                </div>
                <div style={{fontSize:14,fontWeight:700,color:'rgba(255,255,255,0.5)'}}>yards</div>
              </div>
            ) : h2hWaiting ? (
              <div style={{flex:1,display:'flex',flexDirection:'column',gap:8}}>

                {/* Opponent stopped sending heartbeats (closed or backgrounded the tab) */}
                {h2hGameModeRef.current==='h2h-1v1'&&h2hOppQuietSecs>=H2H_OPP_QUIET_BANNER_S&&(
                  <div role="status" style={{display:'flex',alignItems:'center',gap:8,padding:'7px 10px',background:'rgba(245,158,11,0.12)',border:'1px solid rgba(245,158,11,0.35)',borderRadius:8}}>
                    <div style={{flex:1,fontSize:12,fontWeight:700,color:'#fbbf24',lineHeight:1.3}}>
                      {h2hOppName||`Your ${oppWord.toLowerCase()}`} may have lost connection. Waiting for them to come back…
                    </div>
                    {h2hOppQuietSecs>=H2H_OPP_QUIET_LEAVE_S&&(
                      <button onClick={leaveH2HMatch} style={{flexShrink:0,background:'rgba(255,255,255,0.08)',color:'white',border:'1px solid rgba(255,255,255,0.15)',borderRadius:6,padding:'5px 10px',fontSize:12,fontWeight:800,cursor:'pointer',fontFamily:'inherit'}}>
                        Leave match
                      </button>
                    )}
                  </div>
                )}

                {/* Compact waiting banner */}
                <div style={{display:'flex',alignItems:'center',gap:8,padding:'7px 10px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:8}}>
                  <div style={{flex:1,fontSize:12,fontWeight:700,color:'rgba(255,255,255,0.5)',lineHeight:1.3}}>
                    {(()=>{
                      const oppN=h2hOppName||'Opp'
                      if(h2hIsMyTurn) return `${oppN} is still choosing players…`
                      if(h2hIFinishedRef.current) return `Waiting for ${oppN} to finish the hole…`
                      return h2hOppQ?`${oppN} is choosing players…`:`${oppN} is getting their category…`
                    })()}
                  </div>
                  {h2hOppRemaining!==null&&(
                    <div style={{fontSize:11,fontWeight:700,color:'rgba(255,255,255,0.3)',flexShrink:0}}>{h2hOppRemaining} yds</div>
                  )}
                </div>

                {/* Play-along — on the opponent's category; nothing to play until it arrives */}
                {!h2hOppQ ? null : !playAlongResult ? (
                  <div style={{border:'1.5px dashed rgba(255,255,255,0.22)',borderRadius:12,padding:'8px',display:'flex',flexDirection:'column',gap:6}}>
                    <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:'3px 6px',padding:'2px 4px 0'}}>
                      <span style={{fontSize:10,fontWeight:800,color:'#0a0f1e',background:'rgba(255,255,255,0.55)',borderRadius:4,padding:'1px 5px',textTransform:'uppercase',letterSpacing:'0.04em',flexShrink:0}}>Practice · doesn&apos;t count</span>
                      <span style={{fontSize:10,fontWeight:700,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.06em'}}>What would you score?</span>
                    </div>
                    {[0,1,2].map((idx,i)=>(
                      <div key={idx}>
                        {i>0&&<div style={{height:'1px',background:'var(--color-rule)',margin:'0 0 6px'}}/>}
                        <PlayerInputRow
                          idx={idx} value={playAlongInputs[idx]}
                          confirmed={!!playAlongConfirmed[idx]} suggestions={playAlongSuggestions[idx]} loading={namesLoading}
                          active={idx===0||!!playAlongConfirmed[idx-1]}
                          onChange={val=>onPlayAlongInputChange(idx,val)}
                          onConfirm={name=>confirmPlayAlongSuggestion(idx,name)}
                          onClear={()=>{
                            setPlayAlongInputs(prev=>{const n=[...prev];n[idx]='';return n})
                            setPlayAlongConfirmed(prev=>{const n=[...prev];n[idx]=null;return n})
                            setPlayAlongSuggestions(prev=>{const n=[...prev];n[idx]=[];return n})
                          }}
                        />
                      </div>
                    ))}
                    {playAlongError&&<div role="alert" style={{fontSize:12,color:'var(--color-error)',fontWeight:600,padding:'0 4px'}}>{playAlongError}</div>}
                    <div style={{borderTop:'1px solid rgba(255,255,255,0.07)',paddingTop:6,marginTop:2}}>
                      <button
                        onClick={computePlayAlongShot}
                        disabled={playAlongConfirmed.every(p=>!p)}
                        style={{
                          width:'100%',background:playAlongConfirmed.every(p=>!p)?'transparent':'rgba(148,163,184,0.18)',
                          color:playAlongConfirmed.every(p=>!p)?'rgba(255,255,255,0.2)':'rgba(255,255,255,0.65)',
                          border:`1px solid ${playAlongConfirmed.every(p=>!p)?'rgba(255,255,255,0.08)':'rgba(255,255,255,0.18)'}`,
                          borderRadius:8,padding:'11px 0',fontSize:14,fontWeight:800,cursor:'pointer',fontFamily:'inherit',
                        }}
                      >
                        Try this shot
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{border:'1px solid rgba(255,255,255,0.1)',borderRadius:12,padding:'12px 12px 10px',display:'flex',flexDirection:'column',gap:8}}>
                    <div style={{fontSize:10,fontWeight:700,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.06em'}}>
                      Your practice shot
                    </div>
                    <div style={{display:'flex',alignItems:'baseline',gap:6}}>
                      <div style={{fontSize:40,fontWeight:900,lineHeight:1,fontVariantNumeric:'tabular-nums',
                        color:playAlongResult.isOOB?'#ef4444':playAlongResult.isHoled?'#22c55e':'white'}}>
                        {playAlongResult.total}
                      </div>
                      <div style={{fontSize:14,fontWeight:700,color:'rgba(255,255,255,0.5)'}}>yds</div>
                      {playAlongResult.isHoled&&<div style={{fontSize:12,fontWeight:800,color:'#22c55e'}}>Holed!</div>}
                      {playAlongResult.isGimme&&<div style={{fontSize:12,fontWeight:700,color:'#86efac'}}>Gimme</div>}
                      {playAlongResult.isOOB&&<div style={{fontSize:12,fontWeight:700,color:'#ef4444'}}>OOB</div>}
                    </div>
                    {playAlongResult.isOOB&&<div style={{fontSize:11,color:'rgba(255,255,255,0.4)',lineHeight:1.4}}>{playAlongResult.penaltyReason}</div>}
                    <div style={{display:'flex',flexDirection:'column',gap:3}}>
                      {playAlongResult.breakdown.map(b=>(
                        <div key={b.name} style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'rgba(255,255,255,0.6)'}}>
                          <span>{b.name}</span>
                          <span style={{fontWeight:700,color:b.value>0?'#86efac':'rgba(255,255,255,0.3)'}}>{b.value}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={()=>{
                        setPlayAlongResult(null)
                        setPlayAlongInputs(['','',''])
                        setPlayAlongConfirmed([null,null,null])
                        setPlayAlongSuggestions([[],[],[]])
                        setPlayAlongError('')
                      }}
                      style={{background:'rgba(255,255,255,0.05)',border:'1px solid rgba(255,255,255,0.1)',borderRadius:6,padding:'7px 0',fontSize:12,fontWeight:700,color:'rgba(255,255,255,0.4)',cursor:'pointer',fontFamily:'inherit'}}
                    >
                      Try again
                    </button>
                  </div>
                )}

              </div>
            ) : (
              <div style={{display:'flex',flexDirection:'column',gap:6}}>
                <div style={{fontSize:10,fontWeight:700,color:'var(--color-muted)',textTransform:'uppercase',letterSpacing:'.08em',paddingBottom:6,borderBottom:'1px solid var(--color-rule)'}}>Pick up to 3 players</div>
                {[0,1,2].map((idx,i)=>(
                  <div key={idx}>
                    {i>0&&<div style={{height:'1px',background:'var(--color-rule)',margin:'0 0 6px'}}/>}
                    <PlayerInputRow
                      idx={idx} value={playerInputs[idx]}
                      confirmed={!!confirmedPlayers[idx]} suggestions={suggestions[idx]} loading={namesLoading}
                      active={idx===0||!!confirmedPlayers[idx-1]}
                      onChange={val=>onInputChange(idx,val)} onConfirm={name=>confirmSuggestion(idx,name)}
                      onClear={()=>{
                        setPlayerInputs(prev=>{const n=[...prev];n[idx]='';return n})
                        setConfirmedPlayers(prev=>{const n=[...prev];n[idx]=null;return n})
                        setSuggestions(prev=>{const n=[...prev];n[idx]=[];return n})
                      }}
                    />
                  </div>
                ))}
                {inputError&&<div role="alert" style={{fontSize:12,color:'var(--color-error)',fontWeight:600,padding:'0 4px'}}>{inputError}</div>}
                <div style={{paddingTop:8}}>
                  <button
                    onClick={submitShot}
                    disabled={confirmedPlayers.every(p=>!p)||isAnimating}
                    style={{
                      width:'100%',
                      background:confirmedPlayers.every(p=>!p)||isAnimating?'rgb(255 255 255 / .08)':'var(--color-accent-2)',
                      color:confirmedPlayers.every(p=>!p)||isAnimating?'rgb(255 255 255 / .35)':'var(--color-accent-ink)',
                      border:'none',
                      borderRadius:100,padding:'12px 0',
                      fontSize:15,fontWeight:800,cursor:confirmedPlayers.every(p=>!p)||isAnimating?'default':'pointer',fontFamily:'inherit',
                      transition:'background 0.2s, color 0.2s',display:'block',
                    }}
                  >
                    {isAnimating?'In flight…':'Take Shot'}
                  </button>
                </div>
              </div>
            )}

            </div>{/* end bottom section */}
          </div>

          {/* Right panel — overall score + hole view */}
          {/* Island daily (Closest to the pin): end the lake level with Take Shot */}
          <div style={{flex:7,minWidth:0,display:'flex',flexDirection:'column',padding:dailyMode&&currentHole?.isIsland?'12px 8px 44px':'12px 8px 8px',gap:8}}>
            {/* Header: overall score + rules button — same height as scorecard */}
            <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',flexShrink:0,height:72,paddingTop:6}}>
              <div style={{display:'flex',flexDirection:'column',alignItems:'center',visibility:driveMode||dailyMode?'hidden':undefined}}>
                <div style={{fontSize:10,fontWeight:700,color:tournamentMode?'#c9a84c':'var(--color-muted)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:2}}>
                  {tournamentMode?(TOURNAMENTS.find(t=>t.id===tournamentId)?.name??'Tournament'):'Overall'}
                </div>
                {tournamentMode ? (()=>{
                  const ts=tournamentStartScore+vsPar
                  const tsStr=ts===0?'E':ts>0?`+${ts}`:String(ts)
                  return <div data-testid="golf-overall-score" style={{fontSize:28,fontWeight:800,letterSpacing:'-0.03em',fontVariantNumeric:'tabular-nums',lineHeight:1,color:ts<0?'var(--color-success)':ts>0?'var(--color-error)':'var(--color-ink)'}}>{tsStr}</div>
                })() : (
                  <div data-testid="golf-overall-score" style={{fontSize:28,fontWeight:800,letterSpacing:'-0.03em',fontVariantNumeric:'tabular-nums',lineHeight:1,color:h2hStep==='playing'&&multiMode!=='team-scramble'&&multiMode!=='team-alt'?'var(--color-ink)':vsPar<0?'var(--color-success)':vsPar>0?'var(--color-error)':'var(--color-ink)'}}>
                    {h2hStep==='playing'&&multiMode!=='team-scramble'&&multiMode!=='team-alt' ? (matchScore===0?'AS':matchScore>0?`${matchScore} UP`:`${Math.abs(matchScore)} DN`) : (vsParStr??'E')}
                  </div>
                )}
              </div>
              <button data-testid="golf-rules-btn" aria-label="How to play" onClick={()=>setShowRules(true)} style={{background:'transparent',border:'none',padding:0,margin:-11,width:44,height:44,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'inherit',flexShrink:0}}>
                <span aria-hidden="true" style={{border:'1px solid rgb(255 255 255 / .16)',color:'var(--color-muted)',fontSize:11,fontWeight:600,display:'flex',alignItems:'center',justifyContent:'center',width:22,height:22,borderRadius:'50%',boxSizing:'border-box'}}>?</span>
              </button>
            </div>
            {/* Hole view */}
            {currentHole && (()=>{
              const isReal = courseMode==='real' && !anyDaily
              const cvYScale = isReal ? (selectedCourse==='augusta' ? AUGUSTA_YSCALE[currentHole.number] : selectedCourse==='wii-golf' ? WII_GOLF_YSCALE[currentHole.number] : PEBBLE_YSCALE[currentHole.number]) : undefined
              return (
                <div style={{flex:1,minHeight:0,position:'relative'}}>
                  {driveMode ? <DriveFairway pos={displayPos} landed={shotResult?shotResult.total:null} max={Math.max(DRIVE_SCALE, Math.ceil(currentHole.distance/50)*50)} /> : <CourseView
                    hole={currentHole}
                    displayBallPos={displayPos}
                    preAnimBallPos={preAnimBallPos}
                    arcOffset={arcOffset}
                    isAnimating={isAnimating}
                    strokes={strokes}
                    maxRangePos={!pastPin && club==='driver' && remaining > clubMax && !(selectedCourse==='wii-golf' && currentHole && WII_GOLF_BRANCHES[currentHole.number]) ? ballPos + clubMax : undefined}
                    imageUrl={isReal ? (selectedCourse==='augusta' ? `/holes/augusta/hole_${String(currentHole.number).padStart(2,'0')}.png?v=21` : selectedCourse==='wii-golf' ? `/holes/wii-golf/wii-golf-${currentHole.number}.png` : `/holes/hole_${String(currentHole.number).padStart(2,'0')}.png`) : undefined}
                    imageRotation={isReal ? (PEBBLE_PHOTO_ROTATIONS[currentHole.number] ?? 0) : undefined}
                    realYScale={cvYScale}
                    realTeePos={isReal ? fracToSVG((selectedCourse==='augusta'?AUGUSTA_POSITIONS:selectedCourse==='wii-golf'?wiiActiveLookup:HOLE_POSITIONS)[currentHole.number].teeFrac, cvYScale!) : undefined}
                    realGreenPos={isReal ? fracToSVG((selectedCourse==='augusta'?AUGUSTA_POSITIONS:selectedCourse==='wii-golf'?wiiActiveLookup:HOLE_POSITIONS)[currentHole.number].greenFrac, cvYScale!) : undefined}
                    hidePin={driveMode || (isReal && selectedCourse==='wii-golf' && WII_GOLF_HIDEPIN.has(currentHole.number))}
                    realWaypoints={isReal ? ((selectedCourse==='augusta'?AUGUSTA_POSITIONS:selectedCourse==='wii-golf'?wiiActiveLookup:HOLE_POSITIONS)[currentHole.number].waypointFracs ?? []).map(f=>fracToSVG(f, cvYScale!)) : undefined}
                    realPostFork={isReal && selectedCourse==='wii-golf' ? wiiRealPostFork : undefined}
                    imageZoom={isReal && selectedCourse==='wii-golf' ? (WII_GOLF_IMAGEZOOM[currentHole.number] ?? 1) : 1}
                    imageShiftX={isReal && selectedCourse==='wii-golf' ? (WII_GOLF_IMAGESHIFTX[currentHole.number] ?? 0) : 0}
                    imageShiftY={isReal && selectedCourse==='wii-golf' ? (WII_GOLF_IMAGESHIFTY[currentHole.number] ?? 0) : 0}
                    useMeet={!isReal}
                    noBg
                    oppBallPos={h2hStep==='playing'&&h2hOppRemaining!==null ? (h2hOppPastPin?currentHole.distance+h2hOppRemaining:currentHole.distance-h2hOppRemaining) : undefined}
                    myBallColor={h2hStep==='playing'?'white':undefined}
                  myBallRing={h2hStep==='playing'?'#22c55e':undefined}
                    oppBallColor={h2hStep==='playing'?'#fbbf24':undefined}
                  />}
                </div>
              )
            })()}
          </div>

        </div>
      </div>
    </div>
  )
}

// ── Bunker MC panel ────────────────────────────────────────────────────────────

function BunkerPanel({bq,onAnswer}:{bq:BunkerQ;onAnswer:(idx:number)=>void}){
  return(
    <div className="fg-res-slot">
      <div className="fg-res" data-tone="warning" data-testid="golf-bunker-q">
        <div>
          <div className="fg-res-label"><ResIcon name="sand"/>Sand trap · Answer to play on</div>
          <div className="fg-res-q">{bq.q}</div>
          <div className="fg-res-note">Wrong answer means a bad lie next shot</div>
        </div>
        <div className="fg-res-opts">
          {bq.opts.map((opt,i)=>(
            <button key={i} className="fg-res-opt" onClick={()=>onAnswer(i)}>
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Lie result panel ──────────────────────────────────────────────────────────

function LieResultPanel({result,onContinue}:{result:'good'|'bad';onContinue:()=>void}){
  const good = result==='good'
  return(
    <div className="fg-res-slot">
      <div className="fg-res" data-tone={good?'success':'warning'} data-testid="golf-lie-result">
        <div>
          <div className="fg-res-head"><ResIcon name={good?'check':'alert'}/>{good?'Good lie':'Bad lie'}</div>
          <div className="fg-res-sub">
            {good
              ? 'Correct answer. Your next shot plays normally from the sand.'
              : 'Wrong answer. Bad lie: next category is harder.'}
          </div>
        </div>
        <button className="fg-res-btn" autoFocus onClick={onContinue}>Play from the bunker</button>
      </div>
    </div>
  )
}

// ── Gimme panel ───────────────────────────────────────────────────────────────

function GimmePanel({remaining,onAccept}:{remaining:number;onAccept:()=>void}){
  return(
    <div className="fg-res-slot">
      <div className="fg-res" data-tone="success">
        <div>
          <div className="fg-res-head"><ResIcon name="hand"/>Gimme</div>
          <div className="fg-res-sub">
            {remaining === 0 ? 'Ball is at the pin' : `${remaining} yds from the pin`}, close enough to concede. Counts as +1 stroke.
          </div>
        </div>
        <button className="fg-res-btn" autoFocus onClick={onAccept}>Pick it up</button>
      </div>
    </div>
  )
}

// ── Course view ────────────────────────────────────────────────────────────────

function CourseView({hole,displayBallPos,preAnimBallPos,arcOffset,isAnimating,strokes,maxRangePos,imageUrl,imageRotation,imageZoom=1,imageShiftX=0,imageShiftY=0,realYScale,realTeePos,realGreenPos,realWaypoints,realPostFork,oppBallPos,myBallColor,myBallRing,oppBallColor,useCover=false,useMeet=false,noBg=false,hidePin=false}:{
  hole:Hole; displayBallPos:number; preAnimBallPos:number; arcOffset:number; isAnimating:boolean; strokes:number; maxRangePos?:number; imageUrl?:string; imageRotation?:number; imageZoom?:number; imageShiftX?:number; imageShiftY?:number; realYScale?:number; useCover?:boolean; useMeet?:boolean; noBg?:boolean; hidePin?:boolean
  realTeePos?:{x:number;y:number}; realGreenPos?:{x:number;y:number}; realWaypoints?:{x:number;y:number}[]; realPostFork?:{atYards:number; fork:{x:number;y:number}; waypoints?:{x:number;y:number}[]}; oppBallPos?:number; myBallColor?:string; myBallRing?:string; oppBallColor?:string
}){
  const outerRef = useRef<HTMLDivElement>(null)
  // Drawn island hole: grow the viewBox upward to the box's shape, so the lake fills the column top to bottom
  const islandFill = !imageUrl && noBg && !!hole.isIsland
  const [islandH, setIslandH] = useState(165)
  useEffect(() => {
    if (!outerRef.current || !islandFill) return
    const el = outerRef.current
    const update = () => { const w = el.clientWidth, h = el.clientHeight; if (w && h) setIslandH(Math.max(165, Math.round(70 * h / w))) }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [islandFill])
  const viewTop = islandFill ? 155 - islandH : -10
  // ...and stretch the tee-to-green line up the taller box, so the green sits near the top of the lake
  const islandGreenY = viewTop + 3 + Math.round((20 / hole.distance) * 131) + 12
  // Real course: build path directly from calibrated tee → waypoints → green
  // Generated course: use PEBBLE_BEACH path as-is
  const effectivePath = useMemo<HolePath>(()=>{
    if(!realTeePos||!realGreenPos) {
      const pts = hole.path.pts
      if (!islandFill || hole.path.postFork || pts.length < 2) return hole.path
      const teeY = pts[0].y, greenY = pts[pts.length-1].y
      const k = teeY > greenY ? Math.max(1, (teeY - islandGreenY) / (teeY - greenY)) : 1
      return {pts: pts.map(p => ({...p, y: teeY - (teeY - p.y) * k}))}
    }
    if (realPostFork) {
      const prePts = [realTeePos, ...(realWaypoints ?? []), realPostFork.fork]
      const postPts = [realPostFork.fork, ...(realPostFork.waypoints ?? []), realGreenPos]
      return {pts: prePts, postFork: {atYards: realPostFork.atYards, pts: postPts}}
    }
    const pts = [realTeePos, ...(realWaypoints ?? []), realGreenPos]
    return {pts}
  },[hole.path,realTeePos,realGreenPos,realWaypoints,realPostFork,islandFill,islandGreenY])

  // displayBallPos is yards-from-tee; past-pin if > hole.distance
  const ballTeePosForLabels = Math.min(displayBallPos, hole.distance)
  const {x:ballX,y:ballY} = yardToSVG(displayBallPos, hole.distance, effectivePath)
  const finalBallX = ballX + arcOffset
  const {x:swingX,y:swingY} = yardToSVG(preAnimBallPos, hole.distance, effectivePath)

  const yardToY=(d:number)=>{ const {y}=yardToSVG(d,hole.distance,effectivePath);return y }
  const yardToX=(d:number)=>{ const {x}=yardToSVG(d,hole.distance,effectivePath);return x }

  const teePos  = yardToSVG(0, hole.distance, effectivePath)
  const holePos = holeXY(effectivePath)
  const endAngle = pathEndAngle(effectivePath)
  const fairwayD = pathToD(effectivePath.pts, effectivePath.postFork)

  const rot = imageRotation ?? 0
  const labelFs = imageUrl ? 8 : 4.5
  const iconFs  = imageUrl ? 6 : 4
  const bHalf   = imageUrl ? 14 : 8
  const bSingle = imageUrl ? 14 : 8
  const bDouble = imageUrl ? 22 : 13
  const ballR   = imageUrl ? 3.5 : 3.2

  // Measure parent and compute inner photo size so rounded corners follow the actual image edges
  const [innerSize, setInnerSize] = useState<{w:number;h:number}|null>(null)
  useEffect(() => {
    if (!outerRef.current || !imageUrl || !realYScale) { setInnerSize(null); return }
    const el = outerRef.current
    const aspectWH = 100 / realYScale
    const update = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (w === 0 || h === 0) return
      const widthIfHeightBound = h * aspectWH
      if (widthIfHeightBound <= w) setInnerSize({ w: Math.round(widthIfHeightBound), h: Math.round(h) })
      else setInnerSize({ w: Math.round(w), h: Math.round(w / aspectWH) })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [imageUrl, realYScale])

  return (
    <div ref={outerRef} style={{userSelect:'none',height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',position:'relative'}}>
      <div style={{
        position:'relative', display:'flex', flexDirection:'column',
        borderRadius: 36, overflow:'hidden',
        background: imageUrl&&!noBg?'#0a0f1e':undefined,
        transform: (imageShiftX||imageShiftY) ? `translate(${imageShiftX}%,${imageShiftY}%)` : undefined,
        ...(imageUrl ? (innerSize
          ? { width: innerSize.w, height: innerSize.h, flex:'0 0 auto' }
          : { width:'100%', height:'100%' })
          : { flex:1, width:'100%' }),
      }}>

      {/* Real course photo */}
      {imageUrl && (
        <img src={imageUrl} alt="" style={{
          position:'absolute', inset:0,
          width:'100%', height:'100%',
          objectFit: useCover ? 'cover' : 'contain', objectPosition:'center',
          transform:`rotate(${rot}deg) scale(${imageZoom})`,
          transformOrigin:'center center',
        }}/>
      )}
      {/* Minimal scrim — just enough to keep labels readable without darkening bunkers */}
      {imageUrl && <div style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.05)',pointerEvents:'none'}}/>}

      <svg width="100%" height="100%" viewBox={imageUrl ? `0 0 100 ${realYScale??260}` : noBg ? `15 ${viewTop} 70 ${islandFill ? islandH : 165}` : "0 -10 100 165"} preserveAspectRatio={imageUrl ? (useCover ? "xMidYMid slice" : "xMidYMid meet") : (useMeet ? "xMidYMid meet" : "xMidYMid slice")} style={{display:'block',flex:1,position:'relative'}}>
        <defs>
          <linearGradient id="fairway" x1="0" y1="35" x2="0" y2="255" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1a4a1a"/>
            <stop offset="100%" stopColor="#2d6a2d"/>
          </linearGradient>
          <linearGradient id="sand" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#c8a96e"/>
            <stop offset="100%" stopColor="#a8843e"/>
          </linearGradient>
        </defs>

        {/* Generated-course-only: rough background + fairway + bunker fills */}
        {!imageUrl && !noBg && <rect x={0} y={-10} width={100} height={175} fill="#0f2e0f" opacity={0.6}/>}
        {!imageUrl && !hole.isIsland && <path d={fairwayD} stroke="url(#fairway)" strokeWidth={24} fill="none" strokeLinecap="butt"/>}
        {/* Real course: faint path line so ball trajectory is visible */}
        {imageUrl && effectivePath.postFork && (() => {
          // Draw the active sub-route segment (fork → green) with a bright cyan line so the new path is unmistakable.
          // The pre-fork segment stays subtle since the player has already traveled that part.
          const preD = bezierSegmentD(effectivePath.pts)
          const postD = catmullRomToD(effectivePath.postFork.pts)
          return (
            <>
              <path d={preD} stroke="rgba(255,255,255,0.3)" strokeWidth={2} fill="none" strokeLinecap="round" strokeDasharray="4 4"/>
              <path d={postD} stroke="#22d3ee" strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray="6 4" opacity={0.92}/>
            </>
          )
        })()}
        {imageUrl && !effectivePath.postFork && <path d={fairwayD} stroke="rgba(255,255,255,0.25)" strokeWidth={2} fill="none" strokeLinecap="round" strokeDasharray="4 4"/>}
{!imageUrl && !hole.isIsland && hole.bunkers.map((b,i)=>{
          const midYards = (b.start+b.end)/2
          const midPos   = yardToSVG(midYards,hole.distance,hole.path)
          const sideX    = b.start%20<10 ? midPos.x-9 : midPos.x+9
          return <ellipse key={i} cx={sideX} cy={midPos.y} rx={6} ry={3.5} fill="url(#sand)" opacity={0.85}/>
        })}

        {/* Island green: rounded-rect water with wavy sides */}
        {!imageUrl && hole.isIsland && (()=>{
          const x1=18, x2=82
          const islandR = Math.round((20 / hole.distance) * 131)
          const yT=islandFill ? viewTop+3 : holePos.y-(islandR+8), yB=teePos.y-8
          const r=12   // large corner radius
          const amp=2  // gentle wave amplitude on straight sections
          const eL=x2-r-(x1+r)  // usable horizontal edge length
          const eV=yB-r-(yT+r)  // usable vertical edge length

          // Rounded rect with one S-wave per side (2 quadratic beziers) + arc corners
          const pathD=[
            `M ${x1+r},${yT}`,
            `Q ${x1+r+eL*.25},${yT-amp} ${x1+r+eL*.5},${yT}`,
            `Q ${x1+r+eL*.75},${yT+amp} ${x2-r},${yT}`,
            `A ${r} ${r} 0 0 1 ${x2},${yT+r}`,
            `Q ${x2+amp},${yT+r+eV*.25} ${x2},${yT+r+eV*.5}`,
            `Q ${x2-amp},${yT+r+eV*.75} ${x2},${yB-r}`,
            `A ${r} ${r} 0 0 1 ${x2-r},${yB}`,
            `Q ${x2-r-eL*.25},${yB+amp} ${x2-r-eL*.5},${yB}`,
            `Q ${x2-r-eL*.75},${yB-amp} ${x1+r},${yB}`,
            `A ${r} ${r} 0 0 1 ${x1},${yB-r}`,
            `Q ${x1-amp},${yB-r-eV*.25} ${x1},${yB-r-eV*.5}`,
            `Q ${x1+amp},${yB-r-eV*.75} ${x1},${yT+r}`,
            `A ${r} ${r} 0 0 1 ${x1+r},${yT} Z`,
          ].join(' ')

          return (
            <g>
              <path d={pathD} fill="#1a3f8f" opacity={0.88}/>
              <path d={pathD} fill="none" stroke="#3b82f6" strokeWidth={0.7} opacity={0.45}/>
            </g>
          )
        })()}

        {/* Water hazards — blob only for generated, emoji label for both (suppressed on island holes) */}
        {!hole.isIsland && hole.hazards.map((hz, hi) => {
          const yt=yardToY(hz.end)
          const yb=yardToY(hz.start)
          const cx=yardToX((hz.start+hz.end)/2)
          const halfH=(yb-yt)/2
          const halfW=10
          const waterPath=`M ${cx},${yt}
            C ${cx+halfW+3},${yt+2} ${cx+halfW+4},${yb-halfH*0.3} ${cx+halfW},${yb}
            C ${cx+halfW-3},${yb+2} ${cx-halfW+3},${yb+2} ${cx-halfW},${yb}
            C ${cx-halfW-4},${yb-halfH*0.3} ${cx-halfW-3},${yt+2} ${cx},${yt} Z`
          return <g key={hi}>
            {!imageUrl && <>
              <path d={waterPath} fill="#1d4ed8" opacity={0.85}/>
              <path d={waterPath} fill="none" stroke="#3b82f6" strokeWidth={0.8} opacity={0.5}/>
              <ellipse cx={cx} cy={(yt+yb)/2} rx={halfW*0.5} ry={halfH*0.25} fill="none" stroke="rgba(147,197,253,0.3)" strokeWidth={0.5}/>
            </>}
            <text x={cx} y={(yt+yb)/2+1.5} fontSize={iconFs} fill="rgba(255,255,255,0.7)" textAnchor="middle" fontWeight="bold">💧</text>
          </g>
        })}

        {/* Max range indicator */}
        {maxRangePos !== undefined && maxRangePos < hole.distance && (()=>{
          const {x:mx,y:my} = yardToSVG(maxRangePos, hole.distance, effectivePath)
          const pw = imageUrl ? 28 : 13; const ph = imageUrl ? 9 : 4.5
          const rightSpace = 100 - mx; const leftSpace = mx
          const px = rightSpace >= leftSpace ? mx + 16 : mx - pw - 16
          const py = my - ph/2
          return (
            <g opacity={0.95}>
              <line x1={mx-16} y1={my} x2={mx+16} y2={my} stroke="#f97316" strokeWidth={2} strokeDasharray="3,2" strokeLinecap="round"/>
              <rect x={px} y={py} width={pw} height={ph} rx={ph/2} fill="rgba(120,50,0,0.92)" stroke="#f97316" strokeWidth={0.9}/>
              <text x={px+pw/2} y={py+ph*0.73} fontSize={labelFs*0.88} fill="#fed7aa" textAnchor="middle" fontWeight="bold">max</text>
            </g>
          )
        })()}

        {/* Generated-course-only: tee box + big green circles */}
        {!imageUrl && (
          <g transform={`rotate(${endAngle}, ${teePos.x}, ${teePos.y})`}>
            <rect x={teePos.x-8} y={teePos.y-2} width={16} height={4} rx={1.5} fill="#4ade80" opacity={0.9}/>
          </g>
        )}
        {!imageUrl && <>
          {hole.isIsland && (()=>{
            // Scale green/shore radii so they visually match the 20-yd safe landing zone
            const islandR = Math.round((20 / hole.distance) * 131)
            return <>
              <circle cx={holePos.x} cy={holePos.y} r={islandR + 2} fill="#c8a96e" opacity={0.7}/>
              <circle cx={holePos.x} cy={holePos.y} r={Math.max(8, islandR - 3)} fill="#16a34a"/>
              <circle cx={holePos.x} cy={holePos.y} r={Math.max(5, islandR - 6)} fill="#22c55e" opacity={0.6}/>
            </>
          })()}
          {!hole.isIsland && <>
            <circle cx={holePos.x} cy={holePos.y} r={11} fill="#16a34a"/>
            <circle cx={holePos.x} cy={holePos.y} r={8} fill="#22c55e" opacity={0.6}/>
          </>}
        </>}

        {/* Flag — always shown so players know where the pin sits in the SVG */}
        {!hidePin && <>
        <circle cx={holePos.x} cy={holePos.y} r={2.8} fill="#0a0f1e"/>
        <line x1={holePos.x} y1={holePos.y} x2={holePos.x} y2={holePos.y-17} stroke="rgba(255,255,255,0.7)" strokeWidth={0.7}/>
        <polygon points={`${holePos.x},${holePos.y-17} ${holePos.x+11},${holePos.y-13} ${holePos.x},${holePos.y-8}`} fill="#dc2626"/>
        </>}


        {/* Swing animation — grip to the right, shaft sweeps from tee-side through ball toward hole */}
        {isAnimating&&(
          <g transform={`translate(${swingX-10},${swingY})`}>
            <g className="club-swing">
              {/* Shaft pointing right toward ball */}
              <line x1={0} y1={0} x2={10} y2={0} stroke="rgba(200,210,220,0.9)" strokeWidth={1} strokeLinecap="round"/>
              {/* Club head — perpendicular at shaft end, one side only (face toward hole = -y) */}
              <line x1={10} y1={-3} x2={10} y2={1} stroke="rgba(200,210,220,0.9)" strokeWidth={2} strokeLinecap="round"/>
            </g>
            {/* Impact flash at ball position */}
            <circle className="impact-flash" cx={10} cy={0} r={3} fill="rgba(255,255,255,0.65)"/>
          </g>
        )}

        {/* Ball trail */}
        {isAnimating&&(
          <circle cx={finalBallX} cy={ballY+ballR*2.5} rx={ballR*0.6} ry={ballR*0.25} fill="rgba(255,255,255,0.15)"/>
        )}

        {/* Opponent ball */}
        {oppBallPos!==undefined&&(()=>{
          const {x:ox0,y:oy}=yardToSVG(oppBallPos,hole.distance,effectivePath)
          // Shift the opponent's ball sideways when it sits on top of yours (e.g. both on the tee)
          const ox=Math.abs(oppBallPos-displayBallPos)<3 ? ox0-ballR*2.2 : ox0
          return(<>
            <ellipse cx={ox} cy={oy+ballR*0.6} rx={ballR} ry={ballR*0.4} fill="rgba(0,0,0,0.3)"/>
            <circle cx={ox} cy={oy} r={ballR} fill={oppBallColor??'#ef4444'}/>
          </>)
        })()}

        {/* My ball */}
        <ellipse cx={finalBallX} cy={ballY+ballR*0.6} rx={ballR} ry={ballR*0.4} fill="rgba(0,0,0,0.3)"/>
        <circle cx={finalBallX} cy={ballY} r={ballR} fill={myBallColor??'white'} stroke={myBallRing} strokeWidth={myBallRing?1:undefined}/>
        {isAnimating&&(
          <circle cx={finalBallX} cy={ballY} r={ballR*1.4} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={0.8}/>
        )}

        {/* Distance labels per hazard — pill style */}
        {!hole.isIsland && displayBallPos <= hole.distance && hole.hazards.map((hz, hi) => {
          const distToNear = Math.round(hz.start - ballTeePosForLabels)
          const distToFar  = Math.round(hz.end   - ballTeePosForLabels)
          if(distToFar <= 0) return null
          const mid = yardToSVG((hz.start + hz.end) / 2, hole.distance, effectivePath)
          const rangeText = distToNear > 0 ? `${distToNear}–${distToFar}` : `–${distToFar}`
          const fs = labelFs * 0.85
          const pw = imageUrl ? 40 : 20; const ph = imageUrl ? 10 : 5
          const px = mid.x > 50 ? mid.x - pw - 6 : mid.x + 6; const py = mid.y - ph/2
          return (
            <g key={hi}>
              <rect x={px} y={py} width={pw} height={ph} rx={ph/2} fill="rgba(23,50,110,0.88)" stroke="#60a5fa" strokeWidth={0.9}/>
              <text x={px+pw/2} y={py+ph*0.73} fontSize={fs} fill="#bfdbfe" textAnchor="middle" fontWeight="bold">🌊 {rangeText}</text>
            </g>
          )
        })}
        {displayBallPos <= hole.distance && hole.bunkers.map((b,i)=>{
          const distToNear = Math.round(b.start - ballTeePosForLabels)
          const distToFar  = Math.round(b.end   - ballTeePosForLabels)
          if(distToFar <= 0 || ballTeePosForLabels >= b.start) return null
          const mid = yardToSVG((b.start + b.end) / 2, hole.distance, effectivePath)
          const rangeText = `${distToNear}–${distToFar}`
          const fs = labelFs * 0.85
          const pw = imageUrl ? 40 : 20; const ph = imageUrl ? 10 : 5
          const onRight = b.side ? b.side === 'right' : mid.x <= 50
          const px = onRight ? mid.x + 6 : mid.x - pw - 6; const py = mid.y - ph/2
          return (
            <g key={i}>
              <rect x={px} y={py} width={pw} height={ph} rx={ph/2} fill="rgba(210,170,80,0.92)" stroke="#92600a" strokeWidth={0.9}/>
              <text x={px+pw/2} y={py+ph*0.73} fontSize={fs} fill="#3a2000" textAnchor="middle" fontWeight="bold">🏖️ {rangeText}</text>
            </g>
          )
        })}
      </svg>
      </div>
    </div>
  )
}

// ── Scorecard ──────────────────────────────────────────────────────────────────

function ScoreCell({score,par}:{score:number;par:number}){
  const diff=score-par
  const outer={display:'flex',alignItems:'center',justifyContent:'center',width:18,height:18}
  const num={display:'flex',alignItems:'center',justifyContent:'center',fontSize:10,fontWeight:800,fontVariantNumeric:'tabular-nums'}
  if(diff<=-2) return(
    <div style={{...outer,borderRadius:'50%',border:'2px solid #22c55e'}}>
      <div style={{...num,width:11,height:11,borderRadius:'50%',border:'1.5px solid #22c55e',color:'white'}}>{score}</div>
    </div>
  )
  if(diff===-1) return(
    <div style={{...outer,...num,borderRadius:'50%',background:'#22c55e',color:'#0a0f1e'}}>{score}</div>
  )
  if(diff===0) return(
    <div style={{...outer,...num,color:'white'}}>{score}</div>
  )
  if(diff===1) return(
    <div style={{...outer,...num,background:'#ef4444',borderRadius:3,color:'white'}}>{score}</div>
  )
  return(
    <div style={{...outer,borderRadius:3,border:'2px solid #ef4444'}}>
      <div style={{...num,width:11,height:11,borderRadius:2,background:'#ef4444',color:'white'}}>{score}</div>
    </div>
  )
}

const COURSE_LOGOS: Record<string,string> = {
  'augusta':     '/course-logos/augusta.png',
  'pebble-beach':'/course-logos/pebble-beach.png',
  'wii-golf':    '/course-logos/wii-golf.png',
}

const TB_LOGO_SVG = (
  <svg width="100%" height="100%" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="32" height="32" rx="7" fill="#0a0f1e"/>
    <rect x="0" y="0" width="28" height="4" fill="#e2e8f0"/>
    <rect x="24" y="4" width="4" height="28" fill="#e2e8f0"/>
    <line x1="4"  y1="4" x2="2"  y2="32" stroke="#334155" strokeWidth="0.8"/>
    <line x1="9"  y1="4" x2="7"  y2="32" stroke="#334155" strokeWidth="0.8"/>
    <line x1="14" y1="4" x2="12" y2="32" stroke="#334155" strokeWidth="0.8"/>
    <line x1="19" y1="4" x2="17" y2="32" stroke="#334155" strokeWidth="0.8"/>
    <line x1="0" y1="9"  x2="24" y2="9"  stroke="#334155" strokeWidth="0.8"/>
    <line x1="0" y1="14" x2="24" y2="14" stroke="#334155" strokeWidth="0.8"/>
    <line x1="0" y1="19" x2="24" y2="19" stroke="#334155" strokeWidth="0.8"/>
    <line x1="0" y1="24" x2="24" y2="24" stroke="#334155" strokeWidth="0.8"/>
    <circle cx="17" cy="15" r="6.2" fill="white"/>
    <circle cx="17" cy="15" r="7.2" fill="none" stroke="#dc2626" strokeWidth="1.5" opacity="0.5"/>
    <defs>
      <clipPath id="sc-ball-clip"><circle cx="17" cy="15" r="6.1"/></clipPath>
      <path id="sc-cl-star" d="M0,-4 L0.95,-1.31 L3.8,-1.24 L1.53,0.5 L2.35,3.24 L0,1.6 L-2.35,3.24 L-1.53,0.5 L-3.8,-1.24 L-0.95,-1.31 Z" fill="#dc2626"/>
    </defs>
    <g clipPath="url(#sc-ball-clip)">
      <use href="#sc-cl-star" transform="translate(16.5,12.5)"/>
      <use href="#sc-cl-star" transform="translate(13,17.5)"/>
      <use href="#sc-cl-star" transform="translate(21,17.5)"/>
    </g>
  </svg>
)

// Share a result straight to WhatsApp or X, or copy the link (sits under the main share button)
function ShareTargets({text,url,testId}:{text:string;url:string;testId?:string}){
  const [copied,setCopied] = useState(false)
  const btn:React.CSSProperties = {flex:1,minWidth:0,height:44,borderRadius:999,display:'flex',alignItems:'center',justifyContent:'center',gap:7,
    background:'rgb(255 255 255 / .06)',border:'1px solid var(--color-rule)',color:'var(--color-ink)',fontSize:14,fontWeight:700,fontFamily:'inherit',cursor:'pointer',textDecoration:'none'}
  const wa = `https://wa.me/?text=${encodeURIComponent(text+'\n'+url)}`
  const x  = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
  return(
    <div data-testid={testId} style={{display:'flex',gap:8,width:'100%'}}>
      <a href={wa} target="_blank" rel="noopener noreferrer" style={btn} aria-label="Share on WhatsApp">
        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden><path fill="#25d366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z"/><path fill="#fff" d="M16.9 14.3c-.3-.1-1.6-.8-1.8-.9-.3-.1-.4-.1-.6.1l-.8 1c-.2.2-.3.2-.6.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-2c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.6-.7 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.2-.3-.2-.6-.4Z"/></svg>
        WhatsApp
      </a>
      <a href={x} target="_blank" rel="noopener noreferrer" style={btn} aria-label="Post on X">
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M17.8 2h3.4l-7.4 8.5L22.5 22h-6.8l-5.3-7-6.1 7H.9l7.9-9L.5 2h7l4.8 6.4L17.8 2Zm-1.2 18h1.9L6.6 3.9H4.6l12 16.1Z"/></svg>
        Post
      </a>
      <button type="button" style={btn} aria-label="Copy link" onClick={()=>{
        navigator.clipboard?.writeText(url).then(()=>{ setCopied(true); setTimeout(()=>setCopied(false),2000) }).catch(()=>{})
      }}>
        {copied ? 'Copied' : <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>Link</>}
      </button>
    </div>
  )
}

function Scorecard({holes,scores,currentIdx,course,h2hHoleResults,h2hHoleStrokes,oppLabel}:{
  holes:Hole[];scores:(number|null)[];currentIdx:number;course?:string;h2hHoleResults?:('W'|'L'|'H')[]
  h2hHoleStrokes?:{me:number;opp:number}[];oppLabel?:string
}){
  // H2H: four rows (HOLE, PAR, YOU, opponent) in the same 60px as the three solo rows
  const h2hRows = !!h2hHoleStrokes
  const ROW_H = h2hRows ? 15 : 20
  const COL_W = 28
  const LABEL_W = 46
  const rowBorder = '1px solid var(--color-rule)'
  const logoSrc = course ? COURSE_LOGOS[course] : undefined
  const GRID_H = 60

  const scrollRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scroll = scrollRef.current
    const container = containerRef.current
    if (!scroll || !container) return
    const availW = container.clientWidth
    const totalW = holes.length * COL_W
    const maxScroll = Math.max(0, totalW - availW)
    const desiredScroll = currentIdx * COL_W - Math.floor((availW - COL_W) / 2)
    scroll.scrollLeft = Math.max(0, Math.min(desiredScroll, maxScroll))
  }, [currentIdx, holes.length])

  return(
    <div style={{padding:'6px 0',display:'flex',alignItems:'center',gap:8}}>
      {course === 'random' ? (
        <div style={{width:GRID_H,height:GRID_H,flexShrink:0}}>{TB_LOGO_SVG}</div>
      ) : logoSrc ? (
        <div style={{width:GRID_H,height:GRID_H,borderRadius:'50%',background:'white',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',padding:4}}>
          <img src={logoSrc} alt={course} style={{width:'100%',height:'100%',objectFit:'contain'}} />
        </div>
      ) : null}

      <div ref={containerRef} style={{flex:1,display:'flex',minWidth:0}}>
        {/* Label column */}
        <div style={{width:LABEL_W,flexShrink:0}}>
          <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:6,fontSize:10,fontWeight:700,color:'var(--color-muted)',letterSpacing:'0.08em',borderBottom:rowBorder}}>HOLE</div>
          <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:6,fontSize:10,fontWeight:700,color:'var(--color-muted)',letterSpacing:'0.08em',borderBottom:rowBorder}}>PAR</div>
          {h2hRows ? (
            <>
              <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:6,fontSize:10,fontWeight:800,color:'#22c55e',borderBottom:rowBorder}}>YOU</div>
              <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:6,fontSize:10,fontWeight:800,color:'#fbbf24',overflow:'hidden',whiteSpace:'nowrap'}}>{oppLabel||'OPP'}</div>
            </>
          ) : (
            <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'flex-end',paddingRight:6,fontSize:10,fontWeight:700,color:'var(--color-muted)',letterSpacing:'0.08em'}}>SCORE</div>
          )}
        </div>

        {/* Scrolling hole columns */}
        <div ref={scrollRef} style={{flex:1,overflow:'hidden',display:'flex',minWidth:0}}>
          {holes.map((h,i)=>{
            const isCurrent = i === currentIdx
            return(
              <div key={i} data-current={isCurrent?'1':undefined} style={{width:COL_W,flexShrink:0,borderLeft:rowBorder,fontVariantNumeric:'tabular-nums'}}>
                <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:isCurrent?800:600,color:isCurrent?'var(--color-ink)':'var(--color-ink-2)',background:isCurrent?'rgb(255 255 255 / .08)':undefined,borderRadius:isCurrent?4:undefined,borderBottom:rowBorder,borderTop:isCurrent?'2px solid var(--color-accent-2)':'2px solid transparent'}}>
                  {h.number}
                </div>
                <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:600,color:'var(--color-muted)',borderBottom:rowBorder}}>
                  {h.par}
                </div>
                {h2hRows ? (()=>{
                  const st=h2hHoleStrokes![i]
                  const r=h2hHoleResults?.[i]
                  const cell=(n:number|undefined,won:boolean,color:string,border?:boolean)=>(
                    <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'center',borderBottom:border?rowBorder:undefined}}>
                      {n==null
                        ? <div style={{width:4,height:4,borderRadius:'50%',background:'rgba(255,255,255,0.12)'}}/>
                        : won
                          ? <div style={{display:'flex',alignItems:'center',justifyContent:'center',width:14,height:14,borderRadius:'50%',background:color,fontSize:9,fontWeight:900,color:'#0a0f1e'}}>{n}</div>
                          : <div style={{fontSize:10,fontWeight:700,color:'rgba(255,255,255,0.7)'}}>{n}</div>}
                    </div>
                  )
                  return <>
                    {cell(st?.me,r==='W','#22c55e',true)}
                    {cell(st?.opp,r==='L','#fbbf24')}
                  </>
                })() : (
                <div style={{height:ROW_H,display:'flex',alignItems:'center',justifyContent:'center'}}>
                  {h2hHoleResults && i < h2hHoleResults.length ? (
                    h2hHoleResults[i]==='W'
                      ? <div style={{display:'flex',alignItems:'center',justifyContent:'center',width:18,height:18,borderRadius:'50%',background:'#22c55e',fontSize:9,fontWeight:900,color:'#0a0f1e'}}>W</div>
                      : h2hHoleResults[i]==='L'
                        ? <div style={{display:'flex',alignItems:'center',justifyContent:'center',width:18,height:18,borderRadius:3,background:'#ef4444',fontSize:9,fontWeight:900,color:'white'}}>L</div>
                        : <div style={{fontSize:10,fontWeight:700,color:'rgba(255,255,255,0.7)'}}>H</div>
                  ) : scores[i]==null
                    ? <div style={{width:4,height:4,borderRadius:'50%',background:'rgba(255,255,255,0.12)'}}/>
                    : h2hHoleResults
                      ? <div style={{width:4,height:4,borderRadius:'50%',background:'rgba(255,255,255,0.12)'}}/>
                      : <ScoreCell score={scores[i]!} par={h.par}/>
                  }
                </div>
                )}
              </div>
            )
          })}
        </div>

      </div>
    </div>
  )
}

// ── Player input row ───────────────────────────────────────────────────────────

const PICK_ROW_H = 44

// Split a name into [before, match, after] for the typed query, using the same
// normalisation as the search so accents and apostrophes still line up.
function splitMatch(name:string,query:string):[string,string,string]{
  const q=normSearch(query)
  if(!q) return [name,'','']
  let norm=''; const map:number[]=[]
  for(let i=0;i<name.length;i++){
    const n=normSearch(name[i])
    for(let k=0;k<n.length;k++){ norm+=n[k]; map.push(i) }
  }
  const at=norm.indexOf(q)
  if(at<0) return [name,'','']
  const s=map[at], e=map[at+q.length-1]+1
  return [name.slice(0,s),name.slice(s,e),name.slice(e)]
}

const PICK_CSS = `
  .fg-pick { width:100%; min-width:0; border-radius:12px; padding:9px 12px; font-size:16px; font-weight:700; color:var(--color-ink); font-family:inherit; background:var(--color-paper-3); border:1px solid rgb(255 255 255 / .12); transition:border-color .15s, box-shadow .15s; }
  .fg-pick::placeholder { color:var(--color-muted); font-weight:600; }
  .fg-pick[aria-disabled="true"]:not(.fg-pick-done) { background:transparent; border-style:dashed; }
  .fg-pick[aria-disabled="true"]::placeholder { color:rgb(255 255 255 / .35); }
  .fg-pick:focus { border-color:var(--color-accent-2); box-shadow:0 0 0 3px color-mix(in oklch,var(--color-accent-2) 20%,transparent); }
  .fg-pick:focus::placeholder { color:transparent; }
  .fg-pick-done { background:rgb(255 255 255 / .05); border-color:rgb(255 255 255 / .08); }
  .fg-pick-clear { position:absolute; right:-6px; top:50%; transform:translateY(-50%); width:44px; height:44px; display:flex; align-items:center; justify-content:center; background:none; border:none; padding:0; color:var(--color-muted); font-size:18px; line-height:1; cursor:pointer; font-family:inherit; }
  .fg-pick-clear:hover { color:var(--color-ink); }
  .fg-pick-list { position:absolute; top:100%; left:0; right:0; z-index:50; margin-top:4px; background:var(--color-paper-3); border:1px solid var(--color-rule); border-radius:12px; box-shadow:0 24px 50px -16px rgb(0 0 0 / .6); max-height:${PICK_ROW_H*5.5}px; overflow-y:auto; overscroll-behavior:contain; }
  .fg-pick-opt { min-height:${PICK_ROW_H}px; display:flex; align-items:center; padding:0 14px; font-size:14px; font-weight:600; color:var(--color-ink-2); cursor:pointer; border-bottom:1px solid var(--color-rule); }
  .fg-pick-opt:last-child { border-bottom:none; }
  .fg-pick-opt b { color:var(--color-ink); font-weight:800; }
  .fg-pick-opt[aria-selected="true"] { background:rgb(255 255 255 / .06); box-shadow:inset 2px 0 0 var(--color-accent-2); }
  .fg-pick-empty { min-height:${PICK_ROW_H}px; display:flex; align-items:center; padding:0 14px; font-size:13px; font-weight:500; color:var(--color-muted); }
  .fg-pick-skel { height:${PICK_ROW_H}px; display:flex; align-items:center; padding:0 14px; border-bottom:1px solid var(--color-rule); }
  .fg-pick-skel:last-child { border-bottom:none; }
  .fg-pick-skel span { display:block; height:12px; border-radius:6px; background:rgb(255 255 255 / .06); }
`

// Shot, bunker, lie and gimme result card (ui-reviewer 010). The outer .fg-res-slot is the protected
// flex:1 box of the left panel; the card inside it is height:auto so it never stretches.
const RESULT_CSS = `
  .fg-res-slot { flex:1; min-height:0; display:flex; flex-direction:column; }
  .fg-res { --res:var(--color-rule); --res-ink:var(--color-ink); position:relative; overflow:hidden; background:var(--color-paper-2); border:1px solid var(--res); border-radius:16px; padding:16px 16px 16px 19px; display:flex; flex-direction:column; gap:10px; }
  .fg-res::before { content:''; position:absolute; left:0; top:0; bottom:0; width:3px; background:var(--res); }
  .fg-res[data-tone="normal"]::before { background:rgb(255 255 255 / .18); }
  .fg-res[data-tone="success"] { --res:var(--color-success); --res-ink:var(--color-success); }
  .fg-res[data-tone="warning"] { --res:var(--color-warning); --res-ink:var(--color-warning); }
  .fg-res[data-tone="error"] { --res:var(--color-error); --res-ink:var(--color-error); }
  .fg-res-head { display:flex; align-items:center; justify-content:center; gap:8px; font-size:22px; font-weight:800; line-height:1.15; color:var(--res-ink); font-variant-numeric:tabular-nums; letter-spacing:-0.01em; }
  .fg-res-head svg { flex-shrink:0; }
  .fg-res-sub { font-size:13px; font-weight:500; color:var(--color-muted); text-align:center; line-height:1.4; margin-top:3px; }
  .fg-res-rows { display:flex; flex-direction:column; gap:5px; }
  .fg-res-row { display:flex; justify-content:space-between; gap:8px; font-size:13px; }
  .fg-res-row span:first-child { font-weight:600; color:var(--color-ink-2); min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .fg-res-row span:last-child { font-weight:800; color:var(--color-ink); font-variant-numeric:tabular-nums; }
  .fg-res-row span.fg-res-zero { color:var(--color-muted); }
  .fg-res-total { display:flex; justify-content:space-between; font-size:14px; font-weight:800; color:var(--color-ink); border-top:1px solid var(--color-rule); padding-top:7px; margin-top:2px; font-variant-numeric:tabular-nums; }
  .fg-res-btn { width:100%; background:var(--color-accent-2); color:var(--color-accent-ink); border:none; border-radius:999px; padding:12px 0; font-size:15px; font-weight:800; cursor:pointer; font-family:inherit; white-space:nowrap; }
  .fg-res-btn:hover { filter:brightness(1.06); }
  .fg-res-btn:focus-visible { outline:2px solid var(--color-focus); outline-offset:3px; }
  .fg-res-label { font-size:10px; font-weight:700; color:var(--color-warning); text-transform:uppercase; letter-spacing:0.08em; display:flex; align-items:center; gap:6px; margin-bottom:6px; }
  .fg-res-q { font-size:14px; font-weight:700; color:var(--color-ink); line-height:1.4; }
  .fg-res-note { font-size:12px; color:var(--color-muted); margin-top:4px; }
  .fg-res-opts { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
  .fg-res-opt { min-height:48px; background:rgb(255 255 255 / .06); border:1px solid var(--color-rule); border-radius:12px; padding:10px; font-size:14px; font-weight:600; color:var(--color-ink); cursor:pointer; font-family:inherit; text-align:left; line-height:1.3; transition:border-color .15s; }
  .fg-res-opt:hover, .fg-res-opt:focus-visible { border-color:var(--color-warning); outline:none; }
  .fg-hole-pop { text-align:center; background:color-mix(in oklab, var(--color-paper-2) 96%, transparent); border:2px solid var(--hr); border-radius:20px; padding:24px 40px; box-shadow:0 24px 50px -16px rgb(0 0 0 / .6), 0 0 60px color-mix(in oklab, var(--hr) 35%, transparent); }
  .fg-hole-eyebrow { font-size:11px; font-weight:700; color:var(--color-muted); letter-spacing:0.1em; text-transform:uppercase; margin-bottom:6px; }
  .fg-hole-label { font-size:40px; font-weight:800; letter-spacing:-0.03em; line-height:1; color:var(--hr); }
  .fg-hole-diff { font-size:20px; font-weight:800; color:var(--color-ink-2); margin-top:8px; font-variant-numeric:tabular-nums; }
  .fg-hole-btn { margin-top:20px; background:var(--color-accent-2); color:var(--color-accent-ink); border:none; border-radius:999px; padding:12px 32px; font-size:15px; font-weight:800; cursor:pointer; font-family:inherit; }
  .fg-hole-btn:focus-visible { outline:2px solid var(--color-focus); outline-offset:3px; }
`

const RES_ICON_PATHS = {
  flag: <><path d="M6 21V4"/><path d="M6 4h11l-2.5 3.5L17 11H6"/></>,
  drop: <path d="M12 3.5c3.2 4 5.5 7.2 5.5 10a5.5 5.5 0 0 1-11 0c0-2.8 2.3-6 5.5-10z"/>,
  noEntry: <><circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/></>,
  sand: <><path d="M3 18c2.5-1.5 4.5-1.5 6 0s3.5 1.5 6 0 4.5-1.5 6 0"/><path d="M8 14V4l7 3-7 3"/></>,
  hand: <><path d="m11 17 2 2a1.4 1.4 0 0 0 2-2"/><path d="m14 14 2.5 2.5a1.4 1.4 0 0 0 2-2l-3.9-3.9a2.8 2.8 0 0 0-4 0l-.9.9a1.4 1.4 0 0 1-2-2l2.8-2.8a4 4 0 0 1 4.9-.6l.5.3a2.8 2.8 0 0 0 2 .4L21 6"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1.4 1.4 0 0 0 2-2"/><path d="M3 4h8"/></>,
  check: <><circle cx="12" cy="12" r="8.5"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/></>,
  alert: <><path d="M12 3.5 21 19.5H3z"/><path d="M12 10v4M12 17h.01"/></>,
}
const LOBBY_ICON_PATHS = {
  // Two players: the near one solid-toned, the other set back
  users:    <><circle cx="9" cy="8" r="3.3" fill="currentColor" fillOpacity=".16"/><path d="M2.8 19.8a6.2 6.2 0 0 1 12.4 0z" fill="currentColor" fillOpacity=".16"/><path d="M15.6 4.9a3.3 3.3 0 0 1 0 6.2"/><path d="M17.6 14.1a6.2 6.2 0 0 1 3.6 5.7"/></>,
  // A cup with handles on a stepped base
  trophy:   <><path d="M7.5 3.8h9v5.4a4.5 4.5 0 0 1-9 0z" fill="currentColor" fillOpacity=".16"/><path d="M7.5 5.8H5.2a2.6 2.6 0 0 0 2.9 4.3"/><path d="M16.5 5.8h2.3a2.6 2.6 0 0 1-2.9 4.3"/><path d="M12 13.7v3.2"/><path d="M8.5 20.3h7l-.8-3.4H9.3z" fill="currentColor" fillOpacity=".16"/></>,
  // A pin in the cup, the ball a putt away
  flag:     <><ellipse cx="12" cy="19" rx="8.6" ry="2.4" fill="currentColor" fillOpacity=".16"/><path d="M12 19V3.8"/><path d="M12 4.3 18 6.8 12 9.3z" fill="currentColor" fillOpacity=".55"/><circle cx="6.2" cy="17.9" r="1.35" fill="currentColor" stroke="none"/></>,
  // A tee, the ball's long flight and where it lands
  arc:      <><path d="M3 20h4.5M5.2 20v-2.2"/><path d="M5.2 16.6C8.4 6.2 15.4 4.6 19.3 14.8" strokeDasharray="2.2 2.4"/><circle cx="19.4" cy="17.4" r="2" fill="currentColor" fillOpacity=".16"/><path d="M15.6 20.2h7" strokeOpacity=".45"/></>,
  // Rings stepping in to the hole: the safe zone that shrinks each putt
  target:   <><circle cx="12" cy="12" r="8.8" strokeOpacity=".45"/><circle cx="12" cy="12" r="5.6" fill="currentColor" fillOpacity=".16"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/></>,
  // Three joined steps, winner in the middle
  podium:   <><path d="M3 20.5v-6h5.5v6z"/><path d="M8.5 20.5V8.5h7v12z" fill="currentColor" fillOpacity=".16"/><path d="M15.5 20.5v-4H21v4z"/></>,
  // A gauge with its needle
  dial:     <><path d="M3.6 17.2a8.4 8.4 0 0 1 16.8 0"/><path d="M3.6 17.2a8.4 8.4 0 0 1 4.6-7.5" strokeWidth="3" strokeOpacity=".35"/><path d="M12 8.8v1.3M6.1 11.3l.9.9M17.9 11.3l-.9.9"/><path d="m12 17.2 3.7-4.6"/><circle cx="12" cy="17.2" r="1.7" fill="currentColor" stroke="none"/></>,
  // An island green in water, the ball on it
  island:   <><path d="M2.5 19c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0" strokeOpacity=".45"/><ellipse cx="12" cy="11.5" rx="7.5" ry="4.8" fill="currentColor" fillOpacity=".16"/><path d="M12 11.5V4.2"/><path d="M12 4.6 16.5 6.4 12 8.2z" fill="currentColor" fillOpacity=".55"/><circle cx="8.4" cy="12.6" r="1.2" fill="currentColor" stroke="none"/></>,
  chevron:  <path d="m9.5 6 6 6-6 6"/>,
}
function LobbyIcon({name,size=18}:{name:keyof typeof LOBBY_ICON_PATHS;size?:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{LOBBY_ICON_PATHS[name]}</svg>
}

function ResIcon({name}:{name:keyof typeof RES_ICON_PATHS}){
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{RES_ICON_PATHS[name]}</svg>
}

function PlayerInputRow({idx,value,confirmed,suggestions,active=true,loading=false,placeholder,onChange,onConfirm,onClear}:{
  idx:number;value:string;confirmed:boolean;suggestions:string[];active?:boolean;loading?:boolean;placeholder?:string
  onChange:(v:string)=>void;onConfirm:(n:string)=>void;onClear:()=>void
}){
  const uid=React.useId()
  const listId=`${uid}-list`
  const [open,setOpen]=useState(false)
  const [focused,setFocused]=useState(false)
  const [hi,setHi]=useState(0)
  const listRef=useRef<HTMLDivElement>(null)

  useEffect(()=>{
    const el=listRef.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)
    el?.scrollIntoView({block:'nearest'})
  },[hi])

  const showList=open&&!confirmed&&suggestions.length>0
  const showEmpty=open&&!confirmed&&!loading&&value.length>=2&&suggestions.length===0
  const showSkel=focused&&!confirmed&&loading
  const expanded=showList||showEmpty||showSkel
  const hiIdx=Math.min(hi,suggestions.length-1)

  function pick(name:string){ onConfirm(name); setOpen(false) }

  function onKeyDown(e:React.KeyboardEvent<HTMLInputElement>){
    if(e.key==='Escape'){ if(expanded){ e.preventDefault(); setOpen(false) } return }
    if(!suggestions.length||confirmed) return
    if(e.key==='ArrowDown'){ e.preventDefault(); if(!open){ setOpen(true); return } setHi(h=>Math.min(h+1,suggestions.length-1)) }
    else if(e.key==='ArrowUp'){ e.preventDefault(); setHi(h=>Math.max(h-1,0)) }
    else if(e.key==='Enter'&&open){ e.preventDefault(); pick(suggestions[hiIdx]) }
  }

  return(
    <div style={{position:'relative'}}>
      <div style={{position:'relative'}}>
        {confirmed&&(
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
            style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',pointerEvents:'none'}}>
            <path d="M5 12.5l4.5 4.5L19 7.5"/>
          </svg>
        )}
        <input
          type="text"
          role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={listId}
          aria-activedescendant={showList?`${uid}-opt-${hiIdx}`:undefined}
          aria-disabled={!active||undefined}
          aria-label={`Player ${idx+1}`}
          placeholder={placeholder??(idx===0?'Player 1 (required)':`Player ${idx+1} (optional)`)}
          value={value} autoComplete="off"
          onChange={e=>{ onChange(e.target.value); setOpen(true); setHi(0) }}
          onFocus={()=>{ setFocused(true); setOpen(true) }}
          onBlur={()=>{ setFocused(false); setOpen(false) }}
          onKeyDown={onKeyDown}
          className={`fg-pick${confirmed?' fg-pick-done':''}`}
          data-testid={`golf-pick-${idx}`}
          style={{paddingLeft:confirmed?28:undefined,paddingRight:(value||confirmed)?28:undefined}}
        />
        {(value||confirmed)&&(
          <button type="button" className="fg-pick-clear" aria-label={`Clear player ${idx+1}`} onClick={()=>{ onClear(); setOpen(false) }}>×</button>
        )}
      </div>
      {expanded&&(
        <div ref={listRef} id={listId} role="listbox" aria-label={`Player ${idx+1} suggestions`} className="fg-pick-list" data-testid="golf-pick-list">
          {showSkel ? [70,55,62].map((w,i)=>(
            <div key={i} className="fg-pick-skel" aria-hidden="true"><span style={{width:`${w}%`}}/></div>
          )) : showEmpty ? (
            <div className="fg-pick-empty" role="option" aria-disabled="true" aria-selected="false" data-testid="golf-pick-empty">No players match &ldquo;{value}&rdquo;</div>
          ) : suggestions.map((name,i)=>{
            const [a,m,b]=splitMatch(name,value)
            return(
              <div key={name} id={`${uid}-opt-${i}`} data-i={i} role="option" aria-selected={i===hiIdx}
                className="fg-pick-opt" data-testid="golf-pick-opt"
                onMouseDown={()=>pick(name)}
                onPointerMove={e=>{ if(e.pointerType==='mouse'&&hi!==i) setHi(i) }}>
                <span>{a}{m&&<b>{m}</b>}{b}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Shot result panel ──────────────────────────────────────────────────────────

function ShotResultPanel({result,club,remaining,onContinue,isBunker,isDaily,dailyNext,drive}:{
  result:ShotResult;club:ClubType;remaining:number;onContinue:()=>void;isBunker:boolean;isDaily?:boolean;dailyNext?:boolean;drive?:boolean
}){
  const {total,breakdown,isOOB,isHoled,isGimme,penaltyReason,waterDropRemaining}=result
  const overshoot=total-remaining
  const isWater = isOOB && waterDropRemaining !== undefined

  const headline = drive     ? `${total} yds`
    : isWater                ? 'Water hazard'
    : isOOB                  ? 'Out of bounds'
    : isBunker               ? 'In the bunker'
    : isHoled                ? 'In the hole'
    : isGimme                ? 'Gimme'
    : overshoot>0            ? `${total} yds, past the flag`
    : `${total} yds`

  const icon:keyof typeof RES_ICON_PATHS|null = isWater?'drop':isOOB?'noEntry':isBunker?'sand':isHoled?'flag':isGimme?'hand':null
  const tone = (isOOB&&!isWater)?'error':(isWater||isBunker)?'warning':(isHoled||isGimme)?'success':'normal'

  const subtext = drive    ? (remaining-total===0 ? 'The longest drive possible today' : `${remaining-total} yds short of the longest possible`)
    : isOOB                ? `${penaltyReason}`
    : isBunker             ? `Ball in the sand. Answer a question to play on.`
    : isHoled              ? 'Holed out.'
    : isGimme              ? `${Math.abs(overshoot) || remaining - total} yds away, tap-in conceded`
    : overshoot>0          ? `${overshoot} yds past the flag, playing back from the other side`
    : `${remaining-total} yds remaining`

  const btnLabel = dailyNext?'Next Hole':isDaily?'Finish Challenge':isWater?'Take Drop':isOOB?'Retake Shot':isBunker?'Answer the bunker question':(isHoled||isGimme)?'Finish Hole':'Next Shot'

  return(
    <div className="fg-res-slot">
      <div className="fg-res" data-tone={tone} data-testid="golf-shot-result">
        <div>
          <div className="fg-res-head">{icon&&<ResIcon name={icon}/>}{headline}</div>
          <div className="fg-res-sub">{subtext}</div>
        </div>
        <div className="fg-res-rows">
          {breakdown.map(b=>(
            <div key={b.name} className="fg-res-row">
              <span>{b.name}</span>
              <span className={b.value===0?'fg-res-zero':undefined}>{b.value}</span>
            </div>
          ))}
          <div className="fg-res-total">
            <span>Total</span><span>{total} yds</span>
          </div>
        </div>
        <button className="fg-res-btn" autoFocus onClick={onContinue} data-testid="golf-shot-continue">
          {btnLabel}
        </button>
      </div>
    </div>
  )
}

// Per-hole photo rotation for Pebble Beach (degrees). Add entries as needed.
const PEBBLE_PHOTO_ROTATIONS: Record<number, number> = {}

// Tee and green positions per hole as [xFrac, yFrac] (0–1) of the aerial image.
// Derived by image analysis (brightness-cluster detection on pre-rotated 600×1560 portraits).
const HOLE_POSITIONS: Record<number, {teeFrac:[number,number]; greenFrac:[number,number]; waypointFracs?:[number,number][]}> = {
   1: {teeFrac:[0.808,0.919], greenFrac:[0.529,0.107], waypointFracs:[[0.24,0.581],[0.249,0.463]]},
   2: {teeFrac:[0.69,0.92],   greenFrac:[0.432,0.088], waypointFracs:[[0.548,0.446],[0.497,0.273]]},
   3: {teeFrac:[0.175,0.929], greenFrac:[0.291,0.097], waypointFracs:[[0.856,0.559]]},
   4: {teeFrac:[0.608,0.937], greenFrac:[0.573,0.102]},
   5: {teeFrac:[0.331,0.922], greenFrac:[0.502,0.168]},
   6: {teeFrac:[0.631,0.912], greenFrac:[0.481,0.083], waypointFracs:[[0.663,0.319]]},
   7: {teeFrac:[0.513,0.804], greenFrac:[0.567,0.261]},
   8: {teeFrac:[0.742,0.834], greenFrac:[0.565,0.1],   waypointFracs:[[0.211,0.325]]},
   9: {teeFrac:[0.562,0.92],  greenFrac:[0.553,0.11],  waypointFracs:[[0.345,0.547]]},
  10: {teeFrac:[0.568,0.932], greenFrac:[0.63,0.1],    waypointFracs:[[0.427,0.408],[0.441,0.332]]},
  11: {teeFrac:[0.458,0.922], greenFrac:[0.595,0.1],   waypointFracs:[[0.458,0.327]]},
  12: {teeFrac:[0.609,0.89],  greenFrac:[0.527,0.134], waypointFracs:[[0.465,0.389]]},
  13: {teeFrac:[0.556,0.953], greenFrac:[0.444,0.114], waypointFracs:[[0.367,0.384],[0.338,0.329]]},
  14: {teeFrac:[0.662,0.912], greenFrac:[0.708,0.096], waypointFracs:[[0.127,0.46]]},
  15: {teeFrac:[0.443,0.901], greenFrac:[0.517,0.099], waypointFracs:[[0.68,0.462],[0.749,0.436]]},
  16: {teeFrac:[0.777,0.926], greenFrac:[0.652,0.128], waypointFracs:[[0.415,0.486]]},
  17: {teeFrac:[0.589,0.89],  greenFrac:[0.424,0.226]},
  18: {teeFrac:[0.297,0.904], greenFrac:[0.382,0.089], waypointFracs:[[0.862,0.433]]},
}
// Wii Golf images have varying aspect ratios — yScale = 100/(w/h)
const WII_GOLF_YSCALE: Record<number, number> = {
  1: 220,             // portrait HD — zoomed
  2: 100/(398/538),   // 135.2
  3: 100/(629/1443),  // 229.4 — portrait
  4: 100/(546/1609),  // 294.7
  5: 100/(650/1536),  // 236.3 — cropped to 650px wide
  6: 100/(310/674),   // 217.4 — cropped to 310px wide
  7: 100/(830/1536),  // 185.1 — cropped to 830px wide
  8: 100/(1024/1536), // 150.0
  9: 100/(962/1634),  // 169.9
}
const WII_GOLF_HIDEPIN = new Set([4])
const WII_GOLF_IMAGEZOOM: Record<number, number> = {
  1: 1.55,
  3: 1.5,
}
const WII_GOLF_IMAGESHIFTX: Record<number, number> = {
  1: 8,
}
const WII_GOLF_IMAGESHIFTY: Record<number, number> = {
  1: 4,
}
const WII_GOLF_POSITIONS: Record<number, {teeFrac:[number,number]; greenFrac:[number,number]; waypointFracs?:[number,number][]}> = {
  1: {teeFrac:[0.491,0.896], greenFrac:[0.510,0.118], waypointFracs:[[0.351,0.436]]},
  2: {teeFrac:[0.247,0.848], greenFrac:[0.609,0.277], waypointFracs:[[0.491,0.569],[0.544,0.494]]},
  3: {teeFrac:[0.173,0.881], greenFrac:[0.310,0.127], waypointFracs:[[0.822,0.627],[0.692,0.351]]},
  4: {teeFrac:[0.508,0.919], greenFrac:[0.423,0.21], waypointFracs:[[0.498,0.561],[0.498,0.447]]},
  5: {teeFrac:[0.586,0.839], greenFrac:[0.870,0.142], waypointFracs:[[0.106,0.405],[0.254,0.241]]},
  6: {teeFrac:[0.332,0.892], greenFrac:[0.645,0.173], waypointFracs:[[0.490,0.42]]},
  7: {teeFrac:[0.390,0.868], greenFrac:[0.788,0.273], waypointFracs:[[0.180,0.255],[0.418,0.109]]},
  8: {teeFrac:[0.450,0.807], greenFrac:[0.639,0.163], waypointFracs:[[0.574,0.568],[0.626,0.365]]},
  9: {teeFrac:[0.272,0.875], greenFrac:[0.486,0.106], waypointFracs:[[0.878,0.557]]},
}
type BranchRoute = { id: string; label: string; waypointFracs: [number,number][]; hazards: {start:number;end:number}[]; bunkers: {start:number;end:number}[] }
type BranchSpec = {
  teeFrac: [number,number]; greenFrac: [number,number]
  teeRoutes: BranchRoute[]
  midFork?: { triggerYardRange: [number,number]; subRoutes: BranchRoute[] }
}

type BranchChoice = { teeRoute?: string; subRoute?: string }

function getWiiBranch(holeNum: number): BranchSpec | undefined { return WII_GOLF_BRANCHES[holeNum] }

function wiiSubStartYards(branch: BranchSpec): number {
  if (!branch.midFork) return 0
  return Math.round((branch.midFork.triggerYardRange[0] + branch.midFork.triggerYardRange[1]) / 2)
}

function getWiiEffectiveGeometry(holeNum: number, choice: BranchChoice): { teeFrac:[number,number]; greenFrac:[number,number]; waypointFracs?:[number,number][] } | undefined {
  const branch = WII_GOLF_BRANCHES[holeNum]
  if (!branch || !choice.teeRoute) return WII_GOLF_POSITIONS[holeNum]
  const tee = branch.teeRoutes.find(r => r.id === choice.teeRoute)
  if (!tee) return WII_GOLF_POSITIONS[holeNum]
  // NOTE: sub-route waypoints are NOT merged here — they're handled piecewise via a postFork path segment
  return { teeFrac: branch.teeFrac, greenFrac: branch.greenFrac, waypointFracs: tee.waypointFracs }
}

// When sub-route is picked, return the post-fork segment data (in image fraction coords).
// totalYards is the full hole distance (e.g. 455). Fork position is bezier point at atYards/totalYards along the tee route.
function getWiiPostForkFracs(holeNum: number, choice: BranchChoice, totalYards: number): { atYards: number; forkFrac: [number,number]; waypointFracs: [number,number][] } | undefined {
  const branch = WII_GOLF_BRANCHES[holeNum]
  if (!branch?.midFork || !choice.teeRoute || !choice.subRoute) return undefined
  const tee = branch.teeRoutes.find(r => r.id === choice.teeRoute)
  const sub = branch.midFork.subRoutes.find(r => r.id === choice.subRoute)
  if (!tee || !sub) return undefined
  const atYards = wiiSubStartYards(branch)
  const ctrl: [number,number][] = [branch.teeFrac, ...tee.waypointFracs, branch.greenFrac]
  const forkFrac = bezierFracAt(atYards / Math.max(1, totalYards), ctrl)
  return { atYards, forkFrac, waypointFracs: sub.waypointFracs }
}

function getWiiEffectiveHazards(holeNum: number, choice: BranchChoice): { hazards: {start:number;end:number}[]; bunkers: {start:number;end:number}[] } {
  const branch = WII_GOLF_BRANCHES[holeNum]
  if (!branch || !choice.teeRoute) {
    const fb = WII_GOLF_HAZARDS[holeNum]
    return { hazards: fb?.hazards ?? [], bunkers: fb?.bunkers ?? [] }
  }
  const tee = branch.teeRoutes.find(r => r.id === choice.teeRoute)
  if (!tee) return { hazards: [], bunkers: [] }
  let hazards = [...tee.hazards]; let bunkers = [...tee.bunkers]
  if (choice.subRoute && branch.midFork) {
    const sub = branch.midFork.subRoutes.find(r => r.id === choice.subRoute)
    if (sub) {
      const cut = wiiSubStartYards(branch)
      hazards = hazards.filter(h => h.end <= cut).concat(sub.hazards)
      bunkers = bunkers.filter(b => b.end <= cut).concat(sub.bunkers)
    }
  }
  return { hazards, bunkers }
}

const WII_GOLF_BRANCHES: Record<number, BranchSpec> = {
  9: {
    teeFrac:[0.272,0.875], greenFrac:[0.486,0.106],
    teeRoutes:[
      {id:'A',label:'Aggressive',waypointFracs:[[0.878,0.557]],hazards:[{start:111,end:174},{start:291,end:425}],bunkers:[]},
      {id:'B',label:'Safe',waypointFracs:[[0.345,0.356]],hazards:[{start:111,end:223},{start:328,end:391}],bunkers:[{start:228,end:243}]},
    ],
    midFork:{triggerYardRange:[189,279],subRoutes:[
      {id:'L',label:'Aggressive',waypointFracs:[],hazards:[{start:284,end:418}],bunkers:[]},
      {id:'R',label:'Safe',waypointFracs:[[0.964,0.359],[0.808,0.157]],hazards:[{start:281,end:309},{start:382,end:423}],bunkers:[]},
    ]},
  },
}

const WII_GOLF_HAZARDS: Record<number, { hazards?: {start:number;end:number}[]; bunkers?: {start:number;end:number;side?:'left'|'right'}[] }> = {
  1: {bunkers:[{start:179,end:233}]},
  2: {hazards:[{start:27,end:82}], bunkers:[{start:113,end:121,side:'right'}]},
  4: {bunkers:[{start:115,end:124}]},
  5: {bunkers:[{start:134,end:144}]},
  6: {hazards:[{start:31,end:108},{start:268,end:297}], bunkers:[{start:308,end:320}]},
  7: {bunkers:[{start:295,end:312}]},
  8: {hazards:[{start:71,end:91},{start:126,end:139},{start:146,end:155}]},
}

// Augusta images have varying heights — yScale = 100/(w/h) so viewBox always 100 wide
// yScale = (h/w)*100 from actual image pixel dimensions
const PEBBLE_YSCALE: Record<number, number> = {
   1:100/(257/673),  2:100/(187/710),  3:100/(263/618),  4:100/(233/607),
   5:100/(237/613),  6:100/(237/747),  7:100/(275/525),  8:100/(271/629),
   9:100/(222/606), 10:100/(255/662), 11:100/(250/653), 12:100/(265/644),
  13:100/(202/703), 14:100/(267/602), 15:100/(241/701), 16:100/(278/682),
  17:100/(267/684), 18:100/(263/664),
}

const AUGUSTA_YSCALE: Record<number, number> = {
   1:100/(300/920),  2:100/(300/726),  3:100/(300/759),  4:100/(300/728),
   5:100/(300/797),  6:100/(300/639),  7:100/(300/1054), 8:100/(300/975),
   9:100/(300/787), 10:100/(300/805), 11:100/(300/1002),12:100/(300/660),
  13:100/(300/627), 14:100/(300/849), 15:100/(300/1009),16:100/(300/636),
  17:100/(300/1012),18:100/(300/815),
}

// Dutch/French/German/etc. particles that prefix the last-name segment
const NAME_PARTICLES = new Set(['van','de','der','den','von','du','le','la','di','da','dos','das','del','el','al','bin','binte','y'])
function getSurnameInitial(fullName: string): string {
  const words = fullName.trim().split(/\s+/)
  let i = words.length - 1
  while (i > 0 && NAME_PARTICLES.has(words[i - 1].toLowerCase())) i--
  return (words[i] ?? '').charAt(0).toUpperCase()
}

function fracToSVG(frac:[number,number], yScale=260):{x:number;y:number}{
  return {x:frac[0]*100, y:frac[1]*yScale}
}

// ── Setup screen ───────────────────────────────────────────────────────────────

const REAL_COURSES = [
  { id:'augusta',      name:'Augusta National',          available:true },
  { id:'pebble-beach', name:'Pebble Beach',              available:true },
  { id:'wii-golf',     name:'Wii Sports — Golf',         available:true },
  { id:'st-andrews',   name:'St Andrews — Old Course',  available:false },
  { id:'royal-birkdale',name:'Royal Birkdale',           available:false },
]

// ── Tournament data ─────────────────────────────────────────────────────────────

type TournamentEntry = { pos: string; name: string; country: string; total: number }
const MASTERS_2026_STANDINGS: TournamentEntry[] = [
  {pos:'1',   name:'R. McIlroy',    country:'Northern Ireland', total:-12},
  {pos:'2',   name:'S. Scheffler',  country:'United States',    total:-11},
  {pos:'T3',  name:'R. Henley',     country:'United States',    total:-10},
  {pos:'T3',  name:'C. Young',      country:'United States',    total:-10},
  {pos:'T3',  name:'T. Hatton',     country:'England',          total:-10},
  {pos:'T3',  name:'J. Rose',       country:'England',          total:-10},
  {pos:'T7',  name:'S. Burns',      country:'United States',    total:-9},
  {pos:'T7',  name:'C. Morikawa',   country:'United States',    total:-9},
  {pos:'T9',  name:'M. Homa',       country:'United States',    total:-8},
  {pos:'T9',  name:'X. Schauffele', country:'United States',    total:-8},
  {pos:'11',  name:'J. Knapp',      country:'United States',    total:-7},
  {pos:'T12', name:'J. Day',        country:'Australia',        total:-5},
  {pos:'T12', name:'P. Reed',       country:'United States',    total:-5},
  {pos:'T12', name:'H. Matsuyama',  country:'Japan',            total:-5},
  {pos:'T12', name:'P. Cantlay',    country:'United States',    total:-5},
  {pos:'T12', name:'J. Spieth',     country:'United States',    total:-5},
  {pos:'T12', name:'B. Koepka',     country:'United States',    total:-5},
  {pos:'T18', name:'M. Fitzpatrick',country:'England',          total:-4},
  {pos:'T18', name:'V. Hovland',    country:'Norway',           total:-4},
  {pos:'T18', name:'M. McNealy',    country:'United States',    total:-4},
]

const US_OPEN_2019_STANDINGS: TournamentEntry[] = [
  {pos:'1',   name:'G. Woodland',  country:'United States',     total:-13},
  {pos:'2',   name:'B. Koepka',    country:'United States',     total:-10},
  {pos:'T3',  name:'J. Rahm',      country:'Spain',             total:-7},
  {pos:'T3',  name:'X. Schauffele',country:'United States',     total:-7},
  {pos:'T3',  name:'C. Reavie',    country:'United States',     total:-7},
  {pos:'T3',  name:'J. Rose',      country:'England',           total:-7},
  {pos:'T7',  name:'L. Oosthuizen',country:'South Africa',      total:-6},
  {pos:'T7',  name:'A. Scott',     country:'Australia',         total:-6},
  {pos:'T9',  name:'R. McIlroy',   country:'Northern Ireland',  total:-5},
  {pos:'T9',  name:'C. Hadley',    country:'United States',     total:-5},
  {pos:'T9',  name:'H. Stenson',   country:'Sweden',            total:-5},
  {pos:'T12', name:'D. Willett',   country:'England',           total:-4},
  {pos:'T12', name:'M. Wallace',   country:'England',           total:-4},
  {pos:'T12', name:'V. Hovland',   country:'Norway',            total:-4},
  {pos:'T12', name:'M. Fitzpatrick',country:'England',          total:-4},
  {pos:'T16', name:'G. McDowell',  country:'Northern Ireland',  total:-3},
  {pos:'T16', name:'W. Simpson',   country:'United States',     total:-3},
  {pos:'T16', name:'F. Molinari',  country:'Italy',             total:-3},
  {pos:'T16', name:'M. Kuchar',    country:'United States',     total:-3},
  {pos:'T16', name:'B.H. An',      country:'South Korea',       total:-3},
]

const TOURNAMENTS = [
  {
    id: 'masters-2026',
    name: '2026 Masters',
    course: 'augusta' as const,
    r3LeaderScore: -11,
    standings: MASTERS_2026_STANDINGS,
    description: "You're playing the final round of the 2026 Masters. Heading into Sunday, you are tied for the lead at -11. Below are the final standings, can you beat the champion?",
  },
  {
    id: 'us-open-2019',
    name: '2019 US Open',
    course: 'pebble-beach' as const,
    r3LeaderScore: -11,
    standings: US_OPEN_2019_STANDINGS,
    description: "You're playing the final round of the 2019 US Open at Pebble Beach. Heading into Sunday, you are tied for the lead at -11. Below are the final standings, can you beat the champion?",
  },
]

function getTournamentLeaderboard(standings: TournamentEntry[], userScore: number, userName = 'You') {
  type Row = TournamentEntry & { isUser: boolean }
  const all: Row[] = [
    ...standings.map(e => ({ ...e, isUser: false })),
    { pos: '', name: userName, country: '', total: userScore, isUser: true },
  ]
  all.sort((a, b) => a.total !== b.total ? a.total - b.total : (a.isUser ? 1 : -1))
  // Assign positions
  let curPos = 1, tieCount = 0
  for (let i = 0; i < all.length; i++) {
    if (i > 0 && all[i].total === all[i-1].total) { tieCount++; all[i].pos = all[i-1].pos }
    else { curPos = i + 1; tieCount = 0; all[i].pos = String(curPos) }
  }
  const userIdx = all.findIndex(e => e.isUser)
  const rows = userIdx < 7 ? all.slice(0, 7) : [...all.slice(0, 6), all[userIdx]]
  return { rows, userPos: parseInt(all[userIdx].pos) || userIdx + 1 }
}

function courseHoleCount(courseId: string) {
  if (courseId === 'wii-golf') return 9
  return 18
}

// All-time handicap board (spec 2026-12-10): your index, rank and streak, then the world top 10
function HandicapBoard({hcp,roundCount,streak,rank}:{hcp:HandicapData|null;roundCount:number;streak:number;rank:number|null}){
  const [board,setBoard] = useState<{username:string;handicap_index:number;you?:boolean}[]|null>(null)
  useEffect(()=>{
    fetch('/api/golf-handicap?limit=10&me='+encodeURIComponent(getDeviceId())).then(r=>r.json()).then(d=>setBoard(d.leaderboard??[])).catch(()=>setBoard([]))
  },[])
  const n = Math.min(roundCount,5)
  const meInTop = !!board?.some(e=>e.you)
  return(
    <>
      <div className="gs-hero" data-testid="handicap-hero">
        {hcp ? <>
          <div className="gs-hero-big">{fmtIndex(hcp.index)}<small>{hcp.tier}{rank?` · #${rank}`:''}</small></div>
          <div className="gs-hero-stats">
            <div><b>{streak>0&&<StreakFlame size={14}/>}{streak}</b>day streak</div>
            <div><b>{hcp.totalRounds}</b>rounds</div>
          </div>
          <div className="gs-hero-note">Miss a day and it drops 0.15</div>
        </> : <>
          <div className="gs-hero-big">{n}<small>/5 rounds to your handicap</small></div>
          <div className="gs-progress" role="progressbar" aria-valuemin={0} aria-valuemax={5} aria-valuenow={n}><span style={{width:`${n/5*100}%`}}/></div>
          <div className="gs-hero-note">Your best 5 Solo or Tournament rounds set your index.</div>
        </>}
      </div>
      <div className="gs-lbl">World top 10</div>
      {board===null ? <div className="gs-note">Loading…</div>
        : board.length===0 ? <div className="gs-note">No handicaps yet.</div>
        : <ol className="gs-board gs-board-flat" aria-label="World top 10 handicaps">
            {board.map((e,i)=>(
              <li key={e.username+i} data-you={e.you||undefined}>
                <span className="gs-board-pos">{i+1}</span>
                <span className="gs-board-name">{e.username}</span>
                <span className="gs-board-score">{fmtIndex(e.handicap_index)}</span>
              </li>
            ))}
            {hcp&&rank&&!meInTop&&<>
              <li className="gs-board-gap" aria-hidden>···</li>
              <li data-you><span className="gs-board-pos">{rank}</span><span className="gs-board-name">You</span><span className="gs-board-score">{fmtIndex(hcp.index)}</span></li>
            </>}
          </ol>}
    </>
  )
}


// H2H turn banner row height. The hole box sits directly below this row.
const TURN_BANNER_H = 29
type MultiMode = 'h2h-1v1'|'h2h-scramble'|'h2h-alt'|'team-scramble'|'team-alt'
// Shared setup-screen styles: solo, vs Friend, Pin Hunt, 3-Hole (ui-reviewer 009, design-system.md 1.5, 2.2, 5)
const GS_CSS = `
*{box-sizing:border-box;}
.gs-page{width:100%;min-height:calc(100dvh - 56px);display:flex;flex-direction:column;align-items:center;padding:0 16px 32px;overflow-x:hidden;
  background:radial-gradient(700px 360px at 50% -80px, rgba(34,197,94,.16), transparent 70%), var(--color-paper);}
.gs-col{width:100%;max-width:420px;padding-top:28px;}
.gs-back{display:block;background:none;border:none;color:var(--color-muted);font:600 13px/1 inherit;font-family:inherit;cursor:pointer;padding:0 16px 0 0;min-height:44px;margin:-14px 0 6px;}
.gs-back:hover{color:var(--color-ink);}
.gs-title{font-size:28px;font-weight:800;color:var(--color-ink);letter-spacing:-.04em;line-height:.93;margin:0;}
.gs-sub{font-size:13px;font-weight:500;color:var(--color-muted);margin-top:8px;}
.gs-head{margin-bottom:24px;}
.gs-solo{padding-top:16px;}.gs-solo .gs-head{margin-bottom:14px;}
.gs-sec{border-bottom:1px solid var(--color-rule);padding-bottom:14px;margin-bottom:14px;}
.dg-rules{list-style:none;margin:4px 0 22px;padding:0;display:flex;flex-direction:column;gap:12px;}
.dg-rules li{display:flex;align-items:center;gap:12px;font-size:15px;line-height:1.3;letter-spacing:-.005em;color:var(--color-ink);}
.dg-ic{flex-shrink:0;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgb(255 255 255 / .06);color:rgb(255 255 255 / .7);}
.dg-ic[data-done]{background:color-mix(in oklab,var(--color-success) 16%,transparent);color:var(--color-success);}
.dg-val{margin-left:auto;color:var(--color-muted);font-variant-numeric:tabular-nums;}
.dg-name{display:flex;align-items:center;gap:14px;min-height:50px;padding:0 14px;border-radius:12px;background:var(--color-paper-3);border:1px solid rgb(255 255 255 / .08);transition:border-color .15s,box-shadow .15s;cursor:text;}
.dg-name:focus-within{border-color:var(--color-accent-2);box-shadow:0 0 0 3px color-mix(in oklch,var(--color-accent-2) 20%,transparent);}
.dg-name[data-invalid]{border-color:var(--color-error);}
.dg-name span{font-size:15px;color:var(--color-muted);flex-shrink:0;}
.dg-name input{flex:1;min-width:0;height:48px;background:none;border:none;outline:none;padding:0;font:inherit;font-size:16px;font-weight:500;color:var(--color-ink);}
.dg-name input::placeholder{color:rgb(255 255 255 / .3);}
.dg-err{margin-top:8px;font-size:13px;color:var(--color-error);}
.gs-lbl{font-size:10px;font-weight:700;color:var(--color-muted);letter-spacing:.08em;text-transform:uppercase;margin-bottom:9px;}
.gs-seg{display:flex;background:rgb(255 255 255 / .06);border-radius:12px;padding:3px;gap:3px;}
.gs-seg button{flex:1;min-height:44px;border:none;border-radius:8px;background:transparent;color:var(--color-muted);font-size:14px;font-weight:600;font-family:inherit;cursor:pointer;padding:0 6px;}
.gs-seg button[aria-pressed="true"]{background:var(--color-paper-3);color:var(--color-ink);font-weight:700;box-shadow:inset 0 1px 0 rgb(255 255 255 / .08);}
.gs-seg button:disabled,.gs-seg button[aria-disabled="true"]{opacity:.4;cursor:not-allowed;}
.gs-leagues-head{display:flex;align-items:center;justify-content:space-between;margin-top:12px;font-size:12px;color:var(--color-muted);}
.gs-leagues-head button{background:none;border:none;color:var(--color-accent-2-text);font:700 12px inherit;cursor:pointer;padding:4px 0;}
.gs-leagues{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;}
.gs-league{flex:1 1 calc(33% - 8px);white-space:nowrap;min-height:44px;display:flex;align-items:center;justify-content:center;gap:7px;padding:0 10px;border-radius:10px;border:1.5px dashed rgb(255 255 255 / .2);background:transparent;color:var(--color-muted);font-size:14px;font-weight:600;font-family:inherit;cursor:pointer;}
.gs-league[aria-pressed="true"]{border:1.5px solid var(--color-accent-2);background:color-mix(in oklch,var(--color-accent-2) 14%,transparent);color:white;font-weight:700;}
.gs-league[aria-disabled="true"]{cursor:not-allowed;}
.gs-league:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px;}
.gs-league-tick{width:18px;height:18px;flex-shrink:0;border-radius:50%;border:1.5px solid rgb(255 255 255 / .3);display:grid;place-items:center;font-size:11px;font-weight:900;line-height:1;}
.gs-league[aria-pressed="true"] .gs-league-tick{border-color:var(--color-accent-2);background:var(--color-accent-2);color:var(--color-accent-ink);}
.gs-seg button:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px;}
.gs-note{font-size:12px;color:var(--color-muted);margin-top:8px;}
.gs-data-err{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;padding:10px 12px;border-radius:10px;border:1px solid var(--color-error);background:color-mix(in srgb,var(--color-error) 10%,transparent);color:var(--color-error);font-size:13px;font-weight:600;}
.gs-data-err button{flex:none;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer;}
.gs-field{display:block;width:100%;min-height:48px;background:var(--color-paper-3);color:var(--color-ink);border:1px solid rgb(255 255 255 / .12);border-radius:12px;padding:0 14px;font-size:16px;font-weight:500;font-family:inherit;outline:none;}
.gs-field::placeholder{color:var(--color-muted);}
.gs-field:focus{border-color:var(--color-focus);box-shadow:0 0 0 3px color-mix(in oklch,var(--color-accent-2) 25%,transparent);}
.gs-field.gs-warn{border-color:#f59e0b;}
.gs-selwrap{position:relative;}
.gs-selwrap select{appearance:none;-webkit-appearance:none;padding-right:40px;cursor:pointer;font-weight:600;}
.gs-selwrap svg{position:absolute;right:14px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--color-muted);}
.gs-step{display:flex;align-items:center;gap:6px;margin-top:10px;}
.gs-step-lbl{font-size:10px;font-weight:700;color:var(--color-muted);letter-spacing:.08em;text-transform:uppercase;margin-right:2px;}
.gs-step button{width:44px;height:44px;display:grid;place-items:center;background:none;border:none;padding:0;cursor:pointer;color:var(--color-ink-2);font-family:inherit;}
.gs-step button span{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:rgb(255 255 255 / .06);font-size:16px;line-height:1;}
.gs-step button:focus-visible{outline:2px solid var(--color-focus);outline-offset:-4px;border-radius:50%;}
.gs-step-num{font-size:15px;font-weight:800;color:var(--color-ink);min-width:24px;text-align:center;font-variant-numeric:tabular-nums;}
.gs-card{position:relative;background:var(--color-paper-2);border:1px solid var(--color-rule);border-radius:14px;padding:16px;margin-bottom:20px;}
.gs-card-eyebrow{font-size:10px;font-weight:700;color:var(--color-muted);letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px;padding-right:80px;}
.gs-card-title{font-size:16px;font-weight:700;color:var(--color-ink);}
.gs-card-desc{font-size:12px;color:var(--color-muted);margin-top:4px;line-height:1.4;}
.gs-tag{position:absolute;top:14px;right:14px;font-size:9px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;border-radius:4px;padding:2px 6px;line-height:1.6;background:var(--color-accent-2);color:var(--color-accent-ink);}
.gs-tag.gs-played{background:oklch(76% .13 150 / .14);color:var(--color-success);}
.gs-modes{display:flex;flex-direction:column;gap:6px;}
.gs-mode{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 14px;border-radius:12px;background:var(--color-paper-2);border:1px solid var(--color-rule);cursor:pointer;font-family:inherit;text-align:left;width:100%;}
.gs-mode[aria-pressed="true"]{border-color:var(--color-accent-2);}
.gs-mode:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px;}
.gs-mode-title{font-size:15px;font-weight:700;color:var(--color-ink);}
.gs-mode-desc{font-size:12px;color:var(--color-muted);margin-top:2px;}
.gs-dot{width:6px;height:6px;border-radius:50%;background:var(--color-accent-2);flex-shrink:0;}
.gs-cta{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px;border:none;border-radius:100px;background:var(--color-accent-2);color:var(--color-accent-ink);font-size:15px;font-weight:800;letter-spacing:-.01em;font-family:inherit;cursor:pointer;
  box-shadow:0 8px 20px -8px color-mix(in oklch,var(--color-accent-2) 70%,transparent);transition:transform var(--dur-micro,120ms) var(--ease-out),box-shadow var(--dur-micro,120ms);}
.gs-cta:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 10px 26px -8px color-mix(in oklch,var(--color-accent-2) 85%,transparent);}
.gs-cta:active:not(:disabled){transform:none;}
.gs-cta:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px;}
.gs-cta:disabled{background:rgb(255 255 255 / .08);color:rgb(255 255 255 / .35);box-shadow:none;cursor:default;}
.gs-cta2{display:flex;align-items:center;justify-content:center;width:100%;padding:13px;border-radius:100px;background:rgb(255 255 255 / .06);border:1px solid var(--color-rule);color:var(--color-ink);font-size:14px;font-weight:700;font-family:inherit;cursor:pointer;}
.gs-cta2:hover:not(:disabled){border-color:rgb(255 255 255 / .16);}
.gs-cta2:disabled{color:rgb(255 255 255 / .35);cursor:default;}
.gs-cta2:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px;}
.gs-link{display:block;width:100%;min-height:44px;background:none;border:none;color:var(--color-ink-2);font-size:14px;font-weight:600;font-family:inherit;cursor:pointer;margin-top:10px;}
.gs-link:hover{color:var(--color-ink);}
.gs-spin{width:14px;height:14px;border-radius:50%;border:2px solid rgb(255 255 255 / .2);border-top-color:rgb(255 255 255 / .6);animation:gs-spin .8s linear infinite;}
@keyframes gs-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.gs-cta{transition:none}.gs-spin{animation-duration:2s}}
`

// ── Board sheet: the lobby's leaderboard box grows into a panel over most of the screen ──
type SheetRect = {top:number;left:number;width:number;height:number}
function BoardSheet({from,title,sub,onClose,children,setup=false}:{from:SheetRect|null;title:string;sub?:string;onClose:()=>void;children:React.ReactNode;setup?:boolean}){
  const panel=useRef<HTMLDivElement>(null)
  const [open,setOpen]=useState(false)
  const closing=useRef(false)
  // The panel sits at its full size; a clip shaped like the box it came from opens out to the panel
  const clipFrom=useCallback(()=>{
    const p=panel.current?.getBoundingClientRect()
    if(!p||!from) return 'inset(40% 10% 40% 10% round 14px)'
    const t=Math.max(0,from.top-p.top), l=Math.max(0,from.left-p.left)
    const b=Math.max(0,p.bottom-(from.top+from.height)), r=Math.max(0,p.right-(from.left+from.width))
    return `inset(${t}px ${r}px ${b}px ${l}px round 14px)`
  },[from])
  useLayoutEffect(()=>{
    const el=panel.current; if(!el) return
    el.style.clipPath=clipFrom()
    const id=requestAnimationFrame(()=>requestAnimationFrame(()=>{ setOpen(true); el.style.clipPath='inset(0px 0px 0px 0px round 20px)' }))
    return ()=>cancelAnimationFrame(id)
  },[clipFrom])
  const close=useCallback(()=>{
    if(closing.current) return
    closing.current=true
    setOpen(false)
    if(panel.current) panel.current.style.clipPath=clipFrom()
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(onClose,reduce?0:380)
  },[clipFrom,onClose])
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{ if(e.key==='Escape') close() }
    window.addEventListener('keydown',onKey)
    const prev=document.body.style.overflow; document.body.style.overflow='hidden'
    return ()=>{ window.removeEventListener('keydown',onKey); document.body.style.overflow=prev }
  },[close])
  return(
    <div className="fg-sheet-wrap" data-open={open||undefined}>
      <div className="fg-sheet-scrim" onClick={close} aria-hidden />
      <div ref={panel} className="fg-sheet" data-setup={setup||undefined} role="dialog" aria-modal="true" aria-label={title} data-testid={setup?"setup-sheet":"board-sheet"}>
        <div className="fg-sheet-head">
          <div>
            <h2 className="fg-sheet-t">{title}</h2>
            {sub&&<div className="fg-sheet-sub">{sub}</div>}
          </div>
          <button className="fg-sheet-x" onClick={close} aria-label="Close" autoFocus>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
          </button>
        </div>
        <div className="fg-sheet-body">{children}</div>
      </div>
    </div>
  )
}

// No back button: the site header ("← Football Golf") and browser back both return to the lobby
function GsHeader({title,sub}:{title:string;sub?:string;onBack?:()=>void}){
  return(
    <div className="gs-head">
      <h1 className="gs-title">{title}</h1>
      {sub&&<div className="gs-sub">{sub}</div>}
    </div>
  )
}

function GsChevron(){
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
}

// Leaderboard list + "your score" hero, shared by Tournament, Weekly leaderboard and Handicap
const GS_BOARD_CSS = `
.gs-board{list-style:none;margin:0;padding:0 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);}
.gs-board li{display:flex;align-items:center;gap:10px;height:40px;font-size:15px;font-variant-numeric:tabular-nums;color:rgba(255,255,255,.9);}
.gs-board li+li{border-top:1px solid rgba(255,255,255,.07);}
.gs-board-pos{width:28px;font-size:13px;color:rgba(255,255,255,.4);}
.gs-board-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.gs-board-score{font-weight:500;}
.gs-board li[data-you]{margin:0 -14px;padding:0 14px;background:rgba(232,194,106,.12);color:#f3dca0;}
.gs-board li[data-you] .gs-board-pos{color:#e8c26a;}
.gs-board li.gs-board-gap{height:22px;justify-content:center;color:rgba(255,255,255,.25);letter-spacing:.2em;font-size:12px;}
.gs-hero{border-radius:18px;background:linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.08);padding:16px 18px;margin-bottom:22px;}
.gs-hero-big{display:flex;align-items:baseline;gap:8px;font-size:40px;font-weight:700;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums;}
.gs-hero-big small{font-size:15px;font-weight:500;letter-spacing:0;color:rgba(255,255,255,.55);}
.gs-hero-stats{display:flex;gap:22px;margin-top:14px;font-size:12px;color:rgba(255,255,255,.5);}
.gs-hero-stats b{display:flex;align-items:center;gap:4px;font-size:16px;font-weight:600;color:#fff;font-variant-numeric:tabular-nums;}
.gs-hero-note{margin-top:12px;font-size:13px;color:rgba(255,255,255,.5);line-height:1.4;}
.gs-board-flat{padding:0;border:none;background:none;border-radius:0;}
.gs-board-flat li+li{border-top:none;}
.gs-board-flat li{height:42px;padding:0 12px;margin:0 -12px;border-radius:10px;}
.gs-board-flat li[data-you]{margin:0 -12px;padding:0 12px;}
.gs-board-head{display:flex;justify-content:space-between;align-items:baseline;}
.gs-progress{height:4px;border-radius:2px;background:rgba(255,255,255,.1);margin-top:14px;overflow:hidden;}
.gs-progress span{display:block;height:100%;border-radius:2px;background:#e8c26a;}
`

const ordinal=(n:number)=>{ const v=n%100; return n+(v>=11&&v<=13?'th':(['th','st','nd','rd'][n%10]??'th')) }

// Streak flame: the one orange accent, used only for the streak (Apple "activity" orange)
function StreakFlame({size=13}:{size?:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="#ff9f0a" aria-hidden="true"><path d="M12 2c1 3.5 5 6 5 11a5 5 0 0 1-10 0c0-2.4 1.2-4 2.5-5.2.2 1.7 1 2.8 2 3.2C11 9 11.2 5.5 12 2Z"/></svg>
}

type WeeklyBoard = {
  weekStart:string; daysLeft:number; field:number
  top:{username:string;points:number;holes:number}[]
  me:{points:number;holes:number;eagles:number;birdies:number;pars:number;position:number}|null
}

function GsLoading(){
  return <><span className="gs-spin" aria-hidden="true"/>Loading…</>
}

// ── Lobby hole cards ──────────────────────────────────────────────────────────
// Positions are fractions of the portrait hole image (tee bottom, green top), from AUGUSTA_POSITIONS.
type Frac = [number,number]
type LobbyBall = {tee:Frac; land:Frac; rest:Frac; color?:string; delay?:number}
type LobbyHole = {img:string; ar:number; pin:Frac; balls:LobbyBall[]}
const lobbyBall=(tee:Frac,pin:Frac,landAt:number,restAt:number,side=0,o:Partial<LobbyBall>={}):LobbyBall=>({
  tee, land:[pin[0]+(tee[0]-pin[0])*landAt+side, pin[1]+(tee[1]-pin[1])*landAt],
  rest:[pin[0]+(tee[0]-pin[0])*restAt+side*.8, pin[1]+(tee[1]-pin[1])*restAt], ...o,
})
const LOBBY_HOLES:Record<'solo',LobbyHole> = {
  // Augusta 6 — one tee shot to the pin
  solo:{img:'/holes/augusta/hole_06.png?v=21', ar:300/639, pin:AUGUSTA_POSITIONS[6].greenFrac,
    balls:[lobbyBall(AUGUSTA_POSITIONS[6].teeFrac, AUGUSTA_POSITIONS[6].greenFrac, .05, .016)]},
}

function LobbyHoleCard({img,ar,pin,balls,title,label,onClick}:LobbyHole&{
  title:string; label:string; onClick:(e:React.MouseEvent<HTMLElement>)=>void
}){
  const at=(f:Frac):React.CSSProperties=>({left:`${f[0]*100}%`,top:`${f[1]*100}%`})
  return(
    <button className="fg-card fg-hc" data-l="wide" onClick={onClick} aria-label={label}>
      <div className="fg-hole" aria-hidden style={{'--ar':ar} as React.CSSProperties}>
        <img src={img} alt="" />
        {/* Pin — same cup / pole / flag as gameplay */}
        <div className="fg-pt fg-pin" style={at(pin)}>
          <svg width="18" height="26" viewBox="0 0 15 22">
            <circle cx={3} cy={19} r={2.8} fill="#0a0f1e"/>
            <line x1={3} y1={19} x2={3} y2={2} stroke="rgba(255,255,255,0.7)" strokeWidth={0.7}/>
            <polygon points="3,2 14,6 3,11" fill="#dc2626"/>
          </svg>
        </div>
        {balls.map((b,i)=>(
          <div key={i} className="fg-fl" data-k="shot" style={{
            '--tx':b.tee[0],'--ty':b.tee[1],'--lx':b.land[0],'--ly':b.land[1],'--rx':b.rest[0],'--ry':b.rest[1],
            '--d':`${b.delay??0}s`,'--bc':b.color??'#fff'} as React.CSSProperties}>
            <div className="fg-pt"><span className="fg-fl-shadow"/><span className="fg-fl-ball"/></div>
          </div>
        ))}
      </div>
      <div className="fg-hc-txt"><div className="fg-hc-t">{title}</div></div>
      <span className="fg-play" aria-hidden>Play<LobbyIcon name="chevron" size={13}/></span>
    </button>
  )
}

const fmtIndex=(i:number)=>i>0?`+${i}`:String(Math.abs(i))
const fmtPar=(n:number)=>n<0?`−${Math.abs(n)}`:n>0?`+${n}`:'E'
// ── Data tiles (static): Solo is the only card that moves ──
// Head to head: a finished six-hole match. White = you won the hole, red = your friend, grey on both = halved.
const MATCH_RESULTS:('you'|'friend'|'half')[]=['you','friend','half','you','friend','you']
const MATCH_STATUS=(()=>{ const d=MATCH_RESULTS.reduce((a,r)=>a+(r==='you'?1:r==='friend'?-1:0),0); return d>0?`You ${d} UP`:d<0?`Friend ${-d} UP`:'All square' })()
function LobbyMatchCard({title,onClick}:{title:string;onClick:(e:React.MouseEvent<HTMLElement>)=>void}){
  const row=(who:'you'|'friend')=>(
    <div className="fg-mp-row" data-who={who}>
      <span>{who==='you'?'You':'Friend'}</span>
      <div className="fg-mp-dots">{MATCH_RESULTS.map((r,i)=><span key={i} className="fg-mp-d" data-w={r==='half'?'half':r===who?who:undefined}/>)}</div>
    </div>
  )
  return(
    <button className="fg-card fg-hc" data-l="tile" onClick={onClick} aria-label={title}>
      <div className="fg-hc-txt"><span className="fg-hc-ico"><LobbyIcon name="users" size={18}/></span><div className="fg-hc-t">{title}</div></div>
      <div className="fg-mp" aria-hidden>
        <div className="fg-mp-st">{MATCH_STATUS}</div>
        {row('you')}
        {row('friend')}
      </div>
    </button>
  )
}

// Tournament: Masters leaders going into the finish, you one back in 2nd.
const BOARD_ROWS:{name:string;score:number;you?:boolean}[]=[{name:'R. McIlroy',score:-10},{name:'You',score:-9,you:true},{name:'S. Scheffler',score:-8}]
function LobbyBoardCard({title,onClick}:{title:string;onClick:(e:React.MouseEvent<HTMLElement>)=>void}){
  return(
    <button className="fg-card fg-hc" data-l="tile" onClick={onClick} aria-label={title}>
      <div className="fg-hc-txt"><span className="fg-hc-ico"><LobbyIcon name="trophy" size={18}/></span><div className="fg-hc-t">{title}</div></div>
      <div className="fg-lb" aria-hidden>
        {BOARD_ROWS.map((r,i)=>(
          <div key={r.name} className="fg-lb-r" data-you={r.you||undefined}>
            <span className="fg-lb-pos">{i+1}</span><span className="fg-lb-name">{r.name}</span><b>{fmtPar(r.score)}</b>
          </div>
        ))}
      </div>
    </button>
  )
}

function SetupScreen({step:setupStep,setStep:setSetupStep,courseMode,setCourseMode,selectedCourse,setSelectedCourse,numHoles,setNumHoles,tee,setTee,startHole,setStartHole,onStart,onH2H,onJoin,onDaily,onDrive,onPutt,onChip,sharedResult,onDismissShare,multiMode,setMultiMode,metaReady,dataError=false,onRetryData,onTournament,playerName,setPlayerName,dataMode,setDataMode,top5Leagues,setTop5Leagues}:{
  courseMode:'random'|'real'; setCourseMode:(m:'random'|'real')=>void
  selectedCourse:string; setSelectedCourse:(c:string)=>void
  numHoles:number; setNumHoles:(n:any)=>void
  tee:Tee; setTee:(t:Tee)=>void
  startHole:number; setStartHole:(n:number)=>void
  onStart:()=>void; onH2H:()=>void; onJoin:()=>void; onDaily:(name:string)=>void|Promise<void>; onDrive:(name:string)=>void|Promise<void>; onPutt:(name:string)=>void|Promise<void>; onChip:(name:string)=>void|Promise<void>
  metaReady: boolean
  dataError?: boolean
  onRetryData?: ()=>void
  sharedResult:SharePayload|null; onDismissShare:()=>void
  multiMode:MultiMode; setMultiMode:(m:MultiMode)=>void
  onTournament:(id:string)=>void
  playerName:string; setPlayerName:(n:string)=>void
  dataMode:'pl'|'top5'; setDataMode:(m:'pl'|'top5')=>void
  top5Leagues:number[]; setTop5Leagues:(l:number[])=>void
  step:SetupStep; setStep:(s:SetupStep)=>void
}){
  const [mode,setMode] = useState<'solo'|'multiplayer'>('solo')
  const [globalRank, setGlobalRank]   = useState<number|null>(null)
  const [selectedTournament, setSelectedTournament] = useState(TOURNAMENTS[0].id)
  const [nameMissing, setNameMissing] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const today = new Date().toISOString().slice(0,10)
  const readJSON=<T,>(k:string):T|null=>{ if(typeof window==='undefined') return null; try{ const v=localStorage.getItem(k); return v?JSON.parse(v) as T:null }catch{ return null } }
  const hcp = useMemo(()=>getHandicapData(),[])
  // Device-only values (streak, round count) render after mount, so the server HTML matches the first client render
  const [device,setDevice] = useState<{streak:number}|null>(null)
  useEffect(()=>{
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDevice({ streak:getStreak([...(readJSON<GolfRound[]>('golf_rounds')??[]), ...getServerRounds()]) })
  },[])
  const mounted = device!==null
  // Today's daily results live on this device only: read after mount so the server HTML matches
  const pinHunt   = mounted ? readJSON<{distanceFromPin:number|null;isOob:boolean}>(`golf_daily_${today}`) : null
  const dayDrive  = mounted ? readJSON<DriveResult>(`golf_daily_drive_${today}`) : null
  const dayPutt   = mounted ? readJSON<PuttResult>(`golf_daily_putt_${today}`) : null
  const pinHuntStatus = pinHunt ? (pinHunt.isOob||pinHunt.distanceFromPin==null ? 'OOB' : pinHunt.distanceFromPin===0 ? 'Holed' : `${pinHunt.distanceFromPin} yds`) : null
  const dayDriveStatus = dayDrive ? `${dayDrive.distance} yds` : null
  const dayPuttStatus  = dayPutt ? puttScoreText(dayPutt) : null
  const dayChip   = mounted ? readJSON<ChipResult>(`golf_daily_chip_${today}`) : null
  const dayChipStatus  = dayChip ? chipScoreText(dayChip) : null
  const streak = device?.streak ?? 0
  const [weekly,setWeekly] = useState<WeeklyBoard|null>(null)
  const loadWeekly = useCallback(()=>{
    fetch('/api/golf-weekly?deviceId='+getDeviceId()).then(r=>r.ok?r.json():null).then(d=>{ if(d&&!d.error) setWeekly(d) }).catch(()=>{})
  },[])
  useEffect(()=>{ loadWeekly() },[loadWeekly])
  const [weeklyName,setWeeklyName] = useState('')
  const [board,setBoard] = useState<'weekly'|'handicap'|null>(null)
  const [boardFrom,setBoardFrom] = useState<SheetRect|null>(null)
  const hasName = !!playerName.trim()
  const roundCount = typeof window!=='undefined' ? (readJSON<GolfRound[]>('golf_rounds')??[]).length : 0

  useEffect(()=>{ upsertHandicap() },[])
  useEffect(()=>{
    fetch('/api/golf-handicap?deviceId='+getDeviceId())
      .then(r=>r.json())
      .then(d=>{
        if(d.rank) setGlobalRank(d.rank)
        if(d.entry?.handicap_index!=null) setCachedHcp(d.entry.handicap_index, d.entry.total_rounds)
      })
      .catch(()=>{})
  },[])

  // Solo is real courses only (Ben, 2026-12-09): never let a stale 'random' stick
  useEffect(()=>{ if(setupStep==='solo'&&courseMode!=='real') setCourseMode('real') },[setupStep,courseMode,setCourseMode])
  const screenStyle:React.CSSProperties = {width:'100%',minHeight:'calc(100dvh - 56px)',background:'#0a0f1e',display:'flex',flexDirection:'column',alignItems:'center',fontFamily:'inherit',padding:'0 20px 16px',overflowY:'auto',overflowX:'hidden'}
  const maxW:React.CSSProperties = {width:'100%',maxWidth:420}

  // ── Board contents for the expanding sheet ──
  const weeklyBody=()=>{
    const me=weekly?.me
    const top=weekly?.top??[]
    const meInTop=!!me&&me.position<=top.length&&me.position<=10
    const saveName=()=>{
      const n=weeklyName.trim()
      if(!n||!isNameAllowed(n)) return
      setPlayerName(n)
      void flushWeekly().then(loadWeekly)
    }
    return(<>
          {me ? (
            <div className="gs-hero" data-testid="weekly-hero">
              <div className="gs-hero-big">{me.points}<small>pts · {ordinal(me.position)} of {weekly!.field}</small></div>
              <div className="gs-hero-stats">
                <div><b>{me.eagles+me.birdies}</b>birdies</div>
                <div><b>{me.pars}</b>pars</div>
                <div><b>{me.holes}</b>holes</div>
              </div>
            </div>
          ) : !hasName ? (
            <div className="gs-hero">
              <div style={{fontSize:15,fontWeight:600,marginBottom:10}}>Add your name to appear on the board</div>
              <div style={{display:'flex',gap:8}}>
                <input className="gs-field" style={{margin:0,flex:1}} data-testid="weekly-name" value={weeklyName} maxLength={20}
                  onChange={e=>setWeeklyName(e.target.value)} onKeyDown={e=>e.key==='Enter'&&saveName()} placeholder="Your name" />
                <button className="gs-cta" style={{width:'auto',padding:'0 18px'}} onClick={saveName} disabled={!weeklyName.trim()}>Save</button>
              </div>
            </div>
          ) : (
            <div className="gs-hero"><div className="gs-hero-note" style={{marginTop:0}}>No rounds yet this week. Every hole you play scores points.</div></div>
          )}
          <div className="gs-lbl gs-board-head"><span>Top 10</span>{weekly&&<span style={{textTransform:'none',letterSpacing:0}}>{weekly.daysLeft} {weekly.daysLeft===1?'day':'days'} left</span>}</div>
          {top.length ? (
            <ol className="gs-board gs-board-flat" aria-label="Points top 10">
              {top.map((e,i)=>(
                <li key={e.username+i} data-you={(meInTop&&me!.position===i+1&&e.points===me!.points)||undefined}>
                  <span className="gs-board-pos">{i+1}</span>
                  <span className="gs-board-name">{e.username}</span>
                  <span className="gs-board-score">{e.points}</span>
                </li>
              ))}
              {me&&!meInTop&&<>
                <li className="gs-board-gap" aria-hidden>···</li>
                <li data-you><span className="gs-board-pos">{me.position}</span><span className="gs-board-name">You</span><span className="gs-board-score">{me.points}</span></li>
              </>}
            </ol>
          ) : (
            <div className="gs-note">Be the first on this week&apos;s board.</div>
          )}
    </>)
  }
  const [setupFrom,setSetupFrom] = useState<SheetRect|null>(null)
  const openSetup=(step:SetupStep,e:React.MouseEvent<HTMLElement>)=>{
    const box=e.currentTarget.getBoundingClientRect()
    setSetupFrom({top:box.top,left:box.left,width:box.width,height:box.height})
    setSetupStep(step)
  }
  const openBoard=(kind:'weekly'|'handicap',e:React.MouseEvent<HTMLElement>)=>{
    const box=(e.currentTarget.closest('.fg-group') as HTMLElement|null)?.getBoundingClientRect()
    setBoardFrom(box?{top:box.top,left:box.left,width:box.width,height:box.height}:null)
    setBoard(kind)
  }

  // ── Tournament screen ─────────────────────────────────────────────────────────
  const tournamentSheet=()=>{
    const t=TOURNAMENTS.find(x=>x.id===selectedTournament)??TOURNAMENTS[0]
    return {body:(<>
          <div className="gs-sec">
            <div className="gs-lbl">Major</div>
            <div className="gs-seg">
              {TOURNAMENTS.map(x=>(
                <button key={x.id} aria-pressed={x.id===t.id} onClick={()=>setSelectedTournament(x.id)}>{x.name}</button>
              ))}
            </div>
          </div>
          <div className="gs-sec">
            {/* Top 3 of the final standings with you slotted in at your Sunday start: the score to beat */}
            <div className="gs-lbl">Final round · you start at {fmtPar(t.r3LeaderScore)}</div>
            <ol className="gs-board" aria-label={`${t.name} final standings`}>
              {getTournamentLeaderboard(t.standings,t.r3LeaderScore).rows.slice(0,3).map((e,_,all)=>(
                <li key={e.name} data-you={e.isUser||undefined}>
                  <span className="gs-board-pos">{all.filter(x=>x.pos===e.pos).length>1?`T${e.pos}`:e.pos}</span>
                  <span className="gs-board-name">{e.name}</span>
                  <span className="gs-board-score">{fmtPar(e.total)}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="gs-sec" style={{marginBottom:20}}>
            <DatasetPicker dataMode={dataMode} setDataMode={setDataMode} top5Leagues={top5Leagues} setTop5Leagues={setTop5Leagues} />
          </div>
          {dataError&&<div className="gs-data-err" role="alert" data-testid="golf-data-error"><span>Couldn&apos;t load player stats.</span><button type="button" onClick={onRetryData}>Retry</button></div>}
    </>), foot:(
          <button className="gs-cta" data-testid="tournament-begin" onClick={()=>onTournament(t.id)} disabled={!metaReady}>
            {metaReady||dataError?'Start round →':<GsLoading />}
          </button>
    )}
  }

  // ── Solo config screen ────────────────────────────────────────────────────────
  const soloSheet=()=>{
    const maxH=courseHoleCount(selectedCourse)
    const wii=courseMode==='real'&&selectedCourse==='wii-golf'
    return {body:(<>

          {courseMode==='real'&&(
            <div className="gs-sec">
              <div className="gs-lbl">Course</div>
              <div className="gs-selwrap">
                <select className="gs-field" value={selectedCourse} onChange={e=>{ setSelectedCourse(e.target.value); if(e.target.value==='wii-golf'&&numHoles===18) setNumHoles(3) }}>
                  {REAL_COURSES.filter(c=>c.available).map(c=>(<option key={c.id} value={c.id}>{c.name}</option>))}
                  {REAL_COURSES.filter(c=>!c.available).map(c=>(<option key={c.id} value={c.id} disabled>{c.name} (soon)</option>))}
                </select>
                <GsChevron />
              </div>
              <div className="gs-step">
                <div className="gs-step-lbl">Start hole</div>
                <button onClick={()=>setStartHole(startHole===1?maxH:startHole-1)}><span>‹</span></button>
                <div className="gs-step-num">{String(Math.min(startHole,maxH)).padStart(2,'0')}</div>
                <button onClick={()=>setStartHole(startHole===maxH?1:startHole+1)}><span>›</span></button>
              </div>
            </div>
          )}

          <div className="gs-sec">
            <div className="gs-lbl">Holes</div>
            <div className="gs-seg">
              {([3,6,9,18] as number[]).map(n=>{
                const disabled=wii&&n===18
                return <button key={n} disabled={disabled} aria-disabled={disabled||undefined} aria-pressed={numHoles===n&&!disabled} onClick={()=>{ if(!disabled) setNumHoles(n) }}>{n}</button>
              })}
            </div>
            {wii&&<div className="gs-note">Wii Sports has 9 holes</div>}
          </div>

          <div className="gs-sec" style={{marginBottom:20}}>
            <DatasetPicker dataMode={dataMode} setDataMode={setDataMode} top5Leagues={top5Leagues} setTop5Leagues={setTop5Leagues} />
          </div>

          {dataError&&<div className="gs-data-err" role="alert" data-testid="golf-data-error"><span>Couldn&apos;t load player stats.</span><button type="button" onClick={onRetryData}>Retry</button></div>}
    </>), foot:(
          <button className="gs-cta" onClick={onStart} disabled={!metaReady}>
            {metaReady||dataError?'Tee Off →':<GsLoading />}
          </button>
    )}
  }

  // ── vs Friend screen ──────────────────────────────────────────────────────────
  // 44px tall controls and 16px fields so iOS Safari doesn't zoom on focus (ux-tester 010)
  const h2hSheet=()=>{
  const createH2H=()=>{
    if(!playerName.trim()){ setNameMissing(true); nameInputRef.current?.focus(); return }
    onH2H()
  }
  const modes:{id:MultiMode;title:string;desc:string}[]=[
    {id:'h2h-1v1',title:'1v1',desc:'Same course, take turns · lowest score wins'},
    {id:'team-scramble',title:'Team Scramble',desc:'Both play every shot · best ball counts'},
    {id:'team-alt',title:'Team Alt Shot',desc:'Take turns hitting the same ball'},
  ]
  return {body:(<>

        {/* Mode selection */}
        <div className="gs-sec">
          <div className="gs-lbl">Mode</div>
          <div className="gs-modes">
            {modes.map(m=>(
              <button key={m.id} className="gs-mode" aria-pressed={multiMode===m.id} onClick={()=>setMultiMode(m.id)}>
                <div style={{flex:1}}>
                  <div className="gs-mode-title">{m.title}</div>
                  <div className="gs-mode-desc">{m.desc}</div>
                </div>
                {multiMode===m.id&&<div className="gs-dot"/>}
              </button>
            ))}
          </div>
        </div>

        {/* Course */}
        <div className="gs-sec">
          <div className="gs-lbl">Course</div>
          <div className="gs-selwrap">
            <select className="gs-field" data-testid="h2h-setup-course" value={selectedCourse} onChange={e=>{ setSelectedCourse(e.target.value); if(e.target.value==='wii-golf'&&numHoles===18) setNumHoles(9) }}>
              {REAL_COURSES.filter(c=>c.available).map(c=>(<option key={c.id} value={c.id}>{c.name}</option>))}
              {REAL_COURSES.filter(c=>!c.available).map(c=>(<option key={c.id} value={c.id} disabled>{c.name} (soon)</option>))}
            </select>
            <GsChevron />
          </div>
        </div>

        {/* Holes */}
        <div className="gs-sec">
          <div className="gs-lbl">Holes</div>
          <div data-testid="h2h-setup-holes" className="gs-seg">
            {([3,6,9,18] as number[]).map(n=>{
              const disabled=selectedCourse==='wii-golf'&&n===18
              return(
                <button key={n} disabled={disabled} aria-disabled={disabled||undefined} aria-pressed={numHoles===n&&!disabled} onClick={()=>setNumHoles(n)}>
                  {n}
                </button>
              )
            })}
          </div>
          {selectedCourse==='wii-golf'&&<div data-testid="h2h-setup-wii-note" className="gs-note">Wii Sports has 9 holes</div>}
        </div>

        {/* Name + Dataset */}
        <div className="gs-sec" style={{marginBottom:24}}>
          <div className="gs-lbl">Your name</div>
          <input
            ref={nameInputRef} data-testid="h2h-setup-name"
            className={`gs-field${nameMissing?' gs-warn':''}`}
            value={playerName} onChange={e=>{ setPlayerName(e.target.value); if(e.target.value.trim()) setNameMissing(false) }} maxLength={20}
            placeholder="Enter your name"
            style={{marginBottom:nameMissing?6:14}}
          />
          {nameMissing&&<div data-testid="h2h-setup-name-hint" style={{fontSize:12,color:'#f59e0b',marginBottom:14}}>Add your name so your friend knows it&apos;s you</div>}
          <DatasetPicker dataMode={dataMode} setDataMode={setDataMode} top5Leagues={top5Leagues} setTop5Leagues={setTop5Leagues} />
        </div>

        {dataError&&<div className="gs-data-err" role="alert" data-testid="golf-data-error"><span>Couldn&apos;t load player stats.</span><button type="button" onClick={onRetryData}>Retry</button></div>}
  </>), foot:(<>
        <button className="gs-cta" data-testid="h2h-setup-create" onClick={createH2H} disabled={!metaReady}>
          {metaReady||dataError?'Create game →':<GsLoading />}
        </button>
        <button className="gs-link" onClick={onJoin}>Join a game</button>
  </>)}
  }

  // ── Setup sheets: each lobby box grows into its setup, start button pinned at the bottom (2026-12-22) ──
  const asSheet=(c:{body:React.ReactNode;foot:React.ReactNode})=><><div className="fg-sheet-scroll">{c.body}</div><div className="fg-sheet-foot">{c.foot}</div></>
  const dayLabel=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
  const setupSheet:{title:string;sub?:string;content:React.ReactNode}|null =
    setupStep==='solo'       ? {title:'Solo round',content:asSheet(soloSheet())} :
    setupStep==='vs-friend'  ? {title:'Head to head',content:asSheet(h2hSheet())} :
    setupStep==='tournament' ? {title:'Tournament',content:asSheet(tournamentSheet())} :
    setupStep==='pin'        ? {title:'Closest to the pin',sub:dayLabel,content:<DailyGate kind="pin" onPlay={onDaily} />} :
    setupStep==='drive'      ? {title:'Longest drive',sub:dayLabel,content:<DailyGate kind="drive" onPlay={onDrive} />} :
    setupStep==='putt'       ? {title:'Putting gauntlet',sub:dayLabel,content:<DailyGate kind="putt" onPlay={onPutt} />} :
    setupStep==='chip'       ? {title:'Chip-on challenge',sub:dayLabel,content:<DailyGate kind="chip" onPlay={onChip} />} :
    null

  // ── Home screen ──────────────────────────────────────────────────────────────
  // Weekly and handicap boards open in place, in a sheet the lobby box expands into (2026-12-22), so they render the lobby
  return(
    <div style={screenStyle}>
      <style>{`
        *{box-sizing:border-box;}
        .lb-row-btn{background:transparent;border:none;width:100%;text-align:left;cursor:pointer;font-family:inherit;color:white;padding:0;display:flex;align-items:center;}
        .lb-row-btn:focus-visible{outline:2px solid #22c55e;outline-offset:2px;border-radius:2px;}
        .lb-row-btn:active{opacity:.7;}
        .fg-card{position:relative;width:100%;display:flex;align-items:center;gap:14px;text-align:left;font-family:inherit;color:white;cursor:pointer;
          padding:14px;border-radius:18px;border:1px solid rgba(255,255,255,.07);overflow:hidden;-webkit-tap-highlight-color:transparent;
          transition:transform .32s cubic-bezier(.2,.9,.3,1),border-color .2s;}
        .fg-card:active{transform:scale(.98);transition-duration:.08s;}
        @media (hover:hover){.fg-card:hover{border-color:rgba(255,255,255,.16);}}
        .fg-card:focus-visible,.fg-row:focus-visible{outline:2px solid #22c55e;outline-offset:2px;}
        .fg-sec{font-size:13px;font-weight:500;color:rgba(255,255,255,.45);letter-spacing:0;margin:28px 14px 7px;}
        .fg-sec-row{display:flex;align-items:center;justify-content:space-between;}
        .fg-streak{display:flex;align-items:center;gap:4px;color:rgba(255,255,255,.6);font-variant-numeric:tabular-nums;}
        .fg-group{border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);overflow:hidden;}
        .fg-row{position:relative;width:100%;min-height:46px;display:flex;align-items:center;gap:12px;padding:0 14px;background:transparent;border:0;
          text-align:left;font-family:inherit;color:white;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background .25s;}
        .fg-row+.fg-row::before{content:'';position:absolute;left:46px;right:46px;top:0;height:1px;background:rgba(255,255,255,.07);}
        .fg-row:active{background:rgba(255,255,255,.07);transition-duration:0s;}
        @media (hover:hover){.fg-row:hover{background:rgba(255,255,255,.03);}}
        .fg-ico{flex-shrink:0;width:20px;display:grid;place-items:center;color:rgba(255,255,255,.72);}
        .fg-row-t{font-size:15px;font-weight:400;letter-spacing:-.01em;line-height:1.2;color:rgba(255,255,255,.9);}
        .fg-row-v{flex-shrink:0;font-size:15px;color:rgba(255,255,255,.5);font-variant-numeric:tabular-nums;}
        .fg-row-v[data-done]{color:#4ade80;}
        .fg-chev{flex-shrink:0;color:rgba(255,255,255,.28);display:flex;}
        /* Hole cards — one shared design for Solo / vs Friend / Tournament */
        .fg-hc{--surface:20,24,36;min-height:108px;align-items:flex-start;padding:13px 14px;background:rgb(var(--surface));border-color:rgba(255,255,255,.08);}
        .fg-hc::after{content:'';position:absolute;inset:0;pointer-events:none;
          background:radial-gradient(180px 70px at 0 0,rgba(var(--surface),.9) 0%,rgba(var(--surface),.6) 50%,rgba(var(--surface),0) 100%);}
        .fg-hc-txt{position:relative;z-index:1;max-width:70%;}
        .fg-hc-t{font-size:17px;font-weight:600;letter-spacing:-.015em;line-height:1.2;text-shadow:0 1px 8px rgba(var(--surface),.7);}
        @media (hover:hover){.fg-hc:hover{border-color:rgba(255,255,255,.16);}}
        /* Half-width tile: hole stands upright as drawn, zoomed in on its green */
        .fg-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
        .fg-hc[data-l=tile]{min-height:0;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:10px;padding:13px 14px 12px;}
        .fg-hc[data-l=tile]::after{display:none;}
        .fg-hc[data-l=tile] .fg-hc-txt{max-width:none;}
        /* "Play ›" cue: a quiet glass capsule top-right, so Solo reads as the place to start */
        .fg-play{position:absolute;z-index:1;top:11px;right:12px;display:flex;align-items:center;gap:1px;padding:4px 7px 4px 10px;border-radius:999px;
          font-size:13px;font-weight:500;color:rgba(255,255,255,.88);background:rgba(var(--surface),.55);
          -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.1);}
        /* Portrait hole image (tee bottom, green top) turned --rot (80°) so it runs tee-low-left → green-high-right.
           Hole 6 is 300×639, so turned 80° its bounding box is 2.27× its thickness wide and 1.36× tall.
           Thickness = (card width − 20px) / 2.27 fills the width. The PNG has transparent margins, so the visible
           hole is shorter than that box: a 2:1 card fits it, with the hole nudged down to clear the title. */
        .fg-hc[data-l=wide]{aspect-ratio:2;min-height:0;}
        .fg-hole{--rot:80deg;position:absolute;width:calc((100% - 20px) / 2.27);aspect-ratio:var(--ar);left:50%;top:calc(50% + 12px);
          transform:translate(-50%,-50%) rotate(var(--rot));pointer-events:none;
          filter:drop-shadow(0 10px 16px rgba(0,0,0,.45));transition:transform .42s cubic-bezier(.16,1,.3,1);}
        .fg-hole img{display:block;width:100%;height:100%;}
        @media (hover:hover){.fg-hc:hover .fg-hole{transform:translate(-50%,-50%) rotate(calc(var(--rot) - 3deg)) scale(1.02);}}
        /* Point anchors on the image, turned back upright */
        .fg-pt{position:absolute;width:0;height:0;transform:rotate(calc(var(--rot) * -1));}
        .fg-pin svg{position:absolute;left:-3.5px;top:-23.5px;overflow:visible;}
        /* Ball: wrapper travels over the ground (fractions of the image), ball lifts off its shadow */
        .fg-fl{position:absolute;inset:0;}
        .fg-fl-shadow{position:absolute;left:-3.5px;top:-1.5px;width:7px;height:3px;border-radius:50%;background:rgba(0,0,0,.4);}
        .fg-fl-ball{position:absolute;left:-3px;top:-6px;width:6px;height:6px;border-radius:50%;background:var(--bc,#fff);
          box-shadow:0 0 0 .5px rgba(0,0,0,.25),0 0 6px rgba(255,255,255,.3);}
        .fg-fl[data-k=shot]{animation:fg-ground 5.2s var(--d,0s) infinite both;}
        .fg-fl[data-k=shot] .fg-fl-ball{animation:fg-air 5.2s var(--d,0s) infinite both;}
        .fg-fl[data-k=shot] .fg-fl-shadow{animation:fg-shadow 5.2s var(--d,0s) infinite both;}
        @keyframes fg-ground{
          0%,10%{transform:translate(calc(var(--tx)*100%),calc(var(--ty)*100%));animation-timing-function:linear}
          50%{transform:translate(calc(var(--lx)*100%),calc(var(--ly)*100%));animation-timing-function:cubic-bezier(.2,.7,.3,1)}
          66%,100%{transform:translate(calc(var(--rx)*100%),calc(var(--ry)*100%))}}
        @keyframes fg-air{
          0%{opacity:0;transform:translateY(0) scale(1)}
          6%,10%{opacity:1;transform:translateY(0) scale(1);animation-timing-function:cubic-bezier(.3,.75,.55,1)}
          30%{transform:translateY(-24px) scale(1.45);animation-timing-function:cubic-bezier(.45,0,.7,.25)}
          50%{transform:translateY(0) scale(1);animation-timing-function:cubic-bezier(.3,.75,.55,1)}
          54%{transform:translateY(-3.5px) scale(1.05);animation-timing-function:cubic-bezier(.45,0,.7,.25)}
          58%,86%{opacity:1;transform:translateY(0) scale(1)}
          96%,100%{opacity:0;transform:translateY(0) scale(1)}}
        @keyframes fg-shadow{
          0%{opacity:0;transform:scale(1)}
          6%,10%{opacity:1;transform:scale(1)}
          30%{opacity:.35;transform:scale(.7)}
          50%,86%{opacity:1;transform:scale(1)}
          96%,100%{opacity:0}}
        /* Data tiles (Head to head, Tournament): static scorecards */
        .fg-mp-st{font-size:11px;font-weight:500;color:rgba(255,255,255,.5);margin-bottom:3px;}
        .fg-mp-row{display:flex;align-items:center;height:19px;font-size:12px;font-weight:500;color:rgba(255,255,255,.85);}
        .fg-mp-row>span:first-child{width:46px;flex-shrink:0;}
        .fg-mp-row[data-who=friend]>span:first-child{color:rgba(255,255,255,.55);}
        .fg-mp-dots{display:flex;gap:6px;}
        .fg-mp-d{width:9px;height:9px;border-radius:50%;box-shadow:inset 0 0 0 1.2px rgba(255,255,255,.2);}
        .fg-mp-d[data-w=you]{background:#fff;box-shadow:none;}
        .fg-mp-d[data-w=friend]{background:#ef4444;box-shadow:none;}
        .fg-mp-d[data-w=half]{background:rgba(255,255,255,.32);box-shadow:none;}
        .fg-lb-r{display:flex;align-items:center;gap:6px;height:20px;padding:0 6px;margin:0 -6px;border-radius:6px;font-size:12px;font-variant-numeric:tabular-nums;color:rgba(255,255,255,.85);font-weight:500;}
        .fg-lb-pos{width:10px;color:rgba(255,255,255,.4);font-weight:600;}
        .fg-lb-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
        .fg-lb-r b{font-weight:500;color:inherit;}
        .fg-lb-r[data-you]{background:rgba(232,194,106,.14);color:#f3dca0;font-weight:500;}
        /* ── Layout: one column on phones, everything on one screen; two columns on desktop ── */
        .fg-lobby{width:100%;max-width:420px;}
        .fg-intro{padding-top:26px;}
        .fg-play-stack{margin-top:22px;display:flex;flex-direction:column;gap:12px;}
        .fg-sec{margin:28px 14px 8px;}
        .fg-row{min-height:50px;}
        .fg-hc-ico{display:none;}
        /* Phones: Head to head and Tournament are pills with an icon, no scorecard graphics */
        @media (max-width:899px){
          .fg-hc[data-l=tile]{flex-direction:row;align-items:center;gap:0;min-height:50px;padding:0 16px;border-radius:18px;}
          .fg-hc[data-l=tile] .fg-hc-txt{display:flex;align-items:center;gap:9px;}
          .fg-hc-ico{display:grid;place-items:center;color:rgba(255,255,255,.6);}
          .fg-hc[data-l=tile] .fg-hc-t{font-size:15px;}
          .fg-mp,.fg-lb{display:none;}
        }
        /* Short phones: a flatter Solo card keeps the leaderboard on screen */
        @media (max-width:899px) and (max-height:760px){
          .fg-intro{padding-top:16px;}
          .fg-intro h1{font-size:30px !important;}
          .fg-hc[data-l=wide]{aspect-ratio:2.35;}
          .fg-hole{width:calc((100% - 20px) / 2.6);}
          .fg-play-stack{margin-top:16px;gap:10px;}
          .fg-sec{margin:20px 14px 7px;}
          .fg-row{min-height:46px;}
        }
        @media (min-width:900px){
          /* Title across the top; Solo and the right-hand column start on the same line */
          .fg-lobby{max-width:840px;display:grid;grid-template-columns:minmax(0,440px) minmax(0,360px);
            grid-template-areas:"intro intro" "shared shared" "play side";justify-content:center;gap:0 40px;align-items:start;}
          .fg-main{display:contents;}
          .fg-intro{grid-area:intro;padding-top:28px;}
          .fg-shared{grid-area:shared;max-width:440px;}
          .fg-play-stack{grid-area:play;margin-top:22px;}
          .fg-side{grid-area:side;margin-top:2px;} /* label sits above the line; the boxes start level with Solo */
          .fg-sec-first{margin-top:0;}
        }

        /* ── Board sheet ── */
        .fg-sheet-wrap{position:fixed;inset:0;z-index:60;}
        .fg-sheet-scrim{position:absolute;inset:0;background:rgba(3,6,14,.6);opacity:0;transition:opacity .35s ease;
          -webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);}
        .fg-sheet-wrap[data-open] .fg-sheet-scrim{opacity:1;}
        .fg-sheet{position:absolute;top:68px;bottom:12px;left:12px;right:12px;margin:0 auto;max-width:520px;display:flex;flex-direction:column;
          border-radius:20px;background:#141824;border:1px solid rgba(255,255,255,.1);box-shadow:0 24px 60px rgba(0,0,0,.55);
          transition:clip-path .38s cubic-bezier(.2,.9,.25,1);}
        .fg-sheet-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 16px 12px 18px;
          opacity:0;transform:translateY(6px);transition:opacity .25s ease .12s,transform .3s ease .12s;}
        .fg-sheet-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 16px 18px;
          opacity:0;transition:opacity .25s ease .16s;}
        .fg-sheet-wrap[data-open] .fg-sheet-head{opacity:1;transform:none;}
        .fg-sheet-wrap[data-open] .fg-sheet-body{opacity:1;}
        .fg-sheet-t{margin:0;font-size:22px;font-weight:700;letter-spacing:-.025em;color:#fff;}
        .fg-sheet-sub{margin-top:3px;font-size:13px;color:rgba(255,255,255,.5);}
        .fg-sheet-x{flex-shrink:0;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;border:0;cursor:pointer;
          background:rgba(255,255,255,.08);color:rgba(255,255,255,.75);}
        .fg-sheet-x:focus-visible{outline:2px solid #22c55e;outline-offset:2px;}
        .fg-sheet-body .gs-hero{margin-bottom:16px;}
        /* Setup sheets hug their contents from the bottom; only the settings scroll, the start button stays put */
        .fg-sheet[data-setup]{top:auto;max-height:calc(100% - 80px);}
        .fg-sheet[data-setup] .fg-sheet-body{display:flex;flex-direction:column;overflow:hidden;padding:0;}
        .fg-sheet-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 16px 8px;}
        .fg-sheet-scroll .gs-sec:last-child{margin-bottom:4px !important;}
        .fg-sheet-foot{flex-shrink:0;padding:12px 16px calc(14px + env(safe-area-inset-bottom));background:#141824;box-shadow:0 -14px 18px -6px #141824;position:relative;}
        .fg-sheet-foot .gs-link{margin-top:4px;}
        @media (min-width:900px){.fg-sheet{top:84px;bottom:28px;} .fg-sheet[data-setup]{top:0;bottom:0;height:fit-content;max-height:calc(100% - 112px);margin:auto;}}
        @media (prefers-reduced-motion:reduce){.fg-sheet,.fg-sheet-scrim,.fg-sheet-head,.fg-sheet-body{transition:none}}
        @media (prefers-reduced-motion:reduce){.fg-card,.fg-hole,.fg-row{transition:none}.fg-card:active{transform:none}.fg-fl{display:none}}
      `}</style>
      <div className="fg-lobby">
      <div className="fg-main">
      <div className="fg-intro">
        <h1 style={{margin:0,fontSize:34,fontWeight:800,color:'white',letterSpacing:'-0.035em',lineHeight:1.05}}>Football Golf</h1>
        <p style={{margin:'6px 0 0',fontSize:15,fontWeight:500,color:'rgba(255,255,255,.55)',letterSpacing:'-0.005em',lineHeight:1.35}}>Golf, played with football stats.</p>
      </div>

      {sharedResult&&(
        <div className="fg-shared" style={{marginTop:14,background:'#0d1627',border:'1px solid rgba(34,197,94,0.3)',borderRadius:14,padding:'14px 16px',position:'relative'}}>
          <button onClick={onDismissShare} style={{position:'absolute',top:8,right:10,background:'none',border:'none',color:'rgba(255,255,255,0.3)',fontSize:16,cursor:'pointer',lineHeight:1}}>✕</button>
          <div style={{fontSize:11,fontWeight:700,color:'rgba(34,197,94,0.8)',marginBottom:6}}>Challenge from a friend</div>
          <div style={{fontSize:15,fontWeight:800,color:'white',marginBottom:4}}>
            {sharedResult.n} scored <span style={{color:sharedResult.sp<0?'#22c55e':sharedResult.sp>0?'#ef4444':'white'}}>{sharedResult.sp===0?'E':sharedResult.sp>0?`+${sharedResult.sp}`:sharedResult.sp}</span> · {sharedResult.h} holes
          </div>
          <div style={{fontSize:20,letterSpacing:2,marginBottom:8}}>{sharedResult.b.map(shareEmoji).join('')}</div>
          <div style={{fontSize:11,color:'rgba(255,255,255,0.4)'}}>{sharedResult.st} strokes · Can you beat it?</div>
        </div>
      )}

      <div className="fg-play-stack">

        {/* Play — Solo is the illustrated default; Head to head and Tournament are matching data tiles */}
        <LobbyHoleCard {...LOBBY_HOLES.solo} title="Solo round" label="Play a solo round" onClick={e=>openSetup('solo',e)} />
        <div className="fg-pair">
          <LobbyMatchCard title="Head to head" onClick={e=>openSetup('vs-friend',e)} />
          <LobbyBoardCard title="Tournament" onClick={e=>openSetup('tournament',e)} />
        </div>
      </div>
      </div>

      <div className="fg-side">
        {/* Daily challenges */}
        <h2 className="fg-sec fg-sec-first">Daily challenges</h2>
        <div className="fg-group">
          <button className="fg-row" onClick={e=>openSetup('pin',e)} aria-label={`Closest to the pin${pinHuntStatus?`, played today: ${pinHuntStatus}`:''}`}>
            <span className="fg-ico"><LobbyIcon name="flag" size={20}/></span>
            <div className="fg-row-t" style={{flex:1,minWidth:0}}>Closest to the pin</div>
            {pinHuntStatus&&<span className="fg-row-v" data-done>✓ {pinHuntStatus}</span>}
            <span className="fg-chev"><LobbyIcon name="chevron" size={14}/></span>
          </button>
          <button className="fg-row" onClick={e=>openSetup('drive',e)} aria-label={`Longest drive${dayDriveStatus?`, played today: ${dayDriveStatus}`:''}`}>
            <span className="fg-ico"><LobbyIcon name="arc" size={20}/></span>
            <div className="fg-row-t" style={{flex:1,minWidth:0}}>Longest drive</div>
            {dayDriveStatus&&<span className="fg-row-v" data-done>✓ {dayDriveStatus}</span>}
            <span className="fg-chev"><LobbyIcon name="chevron" size={14}/></span>
          </button>
          <button className="fg-row" onClick={e=>openSetup('putt',e)} aria-label={`Putting gauntlet${dayPuttStatus?`, played today: ${dayPuttStatus}`:''}`}>
            <span className="fg-ico"><LobbyIcon name="target" size={20}/></span>
            <div className="fg-row-t" style={{flex:1,minWidth:0}}>Putting gauntlet</div>
            {dayPuttStatus&&<span className="fg-row-v" data-done>✓ {dayPuttStatus}</span>}
            <span className="fg-chev"><LobbyIcon name="chevron" size={14}/></span>
          </button>
          <button className="fg-row" onClick={e=>openSetup('chip',e)} aria-label={`Chip-on challenge${dayChipStatus?`, played today: ${dayChipStatus}`:''}`}>
            <span className="fg-ico"><LobbyIcon name="island" size={20}/></span>
            <div className="fg-row-t" style={{flex:1,minWidth:0}}>Chip-on challenge</div>
            {dayChipStatus&&<span className="fg-row-v" data-done>✓ {dayChipStatus}</span>}
            <span className="fg-chev"><LobbyIcon name="chevron" size={14}/></span>
          </button>
        </div>

        {/* Leaderboard */}
        <h2 className="fg-sec fg-sec-row">
          <span>Leaderboard</span>
          {streak>0&&<span className="fg-streak" aria-label={`${streak}-day streak`}><StreakFlame />{streak} {streak===1?'day':'days'}</span>}
        </h2>
        <div className="fg-group">
          <button className="fg-row" onClick={e=>openBoard('weekly',e)} aria-expanded={board==='weekly'} aria-label={`Weekly${weekly?.me?`: ${weekly.me.points} points, ${ordinal(weekly.me.position)}`:''}`}>
            <span className="fg-ico"><LobbyIcon name="podium" size={20}/></span>
            <div className="fg-row-t" style={{flex:1,minWidth:0,whiteSpace:'nowrap'}}>Weekly</div>
            {weekly?.me&&<span className="fg-row-v">{weekly.me.points} · #{weekly.me.position}</span>}
            <span className="fg-chev"><LobbyIcon name="chevron" size={14}/></span>
          </button>
          <button className="fg-row" onClick={e=>openBoard('handicap',e)} aria-expanded={board==='handicap'} aria-label={`Handicap${!mounted?'':hcp?`: ${fmtIndex(hcp.index)}${globalRank?`, number ${globalRank}`:''}`:`: ${Math.min(roundCount,5)} of 5 rounds`}`}>
            <span className="fg-ico"><LobbyIcon name="dial" size={20}/></span>
            <div className="fg-row-t" style={{flex:1,minWidth:0}}>Handicap</div>
            {mounted&&<span className="fg-row-v">{hcp?`${fmtIndex(hcp.index)}${globalRank?` · #${globalRank}`:''}`:`${Math.min(roundCount,5)}/5 rounds`}</span>}
            <span className="fg-chev"><LobbyIcon name="chevron" size={14}/></span>
          </button>
        </div>
      </div>
      </div>
      {board&&(
        <BoardSheet from={boardFrom} onClose={()=>setBoard(null)}
          title={board==='weekly'?'Weekly':'Handicap'} sub={board==='weekly'?'Stableford · resets Monday':'All-time · best 5 rounds'}>
          <style>{GS_CSS+GS_BOARD_CSS}</style>
          {board==='weekly' ? weeklyBody() : <HandicapBoard hcp={hcp} roundCount={roundCount} streak={streak} rank={globalRank} />}
        </BoardSheet>
      )}
      {setupSheet&&(
        <BoardSheet key={setupStep} setup from={setupFrom} onClose={()=>setSetupStep('home')} title={setupSheet.title} sub={setupSheet.sub}>
          <style>{GS_CSS+GS_BOARD_CSS}</style>
          {setupSheet.content}
        </BoardSheet>
      )}
    </div>
  )

}

// ── Dataset picker: Premier League or Top 5 Leagues (and which leagues) ─────────────
function DatasetPicker({dataMode,setDataMode,top5Leagues,setTop5Leagues}:{
  dataMode:'pl'|'top5'; setDataMode:(m:'pl'|'top5')=>void
  top5Leagues:number[]; setTop5Leagues:(l:number[])=>void
}){
  return(<>
    <div className="gs-lbl">Dataset</div>
    <div className="gs-seg">
      <button aria-pressed={dataMode==='pl'} onClick={()=>setDataMode('pl')}>Premier League</button>
      <button aria-pressed={dataMode==='top5'} data-testid="golf-dataset-top5" onClick={()=>setDataMode('top5')}>Top 5 Leagues</button>
    </div>
    {dataMode==='top5'&&<>
      <div className="gs-leagues-head">
        <span data-testid="golf-leagues-count">{top5Leagues.length} of {TOP5_LEAGUES.length} leagues selected</span>
        {top5Leagues.length<TOP5_LEAGUES.length&&<button type="button" onClick={()=>setTop5Leagues(ALL_TOP5)}>Select all</button>}
      </div>
      <div className="gs-leagues" role="group" aria-label="Leagues">
        {TOP5_LEAGUES.map((l,i)=>{
          const on=top5Leagues.includes(i)
          const last=on&&top5Leagues.length===1
          return <button key={l.id} type="button" className="gs-league" aria-pressed={on} aria-disabled={last||undefined} data-testid={`golf-league-${l.id}`}
            title={last?'Pick at least one league':undefined}
            onClick={()=>{ if(last) return; setTop5Leagues(on?top5Leagues.filter(x=>x!==i):[...top5Leagues,i].sort((a,b)=>a-b)) }}>
            <span className="gs-league-tick" aria-hidden="true">{on?'✓':''}</span><span aria-label={l.name}>{l.label}</span>
          </button>
        })}
      </div>
      <div className="gs-note">
        {top5Leagues.length===TOP5_LEAGUES.length?'All five leagues · club questions use the 20 biggest clubs':`Questions only use ${top5Leagues.map(i=>TOP5_LEAGUES[i].name).join(' + ')}`}
        . Outside the PL, our stats start in 91/92 (Ligue 1 95/96), and assists and clean sheets in 00/01, so questions name their seasons.
      </div>
    </>}
  </>)
}

// ── Daily challenge screens ────────────────────────────────────────────────────

// Daily challenges: today's card, your name and Tee off, inside the lobby sheet (2026-12-22)
function DailyGate({kind,onPlay}:{kind:'pin'|'drive'|'putt'|'chip';onPlay:(name:string)=>void|Promise<void>}){
  const [name,setName] = useState(getSavedUsername)
  const [loading,setLoading] = useState(false)
  const [nameError,setNameError] = useState(false)
  const todayKey = new Date().toISOString().slice(0,10)
  const storeKey = kind==='pin'?`golf_daily_${todayKey}`:kind==='drive'?`golf_daily_drive_${todayKey}`:kind==='chip'?`golf_daily_chip_${todayKey}`:`golf_daily_putt_${todayKey}`
  const stored = typeof window!=='undefined' ? (()=>{ try{ return JSON.parse(localStorage.getItem(storeKey)??'null') }catch{ return null } })() : null
  const alreadyPlayed = !!stored
  // The rules as plain lines, one weight, left aligned (2026-12-23)
  const rules:[keyof typeof DG_ICONS,string][] = kind==='pin'
    ? (pinFormat(todayKey)==='five' ? [['flag','5 rounds'],['star','Your best 3 count'],['down','Lowest total wins']] : [['flag','One par 3, one tee shot'],['down','Closest to the pin wins']])
    : kind==='drive' ? [['people','One shot, pick 3 players'],['arc','No limit on distance'],['up','Highest total wins']]
    : kind==='chip' ? [['flag','One question, 10 chips, a new player each'],['rings',`Land within ±${CHIP_ZONE} of the target to hit the green`],['check','Most chips on the green wins']]
    : [['flag','10 putts, one player each'],['rings','Safe zone shrinks from ±10 to ±1'],['star','Putt 1 is worth 1 point, putt 10 is worth 10'],['up','Most points wins']]
  const playedValue = !stored ? '' : kind==='pin' ? (stored.isOob||stored.distanceFromPin==null?'In the water':`${stored.distanceFromPin} yds`)
    : kind==='drive' ? `${stored.distance} yds` : kind==='chip' ? chipScoreText(stored) : puttScoreText(stored)
  function submit(){
    const n=name.trim()
    if(!n) return
    if(!isNameAllowed(n)){ setNameError(true); return }
    setSavedUsername(n)
    setLoading(true)
    Promise.resolve(onPlay(n)).catch(()=>setLoading(false))
  }
  return(<>
    <div className="fg-sheet-scroll">
      {alreadyPlayed ? (
        <ul className="dg-rules" data-testid="daily-setup-card">
          <li><DgIcon name="check" done/><span>Played today</span><span className="dg-val">{playedValue}</span></li>
        </ul>
      ) : (
        <ul className="dg-rules" data-testid="daily-setup-card">
          {rules.map(([ic,r])=><li key={r}><DgIcon name={ic}/><span>{r}</span></li>)}
        </ul>
      )}
      <label className="dg-name" data-invalid={nameError||undefined}>
        <span>Name</span>
        <input data-testid="daily-setup-name"
          value={name} onChange={e=>{ setName(e.target.value); setNameError(false); if(e.target.value.trim()) setSavedUsername(e.target.value.trim()) }}
          onKeyDown={e=>e.key==='Enter'&&submit()}
          placeholder="Your name" autoComplete="nickname" spellCheck={false}
        />
      </label>
      {nameError&&<div data-testid="name-error" className="dg-err">Pick a different name</div>}
    </div>
    <div className="fg-sheet-foot">
      {alreadyPlayed
        ? <button className="gs-cta2" data-testid="daily-setup-go" onClick={submit} disabled={!name.trim()||loading}>{loading?<GsLoading />:'View Leaderboard →'}</button>
        : <button className="gs-cta" data-testid="daily-setup-go" onClick={submit} disabled={!name.trim()||loading}>{loading?<GsLoading />:kind==='putt'||kind==='chip'?'Start →':'Tee Off →'}</button>}
    </div>
  </>)
}

type DailyEntry = { player_name:string; distance_from_pin:number|null; is_oob:boolean }

function DailyDoneScreen({result,leaderboard,playerName,distance,onBack}:{
  result:PinResult|null
  leaderboard:DailyEntry[]; playerName:string; distance:number; onBack:()=>void
}){
  const today = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
  const todayISO = new Date().toISOString().slice(0,10)
  const board = leaderboard
  const myEntry = board.find(e=>e.player_name===playerName)
  const myRank  = myEntry && !myEntry.is_oob
    ? board.filter(e=>!e.is_oob).findIndex(e=>e.player_name===playerName)+1
    : null

  return(
    <div style={{minHeight:'calc(100dvh - 56px)',background:'#0a0f1e',fontFamily:'inherit',padding:'16px 24px'}}>
      <style>{`*{box-sizing:border-box;}`}</style>
      <div style={{maxWidth:430,margin:'0 auto',display:'flex',flexDirection:'column'}}>

      <div style={{textAlign:'center',marginBottom:20}}>
        <div style={{fontSize:24,fontWeight:900,color:'white'}}>⛳ Daily Challenge</div>
        <div style={{fontSize:12,color:'rgba(255,255,255,0.35)',marginTop:4}}>{today}</div>
      </div>

      {/* My result card */}
      {result && (
        <div style={{background:'#111827',border:`2px solid ${result.isOob?'#ef4444':'#3b82f6'}`,borderRadius:14,padding:'18px 20px',marginBottom:20,textAlign:'center'}}>
          {result.isOob ? (
            <>
              <div style={{fontSize:28,marginBottom:6}}>💧</div>
              <div style={{fontSize:18,fontWeight:900,color:'#ef4444'}}>In the water</div>
              <div style={{fontSize:13,color:'rgba(255,255,255,0.4)',marginTop:4}}>Better luck tomorrow</div>
            </>
          ) : (
            <>
              <div style={{fontSize:13,color:'rgba(255,255,255,0.4)',marginBottom:4,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>Your result</div>
              <div style={{fontSize:36,fontWeight:900,color:'#3b82f6'}}>{result.distanceFromPin} yds</div>
              <div style={{fontSize:13,color:'rgba(255,255,255,0.5)',marginTop:4}}>{result.shots?'best 3 of 5 shots':'from the pin'}</div>
              {result.shots&&(()=>{
                const counted=countedShots(result.shots)
                return(
                  <div data-testid="pin-shots" style={{display:'flex',gap:6,justifyContent:'center',marginTop:12}}>
                    {result.shots.map((y,i)=>{
                      const c=counted.includes(i)
                      return <div key={i} aria-label={`Hole ${i+1}: ${y} yards${c?', counted':''}`}
                        style={{minWidth:48,padding:'6px 4px',borderRadius:9,border:`1px solid ${c?'rgba(59,130,246,.55)':'rgba(255,255,255,.08)'}`,background:c?'rgba(59,130,246,.14)':'transparent'}}>
                        <div style={{fontSize:10,color:'rgba(255,255,255,.4)',fontWeight:700}}>H{i+1}</div>
                        <div style={{fontSize:14,fontWeight:800,color:c?'#fff':'rgba(255,255,255,.4)',fontVariantNumeric:'tabular-nums',textDecoration:c?'none':'line-through'}}>{y}</div>
                      </div>
                    })}
                  </div>
                )
              })()}
              {myRank && <div style={{marginTop:8,fontSize:13,fontWeight:800,color:'#22c55e'}}>#{myRank} on today's leaderboard</div>}
            </>
          )}
        </div>
      )}

      {/* Already played banner (no fresh result) */}
      {!result && (
        <div style={{background:'#111827',border:'1px solid #1e2d4a',borderRadius:14,padding:'14px 20px',marginBottom:20,textAlign:'center'}}>
          <div style={{fontSize:13,color:'rgba(255,255,255,0.5)'}}>You've already played today — come back tomorrow!</div>
          {myEntry && !myEntry.is_oob && <div style={{fontSize:22,fontWeight:900,color:'#3b82f6',marginTop:6}}>{myEntry.distance_from_pin} yds from the pin</div>}
          {myEntry?.is_oob && <div style={{fontSize:22,fontWeight:900,color:'#ef4444',marginTop:6}}>💧 In the water</div>}
        </div>
      )}

      {/* Leaderboard */}
      <div style={{fontWeight:800,fontSize:13,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:10}}>Leaderboard{pinFormat(todayISO)==='five'?' · best 3 of 5':''}</div>
      <div style={{display:'flex',flexDirection:'column',gap:6}}>
        {board.length===0 && <div style={{color:'rgba(255,255,255,0.25)',fontSize:13,textAlign:'center',padding:'20px 0'}}>No entries yet today</div>}
        {board.map((e,i)=>{
          const isMe = e.player_name===playerName
          const rank = !e.is_oob ? board.filter(x=>!x.is_oob).indexOf(e)+1 : null
          return(
            <div key={i} style={{background:isMe?'rgba(59,130,246,0.1)':'#111827',border:`1px solid ${isMe?'rgba(59,130,246,0.4)':'#1e2d4a'}`,borderRadius:10,padding:'11px 14px',display:'flex',alignItems:'center',gap:12}}>
              <div style={{width:28,fontSize:14,fontWeight:900,color:rank===1?'#fbbf24':rank===2?'#9ca3af':rank===3?'#cd7c2f':'rgba(255,255,255,0.3)',textAlign:'center'}}>
                {e.is_oob ? '💧' : `#${rank}`}
              </div>
              <div style={{flex:1,fontSize:14,fontWeight:isMe?800:600,color:isMe?'white':'rgba(255,255,255,0.7)'}}>{e.player_name}</div>
              <div style={{fontSize:14,fontWeight:900,color:e.is_oob?'#ef4444':'#3b82f6'}}>
                {e.is_oob ? 'OOB' : `${e.distance_from_pin} yds`}
              </div>
            </div>
          )
        })}
      </div>
      <RunBar current="pin" />
      </div>
    </div>
  )
}

// ── Daily round screens ────────────────────────────────────────────────────────

type DailyRoundEntry = { player_name:string; total_strokes:number; score_to_par:number }

function DailyRoundDoneScreen({result,leaderboard,playerName,onBack}:{
  result:{totalStrokes:number;scoreToPar:number}|null
  leaderboard:DailyRoundEntry[]; playerName:string; onBack:()=>void
}){
  const today = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
  const todayISO = new Date().toISOString().slice(0,10)
  const board = leaderboard
  const myRank = board.findIndex(e=>e.player_name===playerName)+1 || null
  function scoreLabel(s:number){ return s===0?'E':s>0?`+${s}`:String(s) }
  function scoreColor(s:number){ return s<0?'#22c55e':s>0?'#ef4444':'#94a3b8' }
  return(
    <div style={{minHeight:'calc(100dvh - 56px)',background:'#0a0f1e',fontFamily:'inherit',padding:'16px 24px'}}>
      <style>{`*{box-sizing:border-box;}`}</style>
      <div style={{maxWidth:430,margin:'0 auto',display:'flex',flexDirection:'column'}}>

      <div style={{textAlign:'center',marginBottom:20}}>
        <div style={{fontSize:24,fontWeight:900,color:'white'}}>🏌️ 3-hole shootout</div>
        <div style={{fontSize:12,color:'rgba(255,255,255,0.35)',marginTop:4}}>{today}</div>
      </div>

      {result&&(
        <div style={{background:'#111827',border:`2px solid ${scoreColor(result.scoreToPar)}`,borderRadius:14,padding:'18px 20px',marginBottom:20,textAlign:'center'}}>
          <div style={{fontSize:13,color:'rgba(255,255,255,0.4)',marginBottom:4,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}}>Your score</div>
          <div style={{fontSize:40,fontWeight:900,color:scoreColor(result.scoreToPar)}}>{scoreLabel(result.scoreToPar)}</div>
          <div style={{fontSize:13,color:'rgba(255,255,255,0.5)',marginTop:4}}>{result.totalStrokes} strokes total</div>
          {myRank&&<div style={{marginTop:8,fontSize:13,fontWeight:800,color:'#22c55e'}}>#{myRank} on today's leaderboard</div>}
        </div>
      )}
      {!result&&(
        <div style={{background:'#111827',border:'1px solid #1e2d4a',borderRadius:14,padding:'14px 20px',marginBottom:20,textAlign:'center'}}>
          <div style={{fontSize:13,color:'rgba(255,255,255,0.5)'}}>You've already played today — come back tomorrow!</div>
          {leaderboard.find(e=>e.player_name===playerName) && (
            <div style={{fontSize:22,fontWeight:900,marginTop:6,color:scoreColor(leaderboard.find(e=>e.player_name===playerName)!.score_to_par)}}>
              {scoreLabel(leaderboard.find(e=>e.player_name===playerName)!.score_to_par)}
            </div>
          )}
        </div>
      )}

      <div style={{fontWeight:800,fontSize:13,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:10}}>Leaderboard</div>
      <div style={{display:'flex',flexDirection:'column',gap:6}}>
        {board.length===0&&<div style={{color:'rgba(255,255,255,0.25)',fontSize:13,textAlign:'center',padding:'20px 0'}}>No entries yet today</div>}
        {board.map((e,i)=>{
          const isMe = e.player_name===playerName
          return(
            <div key={i} style={{background:isMe?'rgba(22,163,74,0.1)':'#111827',border:`1px solid ${isMe?'rgba(22,163,74,0.4)':'#1e2d4a'}`,borderRadius:10,padding:'11px 14px',display:'flex',alignItems:'center',gap:12}}>
              <div style={{width:28,fontSize:14,fontWeight:900,color:i===0?'#fbbf24':i===1?'#9ca3af':i===2?'#cd7c2f':'rgba(255,255,255,0.3)',textAlign:'center'}}>#{i+1}</div>
              <div style={{flex:1,fontSize:14,fontWeight:isMe?800:600,color:isMe?'white':'rgba(255,255,255,0.7)'}}>{e.player_name}</div>
              <div style={{fontSize:14,fontWeight:900,color:scoreColor(e.score_to_par)}}>{scoreLabel(e.score_to_par)}</div>
              <div style={{fontSize:11,color:'rgba(255,255,255,0.3)',minWidth:32,textAlign:'right'}}>{e.total_strokes} str</div>
            </div>
          )
        })}
      </div>
      </div>
    </div>
  )
}

// ── Tournament setup screen ───────────────────────────────────────────────────

// ── Done screen ────────────────────────────────────────────────────────────────

type LeaderboardEntry = { username: string; holes: number; strokes: number; vs_par: number }

function vsParLabel(n: number) { return n === 0 ? 'E' : n > 0 ? `+${n}` : String(n) }

function DoneScreen({holes,scores,numHoles,onRestart}:{holes:Hole[];scores:number[];numHoles:number;onRestart:()=>void}){
  const totalStrokes = scores.reduce((s,n)=>s+n,0)
  const totalPar     = holes.reduce((s,h)=>s+h.par,0)
  const vsPar        = totalStrokes - totalPar
  const outcome      = (d:number)=>d<0?'var(--color-success)':d>0?'var(--color-error)':'var(--color-ink)'
  const diffs        = holes.map((h,i)=>(scores[i]??0)-h.par)
  const strip        = diffs.map(d=>d<0?'🟩':d>0?'🟥':'⬜').join('')

  const [name,setName]               = useState(getSavedUsername)
  const [submitted,setSubmitted]     = useState(false)
  const [saving,setSaving]           = useState(false)
  const [saveError,setSaveError]     = useState('')
  const [leaderboard,setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [lbLoading,setLbLoading]     = useState(true)
  const [lbError,setLbError]         = useState('')
  const [copied,setCopied]           = useState(false)
  const [showAll,setShowAll]         = useState(false)
  const [wide,setWide]               = useState(false)

  useEffect(()=>{
    saveGolfRound(numHoles, totalStrokes, totalPar)
    upsertHandicap()
    if(name.trim()) saveScore()
  },[])

  useEffect(()=>{
    const mq = window.matchMedia('(min-width: 960px)')
    const on = ()=>setWide(mq.matches); on()
    mq.addEventListener('change',on); return ()=>mq.removeEventListener('change',on)
  },[])

  function loadLeaderboard(){
    setLbLoading(true); setLbError('')
    fetch(`/api/golf-leaderboard?holes=${numHoles}`)
      .then(r=>r.json())
      .then(d=>{ if(d.error) setLbError(d.error); else setLeaderboard(d.leaderboard??[]) })
      .catch(e=>setLbError(String(e)))
      .finally(()=>setLbLoading(false))
  }
  useEffect(loadLeaderboard,[numHoles])

  async function saveScore(){
    if(!name.trim()||saving) return
    setSaving(true)
    setSaveError('')
    try{
      const res = await fetch('/api/golf-leaderboard',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({username:name.trim(),holes:numHoles,strokes:totalStrokes,vs_par:vsPar}),
      })
      const data = await res.json()
      if(data.error) setSaveError(data.error)
      else { setSavedUsername(name.trim()); setLeaderboard(data.leaderboard??[]); setSubmitted(true) }
    }catch(e){ setSaveError(String(e)) }
    setSaving(false)
  }

  // Built after mount: the link needs window.location
  const [mounted,setMounted] = useState(false)
  useEffect(()=>{ Promise.resolve().then(()=>setMounted(true)) },[])
  const shareUrl = mounted ? `${window.location.origin}/football-golf?s=${encodeShare({ n: name.trim()||'Someone', h: numHoles, sp: vsPar, st: totalStrokes, b: diffs })}` : ''

  async function share(){
    const url = shareUrl
    const text = `I shot ${vsParLabel(vsPar)} on ${numHoles} holes on Top Bins Golf. Can you beat it?\n${strip}`
    if(typeof navigator.share==='function' && window.matchMedia('(pointer: coarse)').matches){
      try{ await navigator.share({title:'Top Bins Golf',text,url}); return }
      catch(e){ if((e as Error)?.name==='AbortError') return }
    }
    navigator.clipboard.writeText(url).then(()=>{ setCopied(true); setTimeout(()=>setCopied(false),2000) }).catch(()=>{})
  }

  const label:React.CSSProperties = {fontSize:11,fontWeight:700,color:'var(--color-muted)',textTransform:'uppercase',letterSpacing:'0.08em'}
  const pill:React.CSSProperties  = {width:'100%',height:48,borderRadius:999,fontSize:16,fontWeight:800,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',justifyContent:'center',gap:8}
  const secondary:React.CSSProperties = {background:'rgb(255 255 255 / .06)',border:'1px solid var(--color-rule)',color:'var(--color-ink)'}
  const card:React.CSSProperties  = {background:'var(--color-paper-2)',borderRadius:16,border:'1px solid oklch(76% 0.13 150 / .3)',padding:'4px 16px'}
  const textBtn:React.CSSProperties = {background:'none',border:'none',padding:'8px 0',color:'var(--color-accent-2-text)',fontSize:13,fontWeight:700,cursor:'pointer',fontFamily:'inherit'}
  const tab:React.CSSProperties = {fontVariantNumeric:'tabular-nums'}

  const meIdx  = submitted ? leaderboard.findIndex(e=>e.username===name.trim() && e.vs_par===vsPar && e.strokes===totalStrokes) : -1
  const top    = showAll ? leaderboard.length : wide ? 10 : 5
  const rows   = leaderboard.map((e,i)=>({e,i})).filter(({i})=>i<top)
  const showMe = meIdx>=top
  const lbRow  = ({e,i}:{e:LeaderboardEntry;i:number})=>{
    const isMe = i===meIdx
    return(
      <div key={i} data-testid="lb-row" style={{display:'grid',gridTemplateColumns:'32px 1fr auto 40px',alignItems:'center',gap:8,height:44,padding:'0 12px',borderTop:'1px solid var(--color-rule)',background:isMe?'rgb(255 255 255 / .06)':'transparent',boxShadow:isMe?'inset 2px 0 0 var(--color-accent-2)':'none'}}>
        <div style={{...tab,fontSize:13,fontWeight:800,color:i===0?'#fbbf24':i===1?'#94a3b8':i===2?'#cd7c3c':'var(--color-muted)'}}>{i+1}</div>
        <div style={{fontSize:14,fontWeight:600,color:'var(--color-ink-2)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.username}</div>
        <div style={{...tab,fontSize:13,fontWeight:600,color:'var(--color-muted)'}}>{e.strokes} str</div>
        <div style={{...tab,fontSize:14,fontWeight:800,color:e.vs_par===0?'var(--color-muted)':outcome(e.vs_par),textAlign:'right'}}>{vsParLabel(e.vs_par)}</div>
      </div>
    )
  }
  const check = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5"/></svg>

  return(
    <div className="golf-done" style={{minHeight:'100dvh',background:'var(--color-paper)',color:'var(--color-ink)',fontFamily:'inherit',padding:'28px 16px 40px',overflowY:'auto'}}>
      <style>{`*{box-sizing:border-box;}
        .golf-done-wrap{display:flex;flex-direction:column;gap:16px;max-width:420px;margin:0 auto}
        .golf-done-col{display:flex;flex-direction:column;gap:16px;min-width:0}
        @media (min-width:960px){.golf-done-wrap{display:grid;grid-template-columns:420px 1fr;gap:40px;max-width:960px;align-items:start}}
        @keyframes golf-done-shimmer{0%,100%{opacity:.5}50%{opacity:1}}
        @keyframes golf-done-spin{to{transform:rotate(360deg)}}`}</style>
      <div className="golf-done-wrap">
        <div className="golf-done-col">
          {/* Result header */}
          <div style={{textAlign:'center'}}>
            <div style={label}>Final score · {numHoles} holes</div>
            <div data-testid="done-score" style={{...tab,fontSize:72,fontWeight:800,letterSpacing:'-0.04em',color:outcome(vsPar),lineHeight:1,marginTop:6}}>{vsParLabel(vsPar)}</div>
            <div style={{fontSize:14,fontWeight:500,color:'var(--color-muted)',marginTop:6}}>{totalStrokes} strokes · par {totalPar}</div>
          </div>

          {/* Share block */}
          <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:8}}>
            <button data-testid="done-share" onClick={share} style={{...pill,background:'var(--color-accent-2)',color:'var(--color-accent-ink)',border:'none'}}>
              {copied ? <>{check}Link copied</> : <>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>
                Challenge a friend</>}
            </button>
            {mounted && <ShareTargets testId="done-share-targets" url={shareUrl} text={`I shot ${vsParLabel(vsPar)} on ${numHoles} holes on Top Bins Golf. Can you beat it?\n${strip}`} />}
            <div aria-label="Round summary" style={{fontSize:20,letterSpacing:2}}>{strip}</div>
            <div style={{fontSize:13,fontWeight:500,color:'var(--color-muted)',textAlign:'center'}}>They play the same holes and try to beat {vsParLabel(vsPar)}.</div>
          </div>

          {/* Result card */}
          <div style={card}>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr 1fr',alignItems:'center',height:36}}>
              {['Hole','Par','Score','+/−'].map(h=><div key={h} style={label}>{h}</div>)}
            </div>
            {holes.map((h,i)=>{
              const s=scores[i]??0; const d=s-h.par
              return(
                <div key={i} style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr 1fr',alignItems:'center',height:44,borderTop:'1px solid var(--color-rule)'}}>
                  <div style={{...tab,fontSize:14,fontWeight:600,color:'var(--color-ink-2)'}}>{h.number}</div>
                  <div style={{...tab,fontSize:14,fontWeight:600,color:'var(--color-ink-2)'}}>{h.par}</div>
                  <div style={{...tab,fontSize:14,fontWeight:800}}>{s}</div>
                  <div style={{...tab,fontSize:14,fontWeight:800,color:d===0?'var(--color-muted)':outcome(d)}}>{vsParLabel(d)}</div>
                </div>
              )
            })}
          </div>

          <button data-testid="done-play-again" onClick={onRestart} style={{...pill,...secondary}}>Play again</button>
        </div>

        <div className="golf-done-col">
          {/* Save */}
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <div style={label}>Add your score</div>
            {!submitted ? (
              <div style={{display:'flex',gap:8}}>
                <label htmlFor="golf-done-name" style={{position:'absolute',width:1,height:1,overflow:'hidden',clip:'rect(0 0 0 0)'}}>Your name</label>
                <input id="golf-done-name"
                  value={name} onChange={e=>{ setName(e.target.value); if(saveError==='name') setSaveError('') }}
                  onKeyDown={e=>e.key==='Enter'&&saveScore()}
                  placeholder="Your name"
                  maxLength={20}
                  style={{flex:1,minWidth:0,height:48,background:'var(--color-paper-2)',border:'1px solid var(--color-rule)',borderRadius:12,padding:'0 14px',fontSize:16,fontWeight:600,color:'var(--color-ink)',fontFamily:'inherit'}}
                />
                <button onClick={saveScore} disabled={!name.trim()||saving} aria-busy={saving}
                  style={{...secondary,height:48,borderRadius:12,padding:'0 20px',fontSize:14,fontWeight:800,fontFamily:'inherit',cursor:name.trim()&&!saving?'pointer':'default',opacity:name.trim()?1:.6,display:'flex',alignItems:'center'}}>
                  {saving?<span aria-label="Saving" style={{width:16,height:16,borderRadius:'50%',border:'2px solid var(--color-muted)',borderTopColor:'var(--color-ink)',animation:'golf-done-spin .8s linear infinite'}}/>:'Save'}
                </button>
              </div>
            ) : (
              <div style={{display:'flex',alignItems:'center',gap:6,fontSize:14,fontWeight:600,color:'var(--color-success)'}}>{check}Saved as {name.trim()}</div>
            )}
            {saveError==='name'
              ? <div data-testid="name-error" style={{fontSize:12,color:'var(--color-error)'}}>Pick a different name</div>
              : saveError&&<div style={{fontSize:13,fontWeight:500,color:'var(--color-error)'}}>Couldn’t save your score. <button onClick={saveScore} style={textBtn}>Try again</button></div>}
          </div>

          {/* Leaderboard */}
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <div style={label}>{numHoles}-hole leaderboard</div>
            {lbLoading ? (
              <div aria-label="Loading leaderboard" style={{display:'flex',flexDirection:'column',gap:4}}>
                {[0,1,2,3,4].map(i=><div key={i} style={{height:44,borderRadius:8,background:'rgb(255 255 255 / .04)',animation:'golf-done-shimmer 1.4s ease-in-out infinite'}}/>)}
              </div>
            ) : lbError ? (
              <div style={{fontSize:13,fontWeight:500,color:'var(--color-error)'}}>Couldn’t load the leaderboard. <button onClick={loadLeaderboard} style={textBtn}>Retry</button></div>
            ) : leaderboard.length===0 ? (
              <div style={{fontSize:14,color:'var(--color-muted)',padding:'12px 0'}}>No scores yet. Be the first.</div>
            ) : (
              <div style={{background:'var(--color-paper-2)',borderRadius:16,border:'1px solid var(--color-rule)',overflow:'hidden'}}>
                <div style={{marginTop:-1}}>
                  {rows.map(lbRow)}
                  {showMe&&<>
                    <div style={{height:28,display:'flex',alignItems:'center',padding:'0 12px',borderTop:'1px solid var(--color-rule)',color:'var(--color-muted)'}}>…</div>
                    {lbRow({e:leaderboard[meIdx],i:meIdx})}
                  </>}
                </div>
              </div>
            )}
            {!lbLoading&&!lbError&&leaderboard.length>top&&(
              <button data-testid="lb-show-all" onClick={()=>setShowAll(true)} style={{...textBtn,alignSelf:'center'}}>Show all</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function bezierFracAt(t: number, pts: [number,number][]): [number,number] {
  const u = 1 - t
  if (pts.length === 2) return [u*pts[0][0]+t*pts[1][0], u*pts[0][1]+t*pts[1][1]]
  if (pts.length === 3) return [u*u*pts[0][0]+2*u*t*pts[1][0]+t*t*pts[2][0], u*u*pts[0][1]+2*u*t*pts[1][1]+t*t*pts[2][1]]
  if (pts.length >= 4) {
    const [p0,p1,p2,p3] = pts
    return [
      u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],
      u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1],
    ]
  }
  return pts[0] ?? [0.5,0.5]
}

function sampleCurveFracs(pts: [number,number][], n = 80): [number,number][] {
  if (pts.length <= 4) return Array.from({length: n+1}, (_, i) => bezierFracAt(i/n, pts))
  return pts
}

// Catmull-Rom variant that PASSES THROUGH every waypoint — used for sub-route picker curves
// so the drawn line actually visits the islands the user calibrated.
function catmullRomFracAt(t: number, pts: [number,number][]): [number,number] {
  const xy = pts.map(([x,y]) => ({x, y}))
  const r = catmullRomAt(t, xy)
  return [r.x, r.y]
}
function sampleCatmullFracs(pts: [number,number][], n = 80): [number,number][] {
  if (pts.length < 2) return pts
  return Array.from({length: n+1}, (_, i) => catmullRomFracAt(i/n, pts))
}

function lerpAlongPolyline(pts: [number,number][], t: number): [number,number] {
  if (pts.length < 2) return pts[0] ?? [0.5, 0.5]
  const segs: number[] = []
  let totalLen = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i+1][0]-pts[i][0], dy = pts[i+1][1]-pts[i][1]
    const len = Math.hypot(dx, dy); segs.push(len); totalLen += len
  }
  if (totalLen === 0) return pts[0]
  const target = t * totalLen
  let acc = 0
  for (let i = 0; i < segs.length; i++) {
    if (acc + segs[i] >= target) {
      const r = segs[i] === 0 ? 0 : (target - acc) / segs[i]
      return [pts[i][0] + r*(pts[i+1][0]-pts[i][0]), pts[i][1] + r*(pts[i+1][1]-pts[i][1])]
    }
    acc += segs[i]
  }
  return pts[pts.length - 1]
}

function BranchPickerModal({hole, type, branch, teeRouteId, ballPosFrac, questionStat, questionFilter, onPick}:{
  hole: Hole; type: 'tee'|'sub'; branch: BranchSpec; teeRouteId?: string; ballPosFrac?: [number,number] | null;
  questionStat?: string; questionFilter?: string
  onPick: (id: string) => void
}) {
  const routes = type === 'tee' ? branch.teeRoutes : (branch.midFork?.subRoutes ?? [])
  if (routes.length < 2) return null
  const [a, b] = [routes[0], routes[1]]
  const imageUrl = `/holes/wii-golf/wii-golf-${hole.number}.png`

  let startFrac: [number,number] = branch.teeFrac
  if (type === 'sub') {
    if (ballPosFrac) startFrac = ballPosFrac
    else if (branch.midFork && teeRouteId) {
      const teeR = branch.teeRoutes.find(r => r.id === teeRouteId)
      if (teeR) {
        const poly: [number,number][] = [branch.teeFrac, ...teeR.waypointFracs, branch.greenFrac]
        const mid = (branch.midFork.triggerYardRange[0] + branch.midFork.triggerYardRange[1]) / 2
        startFrac = lerpAlongPolyline(poly, mid / hole.distance)
      }
    }
  }

  const ctrlPtsFor = (r: typeof a): [number,number][] => {
    const from = type === 'tee' ? branch.teeFrac : startFrac
    return [from, ...r.waypointFracs, branch.greenFrac]
  }
  // Sub-route curves use Catmull-Rom so the visualization actually visits the waypoints;
  // tee-route curves stay on cubic bezier (matches non-branched real-course behavior).
  const sampleFor = (pts: [number,number][]) => type === 'sub' ? sampleCatmullFracs(pts, 80) : sampleCurveFracs(pts, 80)
  const pathPolyFor = (r: typeof a) =>
    sampleFor(ctrlPtsFor(r)).map(([x,y]) => `${x*1000},${y*1000}`).join(' ')

  // Hazard/bunker pill rendering: each pill sits at the mid of the hazard along its route's bezier
  const routeStartYards = type === 'tee'
    ? 0
    : (branch.midFork ? Math.round((branch.midFork.triggerYardRange[0] + branch.midFork.triggerYardRange[1]) / 2) : 0)
  const routeLengthYards = hole.distance - routeStartYards
  const yardsToT = (yards: number) => routeLengthYards > 0 ? Math.max(0, Math.min(1, (yards - routeStartYards) / routeLengthYards)) : 0

  const pointAt = (t: number, ctrl: [number,number][]) => type === 'sub' ? catmullRomFracAt(t, ctrl) : bezierFracAt(t, ctrl)
  const renderRoutePills = (r: typeof a, color: string) => {
    const ctrl = ctrlPtsFor(r)
    const pills: React.ReactElement[] = []
    r.hazards.forEach((h, i) => {
      const t = yardsToT((h.start + h.end) / 2)
      if (t <= 0 || t >= 1) return
      const [x, y] = pointAt(t, ctrl)
      const label = `${h.start}–${h.end}`
      const w = 140, hgt = 38
      pills.push(
        <g key={`h${i}`}>
          <rect x={x*1000 - w/2} y={y*1000 - hgt/2} width={w} height={hgt} rx={hgt/2} fill="rgba(23,50,110,0.95)" stroke={color} strokeWidth={3}/>
          <text x={x*1000} y={y*1000 + 8} fontSize={22} fill="#bfdbfe" textAnchor="middle" fontWeight="bold">🌊 {label}</text>
        </g>
      )
    })
    r.bunkers.forEach((b, i) => {
      const t = yardsToT((b.start + b.end) / 2)
      if (t <= 0 || t >= 1) return
      const [x, y] = pointAt(t, ctrl)
      const label = `${b.start}–${b.end}`
      const w = 140, hgt = 38
      pills.push(
        <g key={`b${i}`}>
          <rect x={x*1000 - w/2} y={y*1000 - hgt/2} width={w} height={hgt} rx={hgt/2} fill="rgba(210,170,80,0.95)" stroke={color} strokeWidth={3}/>
          <text x={x*1000} y={y*1000 + 8} fontSize={22} fill="#3a2000" textAnchor="middle" fontWeight="bold">🏖️ {label}</text>
        </g>
      )
    })
    return pills
  }

  return (
    <div style={{position:'absolute', inset:0, zIndex:50, background:'rgba(0,0,0,0.88)', backdropFilter:'blur(8px)', display:'flex', alignItems:'flex-start', justifyContent:'center', padding:'12px 16px', overflowY:'auto'}}>
      <div style={{background:'#0a0f1e', borderRadius:18, padding:14, maxWidth:440, width:'100%', border:'2px solid #1e2d4a', boxShadow:'0 24px 48px rgba(0,0,0,0.5)', display:'flex', flexDirection:'column', gap:8}}>
        <div>
          <div style={{fontSize:16, fontWeight:900, color:'white', textAlign:'center'}}>
            {type === 'tee' ? '🛣️ Pick your route' : '🌿 Fork in the road!'}
          </div>
          <div style={{fontSize:10, color:'rgba(255,255,255,0.55)', textAlign:'center', marginTop:2}}>
            {type === 'tee' ? `Hole ${hole.number} — choose a line from the tee` : 'Pick your way from this island'}
          </div>
        </div>

        {(questionStat || questionFilter) && (
          <div style={{display:'flex', gap:6}}>
            <div style={{flex:1, background:'#1e2d4a', border:'1px solid rgba(255,255,255,0.12)', borderRadius:8, padding:'5px 6px', textAlign:'center'}}>
              <div style={{fontSize:8, fontWeight:700, color:'#6b7fa3', textTransform:'uppercase', letterSpacing:'0.06em'}}>Next stat</div>
              <div style={{fontSize:11, fontWeight:800, color:'white', lineHeight:1.2, marginTop:2}}>{questionStat ?? '—'}</div>
            </div>
            <div style={{flex:1, background:'#1e2d4a', border:'1px solid rgba(255,255,255,0.12)', borderRadius:8, padding:'5px 6px', textAlign:'center'}}>
              <div style={{fontSize:8, fontWeight:700, color:'#6b7fa3', textTransform:'uppercase', letterSpacing:'0.06em'}}>Filter</div>
              <div style={{fontSize:11, fontWeight:600, color:'white', lineHeight:1.2, marginTop:2}}>{questionFilter ?? '—'}</div>
            </div>
          </div>
        )}

        <div style={{position:'relative', width:'100%', maxWidth:280, margin:'0 auto', background:'#000', borderRadius:14, overflow:'hidden'}}>
          {/* Aspect-ratio spacer: padding-top % is relative to width, so this forces 962:1634 portrait */}
          <div style={{paddingTop:`${(1634/962*100).toFixed(3)}%`}}/>
          <img src={imageUrl} alt="" style={{position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'contain'}} draggable={false} />
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" style={{position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none'}}>
            <polyline points={pathPolyFor(a)} stroke="#60a5fa" strokeWidth={14} fill="none" strokeDasharray="20 12" strokeLinecap="round" opacity={0.95}/>
            <polyline points={pathPolyFor(b)} stroke="#f97316" strokeWidth={14} fill="none" strokeDasharray="20 12" strokeLinecap="round" opacity={0.95}/>
            {renderRoutePills(a, '#60a5fa')}
            {renderRoutePills(b, '#f97316')}
            {type === 'sub' && startFrac && (
              <circle cx={startFrac[0]*1000} cy={startFrac[1]*1000} r={18} fill="#fbbf24" stroke="white" strokeWidth={4}/>
            )}
          </svg>
        </div>
        <div style={{display:'flex', gap:10}}>
          <button onClick={()=>onPick(a.id)} style={{flex:1, background:'#60a5fa', color:'#0a0f1e', border:'none', borderRadius:10, padding:'13px 0', fontSize:14, fontWeight:900, fontFamily:'inherit', cursor:'pointer'}}>{a.label}</button>
          <button onClick={()=>onPick(b.id)} style={{flex:1, background:'#f97316', color:'#0a0f1e', border:'none', borderRadius:10, padding:'13px 0', fontSize:14, fontWeight:900, fontFamily:'inherit', cursor:'pointer'}}>{b.label}</button>
        </div>
      </div>
    </div>
  )
}

// ── Longest drive and Putting gauntlet (spec 2026-12-23) ───────────────────────

const DAILY_WRAP:React.CSSProperties = {minHeight:'calc(100dvh - 56px)',background:'#0a0f1e',fontFamily:'inherit',padding:'16px 24px'}
const DAILY_EYEBROW:React.CSSProperties = {fontSize:13,color:'rgba(255,255,255,0.4)',marginBottom:4,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em'}
const DAILY_SEC:React.CSSProperties = {fontWeight:800,fontSize:13,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.08em',marginBottom:10}
const rankColor=(r:number)=>r===1?'#fbbf24':r===2?'#9ca3af':r===3?'#cd7c2f':'rgba(255,255,255,0.3)'

function DailyBoardRow({rank,name,isMe,value,sub}:{rank:number;name:string;isMe:boolean;value:string;sub?:string}){
  return(
    <div style={{background:isMe?'rgba(59,130,246,0.1)':'#111827',border:`1px solid ${isMe?'rgba(59,130,246,0.4)':'#1e2d4a'}`,borderRadius:10,padding:'11px 14px',display:'flex',alignItems:'center',gap:12}}>
      <div style={{width:28,fontSize:14,fontWeight:900,color:rankColor(rank),textAlign:'center'}}>#{rank}</div>
      <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:isMe?800:600,color:isMe?'white':'rgba(255,255,255,0.7)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{name}</div>
      <div style={{fontSize:14,fontWeight:900,color:'#3b82f6',fontVariantNumeric:'tabular-nums'}}>{value}</div>
      {sub&&<div style={{fontSize:11,color:'rgba(255,255,255,0.3)',minWidth:40,textAlign:'right',fontVariantNumeric:'tabular-nums'}}>{sub}</div>}
    </div>
  )
}

function DailyHeader({title}:{title:string}){
  const today = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})
  return(
    <div style={{textAlign:'center',marginBottom:20}}>
      <div style={{fontSize:24,fontWeight:900,color:'white'}}>{title}</div>
      <div style={{fontSize:12,color:'rgba(255,255,255,0.35)',marginTop:4}}>{today}</div>
    </div>
  )
}

function DriveDoneScreen({result,leaderboard,playerName}:{result:DriveResult|null;leaderboard:DriveEntry[];playerName:string}){
  const ranks = driveRanks(leaderboard.map(e=>e.distance))
  const mine = leaderboard.findIndex(e=>e.player_name===playerName)
  const myRank = mine>=0 ? ranks[mine] : null
  const distance = result?.distance ?? (mine>=0 ? leaderboard[mine].distance : null)
  return(
    <div style={DAILY_WRAP} data-testid="drive-done">
      <div style={{maxWidth:430,margin:'0 auto',display:'flex',flexDirection:'column'}}>
        <DailyHeader title="Longest drive" />
        <div style={{background:'#111827',border:'2px solid #3b82f6',borderRadius:14,padding:'18px 20px',marginBottom:20,textAlign:'center'}}>
          {distance!=null ? (<>
            <div style={DAILY_EYEBROW}>{result?'Your drive':"Today's drive"}</div>
            <div style={{fontSize:40,fontWeight:900,color:'#3b82f6',fontVariantNumeric:'tabular-nums'}}>{distance} yds</div>
            {result&&(
              <div style={{display:'flex',flexDirection:'column',gap:4,marginTop:12}}>
                {result.picks.map(p=>(
                  <div key={p.name} style={{display:'flex',justifyContent:'space-between',fontSize:13}}>
                    <span style={{color:'rgba(255,255,255,0.6)',fontWeight:600}}>{p.name}</span>
                    <span style={{color:p.value?'white':'rgba(255,255,255,0.3)',fontWeight:800,fontVariantNumeric:'tabular-nums'}}>{p.value}</span>
                  </div>
                ))}
              </div>
            )}
            {myRank&&<div style={{marginTop:10,fontSize:13,fontWeight:800,color:'#22c55e'}}>#{myRank} on today&apos;s leaderboard</div>}
          </>) : (
            <div style={{fontSize:13,color:'rgba(255,255,255,0.5)'}}>You&apos;ve already played today. Come back tomorrow!</div>
          )}
        </div>
        <div style={DAILY_SEC}>Leaderboard</div>
        <div style={{display:'flex',flexDirection:'column',gap:6}}>
          {leaderboard.length===0&&<div style={{color:'rgba(255,255,255,0.25)',fontSize:13,textAlign:'center',padding:'20px 0'}}>No entries yet today</div>}
          {leaderboard.map((e,i)=><DailyBoardRow key={i} rank={ranks[i]} name={e.player_name} isMe={e.player_name===playerName} value={`${e.distance} yds`} />)}
        </div>
        <RunBar current="drive" />
      </div>
    </div>
  )
}

function PuttDoneScreen({result,leaderboard,playerName}:{result:PuttResult|null;leaderboard:PuttEntry[];playerName:string}){
  const ranks = puttRanks(leaderboard)
  const mine = leaderboard.findIndex(e=>e.player_name===playerName)
  const myRank = mine>=0 ? ranks[mine] : null
  const made = result?.made ?? (mine>=0 ? leaderboard[mine].made : null)
  const points = result ? result.points : mine>=0 ? leaderboard[mine].points : null
  const total = result?.totalDistance ?? (mine>=0 ? leaderboard[mine].total_distance : null)
  return(
    <div style={DAILY_WRAP} data-testid="putt-done">
      <div style={{maxWidth:430,margin:'0 auto',display:'flex',flexDirection:'column'}}>
        <DailyHeader title="Putting gauntlet" />
        <div style={{background:'#111827',border:'2px solid #3b82f6',borderRadius:14,padding:'18px 20px',marginBottom:20,textAlign:'center'}}>
          {made!=null ? (<>
            <div style={DAILY_EYEBROW}>{points!=null?'Points':'Putts made'}</div>
            <div style={{fontSize:40,fontWeight:900,color:made===PUTT_ROUNDS?'#22c55e':'#3b82f6',fontVariantNumeric:'tabular-nums'}}>{points!=null?<>{points}<span style={{fontSize:18,opacity:.5}}>/{PUTT_MAX_POINTS}</span></>:`${made}/${PUTT_ROUNDS}`}</div>
            <div style={{fontSize:13,color:'rgba(255,255,255,0.5)',marginTop:4}}>{made}/{PUTT_ROUNDS} made · {total} total distance · misses count {PUTT_MISS}</div>
            {result&&(
              <div data-testid="putt-shots" style={{display:'grid',gridTemplateColumns:'repeat(5,1fr)',gap:6,marginTop:12}}>
                {result.shots.map((sh,i)=>(
                  <div key={i} aria-label={`Putt ${i+1}: ${sh.made?'made':'missed'}, ${sh.distance} off`}
                    style={{padding:'6px 2px',borderRadius:9,border:`1px solid ${sh.made?'rgba(34,197,94,.5)':'rgba(239,68,68,.35)'}`,background:sh.made?'rgba(34,197,94,.12)':'transparent'}}>
                    <div style={{fontSize:10,color:'rgba(255,255,255,.4)',fontWeight:700}}>P{i+1} · ±{puttZone(i)}</div>
                    <div style={{fontSize:10,color:sh.made?'#4ade80':'rgba(255,255,255,.3)',fontWeight:700}}>{sh.made?`+${puttPoints(i)}`:'0'}</div>
                    <div style={{fontSize:14,fontWeight:800,color:sh.made?'#fff':'rgba(255,255,255,.45)',fontVariantNumeric:'tabular-nums'}}>{sh.made?sh.distance:'✕'}</div>
                  </div>
                ))}
              </div>
            )}
            {myRank&&<div style={{marginTop:10,fontSize:13,fontWeight:800,color:'#22c55e'}}>#{myRank} on today&apos;s leaderboard</div>}
          </>) : (
            <div style={{fontSize:13,color:'rgba(255,255,255,0.5)'}}>You&apos;ve already played today. Come back tomorrow!</div>
          )}
        </div>
        <div style={DAILY_SEC}>Leaderboard</div>
        <div style={{display:'flex',flexDirection:'column',gap:6}}>
          {leaderboard.length===0&&<div style={{color:'rgba(255,255,255,0.25)',fontSize:13,textAlign:'center',padding:'20px 0'}}>No entries yet today</div>}
          {leaderboard.map((e,i)=><DailyBoardRow key={i} rank={ranks[i]} name={e.player_name} isMe={e.player_name===playerName} value={puttScoreText(e)} sub={`${e.total_distance} off`} />)}
        </div>
        <RunBar current="putt" />
      </div>
    </div>
  )
}

// The green, from above: the hole, the safe-zone ring around it and the ball. Units are stat points;
// a short putt stops below the hole, a long one runs past it.
// Putting strip (2026-12-26): one lane, the ball starts at 0 and rolls up to its value; the hole sits at
// the target with the safe zone marked as a band, markers every 5
const PUTT_TOP = 32           // the strip runs 0–32: the furthest edge of any zone is 20 + 10
const STRIP = {w:96, h:440, pad:22}
// A putt rolls for this long; the result waits until the ball stops
const PUTT_ROLL_MS = 2200
const PUTT_CSS = `
  .fg-putt-ball { transition: transform ${PUTT_ROLL_MS}ms cubic-bezier(.22,.61,.36,1); }
  .fg-putt-band { transition: y .5s cubic-bezier(.2,.8,.2,1), height .5s cubic-bezier(.2,.8,.2,1); }
  .fg-putt-dots { display:flex; gap:4px; }
  .fg-putt-dot { flex:1; height:5px; border-radius:3px; background:rgb(255 255 255 / .1); }
  .fg-putt-dot[data-s="made"] { background:var(--color-success); }
  .fg-putt-dot[data-s="miss"] { background:var(--color-error); }
  .fg-putt-dot[data-s="now"] { background:rgb(255 255 255 / .55); }
  .fg-putt-lay { display:grid; grid-template-columns:minmax(0,1fr) 96px; gap:14px; align-items:start; }
  @media (min-width:700px) { .fg-putt-lay { grid-template-columns:minmax(0,1fr) 120px; } }
  .fg-putt-lay.fg-chip-lay { grid-template-columns:minmax(0,1fr) 45%; }
  .fg-chip-svg { display:block; width:100%; height:262px; border-radius:14px; }
  @media (min-width:700px) { .fg-putt-lay.fg-chip-lay { grid-template-columns:minmax(0,1fr) 210px; } .fg-chip-svg { height:auto; } }
  @media (prefers-reduced-motion: reduce) { .fg-putt-ball, .fg-putt-band { transition: none; } }
`

function PuttStrip({zone,shot,target,idx}:{zone:number;shot:PuttShotRec|null;target:number;idx:number}){
  const {w,h,pad}=STRIP
  const yOf=(v:number)=>h-pad-Math.max(-1,Math.min(v,PUTT_TOP+1))/PUTT_TOP*(h-2*pad)
  const lo=Math.max(0,target-zone), hi=Math.min(PUTT_TOP,target+zone)
  const holed=shot?.distance===0
  const by=shot?yOf(shot.value):yOf(0)
  const marks=Array.from({length:PUTT_TOP/5+1},(_,i)=>i*5).filter(v=>v<=PUTT_TOP)
  return(
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{display:'block',maxHeight:'70vh'}} role="img" data-testid="putt-strip"
      aria-label={shot?`Putt ${shot.made?'made':'missed'}: rolled ${shot.value}, ${shot.distance} off`:`Hole at ${target}, safe from ${lo} to ${hi}`}>
      <defs><pattern id="fgPuttMow" width={w} height="30" patternUnits="userSpaceOnUse"><rect width={w} height="15" fill="rgb(255 255 255 / .035)"/></pattern></defs>
      <rect x="1" y="1" width={w-2} height={h-2} rx="12" fill="#1d5332"/>
      <rect x="14" y="1" width={w-28} height={h-2} fill="#2f7d4a"/>
      <rect x="14" y="1" width={w-28} height={h-2} fill="url(#fgPuttMow)"/>
      <rect className="fg-putt-band" x="14" y={yOf(hi)} width={w-28} height={yOf(lo)-yOf(hi)} fill="rgb(255 255 255 / .13)"/>
      {[lo,hi].map((v,i)=><line key={i} x1="14" x2={w-14} y1={yOf(v)} y2={yOf(v)} stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" strokeDasharray="3 3"/>)}
      {marks.map(v=><g key={v}>
        <line x1={w-14} x2={w-8} y1={yOf(v)} y2={yOf(v)} stroke="#fff" strokeOpacity=".45"/>
        <text x={w-17} y={yOf(v)+3.5} textAnchor="end" fontSize="9" fontWeight="700" fill="#fff" fillOpacity=".55">{v}</text>
      </g>)}
      <text x="18" y={yOf(hi)-4} fontSize="9.5" fontWeight="800" fill="#fff" fillOpacity=".85">±{zone}</text>
      <circle cx={w/2-4} cy={yOf(target)} r="5.5" fill="#06100a"/>
      <circle cx={w/2-4} cy={yOf(target)-0.8} r="5.5" fill="none" stroke="rgb(0 0 0 / .35)" strokeWidth="1"/>
      <g key={idx} className="fg-putt-ball" style={{transform:`translate(${w/2-4}px, ${by}px)`}}>
        {!holed&&<ellipse cx="1.2" cy="2.4" rx="4.4" ry="2.4" fill="rgb(0 0 0 / .28)"/>}
        <circle r={holed?3.4:4.4} fill="#f8fafc" stroke="rgb(0 0 0 / .25)" strokeWidth=".8"/>
      </g>
    </svg>
  )
}

function PuttScreen({game,search,valueOf,loading,onFinish}:{
  game:PuttGame; search:(q:string)=>string[]; valueOf:(name:string,cat:Category)=>number; loading:boolean
  onFinish:(shots:PuttShotRec[])=>void
}){
  const [shots,setShots] = useState<PuttShotRec[]>([])
  const [input,setInput] = useState('')
  const [picked,setPicked] = useState<string|null>(null)
  const [sugg,setSugg] = useState<string[]>([])
  const [last,setLast] = useState<PuttShotRec|null>(null)
  const [rolling,setRolling] = useState(false)
  useEffect(()=>{
    if(!rolling) return
    const t=setTimeout(()=>setRolling(false), PUTT_ROLL_MS+150)
    return ()=>clearTimeout(t)
  },[rolling])
  const idx = last ? shots.length-1 : shots.length
  const putt = game.putts[idx]
  const done = shots.length===PUTT_ROUNDS

  function putIt(){
    if(!picked||last) return
    const value = valueOf(picked, putt.cat)
    const r = scorePutt(value, putt.target, idx)
    const rec = { name:picked, value, distance:r.distance, made:r.made }
    setShots(s=>[...s,rec])
    setLast(rec)
    setRolling(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }
  function next(){
    if(done){ onFinish(shots); return }
    setLast(null); setInput(''); setPicked(null); setSugg([])
  }

  const pts = shots.reduce((t,sh,i)=>t+(sh.made?puttPoints(i):0),0)
  const label:React.CSSProperties = {fontSize:10,fontWeight:800,color:'var(--color-muted)',textTransform:'uppercase',letterSpacing:'.08em'}
  return(
    <div style={{minHeight:'calc(100dvh - 56px)',background:'#0a0f1e',fontFamily:'inherit',padding:'14px 18px 24px'}} data-testid="putt-screen">
      <style>{PICK_CSS}{RESULT_CSS}{PUTT_CSS}</style>
      <div style={{maxWidth:560,margin:'0 auto'}} className="fg-putt-lay">
        <div style={{display:'flex',flexDirection:'column',gap:14,minWidth:0}}>
          <div>
            <div style={label}>Daily challenge</div>
            <div style={{fontSize:22,fontWeight:800,color:'var(--color-ink)',letterSpacing:'-.02em',marginTop:2}}>Putting gauntlet</div>
            <div className="fg-putt-dots" aria-hidden="true" style={{marginTop:10}}>
              {game.putts.map((_,i)=><span key={i} className="fg-putt-dot" data-s={i<shots.length?(shots[i].made?'made':'miss'):i===idx?'now':undefined}/>)}
            </div>
            <div style={{fontSize:12,fontWeight:700,color:'var(--color-muted)',marginTop:7}} data-testid="putt-progress">
              Putt {idx+1} of {PUTT_ROUNDS} · {pts} pts
            </div>
          </div>

          <div style={{borderTop:'1px solid var(--color-rule)',paddingTop:12}}>
            <div style={{...label,color:'var(--color-accent-2-text)'}}>Worth {puttPoints(idx)} {puttPoints(idx)===1?'point':'points'}</div>
            <div style={{fontSize:17,fontWeight:800,color:'var(--color-ink)',lineHeight:1.3,marginTop:4}} data-testid="putt-question">{putt.cat.label}</div>
            <div style={{display:'flex',gap:20,marginTop:10}}>
              <div><div style={label}>Target</div>
                <div style={{fontSize:26,fontWeight:900,color:'var(--color-ink)',lineHeight:1.05,fontVariantNumeric:'tabular-nums'}} data-testid="putt-target">{putt.target}</div></div>
              <div><div style={label}>Safe zone</div>
                <div style={{fontSize:26,fontWeight:900,color:'var(--color-ink)',lineHeight:1.05,fontVariantNumeric:'tabular-nums'}}>±{putt.zone}</div></div>
            </div>
          </div>

          {last&&rolling ? (
            <div data-testid="putt-rolling" style={{padding:'14px 0',fontSize:13,fontWeight:700,color:'var(--color-muted)'}}>
              {last.name} · {last.value}
            </div>
          ) : last ? (
            <div className="fg-res" data-tone={last.made?'success':'error'} data-testid="putt-result">
              <div>
                <div className="fg-res-head">{last.made?(last.distance===0?'In the hole':'Made'):'Missed'}{last.made?` · +${puttPoints(idx)}`:''}</div>
                <div className="fg-res-sub">{last.made?`${last.distance} off, inside ±${putt.zone}`:`${last.distance} off, outside ±${putt.zone} · counts ${PUTT_MISS}`}</div>
              </div>
              <div className="fg-res-rows">
                <div className="fg-res-row"><span>{last.name}</span><span className={last.value===0?'fg-res-zero':undefined}>{last.value}</span></div>
              </div>
              <button className="fg-res-btn" autoFocus onClick={next} data-testid="putt-next">{done?'Finish Gauntlet':'Next Putt'}</button>
            </div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              <div style={label}>Pick a player</div>
              <PlayerInputRow idx={0} value={input} confirmed={!!picked} suggestions={sugg} loading={loading} placeholder="Player"
                onChange={v=>{ setInput(v); setPicked(null); setSugg(v.length<2?[]:search(v)) }}
                onConfirm={n=>{ setInput(n); setPicked(n); setSugg([]) }}
                onClear={()=>{ setInput(''); setPicked(null); setSugg([]) }} />
              <button className="fg-res-btn" onClick={putIt} disabled={!picked} data-testid="putt-go" style={{opacity:picked?1:.45}}>Putt</button>
            </div>
          )}
        </div>
        <div style={{position:'sticky',top:12}}><PuttStrip zone={putt.zone} shot={last} target={putt.target} idx={idx} /></div>
      </div>
    </div>
  )
}

// Chip-on (spec 2026-12-30): an island green whose edge is the ±10 zone, water all round, the ball
// chipped from a floating tee box. Made chips stay on the green; misses leave a ripple in the water.
const ISLE = {cx:110, cy:108, r:64}
const CHIP_K = ISLE.r / CHIP_ZONE      // px per point
const CHIP_FLY_MS = 1300
const CHIP_TEE = {x:110, y:262}
const CHIP_CSS = `
  /* Flight: the ground track runs tee to landing spot at a steady pace while the ball rises and drops above
     its shadow, so it reads as a lob seen from above */
  .fg-chip-fly { animation: fg-chip-fly ${CHIP_FLY_MS}ms linear both; }
  @keyframes fg-chip-fly { from { transform: translate(var(--fx), var(--fy)) } to { transform: translate(var(--tx), var(--ty)) } }
  .fg-chip-arc { animation: fg-chip-arc ${CHIP_FLY_MS}ms both; }
  @keyframes fg-chip-arc {
    0% { transform: translateY(-4px) scale(1); animation-timing-function: cubic-bezier(.33,.67,.6,1) }
    50% { transform: translateY(-42px) scale(1.9); animation-timing-function: cubic-bezier(.4,0,.67,.33) }
    100% { transform: translateY(0) scale(1) }
  }
  .fg-chip-shadow { animation: fg-chip-shadow ${CHIP_FLY_MS}ms ease-in-out both; transform-box: fill-box; transform-origin: center; }
  @keyframes fg-chip-shadow { 0%,100% { transform: scale(1); opacity: .35 } 50% { transform: scale(.55); opacity: .15 } }
  .fg-chip-splash { animation: fg-chip-splash 900ms ease-out both; transform-box: fill-box; transform-origin: center; }
  @keyframes fg-chip-splash { 0% { transform: scale(.3); opacity: 1 } 100% { transform: scale(2.4); opacity: 0 } }
  .fg-chip-wave { animation: fg-chip-wave 6s ease-in-out infinite alternate; }
  @keyframes fg-chip-wave { from { transform: translateX(-6px) } to { transform: translateX(6px) } }
  .fg-chip-used { display:flex; flex-wrap:wrap; gap:6px; }
  .fg-chip-used span { font-size:12px; font-weight:700; padding:4px 8px; border-radius:999px; background:rgb(255 255 255 / .05); color:var(--color-muted); }
  .fg-chip-used span[data-made] { color:#86efac; background:rgb(34 197 94 / .1); }
  @media (prefers-reduced-motion: reduce) { .fg-chip-fly, .fg-chip-arc, .fg-chip-shadow, .fg-chip-splash, .fg-chip-wave { animation:none; } }
`
// Where chip i lands: long of the hole if over the target, short if under, fanned a little so dots don't stack
function chipSpot(sh:{value:number;distance:number}, target:number, i:number){
  const d = Math.min(sh.distance, CHIP_ZONE*1.6) * CHIP_K
  const th = (((i*47)%70)-35) * Math.PI/180
  const dir = sh.value>target ? -1 : 1
  return { x: ISLE.cx + Math.sin(th)*d, y: ISLE.cy + dir*Math.cos(th)*d }
}

function ChipIsland({shots,last,flying,target}:{shots:ChipShotRec[];last:ChipShotRec|null;flying:boolean;target:number}){
  const prev = last ? shots.slice(0,-1) : shots
  const cur = last ? chipSpot(last, target, shots.length-1) : CHIP_TEE
  const holed = last?.distance===0
  return(
    <svg viewBox="0 0 220 300" className="fg-chip-svg" preserveAspectRatio="xMidYMid slice" role="img" data-testid="chip-island"
      aria-label={last?`Chip ${last.made?'on the green':'in the water'}: ${last.value}, ${last.distance} off`:`Island green: the hole at ${target}, the green from ${target-CHIP_ZONE} to ${target+CHIP_ZONE}`}>
      <defs>
        <linearGradient id="fgChipWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b3a5c"/><stop offset="1" stopColor="#0f4d74"/></linearGradient>
        <radialGradient id="fgChipGreen" cx="50%" cy="42%" r="60%"><stop offset="0" stopColor="#47a866"/><stop offset="1" stopColor="#2b7444"/></radialGradient>
      </defs>
      <rect x="1" y="1" width="218" height="298" rx="14" fill="url(#fgChipWater)"/>
      <g className="fg-chip-wave" stroke="#fff" strokeOpacity=".09" strokeWidth="1.2" fill="none" strokeLinecap="round">
        {[30,60,190,215,240,285].map((y,i)=><path key={y} d={`M${12+(i%2)*20} ${y}q10 -4 20 0t20 0M${130-(i%3)*14} ${y+9}q10 -4 20 0t20 0`}/>)}
      </g>
      {prev.filter(sh=>!sh.made).map((sh,i)=>{ const p=chipSpot(sh,target,shots.indexOf(sh)); return <circle key={'m'+i} cx={p.x} cy={p.y} r="4.5" fill="none" stroke="#fff" strokeOpacity=".3"/> })}
      <ellipse cx={ISLE.cx} cy={ISLE.cy+5} rx={ISLE.r+9} ry={ISLE.r+7} fill="#06263c" opacity=".5"/>
      <circle cx={ISLE.cx} cy={ISLE.cy} r={ISLE.r+6} fill="#d8c48a"/>
      <circle cx={ISLE.cx} cy={ISLE.cy} r={ISLE.r} fill="url(#fgChipGreen)"/>
      <circle cx={ISLE.cx} cy={ISLE.cy} r={ISLE.r*.5} fill="none" stroke="#fff" strokeOpacity=".12" strokeDasharray="3 3"/>
      <text x={ISLE.cx} y={ISLE.cy-ISLE.r-12} textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" fillOpacity=".8">±{CHIP_ZONE}</text>
      <circle cx={ISLE.cx} cy={ISLE.cy} r="5" fill="#06100a"/>
      <path d={`M${ISLE.cx} ${ISLE.cy}V${ISLE.cy-30}`} stroke="#f8fafc" strokeWidth="1.4"/>
      <path d={`M${ISLE.cx} ${ISLE.cy-30}l13 4.5-13 4.5z`} fill="#22c55e"/>
      <text x={ISLE.cx+16} y={ISLE.cy-17} fontSize="10" fontWeight="800" fill="#fff">{target}</text>
      {prev.filter(sh=>sh.made).map((sh,i)=>{ const p=chipSpot(sh,target,shots.indexOf(sh)); return <circle key={'d'+i} cx={p.x} cy={p.y} r="2.8" fill="#fff" fillOpacity=".7"/> })}
      {/* The floating tee box */}
      <ellipse cx={CHIP_TEE.x} cy={CHIP_TEE.y+14} rx="36" ry="5" fill="none" stroke="#fff" strokeOpacity=".2"/>
      <rect x={CHIP_TEE.x-30} y={CHIP_TEE.y} width="60" height="14" rx="3" fill="#5b3b22"/>
      <rect x={CHIP_TEE.x-30} y={CHIP_TEE.y-8} width="60" height="10" rx="3" fill="#3f9a5c"/>
      {last&&!last.made&&!flying&&<g key={'s'+shots.length}>
        <circle className="fg-chip-splash" cx={cur.x} cy={cur.y} r="6" fill="none" stroke="#fff" strokeWidth="1.6"/>
        <circle cx={cur.x} cy={cur.y} r="5" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.3"/>
      </g>}
      {!(last&&!last.made&&!flying)&&(
        // A fresh key per flight so the keyframes replay; the tee ball has its own key so it never animates back
        <g key={last?'fly'+shots.length:'tee'+shots.length} className={last?'fg-chip-fly':undefined}
          style={{transform:`translate(${cur.x}px, ${cur.y}px)`, ...(last?{'--fx':`${CHIP_TEE.x}px`,'--fy':`${CHIP_TEE.y}px`,'--tx':`${cur.x}px`,'--ty':`${cur.y}px`}:{})} as React.CSSProperties}>
          {last&&<ellipse className="fg-chip-shadow" rx="4" ry="2.2" cy="1.5" fill="#000" opacity=".35"/>}
          <g className={last?'fg-chip-arc':undefined} style={last?undefined:{transform:'translateY(-4px)'}}>
            <circle r={holed&&!flying?3.2:4.2} fill="#f8fafc" stroke="rgb(0 0 0 / .25)" strokeWidth=".8"/>
          </g>
        </g>
      )}
    </svg>
  )
}

function ChipScreen({game,search,valueOf,loading,onFinish}:{
  game:ChipGame; search:(q:string)=>string[]; valueOf:(name:string,cat:Category)=>number; loading:boolean
  onFinish:(shots:ChipShotRec[])=>void
}){
  const [shots,setShots] = useState<ChipShotRec[]>([])
  const [input,setInput] = useState('')
  const [picked,setPicked] = useState<string|null>(null)
  const [sugg,setSugg] = useState<string[]>([])
  const [last,setLast] = useState<ChipShotRec|null>(null)
  const [flying,setFlying] = useState(false)
  useEffect(()=>{
    if(!flying) return
    const t=setTimeout(()=>setFlying(false), CHIP_FLY_MS+120)
    return ()=>clearTimeout(t)
  },[flying])
  const idx = last ? shots.length-1 : shots.length
  const done = shots.length===CHIP_ROUNDS
  const made = shots.filter(sh=>sh.made).length
  // A player can only be chipped once
  const used = new Set(shots.map(sh=>sh.name))
  const find = (q:string) => q.length<2 ? [] : search(q).filter(n=>!used.has(n)).slice(0,8)

  function chipIt(){
    if(!picked||last||used.has(picked)) return
    const value = valueOf(picked, game.cat)
    const r = scoreChip(value, game.target)
    const rec = { name:picked, value, distance:r.distance, made:r.made }
    setShots(sh=>[...sh,rec])
    setLast(rec)
    setFlying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }
  function next(){
    if(done){ onFinish(shots); return }
    setLast(null); setInput(''); setPicked(null); setSugg([])
  }
  const label:React.CSSProperties = {fontSize:10,fontWeight:800,color:'var(--color-muted)',textTransform:'uppercase',letterSpacing:'.08em'}
  return(
    <div style={{minHeight:'calc(100dvh - 56px)',background:'#0a0f1e',fontFamily:'inherit',padding:'14px 18px 24px'}} data-testid="chip-screen">
      <style>{PICK_CSS}{RESULT_CSS}{PUTT_CSS}{CHIP_CSS}</style>
      <div style={{maxWidth:600,margin:'0 auto'}}>
      <div style={{paddingBottom:12,marginBottom:12,borderBottom:'1px solid var(--color-rule)'}}>
        <div>
          <div style={label}>Daily challenge</div>
          <div style={{fontSize:22,fontWeight:800,color:'var(--color-ink)',letterSpacing:'-.02em',marginTop:2}}>Chip-on challenge</div>
          <div className="fg-putt-dots" aria-hidden="true" style={{marginTop:10}}>
            {Array.from({length:CHIP_ROUNDS},(_,i)=><span key={i} className="fg-putt-dot" data-s={i<shots.length?(shots[i].made?'made':'miss'):i===idx?'now':undefined}/>)}
          </div>
          <div style={{fontSize:12,fontWeight:700,color:'var(--color-muted)',marginTop:7}} data-testid="chip-progress">
            Chip {idx+1} of {CHIP_ROUNDS} · {made} on the green
          </div>
        </div>
      </div>
      <div className="fg-putt-lay fg-chip-lay">
        <div style={{display:'flex',flexDirection:'column',gap:14,minWidth:0}}>
          <div>
            <div style={label}>Every chip, one question</div>
            <div style={{fontSize:17,fontWeight:800,color:'var(--color-ink)',lineHeight:1.3,marginTop:4}} data-testid="chip-question">{game.cat.label}</div>
            <div style={{display:'flex',gap:20,marginTop:10}}>
              <div><div style={label}>Target</div>
                <div style={{fontSize:26,fontWeight:900,color:'var(--color-ink)',lineHeight:1.05,fontVariantNumeric:'tabular-nums'}} data-testid="chip-target">{game.target}</div></div>
              <div><div style={label}>Green</div>
                <div style={{fontSize:26,fontWeight:900,color:'var(--color-ink)',lineHeight:1.05,fontVariantNumeric:'tabular-nums'}}>±{CHIP_ZONE}</div></div>
            </div>
          </div>

          {last&&flying ? (
            <div data-testid="chip-flying" style={{padding:'14px 0',fontSize:13,fontWeight:700,color:'var(--color-muted)'}}>
              {last.name} · {last.value}
            </div>
          ) : last ? (
            <div className="fg-res" data-tone={last.made?'success':'error'} data-testid="chip-result">
              <div>
                <div className="fg-res-head">{last.made?(last.distance===0?'In the hole':'On the green'):'In the water'}</div>
                <div className="fg-res-sub">{last.made?`${last.distance} off, inside ±${CHIP_ZONE}`:`${last.distance} off, outside ±${CHIP_ZONE} · counts ${CHIP_MISS}`}</div>
              </div>
              <div className="fg-res-rows">
                <div className="fg-res-row"><span>{last.name}</span><span className={last.value===0?'fg-res-zero':undefined}>{last.value}</span></div>
              </div>
              <button className="fg-res-btn" autoFocus onClick={next} data-testid="chip-next">{done?'Finish':'Next Chip'}</button>
            </div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              <div style={label}>Pick a player</div>
              <PlayerInputRow idx={0} value={input} confirmed={!!picked} suggestions={sugg} loading={loading} placeholder="Player"
                onChange={v=>{ setInput(v); setPicked(null); setSugg(find(v)) }}
                onConfirm={n=>{ setInput(n); setPicked(n); setSugg([]) }}
                onClear={()=>{ setInput(''); setPicked(null); setSugg([]) }} />
              <button className="fg-res-btn" onClick={chipIt} disabled={!picked} data-testid="chip-go" style={{opacity:picked?1:.45}}>Chip</button>
            </div>
          )}

          {shots.length>0&&(
            <div className="fg-chip-used" data-testid="chip-used" aria-label="Players chipped so far">
              {shots.map(sh=><span key={sh.name} data-made={sh.made||undefined}>{sh.name.split(' ').slice(-1)[0]} {sh.value}</span>)}
            </div>
          )}
        </div>
        <div style={{position:'sticky',top:12}}><ChipIsland shots={shots} last={last} flying={flying} target={game.target} /></div>
      </div>
      </div>
    </div>
  )
}

function ChipDoneScreen({result,leaderboard,playerName}:{result:ChipResult|null;leaderboard:ChipEntry[];playerName:string}){
  const ranks = chipRanks(leaderboard)
  const mine = leaderboard.findIndex(e=>e.player_name===playerName)
  const myRank = mine>=0 ? ranks[mine] : null
  const made = result?.made ?? (mine>=0 ? leaderboard[mine].made : null)
  const total = result?.totalDistance ?? (mine>=0 ? leaderboard[mine].total_distance : null)
  return(
    <div style={DAILY_WRAP} data-testid="chip-done">
      <div style={{maxWidth:430,margin:'0 auto',display:'flex',flexDirection:'column'}}>
        <DailyHeader title="Chip-on challenge" />
        <div style={{background:'#111827',border:'2px solid #3b82f6',borderRadius:14,padding:'18px 20px',marginBottom:20,textAlign:'center'}}>
          {made!=null ? (<>
            <div style={DAILY_EYEBROW}>On the green</div>
            <div style={{fontSize:40,fontWeight:900,color:made===CHIP_ROUNDS?'#22c55e':'#3b82f6',fontVariantNumeric:'tabular-nums'}}>{made}/{CHIP_ROUNDS}</div>
            <div style={{fontSize:13,color:'rgba(255,255,255,0.5)',marginTop:4}}>{total} total distance · misses count {CHIP_MISS}</div>
            {result&&(
              <div data-testid="chip-shots" style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:6,marginTop:12,textAlign:'left'}}>
                {result.shots.map((sh,i)=>(
                  <div key={i} aria-label={`Chip ${i+1}: ${sh.name}, ${sh.value}, ${sh.made?'on the green':'in the water'}`}
                    style={{display:'flex',gap:6,alignItems:'center',padding:'6px 9px',borderRadius:9,border:`1px solid ${sh.made?'rgba(34,197,94,.5)':'rgba(239,68,68,.35)'}`,background:sh.made?'rgba(34,197,94,.12)':'transparent'}}>
                    <span style={{flex:1,minWidth:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontSize:12,fontWeight:700,color:sh.made?'#fff':'rgba(255,255,255,.5)'}}>{sh.name}</span>
                    <span style={{fontSize:12,fontWeight:800,color:sh.made?'#fff':'rgba(255,255,255,.45)',fontVariantNumeric:'tabular-nums'}}>{sh.value}</span>
                  </div>
                ))}
              </div>
            )}
            {myRank&&<div style={{marginTop:10,fontSize:13,fontWeight:800,color:'#22c55e'}}>#{myRank} on today&apos;s leaderboard</div>}
          </>) : (
            <div style={{fontSize:13,color:'rgba(255,255,255,0.5)'}}>You&apos;ve already played today. Come back tomorrow!</div>
          )}
        </div>
        <div style={DAILY_SEC}>Leaderboard</div>
        <div style={{display:'flex',flexDirection:'column',gap:6}}>
          {leaderboard.length===0&&<div style={{color:'rgba(255,255,255,0.25)',fontSize:13,textAlign:'center',padding:'20px 0'}}>No entries yet today</div>}
          {leaderboard.map((e,i)=><DailyBoardRow key={i} rank={ranks[i]} name={e.player_name} isMe={e.player_name===playerName} value={chipScoreText(e)} sub={`${e.total_distance} off`} />)}
        </div>
        <RunBar current="chip" />
      </div>
    </div>
  )
}

// Closest to the pin: the five holes' results so far, in place of the scorecard (2026-12-23)
function PinStrip({shots,current,total}:{shots:number[];current:number;total:number}){
  return(
    <div data-testid="pin-strip" style={{display:'flex',gap:6,height:72,alignItems:'center'}}>
      {Array.from({length:total},(_,i)=>{
        const y=shots[i], now=i===current&&y==null
        return(
          <div key={i} aria-label={`Hole ${i+1}: ${y!=null?`${y} yards`:now?'playing':'to play'}`}
            style={{flex:1,minWidth:0,padding:'7px 2px',borderRadius:10,textAlign:'center',
              border:`1px solid ${now?'var(--color-accent-2)':'rgb(255 255 255 / .08)'}`,
              background:y!=null?'rgb(255 255 255 / .05)':'transparent'}}>
            <div style={{fontSize:10,fontWeight:700,color:'var(--color-muted)',letterSpacing:'.04em'}}>H{i+1}</div>
            <div style={{fontSize:15,fontWeight:800,color:y!=null?'var(--color-ink)':'rgb(255 255 255 / .25)',fontVariantNumeric:'tabular-nums',marginTop:2}}>{y!=null?y:'–'}</div>
          </div>
        )
      })}
    </div>
  )
}

// Small glyphs for the daily rules list (2026-12-23)
const DG_ICONS = {
  flag:   <><path d="M7 20V4.5"/><path d="M7 5h9l-2 3 2 3H7"/></>,
  star:   <path d="m12 4.5 2.3 4.7 5.2.7-3.8 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.6 5.2-.7z"/>,
  down:   <><path d="M12 5v13"/><path d="m6.5 12.5 5.5 5.5 5.5-5.5"/></>,
  up:     <><path d="M12 19V6"/><path d="m6.5 11.5 5.5-5.5 5.5 5.5"/></>,
  people: <><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.8a3 3 0 0 1 0 5.4M17.5 13.6a5.5 5.5 0 0 1 3 5.4"/></>,
  arc:    <><path d="M4 18C7 8 15 6 20 15" strokeDasharray="2 2.4"/><circle cx="20" cy="17.5" r="1.6"/></>,
  rings:  <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/></>,
  check:  <path d="m6 12.5 4 4 8-9"/>,
}
function DgIcon({name,done}:{name:keyof typeof DG_ICONS;done?:boolean}){
  return <span className="dg-ic" data-done={done||undefined} aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{DG_ICONS[name]}</svg></span>
}

// Longest drive: a wide fairway with yardage lines, no green or pin (2026-12-23). The scale runs to 500 yds,
// further if today's best possible drive is longer.
const DRIVE_SCALE = 500
function DriveFairway({pos,landed,max}:{pos:number;landed:number|null;max:number}){
  const TEE=420, TOP=24, yOf=(yd:number)=>TEE-Math.min(yd,max)/max*(TEE-TOP)
  const lines=Array.from({length:Math.floor(max/50)},(_,i)=>(i+1)*50)
  const by=yOf(pos)
  return(
    <svg viewBox="0 0 140 440" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" data-testid="drive-fairway"
      aria-label={landed!=null?`Drive of ${landed} yards`:'Fairway marked every 50 yards'} style={{display:'block'}}>
      <defs><pattern id="fgDriveMow" width="140" height="44" patternUnits="userSpaceOnUse"><rect width="140" height="22" fill="#ffffff" fillOpacity=".04"/></pattern></defs>
      <rect x="2" y="2" width="136" height="436" rx="12" fill="#1d5332"/>
      <rect x="20" y="2" width="100" height="436" fill="#2f7d4a"/>
      <rect x="20" y="2" width="100" height="436" fill="url(#fgDriveMow)"/>
      {lines.map(yd=>{ const y=yOf(yd), major=yd%100===0
        return <g key={yd}>
          <line x1="20" x2="120" y1={y} y2={y} stroke="#fff" strokeOpacity={major?.5:.22} strokeWidth="1" strokeDasharray="3 3"/>
          {major&&<text x="25" y={y-3} fontSize="9" fontWeight="700" fill="#fff" fillOpacity=".75">{yd}</text>}
        </g> })}
      <rect x="58" y={TEE-6} width="24" height="10" rx="2.5" fill="#3f9a5c"/>
      {pos>0&&<path d={`M70 ${TEE} Q 62 ${(TEE+by)/2} 70 ${by}`} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.3" strokeDasharray="2.5 3.5"/>}
      {landed!=null&&Math.abs(pos-landed)<1&&<g>
        <line x1="20" x2="120" y1={yOf(landed)} y2={yOf(landed)} stroke="#fbbf24" strokeWidth="1.5"/>
        <rect x="84" y={yOf(landed)-17} width="34" height="14" rx="3.5" fill="#fbbf24"/>
        <text x="101" y={yOf(landed)-7} textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#412402">{landed}</text>
      </g>}
      <circle cx="70" cy={by} r="4.2" fill="#f8fafc" stroke="rgb(0 0 0 / .25)" strokeWidth=".8"/>
    </svg>
  )
}
