'use client'

// Shared Around the World UI (ui-reviewer 017): one HUD, one map frame, one
// result screen and one daily leaderboard block for all five modes.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

export const ATW_HUE = 220
const tab: CSSProperties = { fontVariantNumeric: 'tabular-nums' }

export const atwPage: CSSProperties = {
  minHeight: '100vh', fontFamily: 'inherit', paddingBottom: 40,
  background: `radial-gradient(700px 360px at 50% -80px, oklch(55% .14 ${ATW_HUE} / .16), transparent 70%), var(--color-paper)`,
}

export const atwEyebrow: CSSProperties = {
  fontSize: 11, fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.08em',
}

export const atwPrimary = (enabled = true): CSSProperties => ({
  height: 48, borderRadius: 999, border: 'none', padding: '0 24px', fontSize: 15, fontWeight: 800, fontFamily: 'inherit',
  background: enabled ? 'var(--color-accent-2)' : 'rgb(255 255 255 / .08)',
  color: enabled ? 'var(--color-accent-ink)' : 'rgb(255 255 255 / .35)',
  cursor: enabled ? 'pointer' : 'not-allowed',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
})

export const atwSecondary: CSSProperties = {
  minHeight: 44, borderRadius: 999, padding: '0 18px', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
  background: 'rgb(255 255 255 / .06)', border: '1px solid var(--color-rule)', color: 'var(--color-ink)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
}

const textBtn: CSSProperties = {
  background: 'none', border: 'none', padding: '0 4px', height: 44, fontSize: 13, fontWeight: 600,
  color: 'var(--color-muted)', cursor: 'pointer', fontFamily: 'inherit',
}

/* Layout: mobile stacks HUD, map, side; desktop (>= 900px) puts the map left and HUD + side in a 360 column. */
export function AtwPlayLayout({ hud, map, side, sideFirst = false }: {
  hud: ReactNode; map: ReactNode; side: ReactNode; sideFirst?: boolean
}) {
  return (
    <div className={`atw-play${sideFirst ? ' atw-side-first' : ''}`}>
      <style>{`
        .atw-play { max-width: 1120px; margin: 0 auto; padding: 0 16px 24px; box-sizing: border-box; width: 100%;
          display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: "hud" "map" "side"; gap: 12px; }
        .atw-play.atw-side-first { grid-template-areas: "hud" "side" "map"; }
        .atw-play > .atw-a-hud { grid-area: hud; min-width: 0; }
        .atw-play > .atw-a-map { grid-area: map; min-width: 0; }
        .atw-play > .atw-a-side { grid-area: side; min-width: 0; }
        @media (min-width: 900px) {
          .atw-play, .atw-play.atw-side-first { grid-template-columns: minmax(0, 1fr) 360px; grid-template-areas: "map hud" "map side";
            grid-template-rows: auto 1fr; column-gap: 24px; padding-top: 8px; align-items: start; }
        }
        .atw-sug:hover { background: rgb(255 255 255 / .06) !important; }
      `}</style>
      <div className="atw-a-hud">{hud}</div>
      <div className="atw-a-map">{map}</div>
      <div className="atw-a-side">{side}</div>
    </div>
  )
}

export type HudCell = { label: string; value: ReactNode }

export function AtwLives({ left, total = 3 }: { left: number; total?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} aria-label={`${left} ${left === 1 ? 'life' : 'lives'} left`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} aria-hidden="true" style={{
          width: 10, height: 10, borderRadius: '50%', boxSizing: 'border-box',
          background: i < left ? 'var(--color-ink)' : 'transparent',
          border: i < left ? 'none' : '1px solid rgb(255 255 255 / .3)',
        }} />
      ))}
    </span>
  )
}

