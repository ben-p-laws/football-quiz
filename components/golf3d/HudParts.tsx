'use client'
// The 2D game's HUD pieces for the 3D route (ui-reviewer 021, game-designer 015), copied from
// components/FootballGolf.tsx (ui 007, 008, 010) so the 2D game is never touched. Same markup, class
// names, tokens and sizes. Differences, all from 021: Scorecard has `showLogo`, PlayerInputRow has
// `listPlacement: 'inline'` (suggestions in the flow under the field, pointerdown highlights,
// pointerup picks) and reports focus to the parent so the panel can switch to its typing layout.
import React, { useEffect, useRef, useState } from 'react'
import { normSearch } from '@/lib/golf/questions'
import type { ShotResult } from '@/lib/golf/shot'

// ── Scorecard (FootballGolf.tsx Scorecard / ScoreCell) ─────────────────────────
export function ScoreCell({ score, par }: { score: number; par: number }) {
  const diff = score - par
  const outer = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 18, height: 18 }
  const num = { display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, fontVariantNumeric: 'tabular-nums' as const }
  if (diff <= -2) return (
    <div style={{ ...outer, borderRadius: '50%', border: '2px solid #22c55e' }}>
      <div style={{ ...num, width: 11, height: 11, borderRadius: '50%', border: '1.5px solid #22c55e', color: 'white' }}>{score}</div>
    </div>
  )
  if (diff === -1) return <div style={{ ...outer, ...num, borderRadius: '50%', background: '#22c55e', color: '#0a0f1e' }}>{score}</div>
  if (diff === 0) return <div style={{ ...outer, ...num, color: 'white' }}>{score}</div>
  if (diff === 1) return <div style={{ ...outer, ...num, background: '#ef4444', borderRadius: 3, color: 'white' }}>{score}</div>
  return (
    <div style={{ ...outer, borderRadius: 3, border: '2px solid #ef4444' }}>
      <div style={{ ...num, width: 11, height: 11, borderRadius: 2, background: '#ef4444', color: 'white' }}>{score}</div>
    </div>
  )
}

