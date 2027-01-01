'use client'
// Perfect Player (was Perfect 10; the route, table and code names keep perfect10) — the Ultimate Club design language: a dealt player card and a web of ten skills you tap to place
// them in, ratings hidden until the end, when the web fills round with each score. Restart is one tap.
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { PLAYERS, CATEGORIES, type P10Player } from '@/lib/perfect10-players'
import { Page, Title, Group, Row, HowTo, Seg, Icon, k } from './ui/kit'
import s from './Perfect10.module.css'
import { deviceId } from '@/lib/daily-run/device'
import { fillEmptyName } from '@/lib/daily-run/name'
import { dailyTop, type DailyRow } from '@/lib/daily-run/top'
import { RunBar } from './daily-run/RunBar'
import { RunPopout } from './daily-run/RunPopout'
import { DailyIntro } from './daily-run/DailyIntro'
import { clearDailyCoverSoon } from './daily-run/DailyLinkCover'

type LbRow = { display_name: string; score: number; created_at?: string }
type Phase = 'lobby' | 'play' | 'reveal' | 'over'
const N = CATEGORIES.length
const BEST_KEY = 'perfect10_best'
const NAME_KEY = 'perfect10_name'

// Rating bands: same palette as Minimise, reversed (high is good here)
const band = (v: number) => v >= 95 ? '1' : v >= 88 ? '2' : v >= 80 ? '3' : v >= 70 ? '4' : 'out'
const verdict = (t: number) => t >= 950 ? 'World class' : t >= 900 ? 'Great' : t >= 850 ? 'Good' : t >= 800 ? 'Decent' : t >= 750 ? 'Squad player' : 'Stinker'

