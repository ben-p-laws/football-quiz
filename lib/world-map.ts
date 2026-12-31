// Shared world-map helpers: Around the World and Goal Map
import { FIFA_TO_ISO } from '@/data/atw-routes'

export const WORLD_GEO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json'

export const CENTROIDS: Record<string, [number, number]> = {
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

export function computeProjection(countries: string[], centroid: (c: string) => [number, number] | undefined = c => CENTROIDS[c]): { center: [number, number]; scale: number } {
  const pts = countries.map(centroid).filter(Boolean) as [number, number][]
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
export const ISO_TO_FIFA = buildIsoToFifa()

// UK nations share ISO 826 on the map — handle them as a group
export const UK_NATIONS = new Set(['ENG', 'SCO', 'WAL', 'NIR'])

// Normalise variant FIFA codes used in player DB → our internal codes
const NAT_NORM: Record<string, string> = { RSA: 'ZAF', TOG: 'TGO' }
export function normNat(nat: string) { return NAT_NORM[nat] ?? nat }

/** FIFA code from a player_seasons nationality like "eng ENG". */
export function fmtNat(raw: string): string {
  const parts = raw.trim().split(/\s+/)
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^[A-Z]{2,4}$/.test(parts[i])) return parts[i]
  }
  return raw
}
