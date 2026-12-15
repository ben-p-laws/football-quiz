'use client'
import React from 'react'
import type { FplPlayer } from './PlayerCard'
import d from './FplDraft.module.css'

export type PitchSlot = {
  position: FplPlayer['position']
  player: FplPlayer | null
  revealed?: boolean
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

const Shirt = ({ gk, pts, big }: { gk: boolean; pts?: number | null; big?: boolean }) => (
  <svg className={d.shirt} width={big ? 32 : 26} height={big ? 30 : 24} viewBox="0 0 26 24" aria-hidden={pts == null || undefined}>
    <path d="M8.5 1.5 4 3.5 1 9l4 2.2 1.6-2.4V22.5h12.8V8.8l1.6 2.4L25 9l-3-5.5-4.5-2c-.8 2-2.6 3-4.5 3s-3.7-1-4.5-3Z"
      fill={gk ? '#f5b544' : '#fff'} stroke="rgba(10,15,30,.35)" strokeWidth=".8" />
    {pts != null && <text className={d.shirtNum} x="13" y="16.6" textAnchor="middle" fontSize={pts >= 100 ? 7 : 8.4}>{pts}</text>}
  </svg>
)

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
          <radialGradient id="fplVig" cx="50%" cy="55%" r="75%">
            <stop offset="60%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity=".28" />
          </radialGradient>
        </defs>
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x="0" y={i * 10} width="130" height="10" fill={i % 2 ? '#3f8b3b' : '#47963f'} />
        ))}
        <g fill="none" stroke="rgba(255,255,255,.55)" strokeWidth=".55">
          <rect x="6" y="4" width="118" height="104" />
          <path d="M48 4a17 13 0 0 0 34 0" />
          <rect x="31" y="76" width="68" height="32" />
          <rect x="50" y="91" width="30" height="17" />
          <path d="M53 76a12 7 0 0 1 24 0" />
        </g>
        <circle cx="65" cy="85" r=".9" fill="rgba(255,255,255,.6)" />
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
                <div key={p.id} className={d.man} data-new={p.id === newId || undefined}>
                  <Shirt gk={pos === 'GKP'} pts={showPoints && s.revealed ? p.fpl_points : null} />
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
