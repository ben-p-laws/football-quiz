'use client'
import React, { useState } from 'react'
import { Seg, Chevron } from '@/components/ui/kit'
import type { FplPlayer } from './PlayerCard'
import d from './FplDraft.module.css'

type Position = FplPlayer['position']
const ORDER: Position[] = ['GKP', 'DEF', 'MID', 'FWD']
const WORD: Record<Position, string> = { GKP: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' }
const SHORT: Record<Position, string> = { GKP: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' }

/** This round's squad as a golf-style card of plain rows. Full positions drop out; the list scrolls inside the card. */
export default function SquadPanel({ team, season, round, spinning, squad, pickedIds, pickedNames, allowedPositions, onPick }: {
  team: string
  season: string
  round: number
  spinning: boolean
  squad: FplPlayer[]
  pickedIds: Set<string>
  pickedNames: Set<string>
  allowedPositions: Record<Position, boolean>
  onPick: (player: FplPlayer) => void
}) {
  const [filter, setFilter] = useState<Position | 'ALL'>('ALL')
  const open = ORDER.filter(p => allowedPositions[p])
  const players = squad
    .filter(p => allowedPositions[p.position] && (filter === 'ALL' || p.position === filter))
    .sort((a, b) => ORDER.indexOf(a.position) - ORDER.indexOf(b.position) || a.name.localeCompare(b.name))

  return (
    <section className={d.card + ' ' + d.squadCard} aria-live="polite">
      <div className={d.cardHead}>
        <span className={d.cardT} data-spin={spinning || undefined}>{team}</span>
        <span className={d.cardSub}>{season}</span>
        <span className={d.pill}>Round {round} of 11</span>
      </div>
      <div className={d.filter}>
        <Seg
          label="Show position"
          value={filter}
          onChange={v => setFilter(v as Position | 'ALL')}
          options={[{ v: 'ALL', l: 'All' }, ...open.map(p => ({ v: p, l: SHORT[p] }))]}
        />
      </div>
      <div className={d.list}>
        {spinning && <div className={d.empty}>Drawing a squad…</div>}
        {!spinning && players.length === 0 && <div className={d.empty}>No {filter === 'ALL' ? 'players' : WORD[filter].toLowerCase() + 's'} you can use in this squad.</div>}
        {!spinning && players.map(p => {
          const taken = pickedIds.has(p.id) || pickedNames.has(p.name.toLowerCase())
          return (
            <button key={p.id} type="button" className={d.row} disabled={taken} onClick={() => onPick(p)}>
              <span className={d.rowT}>{p.name}</span>
              <span className={d.rowV}>{taken ? 'In your XI' : WORD[p.position]}</span>
              {!taken && <span className={d.chev}><Chevron /></span>}
            </button>
          )
        })}
      </div>
    </section>
  )
}