// Today's game: one deck for everyone, served and scored by /api/daily/p10 one player at a time
type DailyView = {
  date: string; picks: { id: string; category: string }[]; total: number; index: number; finished: boolean
  card: { id: string; name: string } | null; score: number | null; board?: DailyRow[]; name?: string | null
}
const DAILY_API = '/api/daily/p10'
const postDaily = (body: object) => fetch(DAILY_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const BY_ID = new Map(PLAYERS.map(p => [p.id, p]))
// The web's slots, rebuilt from the server's picks (each skill used once)
function slotsFromPicks(picks: DailyView['picks']): (P10Player | null)[] {
  const out: (P10Player | null)[] = Array(N).fill(null)
  for (const p of picks) { const i = CATEGORIES.findIndex(c => c.key === p.category); if (i >= 0) out[i] = BY_ID.get(p.id) ?? null }
  return out
}
const NEW_DAY = 'A new day’s players are out. Loading them…'
// Leaving the daily drops ?play=daily (and keeps any other params, such as the run's)
function leaveDailyUrl() {
  const q = new URLSearchParams(window.location.search)
  if (!q.has('play')) return
  q.delete('play')
  window.history.replaceState(null, '', window.location.pathname + (q.size ? `?${q}` : ''))
}
// Today's board: the top 5 plus your row; before your name is saved, this game slots in where it ranks
function DailyBoard({ rows, score }: { rows: DailyRow[]; score: number }) {
  const top = dailyTop(rows, score, false)
  return (
    <div className={k.group + ' ' + k.lbCompact}>
      {top.map((r, i) => (
        <Fragment key={r.key}>
          {i > 0 && r.pos > top[i - 1].pos + 1 && <div className={k.gap}>…</div>}
          <div className={k.row + (r.mine ? ' ' + k.me : '')}>
            <span className={k.pos} data-top={r.pos <= 3 || undefined}>{r.pos}</span>
            <span className={k.rowT}>{r.name}</span>
            <span className={k.rowV} data-me={r.mine || undefined}>{r.score}</span>
          </div>
        </Fragment>
      ))}
    </div>
  )
}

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

// embedded: the lobby shown inside the landing page's card; Play goes to /perfect10?play=1, which starts straight away,
// and Today's game to /perfect10?play=daily, which opens the daily
export default function Perfect10({ embedded }: { embedded?: { onPlay: (mode?: string) => void } }) {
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
  // Today's game: the server's view is the only source of truth for the deck, the picks and the score
  const [daily, setDaily] = useState(false)
  const [dv, setDv] = useState<DailyView | null>(null)
  const [dailyBusy, setDailyBusy] = useState(false)
  const [dailyError, setDailyError] = useState('')
  const [dailyFailed, setDailyFailed] = useState(false)   // a GET failed: offer Try again
  const [dailyDraft, setDailyDraft] = useState('')
  const [dailySaving, setDailySaving] = useState(false)
  const dvRef = useRef<DailyView | null>(null)   // the latest view, for handlers awaiting the server
  const busyRef = useRef(false)                  // set synchronously, so a double tap can't send two picks
  const nameBusyRef = useRef(false)
  // Bumped whenever a game opens or the lobby shows: a daily request that returns after that leaves the screen alone
  const sessionRef = useRef(0)
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {})

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  useEffect(() => () => clearTimers(), [])
  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) ?? '')
    setBest(Number(localStorage.getItem(BEST_KEY)) || 0)
  }, [])

  const loadBoards = useCallback(async () => {
    const r = await fetch('/api/perfect10').then(res => res.ok ? res.json() : null).catch(() => null) as { all: LbRow[]; weekly: LbRow[] | null } | null
    if (!r) return
    setAll(bestPerName(r.all).slice(0, 20))
    if (!r.weekly) { setHasWeek(false); setBoard('all') } else setWeekly(bestPerName(r.weekly).slice(0, 20))
  }, [])
  useEffect(() => { if (phase === 'lobby' || (phase === 'over' && !daily)) loadBoards() }, [phase, daily, loadBoards])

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
    sessionRef.current++
    clearTimers()
    leaveDailyUrl(); setDaily(false); setDailyError(''); setDailyFailed(false)
    setSlots(Array(N).fill(null)); setStep(0); setSaved(false); setNewBest(false); setMenu(false)
    setPhase('play'); setSpin(x => x + 1)
    deal(new Set())
  }, [deal])

  const setView = useCallback((v: DailyView) => { dvRef.current = v; setDv(v) }, [])
  // Today's game: names shuffle while the server deals the next player (the free-play shuffle, open-ended)
  const waitRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopWaitShuffle = useCallback(() => {
    // only its own shuffle: free play's deal uses the same name line
    if (waitRef.current) { clearInterval(waitRef.current); waitRef.current = null; setShuffle(null) }
  }, [])
  const waitShuffle = useCallback((used: Set<string>) => {
    if (waitRef.current) clearInterval(waitRef.current)
    waitRef.current = null
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const pool = PLAYERS.filter(p => !used.has(p.id))
    const tick = () => setShuffle(pool[Math.floor(Math.random() * pool.length)].name)
    tick()
    waitRef.current = setInterval(tick, 60)
  }, [])
  useEffect(() => { if (!daily || dailyFailed || dv?.card || dv?.finished) stopWaitShuffle() }, [daily, dailyFailed, dv, stopWaitShuffle])
  useEffect(() => () => { if (waitRef.current) clearInterval(waitRef.current) }, [])
  // Today's view for this device: the card to play, or the finished board
  const loadDaily = useCallback(async (): Promise<DailyView> => {
    const r = await fetch(`${DAILY_API}?device=${deviceId()}`)
    if (!r.ok) throw new Error(`daily ${r.status}`)
    const v = await r.json() as DailyView
    setView(v)
    return v
  }, [setView])
  // For the lobby button (Today's game, or Done ✓ · score); opening the daily loads it again
  useEffect(() => { loadDaily().catch(() => {}) }, [loadDaily])

  // ?play=1 (Play in the home page card) starts straight away; ?play=daily opens today's game. Read after commit:
  // on a client navigation the URL isn't updated yet while the page first renders. Kept in state so React's dev
  // remount can't strand the deal.
  const [autoPlay, setAutoPlay] = useState<null | 'free' | 'daily'>(null)
  useEffect(() => {
    const play = embedded ? null : new URLSearchParams(window.location.search).get('play')
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (play === '1') setAutoPlay('free')
    else if (play === 'daily') setAutoPlay('daily')
  }, [embedded])

  // The latest start functions, so the effect below runs once per request rather than every render
  const starters = useRef({ start, startDaily })
  useEffect(() => { starters.current = { start, startDaily } })
  useEffect(() => {
    if (!autoPlay) return
    setAutoPlay(null)
    if (autoPlay === 'daily') { starters.current.startDaily(); clearDailyCoverSoon(); return }
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname)
    starters.current.start()
  }, [autoPlay])

  // ── Today's game ─────────────────────────────────────────────────────────────
  // ?play=daily stays in the address, so a reload mid-game comes straight back to the same player
  function startDaily() {
    sessionRef.current++
    clearTimers()
    setDaily(true); setMenu(false); setNewBest(false)
    // Show the view already loaded for the lobby (if any) while the fresh one comes in
    if (dvRef.current) showView(dvRef.current, sessionRef.current)
    else { setStep(0); setPhase('play'); waitShuffle(new Set()) }
    const q = new URLSearchParams(window.location.search)
    if (q.get('play') !== 'daily') { q.set('play', 'daily'); window.history.replaceState(null, '', `${window.location.pathname}?${q}`) }
    window.scrollTo({ top: 0 })
    return reloadDaily()
  }

  // Load the view and show it: the next player, or the finished web and board (no reveal for a game already done)
  async function reloadDaily() {
    const sid = sessionRef.current
    setDailyFailed(false); setDailyError('')
    try {
      const v = await loadDaily()
      if (!showView(v, sid)) return
      if (v.finished) await nameFinished(v)
    } catch { if (live(sid)) setDailyFailed(true) }
  }
  const live = (sid: number) => sessionRef.current === sid
  // Show a view, only if the daily it was asked for is still open (false when the player has moved on)
  function showView(v: DailyView, sid: number) {
    if (!live(sid)) return false
    clearTimers()
    if (v.finished) { setStep(N); setPhase('over') } else { setStep(0); setPhase('play') }
    return true
  }
  // After a new-day 409: load today's view, or offer Try again if that load fails
  async function moveToNewDay(sid: number) {
    setDailyError(NEW_DAY)
    try {
      const v = await loadDaily()
      if (!live(sid)) return
      showView(v, sid)
      setDailyError('')
    } catch {
      if (!live(sid)) return
      setDailyError(''); setDailyFailed(true)
    }
  }

  // A finished entry with no name: borrow the name from another game, else the form asks for one
  async function nameFinished(v: DailyView) {
    if (v.name) return
    fillEmptyName(NAME_KEY, key => localStorage.getItem(key), (key, val) => localStorage.setItem(key, val))
    const known = localStorage.getItem(NAME_KEY)?.trim()
    if (!known) return
    setName(known)
    await saveDailyName(known)
  }

  async function saveDailyName(raw: string) {
    const n = raw.trim(), v = dvRef.current, sid = sessionRef.current
    if (!n || !v || nameBusyRef.current) return
    nameBusyRef.current = true; setDailySaving(true); setDailyError('')
    try {
      const r = await postDaily({ device: deviceId(), date: v.date, name: n })
      const j = await r.json().catch(() => ({}))
      if (r.ok) {
        localStorage.setItem(NAME_KEY, n); setName(n)
        if (dvRef.current?.date === v.date) setView({ ...v, name: n })
        await loadDaily().catch(() => {})   // the board with your name on it; the save already counted
      } else if (!live(sid)) {
        // the player has left the daily: nothing to show
      } else if (r.status === 409 && j.error === 'new-day') {
        // Yesterday's entry can't be named now: move on to today's game
        await moveToNewDay(sid)
      } else setDailyError(r.status === 400 ? 'Try a different name.' : 'Couldn’t save your name. Try again.')
    } catch { if (live(sid)) setDailyError('Couldn’t reach the server. Try again.') }
    nameBusyRef.current = false; setDailySaving(false)
  }

  async function placeDaily(i: number) {
    const v = dvRef.current
    if (busyRef.current || dailyFailed || phase !== 'play' || !v || v.finished || !v.card || slotsFromPicks(v.picks)[i]) return
    busyRef.current = true; setDailyBusy(true); setDailyError('')
    const sid = sessionRef.current
    // Place the player at once and shuffle names for the next one while the server saves and deals
    const placed: DailyView = { ...v, picks: [...v.picks, { id: v.card.id, category: CATEGORIES[i].key }], index: v.index + 1, card: null }
    setView(placed)
    if (placed.index < N) waitShuffle(new Set(placed.picks.map(p => p.id)))
    try { await sendPick(v, i, sid) } catch { if (live(sid)) setDailyError('Couldn’t reach the server. Try again.') }
    // No reply replaced the early placement (refused or unreachable): back to the card as the server has it
    if (dvRef.current === placed) { setView(v); stopWaitShuffle() }
    busyRef.current = false; setDailyBusy(false)
  }
  // One placement: the next player comes only from the server's reply
  async function sendPick(v: DailyView, i: number, sid: number) {
    const r = await postDaily({ device: deviceId(), date: v.date, index: v.index, pick: { category: CATEGORIES[i].key } })
    const j = await r.json().catch(() => ({}))
    if (r.ok || (r.status === 409 && j.error === 'stale')) {
      // A stale pick (already placed) resyncs from the view the 409 returns
      const next = j as DailyView
      setView(next)   // still true after leaving: the lobby button reads it
      if (!next.finished || !live(sid)) return
      if (r.ok) revealDaily()
      else showView(next, sid)
      // The finished view carries today's board and your name; fetched while the web fills
      try {
        const full = await loadDaily()
        if (live(sid)) await nameFinished(full)
      } catch { if (live(sid)) setDailyFailed(true) }
    } else if (!live(sid)) {
      // the player has left the daily: nothing to show
    } else if (r.status === 409 && j.error === 'new-day') {
      await moveToNewDay(sid)
    } else {
      setDailyError(r.status >= 500 ? 'Couldn’t save that pick. Try again.' : 'That pick didn’t count. Try again.')
    }
  }
  // The same reveal as free play, spoke by spoke, from the server's picks
  function revealDaily() {
    clearTimers()
    setPhase('reveal'); setStep(0)
    for (let i = 1; i <= N; i++) timers.current.push(setTimeout(() => setStep(i), 180 * i))
    timers.current.push(setTimeout(() => setPhase('over'), 180 * N + 250))
  }

  function backToLobby() {
    sessionRef.current++
    clearTimers(); setPhase('lobby'); setMenu(false)
    if (daily) { leaveDailyUrl(); setDaily(false); setDailyError(''); setDailyFailed(false); loadDaily().catch(() => {}) }
  }

  // One set of slots and deck for the screen below: the server's view in the daily, local state in free play
  // (a daily whose view hasn't loaded shows an empty web, never the free-play deal)
  const shownSlots = daily ? slotsFromPicks(dv?.picks ?? []) : slots
  const shownDeck = daily ? (dv?.card ? (BY_ID.get(dv.card.id) ?? null) : null) : deck

  const total = shownSlots.reduce((t, p, i) => t + (p ? p[CATEGORIES[i].key] : 0), 0)
  // The score shown at the end: the server's in the daily
  const finalScore = daily ? (dv?.score ?? total) : total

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
    if (daily) { placeDaily(i); return }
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
    const ok = await fetch('/api/perfect10', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        display_name: n, score: sum,
        assignments: final.map((p, i) => ({ category: CATEGORIES[i].key, player: p?.name ?? null, score: p ? p[CATEGORIES[i].key] : 0 })),
      }),
    }).then(res => res.ok).catch(() => false)
    setSaving(false)
    if (ok) { localStorage.setItem(NAME_KEY, n); setName(n); setSaved(true); loadBoards() }
  }

  function share() {
    const lines = CATEGORIES.map((c, i) => { const v = shownSlots[i]?.[c.key] ?? 0; return `${v >= 95 ? '🟩' : v >= 85 ? '🟨' : v >= 75 ? '🟧' : '🟥'} ${c.short} ${v}` })
    const text = `Perfect Player${daily ? ' · today' : ''}: ${finalScore}/1000\n\n${lines.join('\n')}\n\ntopbinsfooty.com/perfect10`
    if (navigator.share) navigator.share({ text }).catch(() => {})
    else navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) })
  }

  keyHandler.current = (e) => {
    if (e.target instanceof HTMLInputElement) return
    if (e.key === 'r' || e.key === 'R') { if (phase !== 'lobby' && !daily) start(); return }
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
        {!embedded && <RunPopout />}
        {!embedded && <Title title="Perfect Player" sub="Build the perfect footballer, one legend per skill. Ratings stay hidden until the end." />}
        <section className={k.hero} aria-label="New game">
          <div className={s.heroRadar}><Radar values={demo} size={180} /></div>
          <div className={k.heroFoot}>
            <div className={k.heroText}>10 legends, 10 skills.<br />Max score 1000.</div>
            <span className={s.heroBtns}>
              <button type="button" className={k.btn + ' ' + s.heroBtn} onClick={() => embedded ? embedded.onPlay() : start()}>Play</button>
              <button type="button" className={k.btn + ' ' + s.heroBtn + ' ' + s.dailyBtn} onClick={() => embedded ? embedded.onPlay('daily') : startDaily()}>
                {dv?.finished ? `Done ✓ · ${dv.score}` : 'Today’s game'}
              </button>
            </span>
          </div>
        </section>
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
  const filled = shownSlots.filter(Boolean).length
  const values = shownSlots.map((p, i) => p ? p[CATEGORIES[i].key] : 0)
  const stepLabel = phase === 'reveal' ? 'Revealing…'
    : daily ? (over ? `Today · ${verdict(finalScore)}` : `Today’s game · ${Math.min(filled + 1, N)} of ${N}`)
    : over ? verdict(total) : `Player ${Math.min(filled + 1, N)} of ${N}`
  return (
    <Page>
      {daily && !over && phase === 'play' && <DailyIntro game="p10" title="Perfect Player">
        You&apos;re dealt 10 legends, one at a time. Put each in one of 10 skills, and their real rating there counts. Ratings show once all 10 are placed. Highest total wins.
      </DailyIntro>}
      <div className={k.hud}>
        <div className={k.hudMain}>
          <div className={k.hudStep}>{stepLabel}</div>
          <div className={k.hudLine}>
            <span className={k.hudScore}>{over && daily ? finalScore : over || phase === 'reveal' ? values.slice(0, step).reduce((a, b) => a + b, 0) : '???'}</span>
            <span className={k.hudPb} data-pb={(!daily && over && newBest) || undefined}>{daily ? '/ 1000' : over && newBest ? 'new best!' : best ? `best ${best}` : '/ 1000'}</span>
          </div>
        </div>
        {!daily && (
          <button type="button" className={k.restartBtn + (over ? ' ' + s.again : '')} onClick={start} aria-label={over ? 'Play again (R)' : 'Restart (R)'}>
            <span className={k.restartIco} key={spin} data-spin><Icon name="restart" size={17} /></span>{over ? 'Play again' : 'Restart'}
          </button>
        )}
        {daily && over && (
          <button type="button" className={k.restartBtn + ' ' + s.again} onClick={start} aria-label="Free play with 10 random legends">
            <span className={k.restartIco}><Icon name="restart" size={17} /></span>Free play
          </button>
        )}
        <div className={k.menuWrap}>
          <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="dots" /></button>
          {menu && <div className={k.menu}>
            {(!daily || over) && <Row icon="share" label={copied ? 'Copied' : 'Share result'} onClick={() => { setMenu(false); share() }} />}
            <Row icon="list" label="Back to lobby" onClick={backToLobby} />
          </div>}
        </div>
      </div>

      {/* Player on deck while playing; at the end the web stays and the save card sits above the board */}
      {!over && (daily && dailyFailed && phase === 'play' ? (
        <div className={s.deck + ' ' + s.retryCard} role="alert">
          <span className={s.deckNote}>Couldn’t load today’s game.</span>
          <button type="button" className={s.retryBtn} onClick={() => { reloadDaily() }}>Try again</button>
        </div>
      ) : (
        <div className={s.deck} aria-live="polite">
          {shownDeck ? <span className={s.deckName} key={shownDeck.id}>{shownDeck.name}</span>
            : shuffle ? <span className={s.deckShuffle}>{shuffle}</span>
            : <span className={s.deckShuffle}>{phase === 'reveal' ? 'Full time' : daily && !dv ? '…' : ''}</span>}
        </div>
      ))}

      <Web slots={shownSlots} step={step} revealing={phase !== 'play'} deck={phase === 'play' && !(daily && (dailyBusy || dailyFailed)) ? shownDeck : null} onPick={place} />

      {daily && !over && dailyError && <p className={s.dailyError} role="alert">{dailyError}</p>}

      {daily && over && dv && <>
        {dv.name ? (
          <div className={s.deck + ' ' + s.savedNote}><span className={s.deckNote}>On today’s board as <b>{dv.name}</b></span></div>
        ) : (
          <form className={s.deck + ' ' + s.saveCard} onSubmit={e => { e.preventDefault(); saveDailyName(dailyDraft) }}>
            <input className={s.saveInput} value={dailyDraft} onChange={e => setDailyDraft(e.target.value)} placeholder="Name for today’s board" maxLength={20} aria-label="Your name, for today’s board" />
            <button className={k.btn + ' ' + s.saveBtn} disabled={!dailyDraft.trim() || dailySaving}>{dailySaving ? '…' : 'Save'}</button>
          </form>
        )}
        {/* An error takes the heading's place, so the board still fits without scrolling */}
        <div className={k.secRow + ' ' + s.dailySec}>
          {dailyError ? <h2 className={k.sec + ' ' + s.secError} role="alert">{dailyError}</h2>
            : dailyFailed ? <>
              <h2 className={k.sec + ' ' + s.secError} role="alert">Couldn’t load today’s board.</h2>
              <button type="button" className={s.retryBtn} onClick={() => { reloadDaily() }}>Try again</button>
            </>
            : <h2 className={k.sec}>Today’s board</h2>}
        </div>
        {dv.board && <DailyBoard rows={dv.board} score={finalScore} />}
        <RunBar current="p10" />
      </>}

      {!daily && over && (name && saved ? (
        <div className={s.deck + ' ' + s.savedNote}><span className={s.deckNote}>Saved to the leaderboard as <b>{name}</b></span></div>
      ) : (
        <form className={s.deck + ' ' + s.saveCard} onSubmit={e => { e.preventDefault(); const n = draft.trim(); if (n) save(n) }}>
          <input className={s.saveInput} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Name to save your score" maxLength={20} aria-label="Your name" />
          <button className={k.btn + ' ' + s.saveBtn} disabled={!draft.trim() || saving}>{saving ? '…' : 'Save'}</button>
        </form>
      ))}

      {!daily && over && <>
        <div className={k.secRow}><h2 className={k.sec}>Leaderboard</h2>{toggle}</div>
        {lb(5)}
      </>}
    </Page>
  )
}

function Embedded({ children }: { children: ReactNode }) { return <div className={k.embed}>{children}</div> }
