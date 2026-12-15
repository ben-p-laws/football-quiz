'use client'

// TopBins game kit: the Minimise / Football Golf lobby design language as small parts,
// so every game's lobby and play screen read as one family.
import { type ReactNode } from 'react'
import NavBar from '../NavBar'
import k from './kit.module.css'

export { k }

const ICONS: Record<string, ReactNode> = {
  ball: <><circle cx="12" cy="12" r="8.5"/><path d="m12 7.6 3.2 2.3-1.2 3.8h-4l-1.2-3.8z"/><path d="M12 3.5v4.1M15.2 9.9l4-1.3M14 13.7l2.4 3.4M10 13.7l-2.4 3.4M8.8 9.9l-4-1.3"/></>,
  target: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9" fill="currentColor"/></>,
  shirt: <path d="M8.5 3.5 4 6l1.5 4L8 9v11.5h8V9l2.5 1L20 6l-4.5-2.5c-.6 1.4-1.9 2.3-3.5 2.3S9.1 4.9 8.5 3.5z"/>,
  club: <path d="M12 3.2 19 6v5.6c0 4.4-3 7.7-7 9.2-4-1.5-7-4.8-7-9.2V6z"/>,
  info: <><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.2M12 7.8v.1"/></>,
  person: <><circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20c.8-3.6 3.6-5.6 7.2-5.6s6.4 2 7.2 5.6"/></>,
  people: <><circle cx="9" cy="9" r="3.3"/><path d="M3 19.5c.7-3.2 3-5 6-5s5.3 1.8 6 5"/><path d="M15.5 5.9a3.3 3.3 0 0 1 0 6.3M17.5 14.7c1.9.6 3.1 2.3 3.5 4.8"/></>,
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.1M4.5 12h.1M4.5 17.5h.1"/>,
  restart: <><path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4.2 3.8v3.6h3.6"/></>,
  dots: <><circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/></>,
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></>,
  trophy: <><path d="M8 4.5h8v5a4 4 0 0 1-8 0z"/><path d="M8 6.5H5a3 3 0 0 0 3 4M16 6.5h3a3 3 0 0 1-3 4M12 13.5v3.5M8.5 20h7M9.5 17h5"/></>,
  grid: <><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/></>,
  ten: <><path d="M6.5 8 9 6.5v11"/><rect x="12.5" y="6.5" width="6" height="11" rx="3"/></>,
  ladder: <path d="M5 6h14M5 10h11M5 14h8M5 18h5"/>,
  bolt: <path d="M13 3.5 5.5 13.5H12l-1 7 7.5-10H12z"/>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5"/>,
  cross: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>,
  flag: <><path d="M6 20.5V4"/><path d="M6 4.5h11l-2.5 4 2.5 4H6"/></>,
  globe: <><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5z"/></>,
  share: <><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/></>,
  hint: <><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></>,
  cards: <><rect x="3.5" y="6" width="10" height="14" rx="2" transform="rotate(-8 8.5 13)"/><rect x="10.5" y="4" width="10" height="14" rx="2" transform="rotate(8 15.5 11)"/></>,
  swap: <path d="M7 4.5 3.5 8 7 11.5M3.5 8h13M17 12.5l3.5 3.5-3.5 3.5M20.5 16h-13"/>,
}
export const Icon = ({ name, size = 20 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
)
export const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
)

/** Page shell: site header, centred 440px column. */
export function Page({ children, back }: { children: ReactNode; back?: { label: string; onClick: () => void } }) {
  return (
    <div className={k.page}>
      <NavBar back={back} />
      <main className={k.wrap}>{children}</main>
    </div>
  )
}

/** Lobby title block. */
export function Title({ title, sub }: { title: string; sub?: string }) {
  return <><h1 className={k.title}>{title}</h1>{sub && <p className={k.sub}>{sub}</p>}</>
}

/** Section label + grouped list. */
export function Group({ label, children, right }: { label?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <>
      {label && (right
        ? <div className={k.secRow}><h2 className={k.sec}>{label}</h2>{right}</div>
        : <h2 className={k.sec}>{label}</h2>)}
      <div className={k.group}>{children}</div>
    </>
  )
}

type RowProps = { icon?: string; label: ReactNode; value?: ReactNode; chevron?: boolean; open?: boolean; onClick?: () => void; href?: string; ariaExpanded?: boolean }
/** One row of a group: icon, label, value, chevron. A button when it has onClick. */
export function Row({ icon, label, value, chevron, open, onClick, ariaExpanded }: RowProps) {
  const inner = <>
    {icon !== undefined && <span className={k.ico}>{icon && <Icon name={icon} />}</span>}
    <span className={k.rowT}>{label}</span>
    {value !== undefined && <span className={k.rowV}>{value}</span>}
    {chevron && <span className={k.chev} data-open={open || undefined}><Chevron /></span>}
  </>
  return onClick
    ? <button type="button" className={k.row} onClick={onClick} aria-expanded={ariaExpanded}>{inner}</button>
    : <div className={k.row}>{inner}</div>
}

/** Expandable "How to play" row. */
export function HowTo({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  return <>
    <Row icon="info" label="How to play" chevron open={open} onClick={onToggle} ariaExpanded={open} />
    {open && <div className={k.rowNote}>{children}</div>}
  </>
}

/** Two-or-more option segmented control. */
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className={k.seg} role="group" aria-label={label}>
      {options.map(o => <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>{o.l}</button>)}
    </div>
  )
}

/** Hero card on a lobby: a peek at the game + Play. */
export function Hero({ children, text, play, playLabel = 'Play' }: { children?: ReactNode; text: ReactNode; play: () => void; playLabel?: string }) {
  return (
    <section className={k.hero} aria-label="New game">
      {children}
      <div className={k.heroFoot} style={children ? undefined : { marginTop: 0 }}>
        <div className={k.heroText}>{text}</div>
        <button type="button" className={k.btn} onClick={play}>{playLabel}</button>
      </div>
    </section>
  )
}

/** Leaderboard rows (pos, name, value) with the player's own row highlighted. */
export function Board({ rows, me, limit = 5, unit }: { rows: { name: string; value: ReactNode }[]; me?: string; limit?: number; unit?: string }) {
  if (!rows.length) return <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No scores yet. Be the first.</span></div>
  return <>{rows.slice(0, limit).map((r, i) => {
    const mine = !!me && r.name === me
    return (
      <div key={i} className={k.row + (mine ? ' ' + k.me : '')}>
        <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
        <span className={k.rowT}>{r.name}</span>
        <span className={k.rowV} data-me={mine || undefined}>{r.value}{unit ? ` ${unit}` : ''}</span>
      </div>
    )
  })}</>
}