export function AtwHud({ onModes, onRestart, objective, cells }: {
  onModes: () => void; onRestart?: () => void; objective: ReactNode; cells: HudCell[]
}) {
  return (
    <div data-testid="atw-hud">
      <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button onClick={onModes} style={{ ...textBtn, marginLeft: -4 }} data-testid="atw-modes">← Modes</button>
        {onRestart && <button onClick={onRestart} style={{ ...textBtn, marginRight: -4 }} data-testid="atw-restart">Restart</button>}
      </div>
      <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--color-ink)', lineHeight: 1.3, marginBottom: 12 }}>{objective}</div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))`, gap: 8 }}>
        {cells.map(c => (
          <div key={c.label} style={{ minHeight: 56, background: 'var(--color-paper-2)', borderRadius: 12, padding: '8px 10px',
            boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
            <div style={{ ...atwEyebrow, marginBottom: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.label}</div>
            <div style={{ ...tab, fontSize: typeof c.value === 'string' && c.value.length > 9 ? 14 : 18, fontWeight: 800, color: 'var(--color-ink)',
              lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
              {c.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* Map frame. Measures itself and hands the map a viewBox that matches the frame,
   scaled between "contain" and "cover" so the map fills a tall phone frame without
   losing the continent to cropping. */
export function AtwMap({ onZoomIn, onZoomOut, children }: {
  onZoomIn: () => void; onZoomOut: () => void; children: (vb: { width: number; height: number }) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ w: number; h: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  let vb = { width: 800, height: 600 }
  if (box && box.w > 0 && box.h > 0) {
    const s = Math.sqrt((box.w / 800) * (box.h / 600))
    vb = { width: Math.round(box.w / s), height: Math.round(box.h / s) }
  }
  const zoomBtn: CSSProperties = {
    width: 40, height: 40, borderRadius: '50%', background: 'rgb(10 15 30 / .72)', border: '1px solid var(--color-rule)',
    color: 'var(--color-ink)', fontSize: 20, fontWeight: 700, cursor: 'pointer', lineHeight: 1, display: 'flex',
    alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit',
  }
  return (
    <div ref={ref} className="atw-map" data-testid="atw-map">
      <style>{`
        .atw-map { position: relative; width: 100%; height: min(52vh, 440px); border-radius: 16px; overflow: hidden;
          border: 1px solid var(--color-rule); background: #04101f; }
        .atw-map svg { display: block; width: 100%; height: 100%; }
        @media (min-width: 900px) { .atw-map { height: min(calc(100vh - 200px), 680px); min-height: 420px; } }
      `}</style>
      <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <button aria-label="Zoom in" onClick={onZoomIn} style={zoomBtn}>+</button>
        <button aria-label="Zoom out" onClick={onZoomOut} style={zoomBtn}>−</button>
      </div>
      {box && children(vb)}
    </div>
  )
}

/* One row in a result card: flag + name left, value right. */
export function AtwRow({ flag, name, detail, value, tone }: {
  flag?: ReactNode; name: string; detail?: string; value?: ReactNode; tone?: 'ok' | 'bad' | 'near' | 'muted'
}) {
  const mark = tone === 'ok' ? 'var(--color-success)' : tone === 'bad' ? 'var(--color-error)' : tone === 'near' ? 'oklch(85% .14 85)' : null
  return (
    <div data-testid="atw-row" style={{ minHeight: 48, display: 'flex', alignItems: 'center', gap: 10, padding: '6px 14px',
      borderLeft: mark ? `3px solid ${mark}` : '3px solid transparent', boxSizing: 'border-box' }}>
      <span style={{ width: 20, flexShrink: 0, display: 'flex', alignItems: 'center' }}>{flag}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: tone === 'muted' ? 'var(--color-muted)' : 'var(--color-ink-2)',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
        {detail && <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{detail}</div>}
      </div>
      {value !== undefined && <div style={{ ...tab, fontSize: 14, fontWeight: 800, color: 'var(--color-ink)', flexShrink: 0 }}>{value}</div>}
    </div>
  )
}

export function AtwCard({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div data-testid="atw-card" style={{ background: 'var(--color-paper-2)', borderRadius: 16, border: `1px solid oklch(70% .14 ${ATW_HUE} / .3)`, overflow: 'hidden' }}>
      {title && <div style={{ ...atwEyebrow, padding: '12px 14px 4px' }}>{title}</div>}
      <div style={{ display: 'flex', flexDirection: 'column' }} className="atw-card-rows">
        <style>{`.atw-card-rows > * + * { border-top: 1px solid var(--color-rule); }`}</style>
        {children}
      </div>
    </div>
  )
}

/* Daily save + leaderboard, same pattern as golf 012: name + Save, then top 5 + your row + Show all. */
export type AtwLbRow = { name: string; value: string }
export function AtwDailyBoard({ name, setName, submitted, onSubmit, rows }: {
  name: string; setName: (v: string) => void; submitted: boolean; onSubmit: () => void | Promise<void>; rows: AtwLbRow[]
}) {
  const [saving, setSaving] = useState(false)
  const [showAll, setShowAll] = useState(false)
  async function save() {
    if (!name.trim() || saving) return
    setSaving(true)
    try { await onSubmit() } finally { setSaving(false) }
  }
  const meIdx = submitted ? rows.findIndex(r => r.name === name.trim()) : -1
  const visible = showAll ? rows.map((r, i) => ({ r, i })) : rows.slice(0, 5).map((r, i) => ({ r, i }))
  if (!showAll && meIdx >= 5) visible.push({ r: rows[meIdx], i: meIdx })
  return (
    <div data-testid="atw-daily">
      {!submitted ? (
        <div style={{ background: 'var(--color-paper-2)', borderRadius: 16, padding: 14, border: '1px solid var(--color-rule)' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-ink)', marginBottom: 10 }}>Save to today&apos;s leaderboard</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={name} onChange={e => setName(e.target.value)} maxLength={20}
              onKeyDown={e => { if (e.key === 'Enter') save() }}
              placeholder="Your name" aria-label="Your name" data-testid="atw-daily-name"
              style={{ flex: 1, minWidth: 0, height: 48, background: 'var(--color-paper-3)', border: '1px solid rgb(255 255 255 / .12)',
                borderRadius: 12, padding: '0 14px', color: 'var(--color-ink)', fontSize: 16, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
            <button onClick={save} disabled={!name.trim() || saving} data-testid="atw-daily-save" style={atwPrimary(!!name.trim() && !saving)}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <AtwCard title="Today's leaderboard">
          {rows.length === 0 && <div style={{ padding: '12px 14px', fontSize: 14, color: 'var(--color-muted)' }}>No scores yet.</div>}
          {visible.map(({ r, i }) => {
            const me = i === meIdx
            return (
              <div key={`${i}-${r.name}`} data-testid="atw-lb-row" style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px',
                background: me ? 'oklch(88% .195 115 / .08)' : undefined }}>
                <span style={{ ...tab, width: 22, fontSize: 13, fontWeight: 700, color: 'var(--color-muted)' }}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: me ? 800 : 600, color: 'var(--color-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {r.name}{me ? ' (you)' : ''}
                </span>
                <span style={{ ...tab, fontSize: 14, fontWeight: 800, color: 'var(--color-ink)' }}>{r.value}</span>
              </div>
            )
          })}
          {rows.length > 5 && !showAll && (
            <button onClick={() => setShowAll(true)} style={{ ...textBtn, width: '100%', textAlign: 'center' }} data-testid="atw-lb-all">Show all {rows.length}</button>
          )}
        </AtwCard>
      )}
    </div>
  )
}

/* One end screen for every mode, free play and daily. */
export function AtwResult({ eyebrow, score, full, sub, shareTitle, strip, stripLabel, card, onPlayAgain, onChangeMode, changeLabel = 'Change mode', daily }: {
  eyebrow: string; score: string; full: boolean; sub: ReactNode
  shareTitle: string; strip: string; stripLabel: string
  card?: ReactNode; onPlayAgain?: () => void; onChangeMode: () => void; changeLabel?: string; daily?: ReactNode
}) {
  const [copied, setCopied] = useState(false)
  async function share() {
    const text = `${shareTitle}\n${strip} ${stripLabel}`
    const url = `${window.location.origin}/around-the-world`
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Around the World', text, url }); return }
      catch (e) { if ((e as Error)?.name === 'AbortError') return }
    }
    navigator.clipboard.writeText(`${text}\n${window.location.host}/around-the-world`)
      .then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
      .catch(() => {})
  }
  return (
    <div className="atw-result" data-testid="atw-result">
      <style>{`
        .atw-result { max-width: 420px; margin: 0 auto; padding: 24px 16px 40px; box-sizing: border-box; width: 100%;
          display: flex; flex-direction: column; gap: 16px; }
        .atw-result-right { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
        @media (min-width: 900px) {
          .atw-result { max-width: 960px; display: grid; grid-template-columns: 420px minmax(0, 1fr); gap: 32px; align-items: start; padding-top: 48px; }
        }
      `}</style>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 4 }}>
        <div style={atwEyebrow}>{eyebrow}</div>
        <div data-testid="atw-score" style={{ ...tab, fontSize: 64, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.04em', margin: '6px 0 4px',
          color: full ? 'var(--color-success)' : 'var(--color-ink)' }}>{score}</div>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-muted)', lineHeight: 1.4 }}>{sub}</div>
        <button data-testid="atw-share" onClick={share} style={{ ...atwPrimary(), width: '100%', marginTop: 14 }}>
          {copied ? 'Copied' : 'Share result'}
        </button>
        <div data-testid="atw-strip" aria-label={stripLabel} style={{ fontSize: 20, letterSpacing: 2, marginTop: 10, wordBreak: 'break-all' }}>{strip}</div>
        <div style={{ display: 'flex', gap: 8, width: '100%', marginTop: 10 }}>
          {onPlayAgain && <button onClick={onPlayAgain} style={{ ...atwSecondary, flex: 1 }} data-testid="atw-play-again">Play again</button>}
          <button onClick={onChangeMode} style={{ ...atwSecondary, flex: 1 }} data-testid="atw-change-mode">{changeLabel}</button>
        </div>
      </div>
      <div className="atw-result-right">
        {card}
        {daily}
      </div>
    </div>
  )
}
