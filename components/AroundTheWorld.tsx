'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ComposableMap, Geographies, Geography, Marker } = require('react-simple-maps')
import NavBar from './NavBar'
import {
  ATW_HUE, atwPage, atwPrimary, atwSecondary, AtwPlayLayout, AtwHud, AtwLives, AtwMap, AtwRow, AtwCard, AtwDailyBoard, AtwResult,
  type AtwLbRow,
} from './AtwUi'
import {
  ROUTES, COUNTRY_NAMES, FIFA_TO_ISO, STAT_LABELS, STAT_KEYS,
  type StatKey, type ATWRoute,
} from '@/data/atw-routes'
import type { ATWPlayer } from '@/app/api/around-the-world/route'

const GEO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json'

// Overseas territories / tiny dependencies to hide from the map
const SKIP_GEOS = new Set([
  254, // French Guiana
  474, // Martinique
  312, // Guadeloupe
  638, // Réunion
  175, // Mayotte
  666, // St Pierre & Miquelon
  258, // French Polynesia
  540, // New Caledonia
  630, // Puerto Rico
  850, // US Virgin Islands
   16, // American Samoa
  796, // Turks & Caicos
  535, // Bonaire / Sint Eustatius
  531, // Curaçao
  534, // Sint Maarten
  660, // Anguilla
  136, // Cayman Islands
  238, // Falkland Islands
  239, // South Georgia
   74, // Bouvet Island
  334, // Heard Island
])

// Approximate centroids [lon, lat] for zoom calculation
const CENTROIDS: Record<string, [number, number]> = {
  FRA: [2.3, 46.2],   ESP: [-3.7, 40.4],  POR: [-8.2, 39.4],  GER: [10.5, 51.2],
  NED: [5.3,  52.1],  BEL: [4.5,  50.5],  DEN: [10.0, 56.0],  SWE: [15.0, 62.0],
  NOR: [8.5,  60.5],  ITA: [12.6, 42.8],  SUI: [8.2,  46.8],  AUT: [14.5, 47.5],
  CZE: [15.5, 49.8],  GRE: [21.8, 39.1],  TUR: [35.2, 38.9],  SRB: [21.0, 44.0],
  CRO: [15.2, 45.1],  BUL: [25.5, 42.7],  POL: [19.1, 51.9],  SVK: [19.4, 48.7],
  HUN: [19.5, 47.2],  ROU: [24.9, 45.9],  ALB: [20.2, 41.2],  SVN: [14.8, 46.1],
  BIH: [17.7, 44.2],  MNE: [19.4, 42.8],  MKD: [21.7, 41.6],  FIN: [25.7, 61.9],
  MAR: [-7.1, 31.8],  ALG: [2.6,  28.0],  TUN: [9.6,  33.9],  EGY: [30.1, 26.8],
  SEN: [-14.5,14.5],  GUI: [-11.3,10.9],  CIV: [-5.6, 7.5],   GHA: [-1.2, 7.9],
  TGO: [0.8,  8.0],   BEN: [2.3,  9.3],   NGA: [8.1,  9.1],   CMR: [12.4, 5.7],
  GAB: [11.6, -0.8],  COD: [24.0, -2.9],  ZIM: [30.0, -20.0], ZAF: [25.0, -29.0],
  ARG: [-64.0,-34.0], BRA: [-51.9,-14.2], URU: [-55.8,-32.5], COL: [-74.3, 4.6],
  VEN: [-66.6, 8.0],  CHI: [-71.5,-35.7], ECU: [-78.1, -1.8], PER: [-75.0, -9.2],
  BOL: [-64.9,-16.3], PAR: [-58.4,-23.4],
  // British Isles
  ENG: [-1.5,  52.5], SCO: [-4.0,  56.8], WAL: [-3.5,  52.3], NIR: [-6.5,  54.7],
  IRL: [-8.0,  53.2],
  // North/Central America
  USA: [-98.0, 38.9], CAN: [-96.8, 56.1],
  MEX: [-102.5,23.9], GUA: [-90.5, 15.8], HON: [-86.6, 15.2], SLV: [-88.9, 13.8],
  NCA: [-85.2, 12.9], CRC: [-83.8,  9.8], PAN: [-80.8,  8.6],
  // More Africa
  MLI: [-2.0,  17.3], BFA: [-1.7,  12.4], MTN: [-11.0, 20.3],
  LBA: [17.2,  26.3], COG: [15.2,  -0.5], MOZ: [35.0, -18.0],
  GNB: [-15.2,  12.0], EQG: [10.5,   1.7], RWA: [29.9,  -2.0],
  SDN: [30.2,  16.0], SSD: [31.3,   7.0], ETH: [40.5,   9.1],
  KEN: [37.9,   0.0], TAN: [34.9,  -6.4], UGA: [32.3,   1.3],
  NAM: [18.0, -22.0], BOT: [24.7, -22.3], CHA: [18.5,  15.5],
  NIG: [ 8.6,  17.0], SOM: [46.2,   6.0], MWI: [34.3, -13.3],
  ERI: [39.7,  15.2], MAD: [46.9, -19.4], LES: [28.2, -29.6],
  SWZ: [31.5, -26.5], DJI: [42.6,  11.8],
  // Middle East
  SYR: [38.5,  35.0], LBN: [35.9,  33.9], ISR: [35.2,  31.5],
  JOR: [36.5,  30.6], IRQ: [44.4,  33.2], IRN: [53.7,  32.7],
  KOR: [127.8, 35.9], JPN: [138.3, 36.5],
  // Asia (new)
  IND: [78.9,  20.6], PAK: [69.3,  30.4], BAN: [90.4,  23.7],
  KSA: [45.1,  23.9], UAE: [53.8,  23.4], OMA: [57.6,  21.5],
  KUW: [47.5,  29.4], QAT: [51.2,  25.4], BHR: [50.6,  26.0],
  YEM: [48.5,  15.9], AFG: [67.7,  33.9], KAZ: [67.3,  48.0],
  UZB: [63.9,  41.4], TKM: [59.6,  40.5], KGZ: [74.6,  41.2],
  TJK: [71.3,  38.8], GEO: [43.4,  42.2], ARM: [44.9,  40.1],
  AZE: [47.4,  40.5], NEP: [84.1,  28.4], SRI: [80.7,   7.9],
  MYA: [96.5,  18.8], THA: [101.0, 15.9], VIE: [108.3, 14.1],
  CAM: [104.9, 12.6], LAO: [103.8, 18.2], MAS: [109.7,  4.2],
  INA: [113.9, -0.8], PHI: [121.8, 12.9], MNG: [103.9, 46.9],
  PRK: [127.2, 40.3], BHU: [90.4,  27.4], TLS: [125.7, -8.9],
  // Europe (new)
  BLR: [28.1,  53.7], LTU: [24.0,  55.3], LVA: [24.8,  56.9],
  EST: [25.0,  58.7], MDA: [28.4,  47.4], ISL: [-18.1, 65.0],
  RUS: [45.0,  60.0],
}

function computeProjection(countries: string[]): { center: [number, number]; scale: number } {
  const pts = countries.map(c => CENTROIDS[c]).filter(Boolean) as [number, number][]
  if (!pts.length) return { center: [0, 20], scale: 160 }
  const lons = pts.map(p => p[0]), lats = pts.map(p => p[1])
  const minLon = Math.min(...lons), maxLon = Math.max(...lons)
  const minLat = Math.min(...lats), maxLat = Math.max(...lats)
  const spanLon = Math.max(maxLon - minLon, 8)
  const spanLat = Math.max(maxLat - minLat, 6)
  const center: [number, number] = [(minLon + maxLon) / 2, (minLat + maxLat) / 2]
  const scaleByLon = 147 * (300 / (spanLon + 25))
  const scaleByLat = 147 * (180 / (spanLat + 20))
  const scale = Math.min(scaleByLon, scaleByLat, 900)
  return { center, scale }
}

function buildIsoToFifa(): Record<string, string> {
  const m: Record<string, string> = {}
  for (const [fifa, iso] of Object.entries(FIFA_TO_ISO)) m[String(iso).padStart(3, '0')] = fifa
  return m
}
const ISO_TO_FIFA = buildIsoToFifa()

