"use client"

import { Fragment, useEffect, useState, useCallback, useRef, type CSSProperties, type ReactNode } from "react"
import NavBar from "./NavBar"
import s from "./Minimise.module.css"
import { CLUBS, CLUB_DATA_AS_OF } from "@/lib/minimise-clubs"
import { rankClubs, dealClubs, rankBand, bestPlacement, lobbyPicks } from "@/lib/minimise-rank"
import { deviceId } from "@/lib/daily-run/device"
import { fillEmptyName } from "@/lib/daily-run/name"
import { dailyTop } from "@/lib/daily-run/top"
import { RunBar } from "./daily-run/RunBar"
import { RunPopout } from "./daily-run/RunPopout"
import { DailyIntro } from "./daily-run/DailyIntro"
import { clearDailyCoverSoon } from "./daily-run/DailyLinkCover"

// 24×24 line icons (currentColor), same family as the landing page and golf lobby
const ICONS: Record<string, ReactNode> = {
  trophies: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>,
  founded: <><rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></>,
  capacity: <><ellipse cx="12" cy="9" rx="8.5" ry="3.5"/><path d="M3.5 9v6c0 1.9 3.8 3.5 8.5 3.5s8.5-1.6 8.5-3.5V9"/><ellipse cx="12" cy="9" rx="4" ry="1.4"/></>,
  attendance_pct: <><circle cx="9" cy="8.5" r="3"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8M15 14.4c2.6-.3 4.8 1.3 5.4 4.1"/></>,
  fee_paid: <><path d="M14.5 7.5a5 5 0 1 0 0 9M6 10.5h6M6 13.5h6"/><path d="M15 9l5-5M16.5 4H20v3.5"/></>,
  fee_received: <><path d="M14.5 7.5a5 5 0 1 0 0 9M6 10.5h6M6 13.5h6"/><path d="M20 4l-5 5M15 5.5V9h3.5"/></>,
  instagram: <><rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.8"/><circle cx="16.8" cy="7.2" r=".9" fill="currentColor"/></>,
  altitude: <><path d="M3 19.5 9.5 8l3.5 6 2-3 6 8.5z"/><path d="M8 10.5l1.5 1 1.5-1"/></>,
  club: <path d="M12 3.2 19 6v5.6c0 4.4-3 7.7-7 9.2-4-1.5-7-4.8-7-9.2V6z"/>,
  info: <><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.2M12 7.8v.1"/></>,
  person: <><circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20c.8-3.6 3.6-5.6 7.2-5.6s6.4 2 7.2 5.6"/></>,
  list: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.1M4.5 12h.1M4.5 17.5h.1"/>,
  restart: <><path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4.2 3.8v3.6h3.6"/></>,
  dots: <><circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/></>,
}
const Icon = ({ name, size = 20 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
)
// Club crest, served from public/minimise-crests (one PNG per club id)
const Crest = ({ id, size }: { id: string; size: number }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img className={s.crest} src={`/minimise-crests/${id}.png`} width={size} height={size} alt="" decoding="async" />
)
const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
)

const CATS = [
  { id: "trophies",       label: "Domestic trophies",     short: "Trophies" },
  { id: "founded",        label: "Year founded",          short: "Oldest" },
  { id: "capacity",       label: "Stadium capacity",      short: "Capacity" },
  { id: "attendance_pct", label: "Attendance % of city",  short: "Crowd %" },
  { id: "fee_paid",       label: "Record fee paid",       short: "Fee paid" },
  { id: "fee_received",   label: "Record fee received",   short: "Fee received" },
  { id: "instagram",      label: "Instagram followers",   short: "Instagram" },
  { id: "altitude",       label: "Stadium altitude",      short: "Altitude" },
] as const

type CatId = typeof CATS[number]["id"]
const N = CATS.length
const catShort = (id: CatId) => CATS.find(c => c.id === id)!.short

// Every club is ranked 1–100 in every category (lib/minimise-rank.ts)
const RANKS = rankClubs(CLUBS)
const TOTAL = CLUBS.length

type PoolEntry = { pid: string; name: string }
type Assignment = { playerName: string; clubId: string; catId: CatId; rank: number; bestCatId: CatId; bestRank: number }
type LbEntry = { username: string; score: number; created_at: string }

const LS_USERNAME = "topbins_minimise_username"
// New key for the clubs game: bests from the old players game don't compare
const LS_BEST = "topbins_minimise_clubs_best"

const rankText = (rank: number) => `#${rank}`
const band = rankBand

const clubName = (id: string) => CLUBS.find(c => c.id === id)?.name ?? id
const dealGame = (): PoolEntry[] => dealClubs(CLUBS.map(c => c.id), N).map(id => ({ pid: id, name: clubName(id) }))

// Today's game: one deal for everyone, served and scored by /api/daily/club one club at a time
type DailyRow = { player_name: string; score: number; me: boolean }
type DailyView = {
  date: string; picks: { id: string; category: string }[]; total: number; index: number; finished: boolean
  card: { id: string; name: string } | null; score: number | null; board?: DailyRow[]; name?: string | null
}
const DAILY_API = "/api/daily/club"
const NEW_DAY = "A new day’s clubs are out. Loading them…"
const postJSON = (body: object) => fetch(DAILY_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })

