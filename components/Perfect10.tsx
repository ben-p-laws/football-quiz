'use client'
// Perfect 10 — the Minimise design language: a dealt player card and a web of ten skills you tap to place
// them in, ratings hidden until the end, when the web fills round with each score. Restart is one tap.
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { PLAYERS, CATEGORIES, type P10Player } from '@/lib/perfect10-players'
import { supabase } from '@/lib/supabase'
import { weekStartIso } from '@/lib/londonWeek'
import { Page, Title, Group, Row, HowTo, Hero, Seg, Icon, k } from './ui/kit'
import s from './Perfect10.module.css'

type LbRow = { display_name: string; score: number; created_at?: string }
type Phase = 'lobby' | 'play' | 'reveal' | 'over'
const N = CATEGORIES.length
const BEST_KEY = 'perfect10_best'
const NAME_KEY = 'perfect10_name'

// Rating bands: same palette as Minimise, reversed (high is good here)
const band = (v: number) => v >= 95 ? '1' : v >= 88 ? '2' : v >= 80 ? '3' : v >= 70 ? '4' : 'out'
const verdict = (t: number) => t >= 950 ? 'World class' : t >= 900 ? 'Great' : t >= 850 ? 'Good' : t >= 800 ? 'Decent' : t >= 750 ? 'Squad player' : 'Stinker'

function bestPerName(rows: LbRow[]) {
  const seen = new Set<string>(); const out: LbRow[] = []
  for (const r of rows) { const key = r.display_name.trim().toLowerCase(); if (seen.has(key)) continue; seen.add(key); out.push(r) }
  return out
}
// ── Radar: the shape of the player you built ────────────────────────────────
function Radar({ values, size = 220, step = N }: { values: number[]; size?: number; step?: number }) {
  const c = size / 2, R = size / 2 - 26
  const pt = (i: number, r: number) => { const a = (-90 + i * 36) * Math.PI / 180; return [c + r * Math.cos(a), c + r * Math.sin(a)] }
  const ring = (f: number) => Array.from({ length: N }, (_, i) => pt(i, R * f).join(',')).join(' ')
  const shape = values.map((v, i) => pt(i, i < step ? R * v / 100 : 0).join(',')).join(' ')
  return (
    <svg className={s.radar} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Your player's ratings as a radar chart">
      {[1, .75, .5].map(f => <polygon key={f} points={ring(f)} fill="none" stroke="rgba(255,255,255,.08)" />)}
      {Array.from({ length: N }, (_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="rgba(255,255,255,.05)" /> })}
      <polygon className={s.radarShape} points={shape} />
      {CATEGORIES.map((cat, i) => {
        const [x, y] = pt(i, R + 14)
        return <text key={cat.key} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className={s.radarLabel}>{cat.short}</text>
      })}
    </svg>
  )
}

