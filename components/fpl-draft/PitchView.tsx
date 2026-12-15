'use client'
import React, { useId } from 'react'
import { KITS, GK_KIT, FALLBACK_KIT, type Kit } from './kits'
import type { FplPlayer } from './PlayerCard'
import d from './FplDraft.module.css'

export type PitchSlot = {
  position: FplPlayer['position']
  player: FplPlayer | null
  revealed?: boolean
  star?: boolean
}

type Pos = FplPlayer['position']

const FORMATIONS = [
  [1, 3, 4, 3], [1, 3, 5, 2], [1, 4, 4, 2], [1, 4, 5, 1], [1, 4, 3, 3], [1, 5, 4, 1], [1, 5, 3, 2],
] as const

/** Slots to draw per position: the most any still-reachable formation allows. */
function maxSlotsPerPos(slots: PitchSlot[]): Record<Pos, number> {
  const filled: Record<Pos, number> = { GKP: 0, DEF: 0, MID: 0, FWD: 0 }
  for (const s of slots) if (s.player) filled[s.position]++
  const viable = FORMATIONS.filter(([g, d, m, f]) =>
    filled.GKP <= g && filled.DEF <= d && filled.MID <= m && filled.FWD <= f)
  if (viable.length === 0) return { GKP: Math.max(filled.GKP, 1), DEF: Math.max(filled.DEF, 3), MID: Math.max(filled.MID, 4), FWD: Math.max(filled.FWD, 2) }
  return {
    GKP: Math.max(...viable.map(f => f[0])),
    DEF: Math.max(...viable.map(f => f[1])),
    MID: Math.max(...viable.map(f => f[2])),
    FWD: Math.max(...viable.map(f => f[3])),
  }
}

/** Name for the pitch: surname, keeping particles ("De Bruyne", "van Dijk"). Hyphens give a clean wrap point. */
const PARTICLES = new Set(['de', 'da', 'di', 'do', 'dos', 'van', 'von', 'der', 'den', 'le', 'la', 'el', 'al', 'mac', 'st.'])
export function pitchName(n: string) {
  const parts = n.split(' ')
  if (parts.length < 2) return n
  const last = parts[parts.length - 1]
  const prev = parts[parts.length - 2]
  return PARTICLES.has(prev.toLowerCase()) ? `${prev} ${last}` : last
}

/** Points band: the colour of the chip says how good the pick was before you read the number. */
export function tier(pts: number) {
  return pts === 0 ? 'zero' : pts < 50 ? 'low' : pts < 100 ? 'good' : pts < 150 ? 'great' : 'haul'
}

const SLEEVE_L = 'M10.4 2.6 5 4.6 1.2 11.4l4.7 2.5 2.6-3.6Z'
const SLEEVE_R = 'M21.6 2.6 27 4.6l3.8 6.8-4.7 2.5-2.6-3.6Z'
const BODY = 'M10.4 2.6c1 2.5 3.1 3.7 5.6 3.7s4.6-1.2 5.6-3.7l2 .8v24.1c-2.6.6-5 .9-7.6.9s-5-.3-7.6-.9V3.4Z'
const SHAPE = SLEEVE_L + SLEEVE_R + BODY

function Shirt({ kit }: { kit: Kit }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={d.shirt} width="30" height="28" viewBox="0 0 32 29.5" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'l'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".32" />
          <stop offset=".45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".3" />
        </linearGradient>
        <clipPath id={id + 'c'}><path d={BODY} /></clipPath>
      </defs>
      <path d={SLEEVE_L + SLEEVE_R} fill={kit.sleeves ?? kit.body} />
      <path d={BODY} fill={kit.body} />
      {kit.stripe && (
        <g clipPath={`url(#${id}c)`} fill={kit.stripe}>
          {[9.3, 14.5, 19.7].map(x => <rect key={x} x={x} y="0" width="2.9" height="30" />)}
        </g>
      )}
      <path d="M5 4.6 1.2 11.4l4.7 2.5M27 4.6l3.8 6.8-4.7 2.5" fill="none" stroke={kit.trim} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M10.4 2.6c1 2.5 3.1 3.7 5.6 3.7s4.6-1.2 5.6-3.7" fill="none" stroke={kit.trim} strokeWidth="1.5" strokeLinecap="round" />
      <path d={SHAPE} fill={`url(#${id}l)`} />
      <path d={SHAPE} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth=".6" strokeLinejoin="round" />
    </svg>
  )
}

