'use client'
import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Page, Title, Group, Row, HowTo, Icon, k } from '@/components/ui/kit'
import d from './FplDraft.module.css'
import PitchView, { pitchName, type PitchSlot } from './PitchView'
import SquadPanel from './SquadPanel'
import type { FplPlayer } from './PlayerCard'
import { allowedPositions, countByPosition, pickRounds, type Position, type TeamSeason } from '@/lib/fpl-draft/rules'
import { squadFromPicks, roundsFromPicks, isFresher, type DailyPick } from '@/lib/fpl-draft/daily'
import { deviceId as dailyDeviceId } from '@/lib/daily-run/device'
import { fillEmptyName } from '@/lib/daily-run/name'
import { dailyTop, type DailyRow } from '@/lib/daily-run/top'
import { RunBar } from '../daily-run/RunBar'
import { RunPopout } from '../daily-run/RunPopout'
import { DailyIntro } from '../daily-run/DailyIntro'
import { clearDailyCoverSoon } from '../daily-run/DailyLinkCover'

// ── Types ───────────────────────────────────────────────────────────────────

type GameState = 'loading' | 'name-entry' | 'no-data' | 'lobby' | 'spinning' | 'playing' | 'end'
type LeaderboardEntry = { device_id: string; name: string; best_score: number }

const LS_NAME = 'fpl_draft_name'
const LS_DEVICE_ID = 'fpl_draft_device_id'
const LS_BEST = 'fpl_draft_best'

// ── Utilities ───────────────────────────────────────────────────────────────

function makeDeviceId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

// Always emit max possible slots — PitchView trims based on viable formations
const MAX_SLOTS: Record<Position, number> = { GKP: 1, DEF: 5, MID: 5, FWD: 3 }

function buildSlots(picks: FplPlayer[], revealAll = false): PitchSlot[] {
  const byPos: Record<Position, FplPlayer[]> = { GKP: [], DEF: [], MID: [], FWD: [] }
  for (const p of picks) byPos[p.position].push(p)
  const slots: PitchSlot[] = []
  for (const pos of ['GKP', 'DEF', 'MID', 'FWD'] as Position[]) {
    for (let i = 0; i < MAX_SLOTS[pos]; i++) {
      const player = byPos[pos][i] ?? null
      slots.push({ position: pos, player, revealed: revealAll && !!player })
    }
  }
  return slots
}