// ── Web: the board you play on and the result you see. Each spoke ends in a tip you tap to place the
// dealt player; at the end the shape grows round the web, spoke by spoke, with each score at its tip.
const PARTICLES = new Set(['van', 'de', 'del', 'der', 'di', 'da', 'dos', 'von', 'le', 'la', 'ten'])
// Family name first (Korean order), so the last word isn't the one people know them by
const SHORT: Record<string, string> = { 'Son Heung-min': 'Son', 'Park Ji-sung': 'Park' }
function surname(name: string) {
  if (SHORT[name]) return SHORT[name]
  const w = name.replace(/\s*\(.*\)\s*/g, ' ').trim().split(/\s+/)
  let i = w.length - 1
  while (i > 0 && PARTICLES.has(w[i - 1].toLowerCase())) i--
  return w.slice(i).join(' ')
}
// Eases each spoke's length toward its target, so the shape grows rather than jumps
function useEased(targets: number[], ms = 420) {
  const [cur, setCur] = useState(targets)
  const ref = useRef(targets)
  const key = targets.join(',')
  useEffect(() => {
    const goal = key.split(',').map(Number)
    const from = ref.current.slice()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t0 = performance.now(); let raf = 0
    const tick = (now: number) => {
      const t = reduce ? 1 : Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3)
      const next = goal.map((v, i) => from[i] + (v - from[i]) * e)
      ref.current = next; setCur(next)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [key, ms])
  return cur
}
const WEB_R = 27, TIP_R = 41
const spot = (i: number, r: number) => { const a = (-90 + i * 36) * Math.PI / 180; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)] }
function Web({ slots, step, revealing, deck, onPick }: {
  slots: (P10Player | null)[]; step: number; revealing: boolean; deck: P10Player | null; onPick: (i: number) => void
}) {
  const vals = slots.map((p, i) => p ? p[CATEGORIES[i].key] : 0)
  const shown = (i: number) => revealing && step > i
  const eased = useEased(vals.map((v, i) => shown(i) ? v : 0))
  const ring = (f: number) => CATEGORIES.map((_, i) => spot(i, WEB_R * f).join(',')).join(' ')
  const shape = eased.map((v, i) => spot(i, WEB_R * v / 100).join(',')).join(' ')
  return (
    <div className={s.web} role="list" aria-label="Your player's skills">
      <svg className={s.webSvg} viewBox="0 0 100 100" aria-hidden="true">
        {[1, .75, .5].map(f => <polygon key={f} className={s.webRing} points={ring(f)} />)}
        {CATEGORIES.map((_, i) => { const [x, y] = spot(i, WEB_R); return <line key={i} className={s.webSpoke} data-on={slots[i] ? '' : undefined} x1="50" y1="50" x2={x} y2={y} /> })}
        <polygon className={s.webShape} points={shape} data-show={eased.some(v => v > 0) || undefined} />
        {/* While playing the points sit on the outer ring; once a score is shown its point rides the shape to that score */}
        {CATEGORIES.map((_, i) => {
          const [x, y] = spot(i, shown(i) ? WEB_R * eased[i] / 100 : WEB_R)
          return <circle key={i} className={s.webNode} data-on={slots[i] ? '' : undefined} data-q={shown(i) ? band(vals[i]) : undefined} cx={x} cy={y} r={shown(i) ? 1.6 : 1.3} />
        })}
      </svg>
      {CATEGORIES.map((c, i) => {
        const p = slots[i]
        const [x, y] = spot(i, TIP_R)
        const pos = { left: `${x}%`, top: `${y}%` } as CSSProperties
        const key = i === 9 ? '0' : String(i + 1)
        if (!p) return (
          <button key={c.key} type="button" role="listitem" className={s.tip} style={pos} onClick={() => onPick(i)} disabled={!deck}
            data-ready={deck ? '' : undefined} aria-label={`Place ${deck?.name ?? 'player'} in ${c.label} (key ${key})`}>
            <span className={s.tipSkill}>{c.short}</span>
          </button>
        )
        const v = vals[i]
        return (
          <div key={c.key} role="listitem" className={s.tip} style={pos} data-filled data-q={shown(i) ? band(v) : undefined}
            aria-label={`${c.label}: ${p.name}${shown(i) ? `, ${v}` : ''}`}>
            <span className={s.tipSkill}>{c.short}</span>
            <span className={s.tipName}>{surname(p.name)}</span>
            {shown(i) && <span className={s.tipPts}>{v}</span>}
          </div>
        )
      })}
    </div>
  )
}