/* The pitch in gentle broadcast perspective: x narrows toward the far end. */
const sc = (y: number) => 0.9 + 0.1 * Math.min(y, 100) / 100
const px = (x: number, y: number) => `${(65 + (x - 65) * sc(y)).toFixed(2)},${y.toFixed(2)}`
const poly = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => px(x, y)).join('L')
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) =>
  poly(Array.from({ length: 25 }, (_, i) => { const a = a0 + (a1 - a0) * i / 24; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as [number, number] }))
// Stripes widen toward the camera
const STRIPES = (() => { const out: [number, number][] = []; let y = 0, h = 8; while (y < 100) { out.push([y, h]); y += h; h *= 1.045 } return out })()
const LINES = [
  poly([[6, 4], [124, 4], [124, 104], [6, 104], [6, 4]]),
  arc(65, 4, 16, 12, 0, Math.PI),
  poly([[31, 104], [31, 76], [99, 76], [99, 104]]),
  poly([[50, 104], [50, 92], [80, 92], [80, 104]]),
  arc(65, 76, 11, 6.5, Math.PI, 2 * Math.PI),
].join('')

/** Your XI on a pitch: the picture on this screen, as the hole is on the golf cards. */
export default function PitchView({ slots, newId, showPoints = false, title = 'Your XI', pill }: {
  slots: PitchSlot[]
  newId?: string
  showPoints?: boolean
  title?: string
  pill?: string
}) {
  const max = maxSlotsPerPos(slots)
  const byPos: Record<Pos, PitchSlot[]> = { GKP: [], DEF: [], MID: [], FWD: [] }
  for (const s of slots) if (s.player) byPos[s.position].push(s)
  const names = slots.filter(s => s.player).map(s => s.player!.name)

  return (
    <div className={d.card + ' ' + d.pitchCard} role="img" aria-label={names.length ? `Your XI: ${names.join(', ')}` : 'Your XI: no players yet'}>
      <svg className={d.grass} viewBox="0 0 130 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="fplFlood" cx="50%" cy="-15%" r="85%">
            <stop offset="0" stopColor="#eaffd8" stopOpacity=".34" />
            <stop offset=".55" stopColor="#eaffd8" stopOpacity=".06" />
            <stop offset="1" stopColor="#eaffd8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="fplVig" cx="50%" cy="45%" r="78%">
            <stop offset=".55" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".5" />
          </radialGradient>
        </defs>
        <rect width="130" height="100" fill="#215f2a" />
        {STRIPES.map(([y, h], i) => i % 2 ? <rect key={i} x="0" y={y} width="130" height={h} fill="#28702f" /> : null)}
        <path d={LINES} fill="none" stroke="rgba(255,255,255,.62)" strokeWidth=".6" strokeLinejoin="round" />
        <circle cx="65" cy="85" r=".9" fill="rgba(255,255,255,.7)" />
        <rect width="130" height="100" fill="url(#fplFlood)" />
        <rect width="130" height="100" fill="url(#fplVig)" />
      </svg>
      <div className={d.cardHead}>
        <span className={d.cardT}>{title}</span>
        {pill && <span className={d.pill}>{pill}</span>}
      </div>
      <div className={d.players}>
        {(['FWD', 'MID', 'DEF', 'GKP'] as Pos[]).map(pos => (
          <div key={pos} className={d.line} data-pos={pos}>
            {Array.from({ length: max[pos] }, (_, i) => {
              const s = byPos[pos][i]
              if (!s?.player) return <div key={i} className={d.man}><span className={d.open} /></div>
              const p = s.player
              const nm = pitchName(p.name)
              // Fit the longest word to the slot: rows of five are ~65px a man on a phone
              const longest = Math.max(...nm.split(/[\s-]/).map(w => w.length))
              const dense = max[pos] >= 5
              const fs = longest <= (dense ? 7 : 9) ? 11.5 : longest <= (dense ? 9 : 11) ? 10.5 : longest <= (dense ? 11 : 13) ? 9.5 : 8.5
              return (
                <div key={p.id} className={d.man} data-new={p.id === newId || undefined}
                  data-dim={(showPoints && !s.revealed) || undefined} data-lit={(showPoints && s.revealed) || undefined} data-star={s.star || undefined}>
                  <span className={d.kit}>
                    <Shirt kit={pos === 'GKP' ? GK_KIT : KITS[p.team] ?? FALLBACK_KIT} />
                    {showPoints && s.revealed && (
                      <span className={d.pts} data-tier={tier(p.fpl_points)} aria-label={`${p.fpl_points} points`}>{p.fpl_points}</span>
                    )}
                  </span>
                  <span className={d.name} style={{ fontSize: fs }}>{nm}</span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