export function Scorecard({ holes, scores, currentIdx }: { holes: { number: number; par: number }[]; scores: (number | null)[]; currentIdx: number; showLogo?: false }) {
  const ROW_H = 20, COL_W = 28, LABEL_W = 46
  const rowBorder = '1px solid var(--color-rule)'
  const scrollRef = useRef<HTMLDivElement>(null), containerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const scroll = scrollRef.current, container = containerRef.current
    if (!scroll || !container) return
    const availW = container.clientWidth, maxScroll = Math.max(0, holes.length * COL_W - availW)
    scroll.scrollLeft = Math.max(0, Math.min(currentIdx * COL_W - Math.floor((availW - COL_W) / 2), maxScroll))
  }, [currentIdx, holes.length])
  const lab = (t: string, last = false) => <div style={{ height: ROW_H, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 6, fontSize: 10, fontWeight: 700, color: 'var(--color-muted)', letterSpacing: '0.08em', borderBottom: last ? undefined : rowBorder }}>{t}</div>
  return (
    <div style={{ padding: '6px 0', display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
      <div ref={containerRef} style={{ flex: 1, display: 'flex', minWidth: 0 }}>
        <div style={{ width: LABEL_W, flexShrink: 0 }}>{lab('HOLE')}{lab('PAR')}{lab('SCORE', true)}</div>
        <div ref={scrollRef} style={{ flex: 1, overflow: 'hidden', display: 'flex', minWidth: 0 }}>
          {holes.map((h, i) => {
            const isCurrent = i === currentIdx
            return (
              <div key={i} data-current={isCurrent ? '1' : undefined} style={{ width: COL_W, flexShrink: 0, borderLeft: rowBorder, fontVariantNumeric: 'tabular-nums' }}>
                <div style={{ height: ROW_H, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: isCurrent ? 800 : 600, color: isCurrent ? 'var(--color-ink)' : 'var(--color-ink-2)', background: isCurrent ? 'rgb(255 255 255 / .08)' : undefined, borderRadius: isCurrent ? 4 : undefined, borderBottom: rowBorder, borderTop: isCurrent ? '2px solid var(--color-accent-2)' : '2px solid transparent' }}>{h.number}</div>
                <div style={{ height: ROW_H, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600, color: 'var(--color-muted)', borderBottom: rowBorder }}>{h.par}</div>
                <div style={{ height: ROW_H, display: 'flex', alignItems: 'center', justifyContent: 'center' }} data-testid={isCurrent ? 'g3d-score' : undefined}>
                  {scores[i] == null ? <div style={{ width: 4, height: 4, borderRadius: '50%', background: 'rgba(255,255,255,0.12)' }} /> : <ScoreCell score={scores[i]!} par={h.par} />}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── Result icons and cards (ui 010) ────────────────────────────────────────────
const RES_ICON_PATHS = {
  flag: <><path d="M6 21V4" /><path d="M6 4h11l-2.5 3.5L17 11H6" /></>,
  drop: <path d="M12 3.5c3.2 4 5.5 7.2 5.5 10a5.5 5.5 0 0 1-11 0c0-2.8 2.3-6 5.5-10z" />,
  noEntry: <><circle cx="12" cy="12" r="8.5" /><path d="m6 6 12 12" /></>,
  sand: <><path d="M3 18c2.5-1.5 4.5-1.5 6 0s3.5 1.5 6 0 4.5-1.5 6 0" /><path d="M8 14V4l7 3-7 3" /></>,
  hand: <><path d="m11 17 2 2a1.4 1.4 0 0 0 2-2" /><path d="m14 14 2.5 2.5a1.4 1.4 0 0 0 2-2l-3.9-3.9a2.8 2.8 0 0 0-4 0l-.9.9a1.4 1.4 0 0 1-2-2l2.8-2.8a4 4 0 0 1 4.9-.6l.5.3a2.8 2.8 0 0 0 2 .4L21 6" /><path d="m21 3 1 11h-2" /><path d="M3 3 2 14l6.5 6.5a1.4 1.4 0 0 0 2-2" /><path d="M3 4h8" /></>,
  check: <><circle cx="12" cy="12" r="8.5" /><path d="m8 12.5 2.8 2.8L16.5 9.5" /></>,
  alert: <><path d="M12 3.5 21 19.5H3z" /><path d="M12 10v4M12 17h.01" /></>,
}
export function ResIcon({ name }: { name: keyof typeof RES_ICON_PATHS }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{RES_ICON_PATHS[name]}</svg>
}

export function ShotResultPanel({ result, remaining, onContinue }: { result: ShotResult; remaining: number; onContinue: () => void }) {
  const { total, breakdown, isOOB, isHoled, isGimme, penaltyReason, oobKind, isInBunker: isBunker } = result
  const overshoot = total - remaining
  const isWater = oobKind === 'water'
  const headline = isWater ? 'Water hazard' : isOOB ? 'Out of bounds' : isBunker ? 'In the bunker' : isHoled ? 'In the hole' : isGimme ? 'Gimme' : overshoot > 0 ? `${total} yds, past the flag` : `${total} yds`
  const icon: keyof typeof RES_ICON_PATHS | null = isWater ? 'drop' : isOOB ? 'noEntry' : isBunker ? 'sand' : isHoled ? 'flag' : isGimme ? 'hand' : null
  const tone = (isOOB && !isWater) ? 'error' : (isWater || isBunker) ? 'warning' : (isHoled || isGimme) ? 'success' : 'normal'
  const subtext = isOOB ? `${penaltyReason}` : isBunker ? 'Ball in the sand. Answer a question to play on.' : isHoled ? 'Holed out.'
    : isGimme ? `${Math.abs(overshoot) || remaining - total} yds away, tap-in conceded` : overshoot > 0 ? `${overshoot} yds past the flag, playing back from the other side` : `${remaining - total} yds remaining`
  const btnLabel = isWater ? 'Take Drop' : isOOB ? 'Retake Shot' : isBunker ? 'Answer the bunker question' : (isHoled || isGimme) ? 'Finish Hole' : 'Next Shot'
  return (
    <div className="fg-res" data-tone={tone} data-testid="g3d-result" role="status">
      <div>
        <div className="fg-res-head">{icon && <ResIcon name={icon} />}{headline}</div>
        <div className="fg-res-sub">{subtext}</div>
      </div>
      <div className="fg-res-rows">
        {breakdown.map(b => <div key={b.name} className="fg-res-row"><span>{b.name}</span><span className={b.value === 0 ? 'fg-res-zero' : undefined}>{b.value}</span></div>)}
        <div className="fg-res-total"><span>Total</span><span>{total} yds</span></div>
      </div>
      <button className="fg-res-btn" autoFocus onClick={onContinue} data-testid="g3d-next">{btnLabel}</button>
    </div>
  )
}

export function BunkerPanel({ q, opts, onAnswer }: { q: string; opts: string[]; onAnswer: (i: number) => void }) {
  return (
    <div className="fg-res" data-tone="warning" data-testid="g3d-bunker" role="status">
      <div>
        <div className="fg-res-label"><ResIcon name="sand" />Sand trap · Answer to play on</div>
        <div className="fg-res-q">{q}</div>
        <div className="fg-res-note">Wrong answer means a bad lie next shot</div>
      </div>
      <div className="fg-res-opts">
        {opts.map((o, i) => <button key={i} className="fg-res-opt" data-testid="g3d-bunker-opt" onClick={() => onAnswer(i)}>{o}</button>)}
      </div>
    </div>
  )
}

export function LieResultPanel({ result, onContinue }: { result: 'good' | 'bad'; onContinue: () => void }) {
  const good = result === 'good'
  return (
    <div className="fg-res" data-tone={good ? 'success' : 'warning'} data-testid="g3d-lie" role="status">
      <div>
        <div className="fg-res-head"><ResIcon name={good ? 'check' : 'alert'} />{good ? 'Good lie' : 'Bad lie'}</div>
        <div className="fg-res-sub">{good ? 'Correct answer. Your next shot plays normally from the sand.' : 'Wrong answer. Bad lie: next category is harder.'}</div>
      </div>
      <button className="fg-res-btn" autoFocus onClick={onContinue}>Play from the bunker</button>
    </div>
  )
}

// ── Category block (2D "Stat + Filter strip": the stat bold, the rest muted) ─────
export function CategoryLine({ label, statLabel }: { label: string; statLabel: string }) {
  const at = label.indexOf(statLabel)
  const muted = { fontWeight: 500, color: 'rgba(255,255,255,0.6)' }
  if (at < 0) return <span data-testid="g3d-cat"><span style={{ fontWeight: 800, color: 'white' }}>{label}</span></span>
  return (
    <span data-testid="g3d-cat">
      {at > 0 && <span style={muted}>{label.slice(0, at)}</span>}
      <span style={{ fontWeight: 800, color: 'white' }}>{statLabel}</span>
      <span style={muted}>{label.slice(at + statLabel.length)}</span>
    </span>
  )
}

// ── Player input row (ui 008), inline list (021 point 3) ───────────────────────
function splitMatch(name: string, query: string): [string, string, string] {
  const q = normSearch(query)
  if (!q) return [name, '', '']
  let norm = ''; const map: number[] = []
  for (let i = 0; i < name.length; i++) { const n = normSearch(name[i]); for (let k = 0; k < n.length; k++) { norm += n[k]; map.push(i) } }
  const at = norm.indexOf(q)
  if (at < 0) return [name, '', '']
  const s = map[at], e = map[at + q.length - 1] + 1
  return [name.slice(0, s), name.slice(s, e), name.slice(e)]
}

export function PlayerInputRow({ idx, value, confirmed, suggestions, active = true, loading = false, focused, onFocus, onBlur, onChange, onConfirm, onClear, onDone }: {
  idx: number; value: string; confirmed: boolean; suggestions: string[]; active?: boolean; loading?: boolean; focused: boolean
  onFocus: () => void; onBlur: () => void; onChange: (v: string) => void; onConfirm: (n: string) => void; onClear: () => void; onDone: () => void
}) {
  const uid = React.useId()
  const listId = `${uid}-list`
  const [hi, setHi] = useState(0)
  const [press, setPress] = useState(-1)
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' }) }, [hi])
  const open = focused && !confirmed
  const showList = open && value.trim().length >= 2 && suggestions.length > 0
  const showEmpty = open && !loading && value.trim().length >= 2 && suggestions.length === 0
  const showSkel = open && loading
  const expanded = showList || showEmpty || showSkel
  const hiIdx = Math.min(hi, suggestions.length - 1)
  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') { e.preventDefault(); onDone(); return }
    if (e.key === 'Enter') { e.preventDefault(); if (showList) onConfirm(suggestions[hiIdx]); else onDone(); return }
    if (!suggestions.length || confirmed) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(h + 1, suggestions.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, 0)) }
  }
  return (
    <div className={`g3d-prow${focused ? ' active' : ''}${confirmed ? ' done' : ''}`} style={{ position: 'relative' }}>
      <div style={{ position: 'relative' }}>
        {confirmed && (
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        )}
        <input type="text" role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={listId}
          aria-activedescendant={showList ? `${uid}-opt-${hiIdx}` : undefined} aria-disabled={!active || undefined}
          aria-label={`Player ${idx + 1}`} placeholder={idx === 0 ? 'Player 1 (required)' : `Player ${idx + 1} (optional)`}
          value={value} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
          onChange={e => { setHi(0); onChange(e.target.value) }} onFocus={onFocus} onBlur={onBlur} onKeyDown={onKeyDown}
          className={`fg-pick${confirmed ? ' fg-pick-done' : ''}`} data-testid={`g3d-pick-${idx}`}
          style={{ paddingLeft: confirmed ? 28 : undefined, paddingRight: (value || confirmed) ? 28 : undefined }} />
        {(value || confirmed) && (
          <button type="button" className="fg-pick-clear" aria-label={`Clear player ${idx + 1}`} onPointerDown={e => e.preventDefault()} onClick={onClear}>×</button>
        )}
      </div>
      {expanded && (
        <div ref={listRef} id={listId} role="listbox" aria-label={`Player ${idx + 1} suggestions`} className="fg-pick-list g3d-inline" data-testid="g3d-pick-list">
          {showSkel ? [70, 55, 62].map((w, i) => <div key={i} className="fg-pick-skel" aria-hidden="true"><span style={{ width: `${w}%` }} /></div>)
            : showEmpty ? <div className="fg-pick-empty" role="option" aria-disabled="true" aria-selected="false">No players match &ldquo;{value}&rdquo;</div>
              : suggestions.map((name, i) => {
                const [a, m, b] = splitMatch(name, value)
                return (
                  <div key={name} id={`${uid}-opt-${i}`} data-i={i} role="option" aria-selected={i === hiIdx || i === press}
                    className="fg-pick-opt" data-testid="g3d-pick-opt"
                    onPointerDown={e => { e.preventDefault(); setPress(i); setHi(i) }}
                    onPointerUp={() => { setPress(-1); onConfirm(name) }}
                    onPointerLeave={() => setPress(-1)}
                    onPointerMove={e => { if (e.pointerType === 'mouse' && hi !== i) setHi(i) }}>
                    <span>{a}{m && <b>{m}</b>}{b}</span>
                  </div>
                )
              })}
        </div>
      )}
    </div>
  )
}

// Copied from FootballGolf.tsx PICK_CSS and RESULT_CSS (ui 008, ui 010), unchanged.
const PICK_ROW_H = 44
export const PICK_CSS = `
  .fg-pick { width:100%; min-width:0; border-radius:12px; padding:9px 12px; font-size:16px; font-weight:700; color:var(--color-ink); font-family:inherit; background:var(--color-paper-3); border:1px solid rgb(255 255 255 / .12); transition:border-color .15s, box-shadow .15s; box-sizing:border-box; outline:none; }
  .fg-pick::placeholder { color:var(--color-muted); font-weight:600; }
  .fg-pick[aria-disabled="true"]:not(.fg-pick-done) { background:transparent; border-style:dashed; }
  .fg-pick[aria-disabled="true"]::placeholder { color:rgb(255 255 255 / .35); }
  .fg-pick:focus { border-color:var(--color-accent-2); box-shadow:0 0 0 3px color-mix(in oklch,var(--color-accent-2) 20%,transparent); }
  .fg-pick:focus::placeholder { color:transparent; }
  .fg-pick-done { background:rgb(255 255 255 / .05); border-color:rgb(255 255 255 / .08); }
  .fg-pick-clear { position:absolute; right:-6px; top:50%; transform:translateY(-50%); width:44px; height:44px; display:flex; align-items:center; justify-content:center; background:none; border:none; padding:0; color:var(--color-muted); font-size:18px; line-height:1; cursor:pointer; font-family:inherit; }
  .fg-pick-clear:hover { color:var(--color-ink); }
  .fg-pick-list { position:absolute; top:100%; left:0; right:0; z-index:50; margin-top:4px; background:var(--color-paper-3); border:1px solid var(--color-rule); border-radius:12px; box-shadow:0 24px 50px -16px rgb(0 0 0 / .6); max-height:${PICK_ROW_H * 5.5}px; overflow-y:auto; overscroll-behavior:contain; }
  .fg-pick-opt { min-height:${PICK_ROW_H}px; display:flex; align-items:center; padding:0 14px; font-size:14px; font-weight:600; color:var(--color-ink-2); cursor:pointer; border-bottom:1px solid var(--color-rule); -webkit-user-select:none; user-select:none; }
  .fg-pick-opt:last-child { border-bottom:none; }
  .fg-pick-opt b { color:var(--color-ink); font-weight:800; }
  .fg-pick-opt[aria-selected="true"] { background:rgb(255 255 255 / .06); box-shadow:inset 2px 0 0 var(--color-accent-2); }
  .fg-pick-empty { min-height:${PICK_ROW_H}px; display:flex; align-items:center; padding:0 14px; font-size:13px; font-weight:500; color:var(--color-muted); }
  .fg-pick-skel { height:${PICK_ROW_H}px; display:flex; align-items:center; padding:0 14px; border-bottom:1px solid var(--color-rule); }
  .fg-pick-skel:last-child { border-bottom:none; }
  .fg-pick-skel span { display:block; height:12px; border-radius:6px; background:rgb(255 255 255 / .06); }
`
export const RESULT_CSS = `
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