// Rebuild the board from the server's picks, in the order they were placed (best open category as at each pick)
function boardFromPicks(picks: DailyView["picks"]): Partial<Record<CatId, Assignment>> {
  const out: Partial<Record<CatId, Assignment>> = {}
  for (const p of picks) {
    const catId = p.category as CatId, rank = RANKS[p.id]?.[catId] ?? 0
    let bestRank = rank, bestCatId = catId
    for (const c of CATS) {
      if (out[c.id] || c.id === catId) continue
      const r = RANKS[p.id]?.[c.id] ?? 0
      if (r < bestRank) { bestRank = r; bestCatId = c.id }
    }
    out[catId] = { playerName: clubName(p.id), clubId: p.id, catId, rank, bestCatId, bestRank }
  }
  return out
}

function HowToPlay() {
  return (
    <>
      <p>Eight clubs appear one at a time. Put each one in the category where they rank highest out of {TOTAL} of the world&apos;s biggest clubs.</p>
      <p>Each category takes one club. Your score is the ranks added up, so lower is better and a perfect game is 8.</p>
      <p>Year founded ranks the oldest #1; everything else ranks the most or highest #1. Clubs level on a figure share the rank. Attendance is the league average as a % of the city&apos;s population.</p>
      <p className={s.rowNoteDim}>Instagram followers as of {CLUB_DATA_AS_OF.instagram}; attendance from {CLUB_DATA_AS_OF.attendance}.</p>
    </>
  )
}

function LbRow({ r, i, me }: { r: LbEntry; i: number; me: string }) {
  return (
    <div className={s.row + " " + s.rowFlush + (r.username === me ? " " + s.me : "")}>
      <span className={s.pos} data-top={i === 0 || undefined}>{i + 1}</span>
      <span className={s.rowT}>{r.username}{r.username === me && " (you)"}</span>
      <span className={s.rowV}>{r.score}</span>
    </div>
  )
}

function Leaderboard({ rows, me, limit }: { rows: LbEntry[]; me: string; limit: number }) {
  const myIdx = me ? rows.findIndex(r => r.username === me) : -1
  return (
    <>
      {rows.slice(0, limit).map((r, i) => <LbRow key={r.username} r={r} i={i} me={me} />)}
      {myIdx >= limit && <><div className={s.gap} aria-hidden="true">···</div><LbRow r={rows[myIdx]} i={myIdx} me={me} /></>}
    </>
  )
}

function BoardToggle({ board, onChange }: { board: "week" | "all"; onChange: (b: "week" | "all") => void }) {
  return (
    <div className={s.seg} role="group" aria-label="Leaderboard period">
      <button aria-pressed={board === "week"} onClick={() => onChange("week")}>This week</button>
      <button aria-pressed={board === "all"} onClick={() => onChange("all")}>All time</button>
    </div>
  )
}

// Game-over leaderboard: the top 5, with this game slotted in where it would rank
// (unless it's already there as your saved best)
function TopFive({ rows, me, score, pos }: { rows: LbEntry[]; me: string; score: number; pos: number }) {
  const saved = !!me && rows.some(r => r.username === me && r.score === score)
  const top = rows.slice(0, 5).map((r, i) => ({ key: r.username, pos: i + 1, name: r.username, score: r.score, mine: r.username === me, game: false }))
  if (saved) {
    const i = rows.findIndex(r => r.username === me)
    if (i >= 5) top.push({ key: me, pos: i + 1, name: me, score: rows[i].score, mine: true, game: false })
  } else {
    const game = { key: "__game", pos, name: "This game", score, mine: true, game: true }
    if (pos <= 5) { top.splice(pos - 1, 0, game); top.length = Math.min(top.length, 5); top.forEach((r, i) => { if (!r.game) r.pos = i + 1 }) }
    else top.push(game)
  }
  return <FiveRows top={top} />
}

// Today's board: the top 5 plus your row; before your name is saved, this game slots in where it ranks
function DailyTop({ rows, score }: { rows: DailyRow[]; score: number }) {
  return <FiveRows top={dailyTop(rows, score, true)} />   // lower is better
}

type BoardEntry = { key: string; pos: number; name: string; score: number; mine: boolean; game: boolean }
function FiveRows({ top }: { top: BoardEntry[] }) {
  return (
    <>
      {top.map((r, i) => <Fragment key={r.key}>
        {i === 5 && <div className={s.gap} aria-hidden="true">···</div>}
        <div className={s.row + " " + s.rowFlush + (r.mine ? " " + s.me : "")}>
          <span className={s.pos} data-top={r.pos === 1 || undefined}>{r.pos > 20 ? "20+" : r.pos}</span>
          <span className={s.rowT}>{r.name}{r.mine && !r.game && " (you)"}</span>
          <span className={s.rowV}>{r.score}</span>
        </div>
      </Fragment>)}
    </>
  )
}