// embedded: the lobby shown inside the landing page's card; Play goes to /perfect10?play=1, which starts straight away
export default function Perfect10({ embedded }: { embedded?: { onPlay: () => void } }) {
  const [phase, setPhase] = useState<Phase>('lobby')
  const [name, setName] = useState('')
  const [best, setBest] = useState(0)
  const [all, setAll] = useState<LbRow[]>([])
  const [weekly, setWeekly] = useState<LbRow[]>([])
  const [hasWeek, setHasWeek] = useState(true)
  const [board, setBoard] = useState<'week' | 'all'>('week')
  const [showAll, setShowAll] = useState(false)
  const [how, setHow] = useState(false)

  const [slots, setSlots] = useState<(P10Player | null)[]>(Array(N).fill(null))
  const [deck, setDeck] = useState<P10Player | null>(null)
  const [shuffle, setShuffle] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState('')
  const [spin, setSpin] = useState(0)
  const [menu, setMenu] = useState(false)
  const [copied, setCopied] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {})

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  useEffect(() => () => clearTimers(), [])
  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) ?? '')
    setBest(Number(localStorage.getItem(BEST_KEY)) || 0)
  }, [])

  const loadBoards = useCallback(async () => {
    const a = await supabase.from('perfect10_scores').select('display_name, score').order('score', { ascending: false }).limit(1000)
    if (a.data) setAll(bestPerName(a.data as LbRow[]).slice(0, 20))
    const w = await supabase.from('perfect10_scores').select('display_name, score, created_at').gte('created_at', weekStartIso()).order('score', { ascending: false }).limit(1000)
    if (w.error) { setHasWeek(false); setBoard('all') } else setWeekly(bestPerName((w.data ?? []) as LbRow[]).slice(0, 20))
  }, [])
  useEffect(() => { if (phase === 'lobby' || phase === 'over') loadBoards() }, [phase, loadBoards])

  const deal = useCallback((used: Set<string>) => {
    const pool = PLAYERS.filter(p => !used.has(p.id))
    const target = pool[Math.floor(Math.random() * pool.length)]
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setDeck(null)
    if (reduce) { setDeck(target); return }
    let n = 0
    const tick = () => {
      n++
      if (n < 9) { setShuffle(pool[Math.floor(Math.random() * pool.length)].name); timers.current.push(setTimeout(tick, 40 + n * 6)) }
      else { setShuffle(null); setDeck(target) }
    }
    tick()
  }, [])

  const start = useCallback(() => {
    clearTimers()
    setSlots(Array(N).fill(null)); setStep(0); setSaved(false); setNewBest(false); setMenu(false)
    setPhase('play'); setSpin(x => x + 1)
    deal(new Set())
  }, [deal])

  // ?play=1 (Play in the home page card) starts straight away. Read after commit: on a client navigation the URL
  // isn't updated yet while the page first renders. Kept in state so React's dev remount can't strand the deal.
  const [autoPlay, setAutoPlay] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!embedded && new URLSearchParams(window.location.search).get('play') === '1') setAutoPlay(true)
  }, [embedded])
  useEffect(() => {
    if (!autoPlay) return
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname)
    start()
  }, [autoPlay, start])

  const total = slots.reduce((t, p, i) => t + (p ? p[CATEGORIES[i].key] : 0), 0)

  function finish(final: (P10Player | null)[]) {
    setPhase('reveal'); setStep(0)
    const sum = final.reduce((t, p, i) => t + (p ? p[CATEGORIES[i].key] : 0), 0)
    for (let i = 1; i <= N; i++) timers.current.push(setTimeout(() => setStep(i), 180 * i))
    timers.current.push(setTimeout(() => {
      setPhase('over')
      const prev = Number(localStorage.getItem(BEST_KEY)) || 0
      if (sum > prev) { localStorage.setItem(BEST_KEY, String(sum)); setBest(sum); setNewBest(prev > 0) }
      const n = (localStorage.getItem(NAME_KEY) ?? '').trim()
      if (n) save(n, final, sum)
    }, 180 * N + 250))
  }

  function place(i: number) {
    if (phase !== 'play' || !deck || slots[i]) return
    const next = [...slots]; next[i] = deck
    setSlots(next); setDeck(null)
    const used = new Set(next.filter(Boolean).map(p => p!.id))
    if (used.size >= N) finish(next)
    else timers.current.push(setTimeout(() => deal(used), 160))
  }

  async function save(n: string, final = slots, sum = total) {
    if (saving) return
    setSaving(true)
    const { error } = await supabase.from('perfect10_scores').insert({
      display_name: n, score: sum,
      assignments: final.map((p, i) => ({ category: CATEGORIES[i].key, player: p?.name ?? null, score: p ? p[CATEGORIES[i].key] : 0 })),
    })
    setSaving(false)
    if (!error) { localStorage.setItem(NAME_KEY, n); setName(n); setSaved(true); loadBoards() }
  }

  function share() {
    const lines = CATEGORIES.map((c, i) => { const v = slots[i]?.[c.key] ?? 0; return `${v >= 95 ? '🟩' : v >= 85 ? '🟨' : v >= 75 ? '🟧' : '🟥'} ${c.short} ${v}` })
    const text = `Perfect 10: ${total}/1000\n\n${lines.join('\n')}\n\ntopbinsfooty.com/perfect10`
    if (navigator.share) navigator.share({ text }).catch(() => {})
    else navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) })
  }

  keyHandler.current = (e) => {
    if (e.target instanceof HTMLInputElement) return
    if (e.key === 'r' || e.key === 'R') { if (phase !== 'lobby') start(); return }
    const n = e.key === '0' ? 9 : Number(e.key) - 1
    if (n >= 0 && n < N) place(n)
  }
  useEffect(() => { const h = (e: KeyboardEvent) => keyHandler.current(e); document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h) }, [])

  const rows = board === 'week' ? weekly : all
  const mine = name.trim().toLowerCase()
  const myPos = mine ? rows.findIndex(r => r.display_name.trim().toLowerCase() === mine) + 1 : 0

  const lb = (limit: number, extra?: boolean) => {
    const shown = rows.slice(0, limit)
    const slot = phase === 'over' && !saved ? rows.filter(r => r.score > total).length : -1
    return (
      <div className={k.group + ' ' + k.lbCompact}>
        {!rows.length && slot < 0 && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>{board === 'week' ? 'No scores yet this week. Be the first.' : 'No scores yet.'}</span></div>}
        {shown.map((r, i) => {
          const me = !!mine && r.display_name.trim().toLowerCase() === mine
          return (
            <Fragment key={i}>
              {slot === i && thisGame(i + 1)}
              <div className={k.row + (me ? ' ' + k.me : '')}>
                <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
                <span className={k.rowT}>{r.display_name}</span>
                <span className={k.rowV} data-me={me || undefined}>{r.score}</span>
              </div>
            </Fragment>
          )
        })}
        {slot >= shown.length && <>{rows.length > shown.length && <div className={k.gap}>…</div>}{thisGame(slot + 1)}</>}
        {extra && rows.length > 5 && <Row label={showAll ? 'Show less' : `Top ${rows.length}`} chevron open={showAll} onClick={() => setShowAll(v => !v)} />}
      </div>
    )
  }
  const thisGame = (pos: number) => (
    <div className={k.row + ' ' + k.me}><span className={k.pos}>{pos > 20 ? '20+' : pos}</span><span className={k.rowT}>This game</span><span className={k.rowV} data-me>{total}</span></div>
  )
  const toggle = hasWeek ? <Seg label="Leaderboard period" value={board} onChange={setBoard} options={[{ v: 'week', l: 'This week' }, { v: 'all', l: 'All time' }]} /> : undefined

  // ── Lobby ──────────────────────────────────────────────────────────────────
  if (phase === 'lobby') {
    const demo = [97, 92, 88, 99, 85, 74, 81, 90, 96, 79]
    const Shell = embedded ? Embedded : Page
    return (
      <Shell>
        {!embedded && <Title title="Perfect 10" sub="Build the perfect footballer, one legend per skill. Ratings stay hidden until the end." />}
        <Hero play={embedded ? embedded.onPlay : start} text={<>10 legends, 10 skills.<br />Max score 1000.</>}>
          <div className={s.heroRadar}><Radar values={demo} size={180} /></div>
        </Hero>
        <Group label="Options">
          <HowTo open={how} onToggle={() => setHow(v => !v)}>
            <p>You&apos;re dealt a legend. Place them in one of 10 skills: finishing, pace, heading and so on. Each skill takes one player.</p>
            <p>Their real rating in that skill (out of 100) counts, but you only see the ratings once all 10 are placed. Highest total wins.</p>
            <p>Hate the deal? Restart is one tap (or R). On a keyboard, 1 to 9 and 0 place the player.</p>
          </HowTo>
          {best > 0 && <Row icon="trophy" label="Your best" value={best} />}
        </Group>
        {(all.length > 0) && <>
          <div className={k.secRow}><h2 className={k.sec}>Leaderboard{myPos ? ` · you're #${myPos}` : ''}</h2>{toggle}</div>
          {lb(showAll ? rows.length : 5, true)}
        </>}
      </Shell>
    )
  }

  // ── Game + game over ───────────────────────────────────────────────────────
  const over = phase === 'over'
  const filled = slots.filter(Boolean).length
  const values = slots.map((p, i) => p ? p[CATEGORIES[i].key] : 0)
  return (
    <Page>
      <div className={k.hud}>
        <div className={k.hudMain}>
          <div className={k.hudStep}>{over ? verdict(total) : phase === 'reveal' ? 'Revealing…' : `Player ${Math.min(filled + 1, N)} of ${N}`}</div>
          <div className={k.hudLine}>
            <span className={k.hudScore}>{over || phase === 'reveal' ? values.slice(0, step).reduce((a, b) => a + b, 0) : '???'}</span>
            <span className={k.hudPb} data-pb={(over && newBest) || undefined}>{over && newBest ? 'new best!' : best ? `best ${best}` : '/ 1000'}</span>
          </div>
        </div>
        <button type="button" className={k.restartBtn + (over ? ' ' + s.again : '')} onClick={start} aria-label={over ? 'Play again (R)' : 'Restart (R)'}>
          <span className={k.restartIco} key={spin} data-spin><Icon name="restart" size={17} /></span>{over ? 'Play again' : 'Restart'}
        </button>
        <div className={k.menuWrap}>
          <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="dots" /></button>
          {menu && <div className={k.menu}>
            <Row icon="share" label={copied ? 'Copied' : 'Share result'} onClick={() => { setMenu(false); share() }} />
            <Row icon="list" label="Back to lobby" onClick={() => { clearTimers(); setPhase('lobby'); setMenu(false) }} />
          </div>}
        </div>
      </div>

      {/* Player on deck while playing; at the end the web stays and the save card sits above the board */}
      {!over && (
        <div className={s.deck} aria-live="polite">
          {deck ? <span className={s.deckName} key={deck.id}>{deck.name}</span>
            : shuffle ? <span className={s.deckShuffle}>{shuffle}</span>
            : <span className={s.deckShuffle}>{phase === 'reveal' ? 'Full time' : ''}</span>}
        </div>
      )}

      <Web slots={slots} step={step} revealing={phase !== 'play'} deck={phase === 'play' ? deck : null} onPick={place} />

      {over && (name && saved ? (
        <div className={s.deck + ' ' + s.savedNote}><span className={s.deckNote}>Saved to the leaderboard as <b>{name}</b></span></div>
      ) : (
        <form className={s.deck + ' ' + s.saveCard} onSubmit={e => { e.preventDefault(); const n = draft.trim(); if (n) save(n) }}>
          <input className={s.saveInput} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Name to save your score" maxLength={20} aria-label="Your name" />
          <button className={k.btn + ' ' + s.saveBtn} disabled={!draft.trim() || saving}>{saving ? '…' : 'Save'}</button>
        </form>
      ))}

      {over && <>
        <div className={k.secRow}><h2 className={k.sec}>Leaderboard</h2>{toggle}</div>
        {lb(5)}
      </>}
    </Page>
  )
}

function Embedded({ children }: { children: ReactNode }) { return <div className={k.embed}>{children}</div> }