// ── Today's game ────────────────────────────────────────────────────────────
// One draft for everyone, dealt and scored by /api/daily/fpl one round at a time. The server's view is the
// only source of truth for the round, the picks and the score; free play (/api/fpl-draft) is separate.
type DailyView = {
  date: string; picks: DailyPick[]; total: number; index: number; finished: boolean
  card: TeamSeason | null; score: number | null; board?: DailyRow[]; name?: string | null
}
const DAILY_API = '/api/daily/fpl'
const postDaily = (body: object) => fetch(DAILY_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const NEW_DAY = 'A new day’s draft is out. Loading it…'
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

// ── Component ───────────────────────────────────────────────────────────────

export default function FplDraftGame() {
  const router = useRouter()
  const [state, setState] = useState<GameState>('loading')
  const [howOpen, setHowOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [allPlayers, setAllPlayers] = useState<FplPlayer[]>([])
  const [rounds, setRounds] = useState<TeamSeason[]>([])
  const [picks, setPicks] = useState<FplPlayer[]>([])
  const [pickedNames, setPickedNames] = useState<Set<string>>(new Set())
  const [roundIdx, setRoundIdx] = useState(0)
  const [name, setName] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [deviceId, setDeviceId] = useState<string>('')
  const [best, setBest] = useState<number | null>(null)
  const [newBest, setNewBest] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [spinDisplay, setSpinDisplay] = useState<TeamSeason | null>(null)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const allCombosRef = React.useRef<TeamSeason[]>([])
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const clearTimers = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = [] }, [])
  useEffect(() => clearTimers, [clearTimers])
  // Today's game
  const [daily, setDaily] = useState(false)
  const [dv, setDv] = useState<DailyView | null>(null)
  const [dailyError, setDailyError] = useState('')
  const [dailyFailed, setDailyFailed] = useState(false)   // a GET failed: offer Try again
  const [dailyDraft, setDailyDraft] = useState('')
  const [dailySaving, setDailySaving] = useState(false)
  const dvRef = useRef<DailyView | null>(null)   // the latest view, for handlers awaiting the server
  const busyRef = useRef(false)                  // set synchronously, so a double tap can't send two picks
  const nameBusyRef = useRef(false)
  // Bumped whenever a game opens or the lobby shows: a daily request that returns after that leaves the screen alone
  const sessionRef = useRef(0)
  const spunRef = useRef<string | null>(null)    // the daily round (date|index) the slot machine last landed on

  // ── Initial load: data + name/device ──
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch('/data/fpl-players.json', { cache: 'no-cache' })
        const json = await res.json() as { players: FplPlayer[] }
        if (cancelled) return
        setAllPlayers(json.players ?? [])

        // localStorage
        const storedName = localStorage.getItem(LS_NAME) ?? ''
        let storedDevice = localStorage.getItem(LS_DEVICE_ID)
        if (!storedDevice) {
          storedDevice = makeDeviceId()
          localStorage.setItem(LS_DEVICE_ID, storedDevice)
        }
        const storedBest = Number(localStorage.getItem(LS_BEST) ?? '0') || 0
        setDeviceId(storedDevice)
        setBest(storedBest || null)

        if ((json.players ?? []).length === 0) {
          setState('no-data')
          return
        }
        // pre-build all combos for slot machine
        const seen = new Set<string>()
        const combos: TeamSeason[] = []
        for (const p of json.players) {
          const key = `${p.team}|${p.season}`
          if (!seen.has(key)) { seen.add(key); combos.push({ team: p.team, season: p.season }) }
        }
        allCombosRef.current = combos

        if (!storedName) {
          setState('name-entry')
        } else {
          setName(storedName)
          // pass players directly — allPlayers state update hasn't flushed yet
          const newRounds = pickRounds(json.players)
          setRounds(newRounds)
          setState('lobby')
        }
      } catch (err) {
        console.error(err)
        if (!cancelled) setState('no-data')
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  // Fetch leaderboard whenever lobby is shown
  useEffect(() => {
    if (state !== 'lobby' && state !== 'name-entry') return
    fetch('/api/fpl-draft')
      .then(res => res.ok ? res.json() : null)
      .then(r => { if (r) setLeaderboard(r.rows as LeaderboardEntry[]) })
      .catch(() => {})
  }, [state])

  const startGame = useCallback((players?: FplPlayer[]) => {
    sessionRef.current++
    clearTimers()
    const pool = players ?? allPlayers
    const newRounds = pickRounds(pool)
    setRounds(newRounds)
    setPicks([])
    setPickedNames(new Set())
    setRoundIdx(0)
    setNewBest(false)
    setReviewOpen(false)
    setRevealedCount(0)
    setState('lobby')
  }, [allPlayers, clearTimers])

  // The slot machine: spins through random squads and lands on the target (free play's next round, or the daily's card)
  // (the daily starts it open-ended the moment a player is picked; the landing then skips the fast ticks already shown)
  const openSpinRef = useRef(false)
  const spinOpen = useCallback(() => {
    clearTimers()
    const combos = allCombosRef.current
    if (!combos.length) return
    openSpinRef.current = true
    setState('spinning')
    const tick = () => {
      setSpinDisplay(combos[Math.floor(Math.random() * combos.length)])
      timers.current.push(setTimeout(tick, 50))
    }
    tick()
  }, [clearTimers])
  const spinTo = useCallback((target: TeamSeason) => {
    clearTimers()
    const combos = allCombosRef.current
    const fromOpen = openSpinRef.current
    openSpinRef.current = false
    setState('spinning')
    if (!fromOpen) setSpinDisplay(combos[0] ?? target)
    let ticks = fromOpen ? 7 : 0
    const totalTicks = 11
    const spin = () => {
      ticks++
      if (ticks < totalTicks) {
        const random = combos[Math.floor(Math.random() * combos.length)]
        setSpinDisplay(random)
        const delay = ticks < 7 ? 40 : ticks < 10 ? 70 : 130
        timers.current.push(setTimeout(spin, delay))
      } else {
        setSpinDisplay(target)
        timers.current.push(setTimeout(() => setState('playing'), 250))
      }
    }
    timers.current.push(setTimeout(spin, 40))
  }, [clearTimers])
  const beginRound = useCallback((roundIndex: number, roundList: TeamSeason[]) => {
    const target = roundList[roundIndex]
    if (target) spinTo(target)
  }, [spinTo])


  function restartNow() {
    sessionRef.current++
    if (daily) { leaveDailyUrl(); setDaily(false); setDailyError(''); setDailyFailed(false); spunRef.current = null }
    setReviewOpen(false)
    const r = pickRounds(allPlayers)
    setRounds(r); setPicks([]); setPickedNames(new Set()); setRoundIdx(0); setNewBest(false); setRevealedCount(0); setMenuOpen(false)
    beginRound(0, r)
  }

  // ── Today's game ───────────────────────────────────────────────────────
  const byId = useMemo(() => new Map(allPlayers.map(p => [p.id, p])), [allPlayers])
  // Keep the furthest-on view: a GET that comes back late never rolls the screen back
  const setView = useCallback((v: DailyView) => { if (isFresher(dvRef.current, v)) { dvRef.current = v; setDv(v) } }, [])
  // Today's view for this device (the round to play, or the finished board). Returns the latest view kept.
  const loadDaily = useCallback(async (): Promise<DailyView> => {
    const r = await fetch(`${DAILY_API}?device=${dailyDeviceId()}`)
    if (!r.ok) throw new Error(`daily ${r.status}`)
    setView(await r.json() as DailyView)
    return dvRef.current!
  }, [setView])
  // For the lobby button (Today's game, or Done ✓ · score); opening the daily loads it again
  useEffect(() => { loadDaily().catch(() => {}) }, [loadDaily])

  // ?play=daily (the Daily Run's link) opens today's game once the squads have loaded. Read after commit.
  const [autoDaily, setAutoDaily] = useState(false)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('play') === 'daily') setAutoDaily(true)
  }, [])
  const starters = useRef({ startDaily })
  useEffect(() => { starters.current = { startDaily } })
  useEffect(() => {
    if (!autoDaily || (state !== 'lobby' && state !== 'name-entry')) return
    setAutoDaily(false)
    starters.current.startDaily()
    clearDailyCoverSoon()
  }, [autoDaily, state])

  const live = (sid: number) => sessionRef.current === sid
  // ?play=daily stays in the address, so a reload mid-draft comes straight back to the same round
  function startDaily() {
    sessionRef.current++
    clearTimers()
    spunRef.current = null
    setDaily(true); setMenuOpen(false); setNewBest(false); setReviewOpen(false); setDailyError(''); setDailyFailed(false)
    // Show the view already loaded for the lobby (if any) while the fresh one comes in
    if (dvRef.current) showView(dvRef.current, sessionRef.current)
    else { setSpinDisplay(null); setState('spinning') }
    const q = new URLSearchParams(window.location.search)
    if (q.get('play') !== 'daily') { q.set('play', 'daily'); window.history.replaceState(null, '', `${window.location.pathname}?${q}`) }
    window.scrollTo({ top: 0 })
    return reloadDaily()
  }

  // Load the view and show it: the next round, or the finished XI and board (no reveal for a draft already done)
  async function reloadDaily() {
    const sid = sessionRef.current
    setDailyFailed(false); setDailyError('')
    try {
      const v = await loadDaily()
      if (!showView(v, sid)) return
      if (v.finished) await nameFinished(v)
    } catch { if (live(sid)) setDailyFailed(true) }
  }
  // Show a view, only if the daily it was asked for is still open (false when the player has moved on).
  // A new round spins the slot machine onto the server's team and season; the round already shown stays put.
  function showView(v: DailyView, sid: number) {
    if (!live(sid)) return false
    if (v.finished) {
      clearTimers(); spunRef.current = null
      setRevealedCount(v.picks.length); setMenuOpen(false); setState('end')
    } else if (v.card) {
      const key = `${v.date}|${v.index}`
      if (spunRef.current !== key) { spunRef.current = key; spinTo(v.card) }
    }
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
    fillEmptyName(LS_NAME, key => localStorage.getItem(key), (key, val) => localStorage.setItem(key, val))
    const known = localStorage.getItem(LS_NAME)?.trim()
    if (!known) return
    setName(known)
    await saveDailyName(known)
  }

  async function saveDailyName(raw: string) {
    const n = raw.trim(), v = dvRef.current, sid = sessionRef.current
    if (!n || !v || nameBusyRef.current) return
    nameBusyRef.current = true; setDailySaving(true); setDailyError('')
    try {
      const r = await postDaily({ device: dailyDeviceId(), date: v.date, name: n })
      const j = await r.json().catch(() => ({}))
      if (r.ok) {
        localStorage.setItem(LS_NAME, n); setName(n)
        const cur = dvRef.current
        if (cur?.date === v.date) { dvRef.current = { ...cur, name: n }; setDv(dvRef.current) }
        await loadDaily().catch(() => {})   // the board with your name on it; the save already counted
      } else if (!live(sid)) {
        // the player has left the daily: nothing to show
      } else if (r.status === 409 && j.error === 'new-day') {
        // Yesterday's entry can't be named now: move on to today's draft
        await moveToNewDay(sid)
      } else setDailyError(r.status === 400 ? 'Try a different name.' : 'Couldn’t save your name. Try again.')
    } catch { if (live(sid)) setDailyError('Couldn’t reach the server. Try again.') }
    nameBusyRef.current = false; setDailySaving(false)
  }

  async function pickDaily(player: FplPlayer) {
    const v = dvRef.current
    if (busyRef.current || dailyFailed || state !== 'playing' || !v || v.finished || !v.card) return
    // The same checks as free play (and the server): this round's squad, an open position, a name not already in the XI
    const xi = squadFromPicks(v.picks, byId)
    if (player.team !== v.card.team || player.season !== v.card.season) return
    if (!allowedPositions(xi)[player.position]) return
    if (xi.some(p => p.id === player.id || p.name.toLowerCase() === player.name.toLowerCase())) return
    busyRef.current = true; setDailyError('')
    const sid = sessionRef.current
    // Show the pick at once and spin for the next round while the server saves it and deals that round
    const placed: DailyView = { ...v, picks: [...v.picks, { id: `${v.card.team}|${v.card.season}`, playerId: player.id }], index: v.index + 1, card: null }
    setView(placed)
    if (placed.index < 11) spinOpen()
    try { await sendPick(v, player, sid) } catch { if (live(sid)) setDailyError('Couldn’t reach the server. Try again.') }
    // No reply replaced the pick shown early (refused or unreachable): back to the round as the server has it
    if (dvRef.current === placed) {
      setView(v)
      if (live(sid)) { clearTimers(); openSpinRef.current = false; setSpinDisplay(null); setState('playing') }
    }
    busyRef.current = false
  }
  // One pick: the next round comes only from the server's reply
  async function sendPick(v: DailyView, player: FplPlayer, sid: number) {
    const r = await postDaily({ device: dailyDeviceId(), date: v.date, index: v.index, pick: { playerId: player.id } })
    const j = await r.json().catch(() => ({}))
    if (r.ok || (r.status === 409 && j.error === 'stale')) {
      // A stale pick (that round was already played) resyncs from the view the 409 returns
      const next = j as DailyView
      setView(next)   // still true after leaving: the lobby button reads it
      if (!live(sid)) return
      if (!next.finished) { showView(next, sid); return }
      if (r.ok) revealDaily(next.picks.length)
      else showView(next, sid)
      // The finished view carries today's board and your name; fetched while the XI is revealed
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
  // The same full-time reveal as free play, from the server's picks
  function revealDaily(n: number) {
    clearTimers(); spunRef.current = null
    setMenuOpen(false); setReviewOpen(false); setState('end')
    startReveal(n)
  }

  function backToLobby() {
    sessionRef.current++
    clearTimers(); spunRef.current = null; setMenuOpen(false)
    leaveDailyUrl(); setDaily(false); setDailyError(''); setDailyFailed(false)
    setState('lobby')
    loadDaily().catch(() => {})
  }

  // ── Current round data: the server's view in the daily, local state in free play ──
  // (a daily whose view hasn't loaded shows an empty pitch, never the free-play draft)
  const dailyXi = useMemo(() => squadFromPicks(dv?.picks ?? [], byId), [dv, byId])
  const shownPicks = daily ? dailyXi : picks
  const shownRounds = useMemo(() => daily ? roundsFromPicks(dv?.picks ?? []) : rounds, [daily, dv, rounds])
  const shownIdx = daily ? (dv?.index ?? 0) : roundIdx
  const currentRound = daily ? (dv && !dv.finished ? dv.card ?? undefined : undefined) : rounds[roundIdx]
  const pickedIds = useMemo(() => new Set(shownPicks.map(p => p.id)), [shownPicks])
  const shownNames = useMemo(() => daily ? new Set(dailyXi.map(p => p.name.toLowerCase())) : pickedNames, [daily, dailyXi, pickedNames])
  const allowed = useMemo(() => allowedPositions(shownPicks), [shownPicks])

  const currentSquad = useMemo(() => {
    if (!currentRound) return []
    return allPlayers.filter(p => p.team === currentRound.team && p.season === currentRound.season)
  }, [allPlayers, currentRound])

  function handlePick(player: FplPlayer) {
    if (daily) { void pickDaily(player); return }
    if (state !== 'playing') return
    if (pickedIds.has(player.id)) return
    if (pickedNames.has(player.name.toLowerCase())) return
    if (!allowed[player.position]) return
    const nextPicks = [...picks, player]
    setPicks(nextPicks)
    setPickedNames(prev => new Set([...prev, player.name.toLowerCase()]))
    if (nextPicks.length >= 11) {
      finishGame(nextPicks)
    } else {
      const nextIdx = roundIdx + 1
      setRoundIdx(nextIdx)
      beginRound(nextIdx, rounds)
    }
  }

  // ── End game ──
  const totalScore = useMemo(() => picks.reduce((s, p) => s + p.fpl_points, 0), [picks])
  // The score shown at the end: the server's in the daily
  const finalScore = daily ? (dv?.score ?? dailyXi.reduce((s, p) => s + p.fpl_points, 0)) : totalScore

  // Lowest scorer first, biggest haul last: a beat longer before the final one
  function startReveal(n: number) {
    setRevealedCount(0)
    let i = 0
    const tick = () => {
      i++
      setRevealedCount(i)
      if (i < n) timers.current.push(setTimeout(tick, i === n - 1 ? 900 : 420))
    }
    timers.current.push(setTimeout(tick, 600))
  }

  function finishGame(finalPicks: FplPlayer[]) {
    const total = finalPicks.reduce((s, p) => s + p.fpl_points, 0)
    const prevBest = Number(localStorage.getItem(LS_BEST) ?? '0') || 0
    const isNewBest = total > prevBest
    if (isNewBest) {
      localStorage.setItem(LS_BEST, String(total))
      setBest(total)
    }
    setNewBest(isNewBest)
    setMenuOpen(false)
    setState('end')

    // Animate reveal
    startReveal(finalPicks.length)

    // Fetch leaderboard early (before upsert so it shows quickly)
    fetch('/api/fpl-draft')
      .then(res => res.ok ? res.json() : null)
      .then(r => { if (r) setLeaderboard(r.rows as LeaderboardEntry[]) })
      .catch(() => {})

    // Persist to leaderboard (best only)
    void persistScore(total, isNewBest, prevBest)
  }

  async function persistScore(score: number, isNewBest: boolean, prevBest: number) {
    if (!name || !deviceId) return
    setSubmitting(true)
    try {
      // The server keeps this device's best, so a lower score never overwrites a higher one
      if (score <= prevBest && !isNewBest) return
      const res = await fetch('/api/fpl-draft', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_id: deviceId, name, score }),
      })
      if (!res.ok) throw new Error(`save failed: ${res.status}`)
      const { rows } = await res.json()
      setLeaderboard(rows as LeaderboardEntry[])
    } catch (err) {
      console.error('leaderboard upsert', err)
    } finally {
      setSubmitting(false)
    }
  }

  // ── Share ──
  // Replace with the URL of the pinned @topbinsfooty tweet once live
  const TOPBINS_TWEET_URL = 'https://x.com/TopBins_Footy/status/2067538417735578062?s=20'

  function buildShareText() {
    if (daily) return `Today’s FPL Draft, ${finalScore} total.\nSame squads for everyone at topbinsfooty.com/fpl-draft\n#football #worldcup2026 #soccer`
    return `Ultimate FPL draft, ${totalScore} total.\nChallenge me at topbinsfooty.com/fpl-draft\n#football #worldcup2026 #soccer`
  }
  function handleWhatsApp() {
    const text = buildShareText()
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`
    window.open(url, '_blank', 'noopener')
  }
  function handleRetweet() {
    window.open(TOPBINS_TWEET_URL, '_blank', 'noopener')
  }

  // ── Render ──
  // ?play=daily waits on the loading screen rather than flashing the lobby
  if (state === 'loading' || (autoDaily && (state === 'lobby' || state === 'name-entry'))) {
    return <Page><Title title="FPL Draft" sub="Loading the squads…" /></Page>
  }

  if (state === 'no-data') {
    return <Page><Title title="FPL Draft" sub="We're still loading the squads. Pop back shortly and you'll be drafting your ultimate XI." /></Page>
  }

  // Lobby (and first-time name entry): Minimise design language
  if (state === 'name-entry' || state === 'lobby') {
    const needName = state === 'name-entry' || !name
    const play = () => {
      sessionRef.current++
      if (needName) {
        const n = nameInput.trim()
        if (!n) return
        localStorage.setItem(LS_NAME, n); setName(n)
      }
      const r = rounds.length && state === 'lobby' ? rounds : pickRounds(allPlayers)
      if (r !== rounds) { setRounds(r); setPicks([]); setPickedNames(new Set()); setRoundIdx(0); setNewBest(false); setRevealedCount(0) }
      beginRound(0, r)
    }
    const myIdx = leaderboard ? leaderboard.findIndex(e => e.device_id === deviceId) : -1
    return (
      <Page>
        <RunPopout />
        <Title title="FPL Draft" sub="Eleven rounds, a random team and season each time. Pick one player per round and build the highest-scoring XI." />
        <section className={k.hero} aria-label="New draft">
          <div className={d.slot} aria-hidden="true">
            <span className={k.eyebrow}>Round 1 of 11</span>
            <span className={d.slotTeam}>Arsenal</span>
            <span className={d.slotSeason}>2003/04</span>
          </div>
          <div className={k.heroFoot}>
            {needName
              ? <input className={k.input} value={nameInput} onChange={e => setNameInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && play()} maxLength={20} placeholder="Your name, e.g. Big Sam" aria-label="Your name" style={{ flex: 1, minWidth: 0 }} />
              : <div className={k.heroText}>Playing as <b style={{ color: '#fff' }}>{name}</b>{best ? ` · best ${best}` : ''}</div>}
            <span className={d.heroBtns}>
              <button type="button" className={k.btn + ' ' + d.heroBtn} onClick={play} disabled={needName && !nameInput.trim()}>Draft</button>
              <button type="button" className={k.btn + ' ' + d.heroBtn + ' ' + d.dailyBtn} onClick={() => { startDaily() }}>
                {dv?.finished ? `Done ✓ · ${dv.score}` : 'Today’s game'}
              </button>
            </span>
          </div>
        </section>
        <Group label="Rules">
          <HowTo open={howOpen} onToggle={() => setHowOpen(v => !v)}>
            <p>Each round a slot machine lands on a Premier League team and season. Pick one player from that squad.</p>
            <p>Formation rules apply: you must finish with a valid XI, so positions close as you fill them.</p>
            <p>Points stay hidden until the end, then your XI is revealed one by one. Highest total wins.</p>
          </HowTo>
          {best ? <Row icon="trophy" label="Your best" value={best} /> : null}
        </Group>
        <h2 className={k.sec}>Leaderboard{myIdx >= 0 ? ` · you're #${myIdx + 1}` : ''}</h2>
        <div className={k.group + ' ' + k.lbCompact}>
          {leaderboard === null && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>Loading…</span></div>}
          {leaderboard?.length === 0 && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No entries yet. You could be first.</span></div>}
          {leaderboard?.slice(0, 10).map((e, i) => {
            const me = e.device_id === deviceId
            return <div key={e.device_id} className={k.row + (me ? ' ' + k.me : '')}>
              <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
              <span className={k.rowT}>{e.name}</span>
              <span className={k.rowV} data-me={me || undefined}>{e.best_score}</span>
            </div>
          })}
        </div>
      </Page>
    )
  }

  // ── Full time ───────────────────────────────────────────────────────────
  if (state === 'end') {
    const picks = shownPicks, rounds = shownRounds
    const endSlots = buildSlots(picks, true)
    // Reveal order: ascending points, so the XI builds to its best pick
    const order = picks.map((p, i) => ({ id: p.id, pts: p.fpl_points, i })).sort((a, b) => a.pts - b.pts || b.i - a.i)
    const rank = new Map(order.map((o, r) => [o.id, r]))
    const revealComplete = revealedCount >= picks.length
    const starId = order.length ? order[order.length - 1].id : null
    let shownTotal = 0
    const slotsForDisplay = endSlots.map((s) => {
      if (!s.player) return s
      const revealed = (rank.get(s.player.id) ?? 0) < revealedCount
      if (revealed) shownTotal += s.player.fpl_points
      return { ...s, revealed, star: revealComplete && s.player.id === starId }
    })
    const c = countByPosition(picks)
    const shape = `${c.DEF}-${c.MID}-${c.FWD}`
    // Pick by pick: what you took, and the best player you could have taken that round
    const review = picks.map((p, i) => {
      const r = rounds[i]
      const before = picks.slice(0, i)
      const ok = allowedPositions(before)
      const takenNames = new Set(before.map(x => x.name.toLowerCase()))
      const options = r ? allPlayers.filter(x => x.team === r.team && x.season === r.season && ok[x.position] && !takenNames.has(x.name.toLowerCase())) : []
      const top = options.reduce<FplPlayer | null>((m, x) => (!m || x.fpl_points > m.fpl_points ? x : m), null)
      return { p, top }
    })
    const myIdx = leaderboard ? leaderboard.findIndex(e => e.device_id === deviceId) : -1

    return (
      <Page>
        <div className={k.hud}>
          <div className={k.hudMain}>
            <div className={k.hudStep}>{daily ? 'Full time · Today’s game' : 'Full time · FPL Draft'}</div>
            <div className={k.hudLine} aria-live="polite">
              <span className={k.hudScore}><span key={shownTotal} className={revealedCount > 0 ? d.tick : undefined}>{shownTotal}</span><span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,.35)' }}> pts</span></span>
              <span className={k.hudPb} style={!daily && newBest && revealComplete ? { color: '#4ade80' } : undefined}>
                {daily ? (revealComplete ? 'today' : 'counting…') : !revealComplete ? 'counting…' : newBest ? 'new best' : best ? `best ${best}` : ''}{submitting ? ' · saving' : ''}
              </span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 8 }}><PitchView slots={slotsForDisplay} showPoints pill={shape} /></div>

        {revealComplete && <>
          <div className={d.actions}>
            <button type="button" className={k.btn} onClick={restartNow}>{daily ? 'Free play' : 'Draft again'}</button>
            <button type="button" className={k.btn + ' ' + k.btnGhost} onClick={handleWhatsApp}>Share</button>
          </div>

          {/* Pick by pick is a plain toggle so the leaderboard fits on screen without scrolling */}
          <button type="button" className={d.pickToggle} aria-expanded={reviewOpen} onClick={() => setReviewOpen(v => !v)}>
            Pick by pick
            <svg className={d.pickChev} data-open={reviewOpen || undefined} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          {reviewOpen && <ol className={d.picks}>
            {review.map(({ p, top }) => (
              <li key={p.id} className={d.pick}>
                <span className={d.pickName}>{pitchName(p.name)}</span>
                <span className={d.pickMiss}>{top && top.id !== p.id ? <>missed {pitchName(top.name)} {top.fpl_points}</> : 'best on offer'}</span>
                <span className={d.pickPts}>{p.fpl_points}</span>
              </li>
            ))}
          </ol>}

          {daily && dv && <>
            {dv.name ? (
              <div className={d.savedNote}><span className={d.savedText}>On today’s board as <b>{dv.name}</b></span></div>
            ) : (
              <form className={d.saveCard} onSubmit={e => { e.preventDefault(); saveDailyName(dailyDraft) }}>
                <input className={d.saveInput} value={dailyDraft} onChange={e => setDailyDraft(e.target.value)} placeholder="Name for today’s board" maxLength={20} aria-label="Your name, for today’s board" />
                <button className={k.btn + ' ' + d.saveBtn} disabled={!dailyDraft.trim() || dailySaving}>{dailySaving ? '…' : 'Save'}</button>
              </form>
            )}
            {/* An error takes the heading's place, so the board still fits without scrolling */}
            <div className={d.endSecRow}>
              {dailyError ? <h2 className={d.endSec + ' ' + d.secError} role="alert">{dailyError}</h2>
                : dailyFailed ? <>
                  <h2 className={d.endSec + ' ' + d.secError} role="alert">Couldn’t load today’s board.</h2>
                  <button type="button" className={d.retryBtn} onClick={() => { reloadDaily() }}>Try again</button>
                </>
                : <h2 className={d.endSec}>Today’s board</h2>}
            </div>
            {dv.board && <DailyBoard rows={dv.board} score={finalScore} />}
            <RunBar current="fpl" />
          </>}
          {!daily && <>
          <h2 className={d.endSec}>Leaderboard{myIdx >= 0 ? ` · you're #${myIdx + 1}` : ''}</h2>
          {/* Top 5 plus your own row, so the whole board fits on a phone screen under the pitch */}
          <div className={k.group + ' ' + k.lbCompact}>
            {leaderboard === null && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>Loading…</span></div>}
            {leaderboard?.slice(0, 5).map((e, i) => {
              const me = e.device_id === deviceId
              return <div key={e.device_id} className={k.row + (me ? ' ' + k.me : '')}>
                <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
                <span className={k.rowT}>{e.name}</span>
                <span className={k.rowV} data-me={me || undefined}>{e.best_score}</span>
              </div>
            })}
            {leaderboard && myIdx >= 5 && <div className={k.row + ' ' + k.me}>
              <span className={k.pos}>{myIdx + 1}</span><span className={k.rowT}>{leaderboard[myIdx].name}</span><span className={k.rowV} data-me>{leaderboard[myIdx].best_score}</span>
            </div>}
            {leaderboard && myIdx < 0 && <div className={k.row + ' ' + k.me}>
              <span className={k.pos}>10+</span><span className={k.rowT}>{name || 'You'}</span><span className={k.rowV} data-me>{totalScore}</span>
            </div>}
          </div>
          </>}
          <div className={d.endLinks}>
            <Group>
              {!daily && <Row icon="trophy" label="Full leaderboard" chevron onClick={() => router.push('/fpl-draft/leaderboard')} />}
              <Row icon="share" label="Post on X" chevron onClick={handleRetweet} />
            </Group>
          </div>
        </>}
      </Page>
    )
  }

  // ── Drafting ────────────────────────────────────────────────────────────
  const slots = buildSlots(shownPicks, false)
  const spinning = state === 'spinning'
  const shown = spinning ? spinDisplay : currentRound
  const hudStep = daily ? (dailyError || 'Today’s game · FPL Draft') : `${name ? `${name} · ` : ''}FPL Draft`

  return (
    <Page>
      {daily && <DailyIntro game="fpl" title="FPL Draft">
        Each round lands on a Premier League team and season: pick one player from that squad. Positions close as your XI fills. Points show at the end. Highest total wins.
      </DailyIntro>}
      <div className={k.hud}>
        <div className={k.hudMain}>
          {/* In the daily an error (or the new-day notice) takes the step line, so the squad list keeps its height */}
          <div className={k.hudStep + (daily && dailyError ? ' ' + d.hudError : '')} role={daily && dailyError ? 'alert' : undefined}>{hudStep}</div>
          <div className={k.hudLine}><span className={k.hudScore}>Pick {Math.min(shownIdx + 1, 11)}<span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,.35)' }}> of 11</span></span>
            {daily ? null : best ? <span className={k.hudPb}>best {best}</span> : null}</div>
        </div>
        {!daily && <button type="button" className={k.restartBtn} onClick={restartNow} aria-label="Restart"><span className={k.restartIco}><Icon name="restart" size={17} /></span>Restart</button>}
        <div className={k.menuWrap}>
          <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><Icon name="dots" /></button>
          {menuOpen && <div className={k.menu}>
            {!daily && <Row icon="trophy" label="Leaderboard" onClick={() => router.push('/fpl-draft/leaderboard')} />}
            <Row icon="list" label="Back to lobby" onClick={() => { if (daily) backToLobby(); else { setMenuOpen(false); startGame() } }} />
          </div>}
        </div>
      </div>

      <div className={d.pitchWrap}>
        <PitchView slots={slots} newId={shownPicks[shownPicks.length - 1]?.id} pill={`${shownPicks.length} of 11`} />
      </div>

      {daily && dailyFailed ? (
        <div className={d.card + ' ' + d.retryCard} role="alert">
          <span className={d.retryText}>Couldn’t load today’s game.</span>
          <button type="button" className={d.retryBtn} onClick={() => { reloadDaily() }}>Try again</button>
        </div>
      ) : (
        <SquadPanel
          key={daily ? `daily-${shownIdx}` : roundIdx}
          team={shown?.team ?? ''}
          season={shown?.season ?? ''}
          round={shownIdx + 1}
          spinning={spinning || !currentRound}
          squad={currentSquad}
          pickedIds={pickedIds}
          pickedNames={shownNames}
          allowedPositions={allowed}
          onPick={handlePick}
        />
      )}
    </Page>
  )
}