function norm2(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

const FIFA_TO_FLAG: Record<string, string> = {
  ENG: 'gb-eng', SCO: 'gb-sct', WAL: 'gb-wls', NIR: 'gb-nir', IRL: 'ie',
  FRA: 'fr', ESP: 'es', POR: 'pt', GER: 'de', NED: 'nl',
  BEL: 'be', DEN: 'dk', SWE: 'se', NOR: 'no', ITA: 'it',
  SUI: 'ch', AUT: 'at', CZE: 'cz', GRE: 'gr', TUR: 'tr',
  SRB: 'rs', CRO: 'hr', BUL: 'bg', POL: 'pl', SVK: 'sk',
  FIN: 'fi', HUN: 'hu', ROU: 'ro', UKR: 'ua', ALB: 'al',
  MNE: 'me', MKD: 'mk', SVN: 'si', BIH: 'ba',
  MAR: 'ma', ALG: 'dz', TUN: 'tn', EGY: 'eg',
  SEN: 'sn', GUI: 'gn', CIV: 'ci', GHA: 'gh',
  TGO: 'tg', BEN: 'bj', NGA: 'ng', CMR: 'cm',
  GAB: 'ga', COD: 'cd', ZIM: 'zw', ZAF: 'za',
  MLI: 'ml', BFA: 'bf', MTN: 'mr', SLE: 'sl', LBR: 'lr', GAM: 'gm',
  ARG: 'ar', BRA: 'br', URU: 'uy', COL: 'co',
  VEN: 've', CHI: 'cl', ECU: 'ec', PER: 'pe', BOL: 'bo', PAR: 'py',
  USA: 'us', CAN: 'ca', MEX: 'mx',
  GUA: 'gt', HON: 'hn', SLV: 'sv', NCA: 'ni', CRC: 'cr', PAN: 'pa',
  JPN: 'jp', KOR: 'kr', LBN: 'lb', ISR: 'il',
  JOR: 'jo', IRQ: 'iq', IRN: 'ir', SYR: 'sy', RUS: 'ru',
}
function flagUrl(fifa: string) {
  const c = FIFA_TO_FLAG[fifa]; return c ? `https://flagcdn.com/w80/${c}.png` : null
}
function flagImg(fifa: string, size = 20) {
  const url = flagUrl(fifa)
  return url ? <img src={url} width={size} style={{ borderRadius: 2, display: 'block', flexShrink: 0 }} alt="" /> : null
}

function statVal(p: ATWPlayer, s: StatKey): number {
  if (s === 'goals')        return p.goals
  if (s === 'goalsAssists') return p.goals + p.assists
  if (s === 'games')        return p.games
  if (s === 'yellowCards')  return p.yellowCards
  return 0
}

type Step = { code: string; player: string; val: number }
type Phase = 'setup' | 'playing' | 'won' | 'failed'
type GameMode = 'lobby' | 'daily' | 'freeplay'

type DailyConfig = {
  date:    string
  routeId: string
  stat:    StatKey
  mode:    'easy' | 'medium' | 'hard'
  target:  number
}

type LeaderboardEntry = {
  player_name: string
  score:       number
  target:      number
  pct:         number
  won:         boolean
  mode:        string
}

type MineLbEntry = {
  player_name: string
  lives_lost:  number
  won:         boolean
  continent:   string
}

// Adjacency: each country lists its valid neighbours (FIFA codes)
// Used to validate routes and reject any with non-bordering consecutive pairs
const BORDERS: Record<string, string[]> = {
  // British Isles (IRL-NIR land; NIR-SCO sea crossing allowed)
  IRL: ['NIR'],
  NIR: ['IRL','SCO'],
  SCO: ['NIR','ENG'],
  ENG: ['SCO','WAL'],
  WAL: ['ENG'],
  // Europe
  POR: ['ESP'],
  ESP: ['POR','FRA','MAR'],
  FRA: ['ESP','BEL','GER','SUI','ITA'],
  BEL: ['FRA','NED','GER'],
  NED: ['BEL','GER'],
  GER: ['FRA','BEL','NED','DEN','CZE','AUT','SUI','POL'],
  DEN: ['GER','SWE'],
  SWE: ['NOR','FIN','DEN'],
  NOR: ['SWE','FIN','RUS'],
  FIN: ['SWE','NOR','RUS'],
  ITA: ['FRA','SUI','AUT','SVN'],
  SUI: ['FRA','GER','AUT','ITA'],
  AUT: ['GER','CZE','SVK','HUN','SVN','ITA','SUI'],
  CZE: ['GER','POL','SVK','AUT'],
  GRE: ['ALB','MKD','BUL','TUR'],
  TUR: ['GRE','BUL','SYR','IRQ','IRN'],
  SRB: ['HUN','CRO','BIH','MNE','ALB','MKD','BUL','ROU'],
  CRO: ['SVN','HUN','SRB','BIH','MNE'],
  BUL: ['ROU','SRB','MKD','GRE','TUR'],
  POL: ['GER','CZE','SVK','UKR'],
  SVK: ['CZE','POL','UKR','HUN','AUT'],
  UKR: ['POL','SVK','HUN','ROU','RUS'],
  RUS: ['NOR','FIN','UKR','USA'],
  // Africa
  MAR: ['ESP','ALG'],
  ALG: ['MAR','TUN','MLI','MTN'],
  TUN: ['ALG'],
  MTN: ['MAR','ALG','MLI','SEN'],
  MLI: ['MTN','ALG','SEN','GUI','CIV','BFA'],
  BFA: ['MLI','BEN','TGO','GHA','CIV'],
  SEN: ['MTN','MLI','GUI','GNB','GAM'],
  GUI: ['SEN','MLI','CIV','SLE','LBR','GNB'],
  CIV: ['GUI','MLI','BFA','GHA','LBR'],
  GHA: ['CIV','BFA','TGO'],
  TGO: ['GHA','BFA','BEN'],
  BEN: ['TGO','NGA','BFA'],
  NGA: ['BEN','CMR'],
  CMR: ['NGA','COG','GAB'],
  GAB: ['CMR','COG'],
  COG: ['GAB','CMR','COD'],
  COD: ['COG','ZAM','ANG'],
  ZIM: ['ZAM','MOZ','ZAF'],
  ZAF: ['ZIM','MOZ'],
  // Middle East / Asia
  SYR: ['TUR','LBN','JOR','IRQ'],
  LBN: ['SYR','ISR'],
  ISR: ['LBN','JOR'],
  JOR: ['ISR','SYR','IRQ'],
  IRQ: ['SYR','JOR','IRN','TUR'],
  IRN: ['IRQ','TUR'],
  // North/Central America
  CAN: ['USA'],
  USA: ['CAN','MEX','RUS'],
  MEX: ['USA','GUA'],
  GUA: ['MEX','HON','SLV'],
  HON: ['GUA','SLV','NCA'],
  SLV: ['GUA','HON'],
  NCA: ['HON','CRC'],
  CRC: ['NCA','PAN'],
  PAN: ['CRC','COL'],
  // South America
  ARG: ['CHI','BOL','PAR','BRA','URU'],
  BRA: ['VEN','GUY','SUR','COL','PER','BOL','PAR','ARG','URU'],
  URU: ['ARG','BRA'],
  COL: ['VEN','BRA','ECU','PER','PAN'],
  VEN: ['COL','BRA','GUY'],
  CHI: ['PER','BOL','ARG'],
  ECU: ['COL','PER'],
  PER: ['ECU','COL','BRA','BOL','CHI'],
  BOL: ['PER','CHI','ARG','PAR','BRA'],
  PAR: ['BOL','ARG','BRA'],
}

// UK nations share ISO 826 on the map — handle them as a group
const UK_NATIONS = new Set(['ENG', 'SCO', 'WAL', 'NIR'])

// Normalise variant FIFA codes used in player DB → our internal codes
const NAT_NORM: Record<string, string> = { RSA: 'ZAF', TOG: 'TGO' }
function normNat(nat: string) { return NAT_NORM[nat] ?? nat }

function routeIsValid(countries: string[]): boolean {
  for (let i = 0; i < countries.length - 1; i++) {
    const a = countries[i], b = countries[i + 1]
    if (!BORDERS[a]?.includes(b) && !BORDERS[b]?.includes(a)) return false
  }
  return true
}

// Map state colours (design system: selection lime, correct success, wrong error; fills on countries only)
const SEL_FILL   = 'oklch(88% .195 115 / .35)'
const SEL_STROKE = 'oklch(88% .195 115)'
const OK_FILL    = 'oklch(76% .13 150 / .35)'
const OK_STROKE  = 'oklch(76% .13 150)'
const BAD_FILL   = 'oklch(72% .15 27 / .35)'
const BAD_STROKE = 'oklch(72% .15 27)'


// ── Continent Challenge constants ──────────────────────────────────────────
const CNT_STATS: StatKey[] = ['goals', 'goalsAssists', 'games']

const CONTINENT_NAMES: Record<string, string> = {
  europe:    'Europe',
  africa:    'Africa',
  s_america: 'South America',
  n_america: 'North & Central America',
  asia:      'Asia & Middle East',
}

// FIFA codes per continent — every country that appears on the map
const CONTINENT_POOL: Record<string, string[]> = {
  europe:    ['ENG','IRL','FRA','ESP','POR','GER','NED','BEL','DEN','SWE','NOR','ITA','SUI','AUT','CZE','GRE','TUR','SRB','CRO','BUL','POL','SVK','FIN','HUN','ROU','UKR','ALB','MNE','MKD','SVN','BIH','RUS','BLR','LTU','LVA','EST','MDA','ISL'],
  africa:    ['MAR','ALG','TUN','EGY','LBA','SEN','GUI','CIV','GHA','TGO','BEN','NGA','CMR','GAB','COD','COG','ZIM','ZAF','ZAM','ANG','MOZ','MLI','MTN','BFA','SLE','LBR','GAM','GNB','EQG','RWA','SDN','SSD','ETH','KEN','TAN','UGA','NAM','BOT','CHA','NIG','SOM','MWI','ERI','MAD','LES','SWZ','DJI'],
  s_america: ['ARG','BRA','URU','COL','VEN','CHI','ECU','PER','BOL','PAR','GUY','SUR'],
  n_america: ['USA','CAN','MEX','GUA','HON','SLV','NCA','CRC','PAN'],
  asia:      ['JPN','KOR','CHN','IRN','IRQ','LBN','ISR','JOR','SYR','IND','PAK','BAN','KSA','UAE','OMA','KUW','QAT','BHR','YEM','AFG','KAZ','UZB','TKM','KGZ','TJK','GEO','ARM','AZE','NEP','SRI','MYA','THA','VIE','CAM','LAO','MAS','INA','PHI','MNG','PRK','BHU','TLS'],
}

const CONTINENT_RANGE: Record<string, [number, number]> = {
  europe:    [5, 20],
  africa:    [5, 13],
  s_america: [5,  9],
  n_america: [5, 10],
  asia:      [5, 10],
}

// Fixed zoom-to-continent projections
const CONTINENT_PROJ: Record<string, { center: [number, number]; scale: number }> = {
  europe:    { center: [10,  50],  scale: 1050 },
  africa:    { center: [20,   2],  scale: 360 },
  s_america: { center: [-58, -21], scale: 420 },
  n_america: { center: [-90,  35], scale: 460 },
  asia:      { center: [90,  25],  scale: 300 },
}

// ── Ranking / Higher-or-Lower constants ──────────────────────────────
const RANK_STAT_POOL: { spec: string; label: string }[] = [
  // Generic stats — always work, higher weight via duplication
  { spec: 'goals',        label: 'PL Goals' },
  { spec: 'goalsAssists', label: 'PL Goals + Assists' },
  { spec: 'games',        label: 'PL Appearances' },
  { spec: 'assists',      label: 'PL Assists' },
  { spec: 'yellowCards',  label: 'Yellow Cards' },
  // Goals for specific clubs
  { spec: 'goals_Arsenal',            label: 'Goals for Arsenal' },
  { spec: 'goals_Chelsea',            label: 'Goals for Chelsea' },
  { spec: 'goals_Liverpool',          label: 'Goals for Liverpool' },
  { spec: 'goals_Manchester City',    label: 'Goals for Man City' },
  { spec: 'goals_Manchester Utd',     label: 'Goals for Man Utd' },
  { spec: 'goals_Tottenham',          label: 'Goals for Spurs' },
  { spec: 'goals_Everton',            label: 'Goals for Everton' },
  { spec: 'goals_West Ham Utd',       label: 'Goals for West Ham' },
  { spec: 'goals_Aston Villa',        label: 'Goals for Aston Villa' },
  { spec: 'goals_Newcastle Utd',      label: 'Goals for Newcastle' },
  { spec: 'goals_Leicester City',     label: 'Goals for Leicester' },
  { spec: 'goals_Southampton',        label: 'Goals for Southampton' },
  { spec: 'goals_Fulham',             label: 'Goals for Fulham' },
  { spec: 'goals_Sunderland',         label: 'Goals for Sunderland' },
  { spec: 'goals_Leeds Utd',          label: 'Goals for Leeds' },
  { spec: 'goals_Middlesbrough',      label: 'Goals for Middlesbrough' },
  { spec: 'goals_Blackburn Rovers',   label: 'Goals for Blackburn' },
  { spec: 'goals_Bolton Wanderers',   label: 'Goals for Bolton' },
  // Appearances for specific clubs
  { spec: 'games_Arsenal',            label: 'Apps for Arsenal' },
  { spec: 'games_Chelsea',            label: 'Apps for Chelsea' },
  { spec: 'games_Liverpool',          label: 'Apps for Liverpool' },
  { spec: 'games_Manchester City',    label: 'Apps for Man City' },
  { spec: 'games_Manchester Utd',     label: 'Apps for Man Utd' },
  { spec: 'games_Tottenham',          label: 'Apps for Spurs' },
  { spec: 'games_Everton',            label: 'Apps for Everton' },
  { spec: 'games_West Ham Utd',       label: 'Apps for West Ham' },
  { spec: 'games_Aston Villa',        label: 'Apps for Aston Villa' },
  { spec: 'games_Newcastle Utd',      label: 'Apps for Newcastle' },
  { spec: 'games_Leicester City',     label: 'Apps for Leicester' },
  { spec: 'games_Southampton',        label: 'Apps for Southampton' },
  { spec: 'games_Fulham',             label: 'Apps for Fulham' },
  { spec: 'games_Sunderland',         label: 'Apps for Sunderland' },
  { spec: 'games_Leeds Utd',          label: 'Apps for Leeds' },
  { spec: 'games_Middlesbrough',      label: 'Apps for Middlesbrough' },
  { spec: 'games_Blackburn Rovers',   label: 'Apps for Blackburn' },
  { spec: 'games_Bolton Wanderers',   label: 'Apps for Bolton' },
  { spec: 'games_Wolves',             label: 'Apps for Wolves' },
  { spec: 'games_Stoke City',         label: 'Apps for Stoke' },
  { spec: 'games_West Brom',          label: 'Apps for West Brom' },
  { spec: 'games_Charlton Athletic',  label: 'Apps for Charlton' },
  { spec: 'games_Portsmouth',         label: 'Apps for Portsmouth' },
  { spec: 'games_Ipswich Town',       label: 'Apps for Ipswich' },
]

function rankStatVal(p: ATWPlayer, spec: string): number {
  if (spec === 'goals')        return p.goals
  if (spec === 'goalsAssists') return p.goals + p.assists
  if (spec === 'games')        return p.games
  if (spec === 'assists')      return p.assists
  if (spec === 'yellowCards')  return p.yellowCards
  if (spec === 'redCards')     return p.redCards ?? 0
  if (spec.startsWith('goals_')) return p.teamGoals[spec.slice(6)] ?? 0
  if (spec.startsWith('games_')) return p.teamGames?.[spec.slice(6)] ?? 0
  return 0
}

function countryRankTotal(playersByNat: Record<string, ATWPlayer[]>, code: string, spec: string): number {
  return (playersByNat[code] ?? []).reduce((s, p) => s + rankStatVal(p, spec), 0)
}

const RANK_CONTINENTS = ['europe', 'africa', 's_america']

// ── Minefield constants ────────────────────────────────────────────
type MineCategory =
  | { kind: 'statThreshold'; stat: StatKey; threshold: number }
  | { kind: 'playedFor';     team: string }
  | { kind: 'scoredFor';     team: string }

const MINE_STATS: StatKey[] = ['goals', 'goalsAssists', 'games', 'yellowCards']
const MINE_THRESHOLDS: Record<StatKey, number[]> = {
  goals:        [5, 10, 15, 20, 30, 50, 75, 100, 150],
  goalsAssists: [10, 20, 30, 50, 75, 100, 150, 200],
  games:        [50, 100, 150, 200, 250, 300],
  yellowCards:  [5, 10, 20, 30, 50],
}
const MINE_TEAMS = [
  'Arsenal','Chelsea','Liverpool','Manchester City','Manchester Utd',
  'Tottenham','Everton','Aston Villa','Newcastle','West Ham',
  'Leicester','Southampton','Leeds','Wolves','Crystal Palace',
  'Fulham','Sunderland','Middlesbrough','Blackburn','Bolton',
  'Burnley','Sheffield Utd','Stoke','Swansea','West Brom',
  'Watford','Brighton','Bournemouth','Norwich','Wigan',
  'Ipswich','Charlton','Portsmouth','Derby','Reading',
]
const TEAM_DISPLAY: Record<string, string> = {
  'Manchester Utd': 'Manchester United',
  'QPR':            'Queens Park Rangers',
  'Sheffield Weds': 'Sheffield Wednesday',
  'Brighton':       'Brighton & Hove Albion',
  'West Brom':      'West Bromwich Albion',
}
function displayTeam(t: string) { return TEAM_DISPLAY[t] ?? t }

function mineCategoryMatches(p: ATWPlayer, cat: MineCategory): boolean {
  if (cat.kind === 'statThreshold') return statVal(p, cat.stat) >= cat.threshold
  if (cat.kind === 'playedFor')     return p.teams.includes(cat.team)
  if (cat.kind === 'scoredFor')     return (p.teamGoals[cat.team] ?? 0) >= 1
  return false
}
function mineCategoryBannerLabel(cat: MineCategory): string {
  if (cat.kind === 'statThreshold') return `${cat.threshold}+ ${STAT_LABELS[cat.stat]}`
  if (cat.kind === 'playedFor')     return `Played for ${displayTeam(cat.team)}`
  if (cat.kind === 'scoredFor')     return `Scored for ${displayTeam(cat.team)}`
  return ''
}
function mineSummaryText(cat: MineCategory): string {
  if (cat.kind === 'statThreshold') return `with a player who has ${cat.threshold}+ ${STAT_LABELS[cat.stat].toLowerCase()}`
  if (cat.kind === 'playedFor')     return `with a player who has played for ${displayTeam(cat.team)}`
  if (cat.kind === 'scoredFor')     return `with a player who has scored for ${displayTeam(cat.team)}`
  return ''
}

export default function AroundTheWorld() {
  const [mounted,    setMounted]    = useState(false)
  const [players,    setPlayers]    = useState<ATWPlayer[] | null>(null)
  const [loadErr,    setLoadErr]    = useState(false)

  const [gameMode,       setGameMode]       = useState<GameMode>('lobby')
  const [dailyConfig,    setDailyConfig]    = useState<DailyConfig | null>(null)
  const [dailyLoading,   setDailyLoading]   = useState(false)
  const [dailyErr,       setDailyErr]       = useState(false)
  const [leaderboard,    setLeaderboard]    = useState<LeaderboardEntry[]>([])
  const [alreadyPlayed,  setAlreadyPlayed]  = useState(false)
  const [playerName,     setPlayerName]     = useState('')
  const [scoreSubmitted, setScoreSubmitted] = useState(false)
  const [showLobbyLb,    setShowLobbyLb]    = useState(false)

  // Continent daily state
  const [cntDailyLoading,       setCntDailyLoading]       = useState(false)
  const [cntDailyErr,           setCntDailyErr]           = useState(false)
  const [cntAlreadyPlayed,      setCntAlreadyPlayed]      = useState(false)
  const [cntDailyLeaderboard,   setCntDailyLeaderboard]   = useState<LeaderboardEntry[]>([])
  const [cntDailyPlayerName,    setCntDailyPlayerName]    = useState('')
  const [cntDailyScoreSubmitted,setCntDailyScoreSubmitted]= useState(false)
  const [showCntLobbyLb,        setShowCntLobbyLb]        = useState(false)

  // Minefield state
  const [mineContinent,         setMineContinent]         = useState('')
  const [mineCategory,          setMineCategory]          = useState<MineCategory | null>(null)
  const [mineTargets,           setMineTargets]           = useState<Set<string>>(new Set())
  const [minePicked,            setMinePicked]            = useState<Record<string, { player: string; val: number | null; count: number }>>({})
  const [mineWrong,             setMineWrong]             = useState<string[]>([])
  const [mineLivesLost,         setMineLivesLost]         = useState(0)
  const [minePending,           setMinePending]           = useState<string | null>(null)
  const [mineAllCountries,      setMineAllCountries]      = useState<string[]>([])
  // Minefield daily state
  const [mineDailyLoading,      setMineDailyLoading]      = useState(false)
  const [mineDailyErr,          setMineDailyErr]          = useState(false)
  const [mineAlreadyPlayed,     setMineAlreadyPlayed]     = useState(false)
  const [mineDailyLeaderboard,  setMineDailyLeaderboard]  = useState<MineLbEntry[]>([])
  const [mineDailyPlayerName,   setMineDailyPlayerName]   = useState('')
  const [mineDailyScoreSubmitted,setMineDailyScoreSubmitted] = useState(false)
  const [showMineLobbyLb,       setShowMineLobbyLb]       = useState(false)

  const [phase,      setPhase]      = useState<Phase>('setup')
  const [route,      setRoute]      = useState<ATWRoute | null>(null)
  const [stat,       setStat]       = useState<StatKey>('goals')
  const [target,     setTarget]     = useState(0)
  const [step,       setStep]       = useState(0)
  const [completed,  setCompleted]  = useState<Step[]>([])
  const [failReason, setFailReason] = useState('')
  const [mode,       setMode]       = useState<'easy' | 'medium' | 'hard'>('easy')
  const [revealed,   setRevealed]   = useState(false)
  const [zoom,       setZoom]       = useState(1)
  const [proj,       setProj]       = useState<{ center: [number, number]; scale: number }>({ center: [0, 20], scale: 160 })

  // Continent challenge state
  const [challengeType,  setChallengeType]  = useState<'chain' | 'continent' | 'minefield' | 'ranking' | 'higherLower'>('chain')
  const [cntContinent,   setCntContinent]   = useState('')
  const [cntCountries,   setCntCountries]   = useState<string[]>([])  // full continent pool
  const [cntNeeded,      setCntNeeded]      = useState(0)              // how many to fill
  const [cntFilled,      setCntFilled]      = useState<Record<string, { player: string; val: number }>>({})
  const [cntSelected,    setCntSelected]    = useState<string | null>(null)
  const [cntFail,        setCntFail]        = useState('')

  const lastContinentRef = useRef<string | null>(null)

  // Kings of the Continent state
  const [rankContinent,       setRankContinent]       = useState('')
  const [rankStatSpec,        setRankStatSpec]         = useState('')
  const [rankStatLabel,       setRankStatLabel]        = useState('')
  const [rankTargets,         setRankTargets]          = useState<{code:string;total:number}[]>([])
  const [rankAllCountries,    setRankAllCountries]     = useState<string[]>([])
  const [rankPicks,           setRankPicks]            = useState<string[]>([])
  const [rankPending,         setRankPending]          = useState<string|null>(null)
  const [rankMode,            setRankMode]             = useState<'easy'|'hard'>('easy')
  const [rankPhase,           setRankPhase]            = useState<'playing'|'done'>('playing')
  const [rankAlreadyPlayed,   setRankAlreadyPlayed]    = useState(false)
  const [rankDailyLoading,    setRankDailyLoading]     = useState(false)
  const [rankDailyErr,        setRankDailyErr]         = useState(false)
  const [rankDailyLb,         setRankDailyLb]          = useState<{player_name:string;score:number;max_score:number}[]>([])
  const [rankDailyName,       setRankDailyName]        = useState('')
  const [rankDailySubmitted,  setRankDailySubmitted]   = useState(false)
  const [showRankLobbyLb,     setShowRankLobbyLb]      = useState(false)

  // Higher or Lower state
  const [hlContinent,         setHlContinent]          = useState('')
  const [hlStatSpec,          setHlStatSpec]           = useState('')
  const [hlStatLabel,         setHlStatLabel]          = useState('')
  const [hlSequence,          setHlSequence]           = useState<{code:string;total:number}[]>([])
  const [hlCurrentIdx,        setHlCurrentIdx]         = useState(0)
  const [hlStreak,            setHlStreak]             = useState(0)
  const [hlMode,              setHlMode]               = useState<'easy'|'hard'>('easy')
  const [hlPhase,             setHlPhase]              = useState<'playing'|'done'>('playing')
  const [hlLastCorrect,       setHlLastCorrect]        = useState<boolean|null>(null)
  const [hlAlreadyPlayed,     setHlAlreadyPlayed]      = useState(false)
  const [hlDailyLoading,      setHlDailyLoading]       = useState(false)
  const [hlDailyErr,          setHlDailyErr]           = useState(false)
  const [hlDailyLb,           setHlDailyLb]            = useState<{player_name:string;streak:number}[]>([])
  const [hlDailyName,         setHlDailyName]          = useState('')
  const [hlDailySubmitted,    setHlDailySubmitted]     = useState(false)
  const [hlFlash,             setHlFlash]              = useState<{ dir: 'higher' | 'lower'; ok: boolean } | null>(null)
  const [showHlLobbyLb,       setShowHlLobbyLb]        = useState(false)

  const [input,       setInput]       = useState('')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [suggActive,  setSuggActive]  = useState(-1)

  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    fetch('/api/around-the-world')
      .then(r => r.json())
      .then(d => setPlayers(d.players))
      .catch(() => setLoadErr(true))
  }, [])

  useEffect(() => {
    if (!mounted) return
    const today = new Date().toISOString().slice(0, 10)
    if (localStorage.getItem(`atw_daily_${today}`))       setAlreadyPlayed(true)
    if (localStorage.getItem(`atw_cont_daily_${today}`)) setCntAlreadyPlayed(true)
    if (localStorage.getItem(`atw_mine_daily_${today}`)) setMineAlreadyPlayed(true)
    if (localStorage.getItem(`atw_rank_daily_${today}`)) setRankAlreadyPlayed(true)
    if (localStorage.getItem(`atw_hl_daily_${today}`))   setHlAlreadyPlayed(true)
  }, [mounted])

  async function startDailyGame() {
    if (!players) return
    setDailyLoading(true); setDailyErr(false)
    try {
      const res  = await fetch('/api/around-the-world/daily')
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setDailyConfig(data)
      setLeaderboard(data.leaderboard ?? [])
      const r = ROUTES.find(x => x.id === data.routeId)
      if (!r) throw new Error('Route not found')
      setChallengeType('chain')
      setRoute(r); setStat(data.stat); setTarget(data.target); setMode(data.mode)
      setStep(0); setCompleted([]); setFailReason(''); setRevealed(false); setZoom(1)
      setCntFilled({}); setCntSelected(null)
      setInput(''); setSuggestions([]); setSuggActive(-1)
      setProj(computeProjection(r.countries))
      setScoreSubmitted(false); setPlayerName('')
      setGameMode('daily'); setPhase('playing')
      setTimeout(() => inputRef.current?.focus(), 80)
    } catch {
      setDailyErr(true)
    } finally {
      setDailyLoading(false)
    }
  }

  async function submitDailyScore(wonGame: boolean, total: number, tgt: number, p: number, md: string) {
    if (!dailyConfig || !playerName.trim()) return
    const today = new Date().toISOString().slice(0, 10)
    try {
      const res  = await fetch('/api/around-the-world/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, player_name: playerName.trim(), score: total, target: tgt, pct: p, won: wonGame, mode: md }),
      })
      const data = await res.json()
      setLeaderboard(data.leaderboard ?? [])
    } catch { /* silent */ }
    setScoreSubmitted(true)
    localStorage.setItem(`atw_daily_${today}`, JSON.stringify({ won: wonGame, pct: p }))
    setAlreadyPlayed(true)
  }

  async function viewDailyLeaderboard() {
    setShowLobbyLb(true)
    try {
      const res  = await fetch('/api/around-the-world/daily')
      const data = await res.json()
      setLeaderboard(data.leaderboard ?? [])
    } catch { /* silent */ }
  }

  async function startContinentDailyGame() {
    if (!players) return
    setCntDailyLoading(true); setCntDailyErr(false)
    try {
      const res  = await fetch('/api/around-the-world/continent-daily')
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setCntDailyLeaderboard(data.leaderboard ?? [])
      setCntDailyPlayerName(''); setCntDailyScoreSubmitted(false)
      const pool = CONTINENT_POOL[data.continent as keyof typeof CONTINENT_POOL] ?? []
      setChallengeType('continent')
      setCntContinent(data.continent); setCntCountries(pool); setCntNeeded(data.nNeeded)
      setCntFilled({}); setCntSelected(null); setCntFail('')
      setStat(data.stat); setTarget(data.target)
      setZoom(1); setProj(CONTINENT_PROJ[data.continent] ?? { center: [0, 20], scale: 160 })
      setInput(''); setSuggestions([]); setSuggActive(-1)
      setGameMode('daily'); setPhase('playing')
      setTimeout(() => inputRef.current?.focus(), 80)
    } catch {
      setCntDailyErr(true)
    } finally {
      setCntDailyLoading(false)
    }
  }

  async function submitContinentDailyScore(wonGame: boolean, total: number, tgt: number, p: number) {
    if (!cntDailyPlayerName.trim()) return
    const today = new Date().toISOString().slice(0, 10)
    try {
      const res  = await fetch('/api/around-the-world/continent-daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, player_name: cntDailyPlayerName.trim(), score: total, target: tgt, pct: p, won: wonGame, continent: cntContinent }),
      })
      const d = await res.json()
      setCntDailyLeaderboard(d.leaderboard ?? [])
    } catch { /* silent */ }
    setCntDailyScoreSubmitted(true)
    localStorage.setItem(`atw_cont_daily_${today}`, JSON.stringify({ won: wonGame, pct: p }))
    setCntAlreadyPlayed(true)
  }

  async function viewContinentDailyLeaderboard() {
    setShowCntLobbyLb(true)
    try {
      const res  = await fetch('/api/around-the-world/continent-daily')
      const data = await res.json()
      setCntDailyLeaderboard(data.leaderboard ?? [])
    } catch { /* silent */ }
  }

  function startMinefield() {
    if (!players) return
    const continents = ['europe', 'africa', 's_america']
    const continent  = continents[Math.floor(Math.random() * continents.length)]
    const pool = CONTINENT_POOL[continent]
    const valid: Array<{ cat: MineCategory; targets: string[] }> = []
    // Stat threshold categories
    for (const s of MINE_STATS) {
      for (const t of MINE_THRESHOLDS[s]) {
        const targets = pool.filter(code => (playersByNat[code] ?? []).some(p => statVal(p, s) >= t))
        if (targets.length >= 4) valid.push({ cat: { kind: 'statThreshold', stat: s, threshold: t }, targets })
      }
    }
    // Team categories
    for (const team of MINE_TEAMS) {
      const played = pool.filter(code => (playersByNat[code] ?? []).some(p => p.teams.includes(team)))
      if (played.length >= 4) valid.push({ cat: { kind: 'playedFor', team }, targets: played })
      const scored = pool.filter(code => (playersByNat[code] ?? []).some(p => (p.teamGoals[team] ?? 0) >= 1))
      if (scored.length >= 4) valid.push({ cat: { kind: 'scoredFor', team }, targets: scored })
    }
    if (!valid.length) { startMinefield(); return }
    const pick = valid[Math.floor(Math.random() * valid.length)]
    setChallengeType('minefield')
    setMineContinent(continent); setMineAllCountries(pool)
    setMineCategory(pick.cat)
    setMineTargets(new Set(pick.targets))
    setMinePicked({}); setMineWrong([]); setMineLivesLost(0); setMinePending(null)
    setZoom(1); setProj(CONTINENT_PROJ[continent])
    setPhase('playing')
  }

  function startRanking() {
    if (!players) return
    for (let attempt = 0; attempt < 30; attempt++) {
      const continent = RANK_CONTINENTS[Math.floor(Math.random() * RANK_CONTINENTS.length)]
      const specEntry = RANK_STAT_POOL[Math.floor(Math.random() * RANK_STAT_POOL.length)]
      const pool = CONTINENT_POOL[continent] ?? []
      const totals = pool
        .map(code => ({ code, total: countryRankTotal(playersByNat, code, specEntry.spec) }))
        .filter(x => x.total > 0)
        .sort((a, b) => b.total - a.total)
      if (totals.length < 5) continue
      const targets = totals.slice(0, Math.min(10, totals.length))
      setRankContinent(continent); setRankStatSpec(specEntry.spec); setRankStatLabel(specEntry.label)
      setRankTargets(targets); setRankAllCountries(pool)
      setRankPicks([]); setRankPending(null); setRankPhase('playing')
      setChallengeType('ranking'); setZoom(1); setProj(CONTINENT_PROJ[continent] ?? { center: [0, 20], scale: 160 })
      setPhase('playing')
      return
    }
  }

  function pickRankCountry(code: string) {
    if (rankPicks.includes(code) || rankPicks.length >= rankTargets.length) return
    if (rankMode === 'easy') { setRankPending(code) }
    else { confirmRankPick(code) }
  }

  function confirmRankPick(code: string) {
    const newPicks = [...rankPicks, code]
    setRankPicks(newPicks); setRankPending(null)
    if (newPicks.length >= rankTargets.length) setRankPhase('done')
  }

  function startHigherLower() {
    if (!players) return
    for (let attempt = 0; attempt < 30; attempt++) {
      const continent = RANK_CONTINENTS[Math.floor(Math.random() * RANK_CONTINENTS.length)]
      const specEntry = RANK_STAT_POOL[Math.floor(Math.random() * RANK_STAT_POOL.length)]
      const pool = CONTINENT_POOL[continent] ?? []
      const qualifying = pool
        .map(code => ({ code, total: countryRankTotal(playersByNat, code, specEntry.spec) }))
        .filter(x => x.total > 0)
      if (qualifying.length < 3) continue
      const shuffled = [...qualifying].sort(() => Math.random() - 0.5)
      setHlContinent(continent); setHlStatSpec(specEntry.spec); setHlStatLabel(specEntry.label)
      setHlSequence(shuffled); setHlCurrentIdx(0); setHlStreak(0)
      setHlPhase('playing'); setHlLastCorrect(null)
      setChallengeType('higherLower'); setZoom(1); setProj(CONTINENT_PROJ[continent] ?? { center: [0, 20], scale: 160 })
      setPhase('playing')
      return
    }
  }

  function guessHL(guess: 'higher' | 'lower') {
    const current = hlSequence[hlCurrentIdx]
    const next = hlSequence[hlCurrentIdx + 1]
    if (!current || !next) return
    const nextIsHigher = next.total >= current.total
    const correct = (guess === 'higher') === nextIsHigher
    setHlLastCorrect(correct)
    if (correct) {
      const newStreak = hlStreak + 1
      setHlStreak(newStreak)
      if (hlCurrentIdx + 2 >= hlSequence.length) { setHlPhase('done') }
      else { setHlCurrentIdx(hlCurrentIdx + 1) }
    } else {
      setHlPhase('done')
    }
  }

  async function startRankingDailyGame() {
    if (!players) return
    setRankDailyLoading(true); setRankDailyErr(false)
    try {
      const res = await fetch('/api/around-the-world/ranking-daily')
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setRankDailyLb(data.leaderboard ?? [])
      setRankDailyName(''); setRankDailySubmitted(false)
      const pool = CONTINENT_POOL[data.continent] ?? []
      setRankContinent(data.continent); setRankStatSpec(data.statSpec); setRankStatLabel(data.statLabel)
      setRankTargets(data.targets); setRankAllCountries(pool)
      setRankPicks([]); setRankPending(null); setRankPhase('playing')
      setRankMode(data.mode ?? 'easy')
      setChallengeType('ranking'); setZoom(1); setProj(CONTINENT_PROJ[data.continent] ?? { center: [0, 20], scale: 160 })
      setGameMode('daily'); setPhase('playing')
    } catch { setRankDailyErr(true) }
    finally { setRankDailyLoading(false) }
  }

  async function submitRankingDailyScore(score: number, maxScore: number) {
    if (!rankDailyName.trim()) return
    const today = new Date().toISOString().slice(0, 10)
    try {
      const res = await fetch('/api/around-the-world/ranking-daily', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, player_name: rankDailyName.trim(), score, max_score: maxScore, continent: rankContinent, stat_spec: rankStatSpec }),
      })
      const d = await res.json()
      setRankDailyLb(d.leaderboard ?? [])
    } catch { /* silent */ }
    setRankDailySubmitted(true)
    localStorage.setItem(`atw_rank_daily_${today}`, '1')
    setRankAlreadyPlayed(true)
  }

  async function viewRankLobbyLeaderboard() {
    setShowRankLobbyLb(true)
    try { const res = await fetch('/api/around-the-world/ranking-daily'); const d = await res.json(); setRankDailyLb(d.leaderboard ?? []) } catch { /* silent */ }
  }

  async function startHlDailyGame() {
    if (!players) return
    setHlDailyLoading(true); setHlDailyErr(false)
    try {
      const res = await fetch('/api/around-the-world/higher-lower-daily')
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setHlDailyLb(data.leaderboard ?? [])
      setHlDailyName(''); setHlDailySubmitted(false)
      setHlContinent(data.continent); setHlStatSpec(data.statSpec); setHlStatLabel(data.statLabel)
      setHlSequence(data.sequence); setHlCurrentIdx(0); setHlStreak(0)
      setHlPhase('playing'); setHlLastCorrect(null)
      setHlMode(data.mode ?? 'easy')
      setChallengeType('higherLower'); setZoom(1); setProj(CONTINENT_PROJ[data.continent] ?? { center: [0, 20], scale: 160 })
      setGameMode('daily'); setPhase('playing')
    } catch { setHlDailyErr(true) }
    finally { setHlDailyLoading(false) }
  }

  async function submitHlDailyScore(streak: number) {
    if (!hlDailyName.trim()) return
    const today = new Date().toISOString().slice(0, 10)
    try {
      const res = await fetch('/api/around-the-world/higher-lower-daily', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, player_name: hlDailyName.trim(), streak, continent: hlContinent, stat_spec: hlStatSpec }),
      })
      const d = await res.json()
      setHlDailyLb(d.leaderboard ?? [])
    } catch { /* silent */ }
    setHlDailySubmitted(true)
    localStorage.setItem(`atw_hl_daily_${today}`, '1')
    setHlAlreadyPlayed(true)
  }

  async function viewHlLobbyLeaderboard() {
    setShowHlLobbyLb(true)
    try { const res = await fetch('/api/around-the-world/higher-lower-daily'); const d = await res.json(); setHlDailyLb(d.leaderboard ?? []) } catch { /* silent */ }
  }

  async function startMinefieldDailyGame() {
    if (!players) return
    setMineDailyLoading(true); setMineDailyErr(false)
    try {
      const res  = await fetch('/api/around-the-world/minefield-daily')
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setMineDailyLeaderboard(data.leaderboard ?? [])
      setMineDailyPlayerName(''); setMineDailyScoreSubmitted(false)
      const pool = CONTINENT_POOL[data.continent as keyof typeof CONTINENT_POOL] ?? []
      const cat: MineCategory = data.category
      const targets = pool.filter((code: string) => (playersByNat[code] ?? []).some((p: ATWPlayer) => mineCategoryMatches(p, cat)))
      setChallengeType('minefield')
      setMineContinent(data.continent); setMineAllCountries(pool)
      setMineCategory(cat)
      setMineTargets(new Set(targets))
      setMinePicked({}); setMineWrong([]); setMineLivesLost(0); setMinePending(null)
      setMode('easy')
      setZoom(1); setProj(CONTINENT_PROJ[data.continent] ?? { center: [0, 20], scale: 160 })
      setGameMode('daily'); setPhase('playing')
    } catch { setMineDailyErr(true) }
    finally { setMineDailyLoading(false) }
  }

  async function submitMinefieldDailyScore(wonGame: boolean, livesLost: number) {
    if (!mineDailyPlayerName.trim()) return
    const today = new Date().toISOString().slice(0, 10)
    try {
      const res = await fetch('/api/around-the-world/minefield-daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today, player_name: mineDailyPlayerName.trim(), lives_lost: livesLost, won: wonGame, continent: mineContinent }),
      })
      const d = await res.json()
      setMineDailyLeaderboard(d.leaderboard ?? [])
    } catch { /* silent */ }
    setMineDailyScoreSubmitted(true)
    localStorage.setItem(`atw_mine_daily_${today}`, JSON.stringify({ won: wonGame, livesLost }))
    setMineAlreadyPlayed(true)
  }

  async function viewMinefieldDailyLeaderboard() {
    setShowMineLobbyLb(true)
    try {
      const res  = await fetch('/api/around-the-world/minefield-daily')
      const data = await res.json()
      setMineDailyLeaderboard(data.leaderboard ?? [])
    } catch { /* silent */ }
  }

  function handleMineClick(geoId: string | number) {
    if (phase !== 'playing' || challengeType !== 'minefield') return
    const n = norm(geoId)
    let fifa: string | null = null
    if (n === '826') {
      const ukInGame = ['ENG','SCO','WAL','NIR'].filter(c => mineAllCountries.includes(c) && !minePicked[c] && !mineWrong.includes(c))
      fifa = ukInGame[0] ?? null
    } else {
      const f = ISO_TO_FIFA[n]
      if (f && mineAllCountries.includes(f) && !minePicked[f] && !mineWrong.includes(f)) fifa = f
    }
    if (!fifa) return
    setMinePending(fifa)
  }

  function confirmMinePick() {
    if (!minePending || !mineCategory) return
    const ps = (playersByNat[minePending] ?? []).filter(p => mineCategoryMatches(p, mineCategory))
    if (ps.length > 0) {
      const best = ps.reduce((a, b) => {
        if (mineCategory.kind === 'scoredFor') return (b.teamGoals[mineCategory.team] ?? 0) > (a.teamGoals[mineCategory.team] ?? 0) ? b : a
        if (mineCategory.kind === 'statThreshold') return statVal(b, mineCategory.stat) > statVal(a, mineCategory.stat) ? b : a
        return a
      })
      const val = mineCategory.kind === 'statThreshold' ? statVal(best, mineCategory.stat)
        : mineCategory.kind === 'scoredFor' ? (best.teamGoals[mineCategory.team] ?? 0)
        : null
      const newPicked = { ...minePicked, [minePending]: { player: best.name, val, count: ps.length } }
      setMinePicked(newPicked); setMinePending(null)
      if (Object.keys(newPicked).length >= mineTargets.size) setPhase('won')
    } else {
      const newWrong     = [...mineWrong, minePending]
      const newLivesLost = mineLivesLost + 1
      setMineWrong(newWrong); setMineLivesLost(newLivesLost); setMinePending(null)
      if (newLivesLost >= 3) setPhase('failed')
    }
  }

  const playerByName = useMemo(() => {
    if (!players) return {} as Record<string, ATWPlayer>
    const m: Record<string, ATWPlayer> = {}
    for (const p of players) m[norm2(p.name)] = p
    return m
  }, [players])

  const playersByNat = useMemo(() => {
    if (!players) return {} as Record<string, ATWPlayer[]>
    const m: Record<string, ATWPlayer[]> = {}
    for (const p of players) {
      const nat = normNat(p.nat)
      if (!m[nat]) m[nat] = []
      m[nat].push(p)
    }
    return m
  }, [players])

  function maxPossible(r: ATWRoute, s: StatKey) {
    return r.countries.reduce((sum, code) => {
      const ps = playersByNat[code] ?? []
      return sum + (ps.length ? Math.max(...ps.map(p => statVal(p, s))) : 0)
    }, 0)
  }

  function startGame() {
    if (!players) return
    const valid = ROUTES.filter(r =>
      r.countries.every(c => (playersByNat[c]?.length ?? 0) > 0) && routeIsValid(r.countries)
    )
    if (!valid.length) return

    const ALL_CONTINENTS = ['europe', 'africa', 'n_america', 's_america', 'asia'] as const
    const available = ALL_CONTINENTS.filter(c => c !== lastContinentRef.current && valid.some(r => r.continent === c))
    if (!available.length) return
    const continent = available[Math.floor(Math.random() * available.length)]
    lastContinentRef.current = continent

    const pool = valid.filter(r => r.continent === continent)
    const weights = pool.map(r => {
      const hasNiche = r.countries.some(c => (playersByNat[c]?.length ?? 0) < 5)
      return hasNiche ? 1 : 10
    })
    const total = weights.reduce((a, b) => a + b, 0)
    let rand = Math.random() * total
    let picked = pool[pool.length - 1]
    for (let i = 0; i < pool.length; i++) { rand -= weights[i]; if (rand <= 0) { picked = pool[i]; break } }

    const s  = STAT_KEYS[Math.floor(Math.random() * STAT_KEYS.length)]
    const mp = maxPossible(picked, s)
    const t  = Math.max(picked.countries.length, Math.floor(mp * (0.38 + Math.random() * 0.30)))

    setRoute(picked); setStat(s); setTarget(t)
    setStep(0); setCompleted([]); setFailReason(''); setRevealed(false); setZoom(1)
    setInput(''); setSuggestions([]); setSuggActive(-1)
    setProj(computeProjection(picked.countries))
    setPhase('playing')
    setTimeout(() => inputRef.current?.focus(), 80)
  }

  function handleInput(val: string) {
    setInput(val); setSuggActive(-1)
    if (val.length < 2) { setSuggestions([]); return }
    const lc = norm2(val)
    setSuggestions(players!.filter(p => norm2(p.name).includes(lc)).slice(0, 8).map(p => p.name))
  }

  function submit(name: string) {
    if (!route) return
    const trimmed = name.trim()
    if (!trimmed) return
    const p = playerByName[norm2(trimmed)] ?? players!.find(pl => norm2(pl.name) === norm2(trimmed))
    const currentCode = route.countries[step]
    if (!p) { setFailReason(`"${trimmed}" isn't in the PL database.`); setPhase('failed'); return }
    if (normNat(p.nat) !== currentCode) {
      const got  = COUNTRY_NAMES[normNat(p.nat)]  ?? p.nat
      const need = COUNTRY_NAMES[currentCode] ?? currentCode
      setFailReason(`${p.name} is from ${got}. You needed a player from ${need}.`)
      setPhase('failed'); return
    }
    const val  = statVal(p, stat)
    const next = [...completed, { code: currentCode, player: p.name, val }]
    setCompleted(next); setInput(''); setSuggestions([]); setSuggActive(-1)
    if (step + 1 >= route.countries.length) { setPhase('won') }
    else { setStep(step + 1); setTimeout(() => inputRef.current?.focus(), 50) }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSuggActive(i => Math.min(i + 1, suggestions.length - 1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSuggActive(i => Math.max(i - 1, -1)) }
    if (e.key === 'Enter') {
      e.preventDefault()
      const name = suggActive >= 0 && suggestions[suggActive] ? suggestions[suggActive] : input
      if (challengeType === 'continent') submitContinent(name)
      else if (name.trim()) submit(name)
    }
    if (e.key === 'Escape') { setSuggestions([]); setSuggActive(-1) }
  }

  function startContinent() {
    if (!players) return
    const continents = ['europe', 'africa', 's_america']
    const continent  = continents[Math.floor(Math.random() * continents.length)]
    const s = CNT_STATS[Math.floor(Math.random() * CNT_STATS.length)]
    const pool = CONTINENT_POOL[continent]  // all countries, including those with no players
    const [minN, maxN] = CONTINENT_RANGE[continent]
    const n = Math.min(pool.length, minN + Math.floor(Math.random() * (maxN - minN + 1)))
    // Target based on top-n countries that actually have players
    const withPlayers = pool.filter(code => (playersByNat[code] ?? []).some(p => statVal(p, s) > 0))
    const perCountryBest = withPlayers.map(code =>
      Math.max(0, ...(playersByNat[code] ?? []).filter(p => statVal(p, s) > 0).map(p => statVal(p, s)))
    ).sort((a, b) => b - a)
    const maxP = perCountryBest.slice(0, n).reduce((a, b) => a + b, 0)
    const t = Math.max(n, Math.floor(maxP * (0.40 + Math.random() * 0.25)))
    setChallengeType('continent')
    setCntContinent(continent)
    setCntCountries(pool)   // all continent countries — user picks any
    setCntNeeded(n)
    setCntFilled({})
    setCntSelected(null)
    setCntFail('')
    setStat(s); setTarget(t)
    setZoom(1); setProj(CONTINENT_PROJ[continent])
    setInput(''); setSuggestions([]); setSuggActive(-1)
    setPhase('playing')
  }

  function submitContinent(name: string) {
    if (!cntSelected || !players) return
    const trimmed = name.trim()
    if (!trimmed) return
    const p = playerByName[norm2(trimmed)] ?? players.find(pl => norm2(pl.name) === norm2(trimmed))
    if (!p) { setCntFail(`"${trimmed}" isn't in the PL database.`); setPhase('failed'); return }
    if (normNat(p.nat) !== cntSelected) {
      const got  = COUNTRY_NAMES[normNat(p.nat)]  ?? p.nat
      const need = COUNTRY_NAMES[cntSelected] ?? cntSelected
      setCntFail(`${p.name} is from ${got}. You needed a player from ${need}.`); setPhase('failed'); return
    }
    const v = statVal(p, stat)
    if (v === 0) {
      setCntFail(`${p.name} has 0 ${STAT_LABELS[stat].toLowerCase()}. Pick someone with at least 1.`); setPhase('failed'); return
    }
    const newFilled = { ...cntFilled, [cntSelected]: { player: p.name, val: v } }
    setCntFilled(newFilled); setCntSelected(null); setInput(''); setSuggestions([]); setSuggActive(-1)
    if (Object.keys(newFilled).length >= cntNeeded) setPhase('won')
    else setTimeout(() => inputRef.current?.focus(), 50)
  }

  function handleCntClick(geoId: string | number) {
    if (phase !== 'playing' || challengeType !== 'continent') return
    const n = norm(geoId)
    let fifa: string | null = null
    if (n === '826') {
      const ukInGame = ['ENG','SCO','WAL','NIR'].filter(c => cntCountries.includes(c) && !cntFilled[c])
      fifa = ukInGame[0] ?? null
    } else {
      const f = ISO_TO_FIFA[n]
      if (f && cntCountries.includes(f) && !cntFilled[f]) fifa = f
    }
    if (!fifa) return
    setCntSelected(fifa)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const routeSet     = useMemo(() => new Set(route?.countries ?? []), [route])
  const completedSet = useMemo(() => new Set(completed.map(c => c.code)), [completed])
  const currentCode  = route ? route.countries[step] : null
  const runningTotal = completed.reduce((s, c) => s + c.val, 0)
  const diff         = runningTotal - target
  const pct          = target > 0 ? Math.round((runningTotal / target) * 100) : 0

  const cntSet     = useMemo(() => new Set(cntCountries), [cntCountries])
  const cntRunning = useMemo(() => Object.values(cntFilled).reduce((s, e) => s + e.val, 0), [cntFilled])
  const cntPct     = target > 0 ? Math.round((cntRunning / target) * 100) : 0

  function norm(id: string | number) { return String(id).padStart(3, '0') }

  function geoFill(id: string | number) {
    const n = norm(id)
    if (n === '826') {
      if (currentCode && UK_NATIONS.has(currentCode)) return SEL_FILL
      if ([...completedSet].some(c => UK_NATIONS.has(c))) return OK_FILL
      if ([...routeSet].some(c => UK_NATIONS.has(c)))    return 'rgba(59,130,246,0.22)'
      return '#1a2d45'
    }
    const fifa = ISO_TO_FIFA[n]
    if (!fifa) return '#1a2d45'
    if (completedSet.has(fifa)) return OK_FILL
    if (fifa === currentCode)   return SEL_FILL
    if (routeSet.has(fifa))     return 'rgba(59,130,246,0.22)'
    return '#1a2d45'
  }
  function geoStroke(id: string | number) {
    const n = norm(id)
    if (n === '826') {
      if (currentCode && UK_NATIONS.has(currentCode)) return SEL_STROKE
      if ([...completedSet].some(c => UK_NATIONS.has(c))) return OK_STROKE
      if ([...routeSet].some(c => UK_NATIONS.has(c)))    return '#5b8fd4'
      return '#3d5f82'
    }
    const fifa = ISO_TO_FIFA[n]
    if (!fifa) return '#3d5f82'
    if (completedSet.has(fifa)) return OK_STROKE
    if (fifa === currentCode)   return SEL_STROKE
    if (routeSet.has(fifa))     return '#5b8fd4'
    return '#2e4a6a'
  }
  function geoStrokeW(id: string | number) {
    const n = norm(id)
    if (n === '826') {
      if (currentCode && UK_NATIONS.has(currentCode)) return 1.6
      if ([...routeSet].some(c => UK_NATIONS.has(c))) return 1.1
      return 0.5
    }
    const fifa = ISO_TO_FIFA[n]
    if (!fifa) return 0.6
    if (fifa === currentCode) return 1.6
    if (routeSet.has(fifa))   return 1.1
    return 0.6
  }

  function cntGeoFill(id: string | number) {
    const n = norm(id)
    let fifa: string | null = null
    if (n === '826') {
      const ukInGame = ['ENG','SCO','WAL','NIR'].filter(c => cntSet.has(c))
      if (!ukInGame.length) return '#1a2d45'
      if (ukInGame.some(c => c === cntSelected))     return SEL_FILL
      if (ukInGame.every(c => !!cntFilled[c]))       return OK_FILL
      if (ukInGame.some(c => !!cntFilled[c]))        return 'rgba(59,130,246,0.30)'
      return 'rgba(59,130,246,0.22)'
    }
    fifa = ISO_TO_FIFA[n] ?? null
    if (!fifa || !cntSet.has(fifa)) return '#1a2d45'
    if (cntFilled[fifa])    return OK_FILL
    if (fifa === cntSelected) return SEL_FILL
    return 'rgba(59,130,246,0.22)'
  }
  function cntGeoStroke(id: string | number) {
    const n = norm(id)
    if (n === '826') {
      const ukInGame = ['ENG','SCO','WAL','NIR'].filter(c => cntSet.has(c))
      if (!ukInGame.length) return '#2e4a6a'
      if (ukInGame.some(c => c === cntSelected)) return SEL_STROKE
      if (ukInGame.every(c => !!cntFilled[c]))   return OK_STROKE
      return '#5b8fd4'
    }
    const fifa = ISO_TO_FIFA[n]
    if (!fifa || !cntSet.has(fifa)) return '#2e4a6a'
    if (cntFilled[fifa])    return OK_STROKE
    if (fifa === cntSelected) return SEL_STROKE
    return '#5b8fd4'
  }
  function cntGeoStrokeW(id: string | number) {
    const n = norm(id)
    const fifa = n === '826' ? (['ENG','SCO','WAL','NIR'].find(c => cntSet.has(c)) ?? null) : (ISO_TO_FIFA[n] ?? null)
    if (!fifa || !cntSet.has(fifa)) return 0.5
    if (fifa === cntSelected || cntFilled[fifa]) return 1.6
    return 1.0
  }
  function cntGeoCursor(id: string | number) {
    const n = norm(id)
    let fifa: string | null = null
    if (n === '826') { fifa = ['ENG','SCO','WAL','NIR'].find(c => cntSet.has(c) && !cntFilled[c]) ?? null }
    else { const f = ISO_TO_FIFA[n]; if (f && cntSet.has(f) && !cntFilled[f]) fifa = f }
    return fifa ? 'pointer' : 'default'
  }

  function mineGeoFill(id: string | number) {
    const n = norm(id)
    if (n === '826') {
      const ukInGame = ['ENG','SCO','WAL','NIR'].filter(c => mineAllCountries.includes(c))
      if (!ukInGame.length) return '#1a2d45'
      if (ukInGame.some(c => minePicked[c]))          return OK_FILL
      if (ukInGame.some(c => mineWrong.includes(c)))  return BAD_FILL
      if (ukInGame.some(c => c === minePending))      return SEL_FILL
      return 'rgba(59,130,246,0.18)'
    }
    const fifa = ISO_TO_FIFA[n] ?? null
    if (!fifa || !mineAllCountries.includes(fifa)) return '#1a2d45'
    if (minePicked[fifa])          return OK_FILL
    if (mineWrong.includes(fifa))  return BAD_FILL
    if (fifa === minePending)      return SEL_FILL
    return 'rgba(59,130,246,0.18)'
  }
  function mineGeoStroke(id: string | number) {
    const n = norm(id)
    if (n === '826') {
      const ukInGame = ['ENG','SCO','WAL','NIR'].filter(c => mineAllCountries.includes(c))
      if (!ukInGame.length) return '#2e4a6a'
      if (ukInGame.some(c => minePicked[c]))          return OK_STROKE
      if (ukInGame.some(c => mineWrong.includes(c)))  return BAD_STROKE
      if (ukInGame.some(c => c === minePending))      return SEL_STROKE
      return '#5b8fd4'
    }
    const fifa = ISO_TO_FIFA[n] ?? null
    if (!fifa || !mineAllCountries.includes(fifa)) return '#2e4a6a'
    if (minePicked[fifa])          return OK_STROKE
    if (mineWrong.includes(fifa))  return BAD_STROKE
    if (fifa === minePending)      return SEL_STROKE
    return '#5b8fd4'
  }
  function mineGeoStrokeW(id: string | number) {
    const n = norm(id)
    const fifa = n === '826'
      ? (['ENG','SCO','WAL','NIR'].find(c => mineAllCountries.includes(c)) ?? null)
      : (ISO_TO_FIFA[n] ?? null)
    if (!fifa || !mineAllCountries.includes(fifa)) return 0.5
    if (fifa === minePending || minePicked[fifa] || mineWrong.includes(fifa)) return 1.6
    return 1.0
  }
  function mineGeoCursor(id: string | number) {
    const n = norm(id)
    let fifa: string | null = null
    if (n === '826') {
      fifa = ['ENG','SCO','WAL','NIR'].find(c => mineAllCountries.includes(c) && !minePicked[c] && !mineWrong.includes(c)) ?? null
    } else {
      const f = ISO_TO_FIFA[n]
      if (f && mineAllCountries.includes(f) && !minePicked[f] && !mineWrong.includes(f)) fifa = f
    }
    return fifa ? 'pointer' : 'default'
  }


  const page = { background: '#0a0f1e', minHeight: '100vh', fontFamily: 'inherit' } as const

  // ── LOBBY ──────────────────────────────────────────────────────────
  if (gameMode === 'lobby') {
    const today = mounted ? new Date().toISOString().slice(0, 10) : ''
    const sortedLb = [...leaderboard].sort((a, b) => {
      if (a.won !== b.won) return a.won ? -1 : 1
      return Math.abs(a.pct - 100) - Math.abs(b.pct - 100)
    })
    const sortedCntLb = [...cntDailyLeaderboard].sort((a, b) => {
      if (a.won !== b.won) return a.won ? -1 : 1
      return Math.abs(a.pct - 100) - Math.abs(b.pct - 100)
    })
    const lbRow = (e: typeof leaderboard[0], i: number) => (
      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', marginBottom: 4, background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d4a', borderRadius: 6 }}>
        <span style={{ fontSize: 12, color: 'var(--color-muted)', width: 18 }}>{i + 1}.</span>
        <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: e.won ? 'white' : '#8899bb' }}>{e.player_name}</span>
        <span style={{ fontSize: 11, color: e.won ? '#22c55e' : '#ef4444' }}>{e.won ? '✓' : '✗'}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: (() => { const d = Math.abs(e.pct - 100); return d <= 10 ? '#4ade80' : d <= 20 ? '#22c55e' : d <= 30 ? '#eab308' : d <= 40 ? '#f97316' : '#ef4444' })() }}>{Math.abs(e.pct - 100)}% away</span>
      </div>
    )
    return (
      <div style={page}>
        <NavBar />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 56px)', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 620 }}>

            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 32, marginBottom: 4 }}>🌍</div>
              <h1 style={{ fontSize: 22, fontWeight: 900, color: 'white', margin: '0 0 4px' }}>Around the World in 80 Goals</h1>
              <p style={{ color: '#8899bb', margin: 0, fontSize: 13, lineHeight: 1.4 }}>Name PL players from across the globe and hit the target score to win.</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>

            {/* ── Card 0: Minefield ── */}
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d4a', borderRadius: 12, padding: '12px 14px 10px' }}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: 'white' }}>💣 Minefield</div>
                <div style={{ fontSize: 11, color: '#8899bb', marginTop: 2 }}>Find every country hitting a stat threshold · 3 lives</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  disabled={mineDailyLoading || !players}
                  onClick={mineAlreadyPlayed ? viewMinefieldDailyLeaderboard : startMinefieldDailyGame}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: `2px solid ${mineAlreadyPlayed ? '#1e5c2e' : 'var(--color-accent-2)'}`,
                    background: mineAlreadyPlayed ? 'rgba(34,197,94,0.07)' : 'rgba(220,38,38,0.10)',
                    color: 'white', cursor: (mineDailyLoading || !players) ? 'default' : 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>{mineAlreadyPlayed ? '✓ Played' : '⚡ Daily'}</button>
                <button
                  onClick={() => { setChallengeType('minefield'); setGameMode('freeplay'); setPhase('setup') }}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: '2px solid rgb(255 255 255 / .12)', background: 'transparent',
                    color: '#c0cde0', cursor: 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>🎲 Free Play</button>
              </div>
              {mineDailyErr && <p style={{ color: '#ef4444', fontSize: 12, margin: '8px 0 0' }}>Failed to load — try again</p>}
              {showMineLobbyLb && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4a6fa0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Today&apos;s Leaderboard</div>
                  {[...mineDailyLeaderboard].sort((a, b) => { if (a.won !== b.won) return a.won ? -1 : 1; return a.lives_lost - b.lives_lost }).length === 0
                    ? <p style={{ color: 'var(--color-muted)', fontSize: 13, margin: 0 }}>No scores yet today.</p>
                    : [...mineDailyLeaderboard].sort((a, b) => { if (a.won !== b.won) return a.won ? -1 : 1; return a.lives_lost - b.lives_lost }).map((e, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', marginBottom: 4, background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d4a', borderRadius: 6 }}>
                        <span style={{ fontSize: 12, color: 'var(--color-muted)', width: 18 }}>{i + 1}.</span>
                        <span style={{ flex: 1, fontSize: 13, fontWeight: 700, color: e.won ? 'white' : '#8899bb' }}>{e.player_name}</span>
                        <span style={{ fontSize: 11, color: e.won ? '#22c55e' : '#ef4444' }}>{e.won ? '✓' : '✗'}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: e.lives_lost === 0 ? '#4ade80' : e.lives_lost <= 2 ? '#22c55e' : '#ef4444' }}>
                          {e.lives_lost === 0 ? 'Perfect' : `${e.lives_lost} mistake${e.lives_lost !== 1 ? 's' : ''}`}
                        </span>
                      </div>
                    ))
                  }
                </div>
              )}
            </div>

            {/* ── Card 1: Continent Challenge ── */}
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d4a', borderRadius: 12, padding: '12px 14px 10px' }}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: 'white' }}>🌍 Continent Challenge</div>
                <div style={{ fontSize: 11, color: '#8899bb', marginTop: 2 }}>Pick players from across a continent · Hit the target</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  disabled={cntDailyLoading || !players}
                  onClick={cntAlreadyPlayed ? viewContinentDailyLeaderboard : startContinentDailyGame}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: `2px solid ${cntAlreadyPlayed ? '#1e5c2e' : 'var(--color-accent-2)'}`,
                    background: cntAlreadyPlayed ? 'rgba(34,197,94,0.07)' : 'rgba(220,38,38,0.10)',
                    color: 'white', cursor: (cntDailyLoading || !players) ? 'default' : 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>{cntAlreadyPlayed ? '✓ Played' : '⚡ Daily'}</button>
                <button
                  onClick={() => { setChallengeType('continent'); setGameMode('freeplay'); setPhase('setup') }}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: '2px solid rgb(255 255 255 / .12)', background: 'transparent',
                    color: '#c0cde0', cursor: 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>🎲 Free Play</button>
              </div>
              {cntDailyErr && <p style={{ color: '#ef4444', fontSize: 12, margin: '8px 0 0' }}>Failed to load — try again</p>}
              {showCntLobbyLb && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4a6fa0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Today&apos;s Leaderboard</div>
                  {sortedCntLb.length === 0
                    ? <p style={{ color: 'var(--color-muted)', fontSize: 13, margin: 0 }}>No scores yet today.</p>
                    : sortedCntLb.map(lbRow)
                  }
                </div>
              )}
            </div>

            {/* ── Card 2: Complete the Chain ── */}
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d4a', borderRadius: 12, padding: '12px 14px 10px' }}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: 'white' }}>🔗 Complete the Chain</div>
                <div style={{ fontSize: 11, color: '#8899bb', marginTop: 2 }}>Chain neighbouring countries · Hit the target</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  disabled={dailyLoading || !players}
                  onClick={alreadyPlayed ? viewDailyLeaderboard : startDailyGame}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: `2px solid ${alreadyPlayed ? '#1e5c2e' : 'var(--color-accent-2)'}`,
                    background: alreadyPlayed ? 'rgba(34,197,94,0.07)' : 'rgba(220,38,38,0.10)',
                    color: 'white', cursor: (dailyLoading || !players) ? 'default' : 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>{alreadyPlayed ? '✓ Played' : '⚡ Daily'}</button>
                <button
                  onClick={() => { setChallengeType('chain'); setGameMode('freeplay'); setPhase('setup') }}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: '2px solid rgb(255 255 255 / .12)', background: 'transparent',
                    color: '#c0cde0', cursor: 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>🎲 Free Play</button>
              </div>
              {dailyErr && <p style={{ color: '#ef4444', fontSize: 12, margin: '8px 0 0' }}>Failed to load — try again</p>}
              {showLobbyLb && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4a6fa0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Today&apos;s Leaderboard</div>
                  {sortedLb.length === 0
                    ? <p style={{ color: 'var(--color-muted)', fontSize: 13, margin: 0 }}>No scores yet today.</p>
                    : sortedLb.map(lbRow)
                  }
                </div>
              )}
            </div>

            {/* ── Card 3: Kings of the Continent ── */}
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d4a', borderRadius: 12, padding: '12px 14px 10px' }}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: 'white' }}>👑 Kings of the Continent</div>
                <div style={{ fontSize: 11, color: '#8899bb', marginTop: 2 }}>Rank countries on a continent by their PL stat — top 10 in order</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  disabled={rankDailyLoading || !players}
                  onClick={rankAlreadyPlayed ? viewRankLobbyLeaderboard : startRankingDailyGame}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: `2px solid ${rankAlreadyPlayed ? '#1e5c2e' : 'var(--color-accent-2)'}`,
                    background: rankAlreadyPlayed ? 'rgba(34,197,94,0.07)' : 'rgba(220,38,38,0.10)',
                    color: 'white', cursor: (rankDailyLoading || !players) ? 'default' : 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>{rankAlreadyPlayed ? '✓ Played' : '⚡ Daily'}</button>
                <button
                  onClick={() => { setChallengeType('ranking'); setGameMode('freeplay'); setPhase('setup') }}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: '2px solid rgb(255 255 255 / .12)', background: 'transparent',
                    color: '#c0cde0', cursor: 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>🎲 Free Play</button>
              </div>
              {rankDailyErr && <p style={{ color: '#ef4444', fontSize: 12, margin: '8px 0 0' }}>Failed to load — try again</p>}
              {showRankLobbyLb && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4a6fa0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Today&apos;s Leaderboard</div>
                  {rankDailyLb.sort((a,b)=>b.score-a.score).map((e,i)=>(
                    <div key={i} style={{display:'flex',gap:8,padding:'6px 10px',marginBottom:4,background:'rgba(255,255,255,0.03)',border:'1px solid #1e2d4a',borderRadius:6}}>
                      <span style={{fontSize:12,color:'var(--color-muted)',width:18}}>{i+1}.</span>
                      <span style={{flex:1,fontSize:13,fontWeight:700,color:'white'}}>{e.player_name}</span>
                      <span style={{fontSize:12,fontWeight:700,color:'#f59e0b'}}>{e.score}/{e.max_score}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ── Card 4: Higher or Lower ── */}
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d4a', borderRadius: 12, padding: '12px 14px 10px' }}>
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 15, fontWeight: 900, color: 'white' }}>📈 Higher or Lower</div>
                <div style={{ fontSize: 11, color: '#8899bb', marginTop: 2 }}>A country&apos;s PL stat is shown — guess if the next country is higher or lower</div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  disabled={hlDailyLoading || !players}
                  onClick={hlAlreadyPlayed ? viewHlLobbyLeaderboard : startHlDailyGame}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: `2px solid ${hlAlreadyPlayed ? '#1e5c2e' : 'var(--color-accent-2)'}`,
                    background: hlAlreadyPlayed ? 'rgba(34,197,94,0.07)' : 'rgba(220,38,38,0.10)',
                    color: 'white', cursor: (hlDailyLoading || !players) ? 'default' : 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>{hlAlreadyPlayed ? '✓ Played' : '⚡ Daily'}</button>
                <button
                  onClick={() => { setChallengeType('higherLower'); setGameMode('freeplay'); setPhase('setup') }}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8,
                    border: '2px solid rgb(255 255 255 / .12)', background: 'transparent',
                    color: '#c0cde0', cursor: 'pointer',
                    fontSize: 12, fontWeight: 800,
                  }}>🎲 Free Play</button>
              </div>
              {hlDailyErr && <p style={{ color: '#ef4444', fontSize: 12, margin: '8px 0 0' }}>Failed to load — try again</p>}
              {showHlLobbyLb && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#4a6fa0', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Today&apos;s Leaderboard</div>
                  {hlDailyLb.sort((a,b)=>b.streak-a.streak).map((e,i)=>(
                    <div key={i} style={{display:'flex',gap:8,padding:'6px 10px',marginBottom:4,background:'rgba(255,255,255,0.03)',border:'1px solid #1e2d4a',borderRadius:6}}>
                      <span style={{fontSize:12,color:'var(--color-muted)',width:18}}>{i+1}.</span>
                      <span style={{flex:1,fontSize:13,fontWeight:700,color:'white'}}>{e.player_name}</span>
                      <span style={{fontSize:12,fontWeight:700,color:'#22c55e'}}>🔥 {e.streak}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── SETUP ──────────────────────────────────────────────────────────
  if (phase === 'setup') {
    return (
      <div style={page}>
        <NavBar />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 56px)', padding: 24 }}>
          <div style={{ textAlign: 'center', maxWidth: 520 }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>{challengeType === 'continent' ? '🌍' : challengeType === 'ranking' ? '👑' : challengeType === 'higherLower' ? '📈' : '🔗'}</div>
            <h1 style={{ fontSize: 28, fontWeight: 900, color: 'white', margin: '0 0 10px' }}>
              {challengeType === 'continent' ? 'Continent Challenge' : challengeType === 'minefield' ? '💣 Minefield' : challengeType === 'ranking' ? 'Kings of the Continent' : challengeType === 'higherLower' ? 'Higher or Lower' : 'Complete the Chain'}
            </h1>
            {challengeType === 'minefield' ? (
              <>
                <p style={{ color: '#8899bb', marginBottom: 8, lineHeight: 1.6 }}>
                  A continent, stat, and threshold are revealed. Find every country on the map where a player has hit that stat. 3 wrong picks and the game is over.
                </p>
                <p style={{ color: 'var(--color-muted)', fontSize: 12, marginBottom: 28 }}>
                  Easy: country name shown on hover · Hard: no name — click blind
                </p>
              </>
            ) : challengeType === 'continent' ? (
              <>
                <p style={{ color: '#8899bb', marginBottom: 8, lineHeight: 1.6 }}>
                  A continent, stat, and target are chosen at random. Click any countries from that continent, name a PL player from each, and fill the required number to win.
                </p>
                <p style={{ color: 'var(--color-muted)', fontSize: 12, marginBottom: 28 }}>
                  Wrong nationality = game over · Player must have at least 1 for the stat
                </p>
              </>
            ) : challengeType === 'ranking' ? (
              <>
                <p style={{ color: '#8899bb', marginBottom: 8, lineHeight: 1.6 }}>
                  A continent and stat are chosen at random. Rank the top countries by their total PL stat — click them in order from highest to lowest. 10 points for correct position, 5 for correct country.
                </p>
                <p style={{ color: 'var(--color-muted)', fontSize: 12, marginBottom: 28 }}>
                  Easy: Country names shown on map · Hard: No country names — geography knowledge required
                </p>
              </>
            ) : challengeType === 'higherLower' ? (
              <>
                <p style={{ color: '#8899bb', marginBottom: 8, lineHeight: 1.6 }}>
                  A stat and continent are chosen. You&apos;ll see one country&apos;s total — guess whether the next country&apos;s total is Higher or Lower. How long can you streak?
                </p>
                <p style={{ color: 'var(--color-muted)', fontSize: 12, marginBottom: 28 }}>
                  Easy: Country names shown on map · Hard: No country names — geography knowledge required
                </p>
              </>
            ) : (
              <>
                <p style={{ color: '#8899bb', marginBottom: 8, lineHeight: 1.6 }}>
                  A chain of neighbouring countries is revealed on the map. Name a PL player from each one to advance. Hit the target score to win.
                </p>
                <p style={{ color: 'var(--color-muted)', fontSize: 12, marginBottom: 28 }}>
                  Wrong nationality = game over · 0 is valid if a player has 0 of that stat
                </p>
              </>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', marginBottom: 28 }}>
              {(challengeType === 'ranking' || challengeType === 'higherLower' ? [
                { m: 'easy' as const, label: 'Easy',   sub: 'Country names shown on map' },
                { m: 'hard' as const, label: 'Hard',   sub: 'No country names — geography knowledge required' },
              ] : [
                { m: 'easy' as const,   label: 'Easy',   sub: 'Country names shown · running total visible' },
                { m: 'medium' as const, label: 'Medium', sub: 'No country names · running total visible' },
                { m: 'hard' as const,   label: 'Hard',   sub: 'No country names · score revealed at end' },
              ]).map(({ m, label, sub }) => (
                <button key={m} onClick={() => setMode(m)} style={{
                  padding: '10px 22px', borderRadius: 8, width: 320,
                  border: `2px solid ${mode === m ? 'var(--color-accent-2)' : 'rgb(255 255 255 / .12)'}`,
                  background: mode === m ? 'oklch(88% .195 115 / .08)' : 'transparent',
                  color: mode === m ? 'white' : '#6b7fa3',
                  fontWeight: 700, cursor: 'pointer', fontSize: 13,
                  display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2,
                }}>
                  <span>{label}</span>
                  <span style={{ fontSize: 11, fontWeight: 400, color: mode === m ? '#8899bb' : 'var(--color-muted)' }}>{sub}</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', alignItems: 'center' }}>
              <button onClick={() => setGameMode('lobby')} style={{ padding: '14px 20px', background: 'transparent', color: '#8899bb', border: '1px solid var(--color-rule)', borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>← Lobby</button>
              <button
                onClick={
                  challengeType === 'continent' ? startContinent :
                  challengeType === 'minefield' ? startMinefield :
                  challengeType === 'ranking'   ? startRanking :
                  challengeType === 'higherLower' ? startHigherLower :
                  startGame
                }
                disabled={!players}
                style={{
                  padding: '14px 44px', background: players ? 'var(--color-accent-2)' : 'rgb(255 255 255 / .08)',
                  color: players ? 'var(--color-accent-ink)' : 'rgb(255 255 255 / .35)', border: 'none', borderRadius: 999,
                  fontSize: 16, fontWeight: 800, cursor: players ? 'pointer' : 'default',
                }}>
                {loadErr ? 'Failed to load — refresh' : !players ? 'Loading data…' : 'Start Game'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Shared end-screen and play helpers (ui-reviewer 017) ─────────
  const toLobby  = () => { setGameMode('lobby'); setPhase('setup') }
  const isDaily  = gameMode === 'daily'
  const playTag  = isDaily ? 'Daily' : 'Free play'
  const zoomIn   = () => setZoom(z => Math.min(z * 1.4, 8))
  const zoomOut  = () => setZoom(z => Math.max(z / 1.4, 0.2))
  const flagRow  = (code: string) => flagImg(code, 20)
  const cname    = (code: string) => COUNTRY_NAMES[code] ?? code
  const statLow  = STAT_LABELS[stat].toLowerCase()
  const chainLbRows: AtwLbRow[] = [...leaderboard]
    .sort((a, b) => (a.won !== b.won ? (a.won ? -1 : 1) : Math.abs(a.pct - 100) - Math.abs(b.pct - 100)))
    .map(e => ({ name: e.player_name, value: `${e.won ? '' : 'Out · '}${Math.abs(e.pct - 100)}% off` }))
  const cntLbRows: AtwLbRow[] = [...cntDailyLeaderboard]
    .sort((a, b) => (a.won !== b.won ? (a.won ? -1 : 1) : Math.abs(a.pct - 100) - Math.abs(b.pct - 100)))
    .map(e => ({ name: e.player_name, value: `${e.won ? '' : 'Out · '}${Math.abs(e.pct - 100)}% off` }))
  const mineLbRows: AtwLbRow[] = [...mineDailyLeaderboard]
    .sort((a, b) => (a.won !== b.won ? (a.won ? -1 : 1) : a.lives_lost - b.lives_lost))
    .map(e => ({ name: e.player_name, value: !e.won ? 'Out' : e.lives_lost === 0 ? 'Perfect' : `${e.lives_lost} mistake${e.lives_lost !== 1 ? 's' : ''}` }))

  const sugBox = (items: string[], onPick: (n: string) => void) => items.length > 0 && (
    <div style={{ position: 'absolute', bottom: '100%', left: 0, right: 0, background: 'var(--color-paper-3)', border: '1px solid var(--color-rule)', borderRadius: 12, marginBottom: 6, zIndex: 50, overflow: 'hidden', boxShadow: '0 24px 50px -16px rgb(0 0 0 / .6)' }}>
      {items.map((name, i) => (
        <div key={name} className="atw-sug" onMouseDown={() => onPick(name)}
          style={{ minHeight: 44, display: 'flex', alignItems: 'center', padding: '0 14px', cursor: 'pointer', fontSize: 15, fontWeight: 600,
            color: i === suggActive ? 'var(--color-ink)' : 'var(--color-ink-2)', background: i === suggActive ? 'rgb(255 255 255 / .06)' : 'transparent',
            borderLeft: `2px solid ${i === suggActive ? `oklch(70% .14 ${ATW_HUE})` : 'transparent'}`,
            borderTop: i > 0 ? '1px solid var(--color-rule)' : 'none' }}>
          {name}
        </div>
      ))}
    </div>
  )
  const inputStyle = (enabled = true): React.CSSProperties => ({
    width: '100%', boxSizing: 'border-box', height: 48, borderRadius: 12, padding: '0 16px',
    background: 'var(--color-paper-3)', border: '1px solid rgb(255 255 255 / .12)',
    color: enabled ? 'var(--color-ink)' : 'var(--color-muted)', fontSize: 16, outline: 'none', fontFamily: 'inherit',
    cursor: enabled ? 'text' : 'default', opacity: enabled ? 1 : 0.6,
  })
  const promptLine: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: 'var(--color-ink-2)', marginBottom: 8 }
  const chip = (key: string, code: string, text: string, tone: 'ok' | 'bad') => (
    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 32, padding: '0 10px', borderRadius: 999, fontSize: 12, fontWeight: 600,
      background: 'var(--color-paper-2)', color: 'var(--color-ink-2)', border: `1px solid ${tone === 'ok' ? 'oklch(76% .13 150 / .35)' : 'oklch(72% .15 27 / .35)'}` }}>
      {flagImg(code, 14)}<span>{text}</span>
    </div>
  )
  const confirmBox = (code: string, label: string, question: string, onCancel: () => void, onConfirm: () => void) => (
    <div style={{ background: 'var(--color-paper-2)', border: '1px solid oklch(88% .195 115 / .35)', borderRadius: 16, padding: 14, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 160px', minWidth: 0 }}>
        {flagImg(code, 24)}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-ink)' }}>{label}</div>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-muted)' }}>{question}</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={onCancel} style={atwSecondary}>Cancel</button>
        <button onClick={onConfirm} style={atwPrimary()} data-testid="atw-confirm">Confirm</button>
      </div>
    </div>
  )
  const mapGeos = (render: (geo: any) => React.ReactNode) => (
    <Geographies geography={GEO_URL}>
      {({ geographies }: { geographies: any[] }) => geographies.filter((geo: any) => !SKIP_GEOS.has(Number(geo.id))).map(render)}
    </Geographies>
  )

  // ── MINEFIELD END ─────────────────────────────────────────────────
  if ((phase === 'won' || phase === 'failed') && challengeType === 'minefield') {
    const won       = phase === 'won'
    const found     = Object.keys(minePicked).length
    const total     = mineTargets.size
    const remaining = [...mineTargets].filter(c => !minePicked[c] && !mineWrong.includes(c))
    const lostLives = won ? mineLivesLost : 3
    const strip     = '🟩'.repeat(found) + '🟥'.repeat(mineWrong.length) + '⬛'.repeat(Math.max(0, total - found))
    const where     = `${CONTINENT_NAMES[mineContinent]} ${mineCategory ? mineSummaryText(mineCategory) : ''}`.trim()
    const bestFor = (c: string) => {
      const cat = mineCategory
      const ps  = (playersByNat[c] ?? []).filter(p => cat ? mineCategoryMatches(p, cat) : false)
      if (!ps.length) return null
      const best = ps.reduce((a, b) => {
        if (cat?.kind === 'scoredFor') return (b.teamGoals[cat.team] ?? 0) > (a.teamGoals[cat.team] ?? 0) ? b : a
        if (cat?.kind === 'statThreshold') return statVal(b, cat.stat) > statVal(a, cat.stat) ? b : a
        return a
      })
      const v = cat?.kind === 'statThreshold' ? statVal(best, cat.stat) : cat?.kind === 'scoredFor' ? (best.teamGoals[cat.team] ?? 0) : null
      return `${best.name}${v !== null ? ` (${v})` : ''}`
    }
    const wrongBest = (c: string) => {
      const ps = playersByNat[c] ?? []
      if (mineCategory?.kind !== 'statThreshold' || !ps.length) return 'No match'
      const best = ps.reduce((a, b) => statVal(b, mineCategory.stat) > statVal(a, mineCategory.stat) ? b : a)
      return `Best: ${best.name} (${statVal(best, mineCategory.stat)})`
    }
    return (
      <div style={atwPage}>
        <NavBar />
        <AtwResult
          eyebrow={`Minefield · ${playTag}`}
          score={`${found}/${total}`}
          full={won}
          sub={won
            ? <>Found every country in {where}. {lostLives === 0 ? 'No mistakes.' : `${lostLives} mistake${lostLives !== 1 ? 's' : ''}.`}</>
            : <>Three wrong picks. You found {found} of {total} countries in {where}.</>}
          shareTitle={`Around the World · Minefield${isDaily ? ' · Daily' : ''}`}
          strip={strip}
          stripLabel={`${found}/${total}`}
          card={
            <AtwCard title="Your picks">
              {Object.entries(minePicked).map(([code, { player, val, count }]) => (
                <AtwRow key={`ok-${code}`} tone="ok" flag={flagRow(code)} name={cname(code)}
                  detail={`${player}${count > 1 ? ` +${count - 1} more` : ''}`} value={val !== null ? val : undefined} />
              ))}
              {mineWrong.map(code => (
                <AtwRow key={`bad-${code}`} tone="bad" flag={flagRow(code)} name={cname(code)} detail={wrongBest(code)} />
              ))}
              {remaining.map(code => (
                <AtwRow key={`miss-${code}`} tone="muted" flag={flagRow(code)} name={cname(code)} detail={bestFor(code) ?? undefined} />
              ))}
            </AtwCard>
          }
          onPlayAgain={isDaily ? undefined : startMinefield}
          onChangeMode={toLobby}
          changeLabel={isDaily ? 'More modes' : 'Change mode'}
          daily={isDaily ? (
            <AtwDailyBoard name={mineDailyPlayerName} setName={setMineDailyPlayerName} submitted={mineDailyScoreSubmitted}
              onSubmit={() => submitMinefieldDailyScore(won, lostLives)} rows={mineLbRows} />
          ) : undefined}
        />
      </div>
    )
  }

  // ── CHAIN / CONTINENT END ─────────────────────────────────────────
  if (phase === 'won' || phase === 'failed') {
    const won        = phase === 'won'
    const isChain    = challengeType === 'chain'
    const total      = isChain ? runningTotal : cntRunning
    const pctFinal   = isChain ? pct : cntPct
    const off        = Math.abs(pctFinal - 100)
    const reason     = isChain ? failReason : cntFail
    const cntEntries = Object.entries(cntFilled).map(([code, e]) => ({ code, ...e }))
    let strip = ''
    let score = ''
    let stripLabel = ''
    let rows: React.ReactNode = null
    if (isChain && route) {
      const n = route.countries.length
      strip = route.countries.map((_, i) => i < completed.length ? '🟩' : (i === completed.length && !won) ? '🟥' : '⬛').join('')
      score = `${completed.length}/${n}`
      stripLabel = `${completed.length}/${n}`
      rows = route.countries.map((code, i) => {
        const done = completed[i]
        if (done) return <AtwRow key={code + i} tone="ok" flag={flagRow(code)} name={cname(code)} detail={done.player} value={done.val} />
        if (i === completed.length && !won) return <AtwRow key={code + i} tone="bad" flag={flagRow(code)} name={cname(code)} detail="Missed here" />
        return <AtwRow key={code + i} tone="muted" flag={flagRow(code)} name={cname(code)} detail="Not reached" />
      })
    } else {
      strip = Array.from({ length: cntNeeded }, (_, i) => i < cntEntries.length ? '🟩' : (i === cntEntries.length && !won) ? '🟥' : '⬛').join('')
      score = `${cntRunning}/${target}`
      stripLabel = `${cntEntries.length}/${cntNeeded} · ${cntRunning}/${target}`
      rows = cntEntries.map(c => <AtwRow key={c.code} tone="ok" flag={flagRow(c.code)} name={cname(c.code)} detail={c.player} value={c.val} />)
    }
    const modeName = isChain ? 'Complete the Chain' : 'Continent Challenge'
    return (
      <div style={atwPage}>
        <NavBar />
        <AtwResult
          eyebrow={`${modeName} · ${playTag}`}
          score={score}
          full={won}
          sub={won
            ? <>{total} {statLow} against a target of {target}. {off === 0 ? 'Bang on.' : `${off}% off.`}</>
            : <>{reason || 'Out.'}</>}
          shareTitle={`Around the World · ${modeName}${isDaily ? ' · Daily' : ''}`}
          strip={strip}
          stripLabel={stripLabel}
          card={rows && (Array.isArray(rows) ? rows.length > 0 : true) ? <AtwCard title={isChain ? 'Your route' : 'Your picks'}>{rows}</AtwCard> : undefined}
          onPlayAgain={isDaily ? undefined : (isChain ? startGame : startContinent)}
          onChangeMode={toLobby}
          changeLabel={isDaily ? 'More modes' : 'Change mode'}
          daily={isDaily ? (
            <AtwDailyBoard
              name={isChain ? playerName : cntDailyPlayerName}
              setName={isChain ? setPlayerName : setCntDailyPlayerName}
              submitted={isChain ? scoreSubmitted : cntDailyScoreSubmitted}
              onSubmit={isChain
                ? () => submitDailyScore(won, total, target, pctFinal, mode)
                : () => submitContinentDailyScore(won, total, target, pctFinal)}
              rows={isChain ? chainLbRows : cntLbRows}
            />
          ) : undefined}
        />
      </div>
    )
  }

  // ── MINEFIELD PLAYING ─────────────────────────────────────────────
  if (phase === 'playing' && challengeType === 'minefield') {
    const foundCount   = Object.keys(minePicked).length
    const totalTargets = mineTargets.size
    const showMineName = mode === 'easy'

    return (
      <div style={atwPage}>
        <NavBar />
        <AtwPlayLayout
          hud={
            <AtwHud
              onModes={toLobby}
              onRestart={isDaily ? undefined : startMinefield}
              objective={<>Find all {totalTargets} {CONTINENT_NAMES[mineContinent]} countries {mineCategory ? mineSummaryText(mineCategory) : ''}</>}
              cells={[
                { label: 'Found', value: `${foundCount}/${totalTargets}` },
                { label: 'Category', value: mineCategory ? mineCategoryBannerLabel(mineCategory) : '' },
                { label: 'Lives', value: <AtwLives left={3 - mineLivesLost} /> },
              ]}
            />
          }
          map={
            <AtwMap onZoomIn={zoomIn} onZoomOut={zoomOut}>
              {vb => mounted && (
                <ComposableMap width={vb.width} height={vb.height} projectionConfig={{ scale: proj.scale * zoom, center: proj.center }}>
                  {mapGeos((geo: any) => (
                    <Geography key={geo.rsmKey} geography={geo}
                      fill={mineGeoFill(geo.id)} stroke={mineGeoStroke(geo.id)} strokeWidth={mineGeoStrokeW(geo.id)}
                      onClick={() => handleMineClick(geo.id)}
                      style={{
                        default: { outline: 'none', cursor: mineGeoCursor(geo.id) },
                        hover:   { outline: 'none', cursor: mineGeoCursor(geo.id), opacity: 0.85 },
                        pressed: { outline: 'none' },
                      }} />
                  ))}
                </ComposableMap>
              )}
            </AtwMap>
          }
          side={
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {minePending
                ? confirmBox(minePending, showMineName ? cname(minePending) : 'This country', 'Lock in this pick?', () => setMinePending(null), confirmMinePick)
                : <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-muted)' }}>Tap a country on the map, then confirm your pick.</div>}
              {(foundCount > 0 || mineWrong.length > 0) && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {Object.entries(minePicked).map(([code, { player, val }]) =>
                    chip(`ok-${code}`, code, `${cname(code)} · ${player}${val !== null ? ` (${val})` : ''}`, 'ok'))}
                  {mineWrong.map(code => chip(`bad-${code}`, code, cname(code), 'bad'))}
                </div>
              )}
            </div>
          }
        />
      </div>
    )
  }

  // ── CONTINENT PLAYING ──────────────────────────────────────────────
  if (phase === 'playing' && challengeType === 'continent') {
    const filledCount = Object.keys(cntFilled).length
    const cntEntries  = Object.entries(cntFilled).map(([code, e]) => ({ code, ...e }))
    const showCntName = mode === 'easy'
    const cntLabel    = cntSelected
      ? (showCntName ? cname(cntSelected) : 'the highlighted country')
      : null

    return (
      <div style={atwPage}>
        <NavBar />
        <AtwPlayLayout
          hud={
            <AtwHud
              onModes={toLobby}
              onRestart={isDaily ? undefined : startContinent}
              objective={<>Pick players from {cntNeeded} {CONTINENT_NAMES[cntContinent]} countries with a combined {target} {statLow}</>}
              cells={[
                { label: 'Used', value: `${filledCount}/${cntNeeded}` },
                mode !== 'hard'
                  ? { label: 'Score', value: `${cntRunning}/${target}` }
                  : { label: 'Target', value: String(target) },
                { label: 'Stat', value: STAT_LABELS[stat] },
              ]}
            />
          }
          map={
            <AtwMap onZoomIn={zoomIn} onZoomOut={zoomOut}>
              {vb => mounted && (
                <ComposableMap width={vb.width} height={vb.height} projectionConfig={{ scale: proj.scale * zoom, center: proj.center }}>
                  {mapGeos((geo: any) => (
                    <Geography key={geo.rsmKey} geography={geo}
                      fill={cntGeoFill(geo.id)} stroke={cntGeoStroke(geo.id)} strokeWidth={cntGeoStrokeW(geo.id)}
                      onClick={() => handleCntClick(geo.id)}
                      style={{
                        default: { outline: 'none', cursor: cntGeoCursor(geo.id) },
                        hover:   { outline: 'none', cursor: cntGeoCursor(geo.id), opacity: 0.85 },
                        pressed: { outline: 'none' },
                      }} />
                  ))}
                </ComposableMap>
              )}
            </AtwMap>
          }
          side={
            <div>
              <div style={promptLine}>
                {cntLabel ? <>Name a PL player from <span style={{ color: 'var(--color-ink)', fontWeight: 800 }}>{cntLabel}</span></> : <span style={{ color: 'var(--color-muted)', fontWeight: 500 }}>Tap a country on the map to pick it</span>}
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  ref={inputRef}
                  value={input}
                  onChange={e => handleInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                  placeholder={cntLabel ? 'Type a player name…' : 'Pick a country first…'}
                  disabled={!cntSelected}
                  style={inputStyle(!!cntSelected)}
                />
                {cntSelected && sugBox(suggestions, submitContinent)}
              </div>
              {cntEntries.length > 0 && (
                <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                  {cntEntries.map(c => chip(c.code, c.code, `${cname(c.code)} · ${c.player}${mode !== 'hard' ? ` ${c.val}` : ''}`, 'ok'))}
                </div>
              )}
            </div>
          }
        />
      </div>
    )
  }

  // ── RANKING PLAYING ───────────────────────────────────────────────
  if (challengeType === 'ranking' && phase === 'playing' && rankPhase !== 'done') {
    const mapCountries = rankAllCountries

    return (
      <div style={atwPage}>
        <NavBar />
        <AtwPlayLayout
          hud={
            <AtwHud
              onModes={toLobby}
              onRestart={isDaily ? undefined : startRanking}
              objective={<>Tap {rankTargets.length} countries from highest to lowest {rankStatLabel}</>}
              cells={[
                { label: 'Picked', value: `${rankPicks.length}/${rankTargets.length}` },
                { label: 'Stat', value: rankStatLabel },
                { label: 'Continent', value: CONTINENT_NAMES[rankContinent] ?? rankContinent },
              ]}
            />
          }
          map={
            <AtwMap onZoomIn={zoomIn} onZoomOut={zoomOut}>
              {vb => mounted && (
                <ComposableMap width={vb.width} height={vb.height} projectionConfig={{ scale: proj.scale * zoom, center: proj.center }}>
                  {mapGeos((geo: any) => {
                    const geoN = String(geo.id)
                    let fifa: string | null = null
                    if (geoN === '826') fifa = ['ENG', 'SCO', 'WAL', 'NIR'].find(c => mapCountries.includes(c)) ?? null
                    else fifa = ISO_TO_FIFA[geoN] ?? null
                    const inContinent = fifa ? mapCountries.includes(fifa) : false
                    const isPicked = fifa ? rankPicks.includes(fifa) : false
                    const isPending = fifa === rankPending
                    const clickable = inContinent && !isPicked && !isPending && rankPicks.length < rankTargets.length
                    const fill = !inContinent ? '#1a2d45' : isPicked ? OK_FILL : isPending ? SEL_FILL : 'rgba(59,130,246,0.22)'
                    const stroke = !inContinent ? '#2e4a6a' : isPicked ? OK_STROKE : isPending ? SEL_STROKE : '#5b8fd4'
                    return (
                      <Geography key={geo.rsmKey} geography={geo}
                        onClick={() => { if (fifa && clickable) pickRankCountry(fifa) }}
                        style={{ default: { fill, stroke, strokeWidth: inContinent ? 1.1 : 0.5, outline: 'none' }, hover: { fill: clickable ? SEL_FILL : fill, outline: 'none', cursor: clickable ? 'pointer' : 'default' }, pressed: { outline: 'none' } }} />
                    )
                  })}
                  {rankPicks.map((code, i) => {
                    const c = CENTROIDS[code]; if (!c) return null
                    return (
                      <Marker key={code} coordinates={c}>
                        <circle r={10} fill={OK_STROKE} opacity={0.95} />
                        <text textAnchor="middle" dy="0.35em" fontSize={9} fontWeight={800} fill="#0a0f1e">#{i + 1}</text>
                      </Marker>
                    )
                  })}
                </ComposableMap>
              )}
            </AtwMap>
          }
          side={
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rankPending
                ? confirmBox(rankPending, cname(rankPending), `Pick as #${rankPicks.length + 1}?`, () => setRankPending(null), () => confirmRankPick(rankPending))
                : <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-muted)' }}>Tap the country you think ranks #{rankPicks.length + 1}.</div>}
              {rankPicks.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {rankPicks.map((code, i) => (
                    <div key={code} style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 32, padding: '0 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: 'var(--color-paper-2)', color: 'var(--color-ink-2)', border: '1px solid var(--color-rule)' }}>
                      <span style={{ fontWeight: 800, color: 'var(--color-ink)' }}>#{i + 1}</span>
                      {flagImg(code, 14)}
                      {rankMode === 'easy' && <span>{cname(code)}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          }
        />
      </div>
    )
  }

  // ── RANKING DONE ──────────────────────────────────────────────────
  if (challengeType === 'ranking' && rankPhase === 'done') {
    const n = rankTargets.length
    const maxScore = n * 10
    const scores: number[] = rankPicks.map((code, i) => {
      const tIdx = rankTargets.findIndex(t => t.code === code)
      if (tIdx === -1) return 0
      if (tIdx === i) return 10
      return 5
    })
    const totalScore = scores.reduce((a, b) => a + b, 0)
    const strip = rankTargets.map((_, i) => scores[i] === 10 ? '🟩' : scores[i] === 5 ? '🟨' : '🟥').join('')

    return (
      <div style={atwPage}>
        <NavBar />
        <AtwResult
          eyebrow={`Kings of the Continent · ${playTag}`}
          score={`${totalScore}/${maxScore}`}
          full={totalScore === maxScore}
          sub={<>{rankStatLabel} · {CONTINENT_NAMES[rankContinent]}. 10 points for the right spot, 5 for a right country in the wrong spot.</>}
          shareTitle={`Around the World · Kings of the Continent${isDaily ? ' · Daily' : ''}`}
          strip={strip}
          stripLabel={`${totalScore}/${maxScore}`}
          card={
            <AtwCard title="Your order vs the answer">
              {rankTargets.map((t, i) => {
                const userCode = rankPicks[i] ?? null
                const pts = scores[i] ?? 0
                return (
                  <AtwRow key={i} tone={pts === 10 ? 'ok' : pts === 5 ? 'near' : 'bad'}
                    flag={userCode ? flagRow(userCode) : undefined}
                    name={`#${i + 1} ${userCode ? cname(userCode) : '—'}`}
                    detail={pts === 10 ? `Right spot · ${t.total.toLocaleString()}` : `Answer: ${cname(t.code)} (${t.total.toLocaleString()})`}
                    value={`+${pts}`} />
                )
              })}
            </AtwCard>
          }
          onPlayAgain={isDaily ? undefined : startRanking}
          onChangeMode={toLobby}
          changeLabel={isDaily ? 'More modes' : 'Change mode'}
          daily={isDaily ? (
            <AtwDailyBoard name={rankDailyName} setName={setRankDailyName} submitted={rankDailySubmitted}
              onSubmit={() => submitRankingDailyScore(totalScore, maxScore)}
              rows={[...rankDailyLb].sort((a, b) => b.score - a.score).map(e => ({ name: e.player_name, value: `${e.score}/${e.max_score}` }))} />
          ) : undefined}
        />
      </div>
    )
  }

  // ── HIGHER OR LOWER ───────────────────────────────────────────────
  if (challengeType === 'higherLower') {
    const current = hlSequence[hlCurrentIdx]
    const next = hlSequence[hlCurrentIdx + 1]
    const isDone = hlPhase === 'done'

    if (isDone) {
      const lost  = hlLastCorrect === false
      const strip = '🟩'.repeat(Math.min(hlStreak, 20)) + (hlStreak > 20 ? '+' : '') + (lost ? '🟥' : '')
      return (
        <div style={atwPage}>
          <NavBar />
          <AtwResult
            eyebrow={`Higher or Lower · ${playTag}`}
            score={`Streak ${hlStreak}`}
            full={!lost}
            sub={lost && current && next
              ? <>{cname(next.code)} has {next.total.toLocaleString()} {hlStatLabel}. {cname(current.code)} has {current.total.toLocaleString()}.</>
              : <>You got through every country in {CONTINENT_NAMES[hlContinent]}.</>}
            shareTitle={`Around the World · Higher or Lower${isDaily ? ' · Daily' : ''}`}
            strip={strip}
            stripLabel={`Streak ${hlStreak}`}
            card={current && next && lost ? (
              <AtwCard title={`Last pair · ${hlStatLabel}`}>
                <AtwRow flag={flagRow(current.code)} name={cname(current.code)} value={current.total.toLocaleString()} />
                <AtwRow tone="bad" flag={flagRow(next.code)} name={cname(next.code)} value={next.total.toLocaleString()} />
              </AtwCard>
            ) : undefined}
            onPlayAgain={isDaily ? undefined : startHigherLower}
            onChangeMode={toLobby}
            changeLabel={isDaily ? 'More modes' : 'Change mode'}
            daily={isDaily ? (
              <AtwDailyBoard name={hlDailyName} setName={setHlDailyName} submitted={hlDailySubmitted}
                onSubmit={() => submitHlDailyScore(hlStreak)}
                rows={[...hlDailyLb].sort((a, b) => b.streak - a.streak).map(e => ({ name: e.player_name, value: `Streak ${e.streak}` }))} />
            ) : undefined}
          />
        </div>
      )
    }

    // Playing state
    const showNames = hlMode === 'easy'
    const tapHL = (dir: 'higher' | 'lower') => {
      if (!current || !next || hlFlash) return
      const ok = (dir === 'higher') === (next.total >= current.total)
      setHlFlash({ dir, ok })
      setTimeout(() => { setHlFlash(null); guessHL(dir) }, 600)
    }
    const hlCard = (code: string, value: React.ReactNode, known: boolean) => (
      <div style={{ flex: 1, minWidth: 0, background: 'var(--color-paper-2)', border: '1px solid var(--color-rule)', borderRadius: 16, padding: 14, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        {flagImg(code, 32)}
        <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-ink)', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{showNames ? cname(code) : '???'}</div>
        <div style={{ fontSize: 32, lineHeight: 1, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: known ? 'var(--color-ink)' : 'var(--color-muted)' }}>{value}</div>
        <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-muted)' }}>{hlStatLabel}</div>
      </div>
    )
    const hlBtn = (dir: 'higher' | 'lower') => {
      const f = hlFlash?.dir === dir ? (hlFlash.ok ? 'var(--color-success)' : 'var(--color-error)') : null
      return (
        <button onClick={() => tapHL(dir)} data-testid={`atw-hl-${dir}`}
          style={{ ...atwSecondary, flex: 1, height: 52, fontSize: 16, fontWeight: 800, border: `${f ? 2 : 1}px solid ${f ?? 'var(--color-rule)'}` }}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" style={{ transform: dir === 'lower' ? 'rotate(180deg)' : undefined }}>
            <path d="M7 2.5v9M3 6.5l4-4 4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {dir === 'higher' ? 'Higher' : 'Lower'}
        </button>
      )
    }
    return (
      <div style={atwPage}>
        <NavBar />
        <AtwPlayLayout
          sideFirst
          hud={
            <AtwHud
              onModes={toLobby}
              onRestart={isDaily ? undefined : startHigherLower}
              objective={<>Is the next country higher or lower for {hlStatLabel}?</>}
              cells={[
                { label: 'Streak', value: String(hlStreak) },
                { label: 'Stat', value: hlStatLabel },
                { label: 'Continent', value: CONTINENT_NAMES[hlContinent] ?? hlContinent },
              ]}
            />
          }
          side={current && next ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 10 }}>
                {hlCard(current.code, current.total.toLocaleString(), true)}
                {hlCard(next.code, hlFlash ? next.total.toLocaleString() : '?', !!hlFlash)}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                {hlBtn('higher')}
                {hlBtn('lower')}
              </div>
            </div>
          ) : null}
          map={
            <AtwMap onZoomIn={zoomIn} onZoomOut={zoomOut}>
              {vb => mounted && (
                <ComposableMap width={vb.width} height={vb.height} projectionConfig={{ scale: proj.scale * zoom, center: proj.center }}>
                  {mapGeos((geo: any) => {
                    const geoN2 = String(geo.id)
                    let fifa: string | null = null
                    if (geoN2 === '826') fifa = ['ENG', 'SCO', 'WAL', 'NIR'].find(c => hlContinent && (CONTINENT_POOL[hlContinent] ?? []).includes(c)) ?? null
                    else fifa = ISO_TO_FIFA[geoN2] ?? null
                    const inContinent = fifa ? (hlContinent ? (CONTINENT_POOL[hlContinent] ?? []).includes(fifa) : false) : false
                    const isCurrent = fifa === current?.code
                    const isNext = fifa === next?.code
                    const fill = !inContinent ? '#1a2d45' : isCurrent ? 'rgb(255 255 255 / .28)' : isNext ? SEL_FILL : 'rgba(59,130,246,0.10)'
                    const stroke = !inContinent ? '#2e4a6a' : isCurrent ? 'var(--color-ink)' : isNext ? SEL_STROKE : '#3d5f82'
                    return (
                      <Geography key={geo.rsmKey} geography={geo}
                        style={{ default: { fill, stroke, strokeWidth: isCurrent || isNext ? 1.6 : 0.5, outline: 'none' }, hover: { fill, outline: 'none' }, pressed: { outline: 'none' } }} />
                    )
                  })}
                </ComposableMap>
              )}
            </AtwMap>
          }
        />
      </div>
    )
  }

  // ── CHAIN PLAYING ──────────────────────────────────────────────────
  const showCountryName = mode === 'easy' || revealed
  const countryLabel = currentCode
    ? (showCountryName ? cname(currentCode) : '???')
    : ''

  return (
    <div style={atwPage}>
      <NavBar />
      <AtwPlayLayout
        hud={
          <AtwHud
            onModes={toLobby}
            onRestart={isDaily ? undefined : startGame}
            objective={<>Name a player from each country on the route. Get as close to {target} {statLow} as you can.</>}
            cells={[
              { label: 'Step', value: `${step + 1}/${route!.countries.length}` },
              { label: 'Target', value: String(target) },
              mode !== 'hard'
                ? { label: 'Score', value: String(runningTotal) }
                : { label: 'Stat', value: STAT_LABELS[stat] },
            ]}
          />
        }
        map={
          <AtwMap onZoomIn={zoomIn} onZoomOut={zoomOut}>
            {vb => mounted && (
              <ComposableMap width={vb.width} height={vb.height} projectionConfig={{ scale: proj.scale * zoom, center: proj.center }}>
                {mapGeos((geo: any) => (
                  <Geography key={geo.rsmKey} geography={geo}
                    fill={geoFill(geo.id)} stroke={geoStroke(geo.id)} strokeWidth={geoStrokeW(geo.id)}
                    style={{ default: { outline: 'none' }, hover: { outline: 'none' }, pressed: { outline: 'none' } }} />
                ))}
              </ComposableMap>
            )}
          </AtwMap>
        }
        side={
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={promptLine}>
                Name a PL player from <span style={{ color: 'var(--color-ink)', fontWeight: 800 }}>{mode === 'easy' || revealed ? countryLabel : 'the highlighted country'}</span>
              </div>
              {mode !== 'easy' && !revealed && (
                <button onClick={() => setRevealed(true)} style={{ ...atwSecondary, minHeight: 36, fontSize: 13, flexShrink: 0, marginBottom: 8 }}>Reveal countries</button>
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <input
                ref={inputRef}
                value={input}
                onChange={e => handleInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => setTimeout(() => setSuggestions([]), 150)}
                placeholder="Type a player name…"
                style={inputStyle()}
              />
              {sugBox(suggestions, submit)}
            </div>
            {completed.length > 0 && (
              <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                {completed.map((c, i) => chip(`${c.code}-${i}`, c.code, `${cname(c.code)} · ${c.player}${mode !== 'hard' ? ` ${c.val}` : ''}`, 'ok'))}
              </div>
            )}
          </div>
        }
      />
    </div>
  )
}