// embedded: the lobby inside the home page card (Play goes to /minimise?play=1, which starts a game at once;
// Today's game goes to /minimise?play=daily, which opens the daily)
export default function MinimiseGame({ embedded }: { embedded?: { onPlay: (mode?: string) => void } }) {
  const [leaderboard, setLeaderboard] = useState<LbEntry[]>([])
  const [weekly, setWeekly] = useState<LbEntry[]>([])
  const [board, setBoard] = useState<"week" | "all">("week")
  // Game over: flip the board between your placement and the best one for the same 8 clubs
  const [showBest, setShowBest] = useState(false)
  const [autoPlay, setAutoPlay] = useState<null | "free" | "daily">(null)
  const [waitName, setWaitName] = useState<string | null>(null)
  const waitRef = useRef<ReturnType<typeof setInterval> | null>(null)
  useEffect(() => () => { if (waitRef.current) clearInterval(waitRef.current) }, [])
  // Today's game: the server's view is the only source of truth for the deal, the picks and the score
  const [daily, setDaily] = useState(false)
  const [dv, setDv] = useState<DailyView | null>(null)
  const [dailyBusy, setDailyBusy] = useState(false)
  const [dailyError, setDailyError] = useState("")
  const [dailyFailed, setDailyFailed] = useState(false)   // a GET failed: offer Try again
  const [dailyNameInput, setDailyNameInput] = useState("")
  const dvRef = useRef<DailyView | null>(null)   // the latest view, for handlers awaiting the server
  const busyRef = useRef(false)                  // set synchronously, so a double tap can't send two picks
  const nameBusyRef = useRef(false)
  // Bumped whenever a game opens or the lobby shows: a daily request that returns after that leaves the screen alone
  const sessionRef = useRef(0)
  // Lobby preview, picked after mount so the server render and the browser agree
  const [preview, setPreview] = useState<ReturnType<typeof lobbyPicks>>([])

  const [username, setUsername] = useState("")
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState("")

  const [showHow, setShowHow] = useState(false)
  const [showAllLb, setShowAllLb] = useState(false)

  const [started, setStarted] = useState(false)
  const [gamePlayers, setGamePlayers] = useState<PoolEntry[]>([])
  const [currentIdx, setCurrentIdx] = useState(0)
  const [assignments, setAssignments] = useState<Partial<Record<CatId, Assignment>>>({})
  const [lastFilled, setLastFilled] = useState<CatId | null>(null)
  const [gameOver, setGameOver] = useState(false)
  const [totalScore, setTotalScore] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const [menuOpen, setMenuOpen] = useState(false)
  const [confirm, setConfirm] = useState<null | "lobby">(null)
  const [spin, setSpin] = useState(0)
  const [showHowInGame, setShowHowInGame] = useState(false)
  const [pb, setPb] = useState(0)
  const [announce, setAnnounce] = useState("")
  const menuRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLDivElement>(null)
  const laneRefs = useRef<Partial<Record<CatId, HTMLElement | null>>>({})
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {})

  // Clubs and ranks are bundled; the API only serves the leaderboards
  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/minimise")
      if (res.ok) {
        const d = await res.json()
        setLeaderboard(d.leaderboard)
        setWeekly(d.weekly ?? [])
        return d
      }
    } catch { /* boards stay empty; the game itself needs no network */ }
    return null
  }, [])

  const setView = useCallback((v: DailyView) => { dvRef.current = v; setDv(v) }, [])
  // Today's view for this device: card to play, or the finished board
  const loadDaily = useCallback(async (): Promise<DailyView> => {
    const r = await fetch(`${DAILY_API}?device=${deviceId()}`)
    if (!r.ok) throw new Error(`daily ${r.status}`)
    const v = await r.json() as DailyView
    setView(v)
    return v
  }, [setView])

  useEffect(() => {
    // Boards load behind the page; ?play=1 (Play in the home page card) skips the lobby
    fetchData()
    loadDaily().catch(() => { /* the lobby button still opens the daily, which retries */ })
    // Sunderland always shows in Year founded (#7, 1879)
    setPreview(lobbyPicks(RANKS, Math.random, { founded: "sunderland" }))
    const play = embedded ? null : new URLSearchParams(window.location.search).get("play")
    if (play === "1") {
      window.history.replaceState(null, "", window.location.pathname)
      setAutoPlay("free")
    }
    // ?play=daily stays in the address, so a reload mid-game comes straight back to the same club
    if (play === "daily") setAutoPlay("daily")
    // Read on mount only: the server render can't see this device's saved name
    const saved = localStorage.getItem(LS_USERNAME)
    if (saved) setUsername(saved)
    setPb(Number(localStorage.getItem(LS_BEST)) || 0)
  }, [fetchData, loadDaily, embedded])

  // Keys: 1–8 place the player, R restarts. One listener; it calls the latest handler.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e)
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])

  // Close the ⋯ menu on outside click / Escape
  useEffect(() => {
    if (!menuOpen) return
    const close = () => { setMenuOpen(false); setConfirm(null) }
    const onDown = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) close() }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close() }
    document.addEventListener("pointerdown", onDown)
    document.addEventListener("keydown", onKey)
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey) }
  }, [menuOpen])

  function saveName(name: string) {
    const u = name.trim().slice(0, 20)
    if (!u) return null
    localStorage.setItem(LS_USERNAME, u)
    setUsername(u)
    return u
  }

  function submitScore(name: string, score: number, slots: Partial<Record<CatId, Assignment>>) {
    setSubmitted(true)
    fetch("/api/minimise", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: name,
        score,
        player_slots: Object.entries(slots).map(([cat, a]) => ({ category: cat, id: a?.clubId, rank: a?.rank })),
      }),
    }).then(r => { if (!r.ok) throw new Error(`save ${r.status}`); fetchData() })
      .catch(() => setSubmitted(false)) // not saved (offline or refused)
  }

  // The player's name flies from the card into the chosen lane (skipped for reduced motion)
  function flyName(catId: CatId) {
    const from = nameRef.current, lane = laneRefs.current[catId]
    if (!from || !lane || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const f = from.getBoundingClientRect(), l = lane.getBoundingClientRect()
    const ghost = document.createElement("div")
    ghost.className = `${s.playerName} ${s.ghost}`
    ghost.textContent = from.textContent
    Object.assign(ghost.style, { left: `${f.left}px`, top: `${f.top}px`, width: `${f.width}px`, height: `${f.height}px` })
    document.body.appendChild(ghost)
    const scale = 15 / parseFloat(getComputedStyle(from).fontSize)
    const dx = l.left + 46 - f.left, dy = l.top + l.height / 2 + 4 - (f.top + f.height / 2)
    ghost.animate(
      [{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: .2 }],
      { duration: 300, easing: "cubic-bezier(.3, .7, .3, 1)" },
    ).onfinish = () => ghost.remove()
  }

  // ── Today's game ─────────────────────────────────────────
  function leaveDailyUrl() {
    const q = new URLSearchParams(window.location.search)
    if (!q.has("play")) return
    q.delete("play")
    window.history.replaceState(null, "", window.location.pathname + (q.size ? `?${q}` : ""))
  }

  function startDaily() {
    sessionRef.current++
    setDaily(true)
    setStarted(true)
    setGameOver(false)
    setLastFilled(null)
    setMenuOpen(false)
    setConfirm(null)
    setShowHowInGame(false)
    setShowBest(false)
    const q = new URLSearchParams(window.location.search)
    if (q.get("play") !== "daily") { q.set("play", "daily"); window.history.replaceState(null, "", `${window.location.pathname}?${q}`) }
    window.scrollTo({ top: 0 })
    reloadDaily()
  }

  const live = (sid: number) => sessionRef.current === sid
  // Load today's view: the next club, or the finished board
  async function reloadDaily() {
    const sid = sessionRef.current
    setDailyFailed(false)
    setDailyError("")
    try {
      const v = await loadDaily()
      if (live(sid) && v.finished) await nameFinished(v)
    } catch { if (live(sid)) setDailyFailed(true) }
  }
  // After a new-day 409: load today's view, or offer Try again if that load fails
  async function moveToNewDay(sid: number) {
    setDailyError(NEW_DAY)
    try {
      await loadDaily()
      if (!live(sid)) return
      setLastFilled(null)
      setDailyError("")
    } catch {
      if (!live(sid)) return
      setDailyError("")
      setDailyFailed(true)
    }
  }

  // A finished entry with no name: borrow the name from another game, else ask for one
  async function nameFinished(v: DailyView) {
    if (v.name) return
    fillEmptyName(LS_USERNAME, k => localStorage.getItem(k), (k, val) => localStorage.setItem(k, val))
    const known = localStorage.getItem(LS_USERNAME)?.trim()
    if (!known) return
    setUsername(known)
    await saveDailyName(known)
  }

  async function saveDailyName(name: string) {
    const n = name.trim(), v = dvRef.current, sid = sessionRef.current
    if (!n || !v || nameBusyRef.current) return
    nameBusyRef.current = true
    setDailyError("")
    try {
      const r = await postJSON({ device: deviceId(), date: v.date, name: n })
      const j = await r.json().catch(() => ({}))
      if (r.ok) {
        localStorage.setItem(LS_USERNAME, n)
        setUsername(n)
        if (dvRef.current?.date === v.date) setView({ ...v, name: n })
        await loadDaily().catch(() => {})   // the board with your name on it; the save already counted
      } else if (!live(sid)) {
        // the player has left the daily: nothing to show
      } else if (r.status === 409 && j.error === "new-day") {
        // Yesterday's entry can't be named now: move on to today's game
        await moveToNewDay(sid)
      } else setDailyError(r.status === 400 ? "Try a different name." : "Couldn’t save your name. Try again.")
    } catch { if (live(sid)) setDailyError("Couldn’t reach the server. Try again.") }
    nameBusyRef.current = false
  }

  // Club names shuffle in the card while the server deals the next club
  function waitShuffle(used: Set<string>) {
    stopWaitShuffle()
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const pool = CLUBS.filter(c => !used.has(c.id))
    const tick = () => setWaitName(pool[Math.floor(Math.random() * pool.length)].name)
    tick()
    waitRef.current = setInterval(tick, 60)
  }
  function stopWaitShuffle() {
    if (waitRef.current) { clearInterval(waitRef.current); waitRef.current = null }
    setWaitName(null)
  }

  async function placeDaily(catId: CatId) {
    const v = dvRef.current
    if (busyRef.current || dailyFailed || !v || v.finished || !v.card) return
    busyRef.current = true
    setDailyBusy(true)
    setDailyError("")
    flyName(catId)
    const sid = sessionRef.current
    // Place the club at once and shuffle for the next one while the server saves and deals
    const placed: DailyView = { ...v, picks: [...v.picks, { id: v.card.id, category: catId }], index: v.index + 1, card: null }
    setView(placed)
    setLastFilled(catId)
    if (placed.index < N) waitShuffle(new Set(placed.picks.map(p => p.id)))
    try { await sendPick(v, catId, sid) } catch { if (live(sid)) setDailyError("Couldn’t reach the server. Try again.") }
    // No reply replaced the early placement (refused or unreachable): back to the club as the server has it
    if (dvRef.current === placed) { setView(v); setLastFilled(null) }
    stopWaitShuffle()
    busyRef.current = false
    setDailyBusy(false)
  }
  // One placement: the next club comes only from the server's reply
  async function sendPick(v: DailyView, catId: CatId, sid: number) {
    const r = await postJSON({ device: deviceId(), date: v.date, index: v.index, pick: { category: catId } })
    const j = await r.json().catch(() => ({}))
    if (r.ok || (r.status === 409 && j.error === "stale")) {
      // A stale pick (already placed) resyncs from the view the 409 returns
      const next = j as DailyView
      setView(next)   // still true after leaving: the lobby button reads it
      if (!live(sid)) return
      if (r.ok) { setLastFilled(catId); setAnnounce(`${v.card?.name}: ${CATS.find(c => c.id === catId)!.label}`) }
      if (next.finished) {
        window.scrollTo({ top: 0, behavior: "smooth" })
        // The finished view carries today's board and your name
        try {
          const full = await loadDaily()
          if (live(sid)) await nameFinished(full)
        } catch { if (live(sid)) setDailyFailed(true) }
      }
    } else if (!live(sid)) {
      // the player has left the daily: nothing to show
    } else if (r.status === 409 && j.error === "new-day") {
      await moveToNewDay(sid)
    } else {
      setDailyError(r.status >= 500 ? "Couldn’t save that pick. Try again." : "That pick didn’t count. Try again.")
    }
  }

  function startGame() {
    sessionRef.current++
    if (daily) leaveDailyUrl()
    setDaily(false)
    setDailyError("")
    setDailyFailed(false)
    const deal = dealGame()
    deal.forEach(p => { new Image().src = `/minimise-crests/${p.pid}.png` }) // so each crest is ready when its club comes up
    setGamePlayers(deal)
    setCurrentIdx(0)
    setAssignments({})
    setLastFilled(null)
    setGameOver(false)
    setTotalScore(0)
    setNewBest(false)
    setSubmitted(false)
    setMenuOpen(false)
    setConfirm(null)
    setShowHowInGame(false)
    setShowBest(false)
    setStarted(true)
    window.scrollTo({ top: 0 })
  }
  // The latest start functions, so the effect below runs once per request rather than every render
  const starters = useRef({ startDaily, startGame })
  useEffect(() => { starters.current = { startDaily, startGame } })
  // Kept in state so React's dev remount can't strand the deal (same as Perfect 10)
  useEffect(() => {
    if (!autoPlay) return
    setAutoPlay(null)
    if (autoPlay === "daily") { starters.current.startDaily(); clearDailyCoverSoon() }
    else starters.current.startGame()
  }, [autoPlay])

  function backToLobby() {
    sessionRef.current++
    if (daily) { leaveDailyUrl(); setDaily(false); setDailyError(""); setDailyFailed(false); loadDaily().catch(() => {}) }
    setStarted(false)
    setGameOver(false)
    setMenuOpen(false)
    setConfirm(null)
    window.scrollTo({ top: 0 })
  }

  function assign(catId: CatId) {
    if (daily) { placeDaily(catId); return }
    const player = gamePlayers[currentIdx]
    const rank = RANKS[player.pid][catId]
    // Best category still open for this player (including the one chosen), shown on the tile
    let bestRank = rank, bestCatId: CatId = catId
    for (const c of CATS) {
      if (assignments[c.id]) continue
      const r = RANKS[player.pid][c.id]
      if (r < bestRank) { bestRank = r; bestCatId = c.id }
    }
    flyName(catId)
    const next = { ...assignments, [catId]: { playerName: player.name, clubId: player.pid, catId, rank, bestCatId, bestRank } }
    setAssignments(next)
    setAnnounce(`${player.name}: ${CATS.find(c => c.id === catId)!.label}, rank ${rank}`)
    setLastFilled(catId)

    if (currentIdx + 1 < N) { setCurrentIdx(i => i + 1); return }

    const score = Object.values(next).reduce((sum, a) => sum + (a?.rank ?? 0), 0)
    setTotalScore(score)
    setGameOver(true)
    const prevBest = Number(localStorage.getItem(LS_BEST)) || 0
    if (!prevBest || score < prevBest) { localStorage.setItem(LS_BEST, String(score)); setNewBest(!!prevBest); setPb(score) }
    if (username) submitScore(username, score, next)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  // One set of names for the screen below, from the server's view in the daily or local state in free play
  // (a daily whose view hasn't loaded shows an empty board, never the free-play deal)
  const over = daily ? !!dv?.finished : gameOver
  const idx = daily ? (dv?.index ?? 0) : currentIdx
  const slots = daily ? boardFromPicks(dv?.picks ?? []) : assignments
  const dealt: PoolEntry[] = daily ? (dv?.picks ?? []).map(p => ({ pid: p.id, name: clubName(p.id) })) : gamePlayers
  const currentPlayer: PoolEntry | undefined = daily ? (dv?.card ? { pid: dv.card.id, name: dv.card.name } : undefined) : gamePlayers[currentIdx]
  const scoreSoFar = Object.values(slots).reduce((sum, a) => sum + (a?.rank ?? 0), 0)
  const finalScore = daily ? (dv?.score ?? scoreSoFar) : totalScore
  const lobbyRows = board === "week" ? weekly : leaderboard
  const myPos = username ? lobbyRows.findIndex(r => r.username === username) + 1 : 0

  // ── Lobby ────────────────────────────────────────────────────────────────
  if (!started) {
    // The #1 club in four categories, for the preview board
    return (
      <div className={embedded ? s.embed : s.page}>
        {!embedded && <NavBar />}
        <main className={embedded ? undefined : s.wrap}>
          {!embedded && <>
            <RunPopout />
            <h1 className={s.title}>Ultimate Club</h1>
            <p className={s.sub}>Put 8 clubs where they rank highest. Lowest total wins.</p>
          </>}

          <section className={s.hero} aria-label="New game">
            <div className={s.heroBoard} aria-hidden="true">
              {(preview.length ? preview : CATS.map(c => ({ cat: c.id, id: "", rank: 0 }))).map(p => (
                <div key={p.cat} className={s.heroTile} title={CATS.find(c => c.id === p.cat)!.label}>
                  <span className={s.ico}><Icon name={p.cat} size={16} /></span>
                  <span>{CLUBS.find(c => c.id === p.id)?.name ?? "\u00a0"}</span>
                  <span className={s.heroCat}>{CATS.find(c => c.id === p.cat)!.short}</span>
                  <b className={s.rank}>{p.rank ? `#${p.rank}` : ""}</b>
                </div>
              ))}
            </div>
            <div className={s.heroFoot}>
              <span className={s.heroText}>
                <>8 clubs, 8 categories.<br />One go each.</>
              </span>
              <span style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                <button className={s.btn} style={{ minWidth: 0, padding: "0 18px" }} onClick={() => embedded ? embedded.onPlay() : startGame()}>Play</button>
                <button className={s.btn} style={{ minWidth: 0, padding: "0 16px", whiteSpace: "nowrap", background: "rgba(255,255,255,.1)", color: "#fff" }}
                  onClick={() => embedded ? embedded.onPlay("daily") : startDaily()}>
                  {dv?.finished ? `Done ✓ · ${dv.score}` : "Today’s game"}
                </button>
              </span>
            </div>
          </section>

          <h2 className={s.sec}>Options</h2>
          <div className={s.group}>
            <button className={s.row} aria-expanded={showHow} onClick={() => setShowHow(v => !v)}>
              <span className={s.ico}><Icon name="info" /></span>
              <span className={s.rowT}>How to play</span>
              <span className={s.chev} data-open={showHow || undefined}><Chevron /></span>
            </button>
            {showHow && <div className={s.rowNote}><HowToPlay /></div>}
            {username && (
              <button className={s.row} aria-expanded={editingName} onClick={() => { setNameInput(username); setEditingName(v => !v) }}>
                <span className={s.ico}><Icon name="person" /></span>
                <span className={s.rowT}>Name</span>
                <span className={s.rowV}>{username}</span>
                <span className={s.chev} data-open={editingName || undefined}><Chevron /></span>
              </button>
            )}
            {username && editingName && (
              <form className={s.rowNote} onSubmit={e => { e.preventDefault(); if (saveName(nameInput)) setEditingName(false) }}>
                <div className={s.saveRow} style={{ marginTop: 0 }}>
                  <input className={s.input} value={nameInput} onChange={e => setNameInput(e.target.value)} maxLength={20} aria-label="Your name" autoFocus />
                  <button className={s.btn} type="submit">Save</button>
                </div>
              </form>
            )}
          </div>

          {(leaderboard.length > 0 || weekly.length > 0) && <>
            <div className={s.secRow}>
              <h2 className={s.sec}>Leaderboard{myPos ? ` · you're #${myPos}` : ""}</h2>
              <BoardToggle board={board} onChange={setBoard} />
            </div>
            <div className={s.group}>
              {lobbyRows.length === 0 && <div className={s.row}><span className={s.rowT} style={{ color: "rgba(255,255,255,.5)" }}>No scores yet this week. Be the first.</span></div>}
              <Leaderboard rows={lobbyRows} me={username} limit={showAllLb ? lobbyRows.length : 5} />
              {lobbyRows.length > 5 && (
                <button className={s.row + " " + s.rowFlush} aria-expanded={showAllLb} onClick={() => setShowAllLb(v => !v)}>
                  <span className={s.pos} aria-hidden="true" />
                  <span className={s.rowT} style={{ color: "rgba(255,255,255,.5)" }}>{showAllLb ? "Show less" : `Top ${lobbyRows.length}`}</span>
                  <span className={s.chev} data-open={showAllLb || undefined}><Chevron /></span>
                </button>
              )}
            </div>
          </>}
        </main>
      </div>
    )
  }

  // ── Game + results ───────────────────────────────────────────────────────
  // A daily is saved pick by pick, so leaving it never loses anything
  const midGame = !daily && !gameOver && currentIdx > 0
  // Leaving for the lobby asks first mid-game; restarting never does — quick re-rolls are the game
  const runOrAsk = () => {
    if (midGame && confirm !== "lobby") { setConfirm("lobby"); return }
    backToLobby()
  }
  const restart = () => { setSpin(n => n + 1); startGame() }
  // Where this game ranks on a board (boards hold the top 20)
  const rankOn = (rows: LbEntry[]) => {
    const pos = rows.filter(r => r.score < totalScore).length + 1
    return { pos, on: rows.length < 20 || pos <= 20 }
  }
  // The lowest score this deal allowed, so a bad hand reads as a bad hand, not a bad game
  // (cheap: 8 clubs × 256 lane sets × 8, so no memo needed)
  const best = over && dealt.length === N ? bestPlacement(dealt.map(p => RANKS[p.pid])) : null
  const par = best?.total ?? 0
  const bestBoard: Partial<Record<CatId, Assignment>> = {}
  best?.cats.forEach((cat, i) => {
    const club = dealt[i], rank = RANKS[club.pid][cat]
    bestBoard[cat as CatId] = { playerName: club.name, clubId: club.pid, catId: cat as CatId, rank, bestCatId: cat as CatId, bestRank: rank }
  })
  const boardShown = showBest && best ? bestBoard : slots
  const shown = board === "week" ? weekly : leaderboard
  const shownRank = rankOn(shown)
  // Every pick costs at least 1, so once score + picks left reaches your best, this run can't beat it
  const dead = !daily && !gameOver && currentIdx > 0 && pb > 0 && scoreSoFar + (N - currentIdx) >= pb

  // Latest-handler ref read only by the keydown listener, never during render
  // eslint-disable-next-line react-hooks/refs
  keyHandler.current = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.closest?.("input, select, textarea")) return
    if (!daily && (e.key === "r" || e.key === "R")) { e.preventDefault(); restart(); return }
    const n = Number(e.key)
    if (!over && currentPlayer && n >= 1 && n <= N && !slots[CATS[n - 1].id]) { e.preventDefault(); assign(CATS[n - 1].id) }
  }

  return (
    <div className={s.page}>
      <NavBar />
      <main className={s.wrap}>
        <div className={s.srOnly} aria-live="polite">{announce}</div>
        {daily && !over && <DailyIntro game="club" title="Ultimate Club">
          Put each of 8 clubs in the category where it ranks highest. Each category takes one club. Your score is the ranks added up, so lower is better.
        </DailyIntro>}
        {/* HUD: where you are, your score against your best, Restart, ⋯ */}
        <div className={s.hud}>
          <div className={s.hudMain}>
            <div className={s.hudStep}>
              {daily ? (over ? "Today’s game · your score" : `Today’s game · ${Math.min(idx + 1, N)} of ${N}`)
                : gameOver ? (newBest ? <span className={s.newBest}>New personal best</span> : "Your score") : `${currentIdx + 1} of ${N}`}
            </div>
            {over ? (
              <div className={s.hudLine} aria-live="polite">
                <span className={s.hudScore}>{finalScore}</span>
              </div>
            ) : (
              <div className={s.hudLine}>
                <span className={s.hudScore} data-dead={dead || undefined}>{scoreSoFar}</span>
                <span className={s.hudPb} data-dead={dead || undefined}>
                  {dead ? `can't beat ${pb}` : pb && !daily ? `best ${pb}` : "lower is better"}
                </span>
              </div>
            )}
          </div>
          {!daily && (
            <button className={s.restartBtn} data-hot={dead || gameOver || undefined} onClick={restart} aria-label="Restart with 8 new clubs" aria-keyshortcuts="R">
              <span key={spin} className={s.restartIco} data-spin={spin > 0 || undefined}><Icon name="restart" size={17} /></span>
              {gameOver ? "Play again" : "Restart"}
            </button>
          )}
          {daily && over && (
            <button className={s.restartBtn} data-hot onClick={restart} aria-label="Free play with 8 random clubs">
              <span className={s.restartIco}><Icon name="restart" size={17} /></span>Free play
            </button>
          )}
          <div className={s.menuWrap} ref={menuRef}>
            <button className={s.menuBtn} aria-label="Game menu" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => { setMenuOpen(v => !v); setConfirm(null) }}>
              <Icon name="dots" />
            </button>
            {menuOpen && (
              <div className={s.menu} role="menu">
                {confirm && <div className={s.menuAsk}>This game will be lost.</div>}
                {!confirm && (
                  <button className={s.row} role="menuitem" onClick={() => { setShowHowInGame(v => !v); setMenuOpen(false) }}>
                    <span className={s.ico}><Icon name="info" /></span><span className={s.rowT}>How to play</span>
                  </button>
                )}
                {(!confirm || confirm === "lobby") && (
                  <button className={s.row + (confirm ? " " + s.menuDanger : "")} role="menuitem" onClick={runOrAsk}>
                    <span className={s.ico}><Icon name="list" /></span><span className={s.rowT}>{confirm ? "Leave to lobby" : "Lobby & leaderboard"}</span>
                  </button>
                )}
                {confirm && (
                  <button className={s.row} role="menuitem" onClick={() => setConfirm(null)}>
                    <span className={s.ico} /><span className={s.rowT}>Keep playing</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {showHowInGame && (
          <div className={s.group} style={{ marginTop: 14 }}>
            <button className={s.row} aria-expanded onClick={() => setShowHowInGame(false)}>
              <span className={s.ico}><Icon name="info" /></span><span className={s.rowT}>How to play</span>
              <span className={s.chev} data-open><Chevron /></span>
            </button>
            <div className={s.rowNote}><HowToPlay /></div>
          </div>
        )}

        {!over && (
          <section className={s.player} aria-live="polite" aria-label="Club to place">
            <div key={`${daily ? "d" : spin}-${idx}`} className={s.dealt} data-enter>
              {currentPlayer && <Crest id={currentPlayer.pid} size={30} />}
              <div ref={nameRef} className={s.playerName} title={currentPlayer?.name}>{currentPlayer?.name ?? waitName ?? "…"}</div>
            </div>
          </section>
        )}

        {over && best && (
          <div className={s.boardSwitch} role="group" aria-label="Board shown">
            <button aria-pressed={!showBest} onClick={() => setShowBest(false)}>Your board</button>
            <button aria-pressed={showBest} data-perfect={finalScore === par || undefined} onClick={() => setShowBest(true)}>
              {finalScore === par ? "You found the best" : showBest ? "Best possible" : "Show best possible"}<b>{par}</b>
            </button>
          </div>
        )}
        <div id="mn-board" className={s.lanes} role="list" aria-label={over ? "Your board" : "Categories"} data-over={over || undefined}>
          {CATS.map((cat, i) => {
            const a = boardShown[cat.id]
            const ref = (el: HTMLElement | null) => { laneRefs.current[cat.id] = el }
            const icon = <span className={s.laneIco}><Icon name={cat.id} size={18} /></span>
            if (!a) return (
              <button key={cat.id} ref={ref} role="listitem" className={s.lane} disabled={over || (daily && (dailyBusy || dailyFailed || !currentPlayer))}
                onClick={() => assign(cat.id)} aria-label={`Place in ${cat.label}`} aria-keyshortcuts={String(i + 1)}>
                <span className={s.laneFill} />
                <span className={s.laneKey} aria-hidden="true">{i + 1}</span>
                {icon}
                <span className={s.laneText}><span className={s.laneLabel}>{cat.label}</span></span>
              </button>
            )
            const missed = a.bestCatId !== a.catId
            return (
              <div key={cat.id} ref={ref} role="listitem" className={s.lane} data-filled data-q={band(a.rank)}
                data-new={lastFilled === cat.id || undefined}
                style={{ "--w": a.rank / TOTAL } as CSSProperties}
                title={missed ? `Best open: ${catShort(a.bestCatId)} #${a.bestRank}` : undefined}
                aria-label={`${cat.label}: ${a.playerName}, rank ${a.rank}${missed ? `. Best open was ${catShort(a.bestCatId)} #${a.bestRank}` : ""}`}>
                <span className={s.laneFill} />
                <span className={s.laneKey} aria-hidden="true" style={{ visibility: "hidden" }}>{i + 1}</span>
                {icon}
                <span className={s.laneText}>
                  <span className={s.laneLabel}>{cat.short}</span>
                  <span className={s.laneClub}><Crest id={a.clubId} size={18} /><span className={s.lanePlayer}>{a.playerName}</span></span>
                </span>
                <span className={s.lanePts}>{rankText(a.rank)}</span>
              </div>
            )
          })}
        </div>

        {daily && !over && dailyFailed && (
          <div className={s.secRow} role="alert" style={{ margin: "10px 14px 0", gap: 10 }}>
            <span className={s.rowNoteDim} style={{ color: "var(--mn-bad)" }}>Couldn’t load today’s game.</span>
            <button type="button" className={s.btn} style={{ minHeight: 36, padding: "0 16px", fontSize: 14 }} onClick={() => { reloadDaily() }}>Try again</button>
          </div>
        )}
        {daily && !over && dailyError && <p className={s.rowNoteDim} role="alert" style={{ margin: "10px 14px 0", color: "var(--mn-bad)" }}>{dailyError}</p>}

        {daily && dv && over && <>
          {!dv.name && (
            <form className={s.player + " " + s.saveCard + " " + s.overCard} data-over
              onSubmit={e => { e.preventDefault(); saveDailyName(dailyNameInput) }}>
              <input className={s.saveInput} placeholder="Name for today’s board"
                value={dailyNameInput} onChange={e => setDailyNameInput(e.target.value)} maxLength={20} aria-label="Your name, for today’s board" />
              <button className={s.btn + " " + s.saveBtn} type="submit" disabled={!dailyNameInput.trim()}>Save</button>
            </form>
          )}
          {/* On the finish screen an error takes the heading's place, so the board still fits without scrolling */}
          <div className={s.secRow}>
            {dailyError
              ? <h2 className={s.sec} role="alert" style={{ color: "var(--mn-bad)" }}>{dailyError}</h2>
              : dailyFailed ? <>
                <h2 className={s.sec} role="alert" style={{ color: "var(--mn-bad)" }}>Couldn’t load today’s board.</h2>
                <button type="button" className={s.btn} style={{ minHeight: 30, padding: "0 14px", fontSize: 13 }} onClick={() => { reloadDaily() }}>Try again</button>
              </>
              : <h2 className={s.sec}>Today’s board</h2>}
          </div>
          <div className={s.group + " " + s.lbCompact}>
            <DailyTop rows={dv.board ?? []} score={finalScore} />
          </div>
          <RunBar current="club" />
        </>}

        {!daily && gameOver && <>
          {!(username || submitted) && (
            <form className={s.player + " " + s.saveCard + " " + s.overCard} data-over
              onSubmit={e => { e.preventDefault(); const u = saveName(nameInput); if (u) submitScore(u, totalScore, assignments) }}>
              <input className={s.saveInput} placeholder="Name to save your score"
                value={nameInput} onChange={e => setNameInput(e.target.value)} maxLength={20} aria-label="Your name, to save this score" />
              <button className={s.btn + " " + s.saveBtn} type="submit" disabled={!nameInput.trim()}>Save</button>
            </form>
          )}

          <div className={s.secRow}>
            <h2 className={s.sec}>Leaderboard</h2>
            <BoardToggle board={board} onChange={setBoard} />
          </div>
          <div className={s.group + " " + s.lbCompact}>
            <TopFive rows={shown} me={username} score={totalScore} pos={shownRank.on ? shownRank.pos : 21} />
          </div>
        </>}
      </main>
    </div>
  )
}
