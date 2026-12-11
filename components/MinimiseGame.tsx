"use client"

import { useEffect, useState, useCallback, useRef, type ReactNode } from "react"
import NavBar from "./NavBar"
import s from "./Minimise.module.css"

// 24×24 line icons (currentColor), same family as the landing page and golf lobby
const ICONS: Record<string, ReactNode> = {
  goals: <><circle cx="12" cy="12" r="8.5"/><path d="m12 7.6 3.2 2.3-1.2 3.8h-4l-1.2-3.8z"/><path d="M12 3.5v4.1M15.2 9.9l4-1.3M14 13.7l2.4 3.4M10 13.7l-2.4 3.4M8.8 9.9l-4-1.3"/></>,
  assists: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9" fill="currentColor"/></>,
  appearances: <path d="M8.5 3.5 4 6l1.5 4L8 9v11.5h8V9l2.5 1L20 6l-4.5-2.5c-.6 1.4-1.9 2.3-3.5 2.3S9.1 4.9 8.5 3.5z"/>,
  yellow_cards: <rect x="7" y="4" width="10" height="15" rx="1.8" transform="rotate(10 12 11.5)" fill="#facc15" fillOpacity=".85" stroke="none"/>,
  red_cards: <rect x="7" y="4" width="10" height="15" rx="1.8" transform="rotate(10 12 11.5)" fill="#ef4444" fillOpacity=".9" stroke="none"/>,
  youngest_scorer: <><path d="M12 20.5V11"/><path d="M12 13c-4.2 0-6.5-2.4-6.5-6.5 4.2 0 6.5 2.4 6.5 6.5z"/><path d="M12 11c0-3.6 2-5.6 5.6-5.6 0 3.6-2 5.6-5.6 5.6z"/></>,
  oldest_player: <><path d="M7 3.5h10M7 20.5h10"/><path d="M8 3.5c0 4.4 4 5.2 4 8.5s-4 4.1-4 8.5M16 3.5c0 4.4-4 5.2-4 8.5s4 4.1 4 8.5"/></>,
  penalties_scored: <><path d="M3 18V6.5h18V18"/><path d="M3 10.5h18M7.5 6.5v11.5M12 6.5v11.5M16.5 6.5v11.5" strokeOpacity=".35"/><circle cx="12" cy="20.6" r="1" fill="currentColor"/></>,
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
const Chevron = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
)

const CATS = [
  { id: "goals",            label: "Most Goals",          short: "Goals" },
  { id: "assists",          label: "Most Assists",        short: "Assists" },
  { id: "appearances",      label: "Appearances",         short: "Appearances" },
  { id: "yellow_cards",     label: "Yellow Cards",        short: "Yellow cards" },
  { id: "red_cards",        label: "Red Cards",           short: "Red cards" },
  { id: "youngest_scorer",  label: "Youngest Goalscorer", short: "Youngest scorer" },
  { id: "oldest_player",    label: "Oldest Player",       short: "Oldest player" },
  { id: "penalties_scored", label: "Penalties Scored",    short: "Penalties" },
] as const

type CatId = typeof CATS[number]["id"]
const N = CATS.length
const catShort = (id: CatId) => CATS.find(c => c.id === id)!.short

// The API ranks the top 50 in each category; anyone else scores a flat 100
const UNRANKED = 100
const RANKED_TOP = 50

type PoolEntry = { pid: string; name: string }
type Assignment = { playerName: string; catId: CatId; rank: number; bestCatId: CatId; bestRank: number }
type LbEntry = { username: string; score: number; created_at: string }

const LS_USERNAME = "topbins_minimise_username"
const LS_BEST = "topbins_minimise_best"

function tier(rank: number) {
  if (rank >= UNRANKED) return 0
  if (rank <= 10) return 1
  if (rank <= 20) return 2
  if (rank <= 30) return 3
  return 4
}
const rankText = (rank: number) => rank >= UNRANKED ? String(UNRANKED) : `#${rank}`

function weightedSample(pool: PoolEntry[], n: number): PoolEntry[] {
  const picked = new Set<string>()
  const result: PoolEntry[] = []
  const arr = [...pool]
  for (let i = arr.length - 1; i > 0 && result.length < n; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
    if (!picked.has(arr[i].pid)) {
      picked.add(arr[i].pid)
      result.push(arr[i])
    }
  }
  return result
}

const LOADING_CATS = ["Most Goals", "Most Assists", "Appearances", "Yellow Cards"]
const PLAYER_POOL = [
  "Salah", "De Bruyne", "Lampard", "Gerrard", "Henry", "Fabregas", "Kompany", "Van Dijk", "Aguero",
  "Bergkamp", "Ferdinand", "Vidic", "Firmino", "Mane", "Sterling", "Silva", "Suarez", "Torres",
  "Carragher", "Adams", "Pires", "Rooney", "Terry", "Drogba", "Fowler", "Scholes", "Giggs",
  "Cantona", "Shearer", "Sheringham", "Wright",
]

function LoadingAnimation() {
  const [filled, setFilled] = useState(0)
  const [names, setNames] = useState<string[]>([])
  useEffect(() => {
    let cancelled = false
    const delay = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
    ;(async () => {
      while (!cancelled) {
        setNames([...PLAYER_POOL].sort(() => Math.random() - 0.5).slice(0, 4))
        setFilled(0)
        await delay(400)
        for (let i = 1; i <= 4 && !cancelled; i++) { setFilled(i); await delay(300) }
        await delay(1000)
      }
    })()
    return () => { cancelled = true }
  }, [])
  return (
    <div className={s.loading} role="status">
      <div>
        <div className={s.loadBoard} aria-hidden="true">
          {LOADING_CATS.map((cat, i) => (
            <div key={cat} className={s.loadRow} data-on={i < filled || undefined}>
              <span>{cat}</span><b>{i < filled ? names[i] : "—"}</b>
            </div>
          ))}
        </div>
        <p className={s.loadText}>Loading Minimise</p>
      </div>
    </div>
  )
}

function HowToPlay() {
  return (
    <>
      <p>Eight players appear one at a time. Put each one in the category where they rank highest, all time in the Premier League.</p>
      <p>Each category takes one player. Your score is the ranks added up, so lower is better and a perfect game is 8.</p>
      <p>Only the top {RANKED_TOP} count in each category. A player outside them scores {UNRANKED}.</p>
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

export default function MinimiseGame() {
  const [loading, setLoading] = useState(true)
  const [pidRanks, setPidRanks] = useState<Record<string, Record<string, number>>>({})
  const [weightedPool, setWeightedPool] = useState<PoolEntry[]>([])
  const [leaderboard, setLeaderboard] = useState<LbEntry[]>([])
  const [clubs, setClubs] = useState<string[]>([])
  const [selectedClub, setSelectedClub] = useState("")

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
  const menuRef = useRef<HTMLDivElement>(null)

  const fetchData = useCallback(async (showLoading = false, club = "") => {
    if (showLoading) setLoading(true)
    try {
      const res = await fetch(club ? `/api/minimise?club=${encodeURIComponent(club)}` : "/api/minimise")
      if (res.ok) {
        const d = await res.json()
        setPidRanks(d.pidRanks)
        setWeightedPool(d.weightedPool)
        setLeaderboard(d.leaderboard)
        if (d.clubs?.length) setClubs(d.clubs)
        return d
      }
    } finally {
      if (showLoading) setLoading(false)
    }
    return null
  }, [])

  useEffect(() => {
    fetchData(true, "")
    // Read on mount only: the server render can't see this device's saved name
    const saved = localStorage.getItem(LS_USERNAME)
    if (saved) setUsername(saved)
  }, [fetchData])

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
        player_slots: Object.entries(slots).map(([cat, a]) => ({ category: cat, player: a?.playerName, rank: a?.rank })),
      }),
    }).then(() => fetchData(false, selectedClub))
  }

  function startGame(pool?: PoolEntry[]) {
    setGamePlayers(weightedSample(pool ?? weightedPool, N))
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
    setStarted(true)
    window.scrollTo({ top: 0 })
  }

  function backToLobby() {
    setStarted(false)
    setGameOver(false)
    setMenuOpen(false)
    setConfirm(null)
    window.scrollTo({ top: 0 })
  }

  function assign(catId: CatId) {
    const player = gamePlayers[currentIdx]
    const rank = pidRanks[player.pid]?.[catId] ?? UNRANKED
    // Best category still open for this player (including the one chosen), shown on the tile
    let bestRank = rank, bestCatId: CatId = catId
    for (const c of CATS) {
      if (assignments[c.id]) continue
      const r = pidRanks[player.pid]?.[c.id] ?? UNRANKED
      if (r < bestRank) { bestRank = r; bestCatId = c.id }
    }
    const next = { ...assignments, [catId]: { playerName: player.name, catId, rank, bestCatId, bestRank } }
    setAssignments(next)
    setLastFilled(catId)

    if (currentIdx + 1 < N) { setCurrentIdx(i => i + 1); return }

    const score = Object.values(next).reduce((sum, a) => sum + (a?.rank ?? UNRANKED), 0)
    setTotalScore(score)
    setGameOver(true)
    const prevBest = Number(localStorage.getItem(LS_BEST)) || 0
    if (!prevBest || score < prevBest) { localStorage.setItem(LS_BEST, String(score)); setNewBest(!!prevBest) }
    if (username) submitScore(username, score, next)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const currentPlayer = gamePlayers[currentIdx]
  const scoreSoFar = Object.values(assignments).reduce((sum, a) => sum + (a?.rank ?? 0), 0)
  const myEntry = leaderboard.find(r => r.username === username)
  const myPos = myEntry ? leaderboard.indexOf(myEntry) + 1 : 0

  if (loading) return <div className={s.page}><NavBar /><LoadingAnimation /></div>

  // ── Lobby ────────────────────────────────────────────────────────────────
  if (!started) {
    // The live #1 in four categories, for the preview board
    const preview = (["goals", "assists", "appearances", "yellow_cards"] as CatId[]).map(cat => {
      const name = Object.keys(pidRanks).find(p => pidRanks[p][cat] === 1)
      return { cat, name: name?.split(" ").slice(-1)[0] ?? "—" }
    })
    return (
      <div className={s.page}>
        <NavBar />
        <main className={s.wrap}>
          <h1 className={s.title}>Minimise</h1>
          <p className={s.sub}>Put 8 players where they rank highest. Lowest total wins.</p>

          <section className={s.hero} aria-label="New game">
            <div className={s.heroBoard} aria-hidden="true">
              {preview.map(p => (
                <div key={p.cat} className={s.heroTile}>
                  <span className={s.ico}><Icon name={p.cat} size={16} /></span>
                  <span>{p.name}</span>
                  <b className={s.rank} data-tier="1">#1</b>
                </div>
              ))}
            </div>
            <div className={s.heroFoot}>
              <span className={s.heroText}>
                {selectedClub ? <>{selectedClub} players only</> : <>8 players, 8 categories.<br />One go each.</>}
              </span>
              <button className={s.btn} onClick={() => startGame()}>Play</button>
            </div>
          </section>

          <h2 className={s.sec}>Options</h2>
          <div className={s.group}>
            {clubs.length > 0 && (
              <label className={s.row}>
                <span className={s.ico}><Icon name="club" /></span>
                <span className={s.rowT}>Club</span>
                <span className={s.rowV}>{selectedClub || "All clubs"}</span>
                <span className={s.chev}><Chevron /></span>
                <select
                  className={s.overlaySelect}
                  value={selectedClub}
                  aria-label="Club"
                  onChange={e => { setSelectedClub(e.target.value); fetchData(true, e.target.value) }}
                >
                  <option value="">All clubs</option>
                  {clubs.filter(c => c !== "2 Teams").map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
            )}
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

          {leaderboard.length > 0 && <>
            <h2 className={s.sec}>Leaderboard{myPos ? ` · you're #${myPos}` : ""}</h2>
            <div className={s.group}>
              <Leaderboard rows={leaderboard} me={username} limit={showAllLb ? leaderboard.length : 5} />
              {leaderboard.length > 5 && (
                <button className={s.row + " " + s.rowFlush} aria-expanded={showAllLb} onClick={() => setShowAllLb(v => !v)}>
                  <span className={s.pos} aria-hidden="true" />
                  <span className={s.rowT} style={{ color: "rgba(255,255,255,.5)" }}>{showAllLb ? "Show less" : `Top ${leaderboard.length}`}</span>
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
  const midGame = !gameOver && currentIdx > 0
  // Leaving for the lobby asks first mid-game; restarting never does — quick re-rolls are the game
  const runOrAsk = () => {
    if (midGame && confirm !== "lobby") { setConfirm("lobby"); return }
    backToLobby()
  }
  const restart = () => { setSpin(n => n + 1); startGame() }
  const lbPos = leaderboard.filter(r => r.score < totalScore).length + 1
  const onBoard = leaderboard.length < 20 || lbPos <= 20

  return (
    <div className={s.page}>
      <NavBar />
      <main className={s.wrap}>
        {/* Top bar: progress, running score, ⋯ menu */}
        <div className={s.bar}>
          <div className={s.barMain}>
            <div className={s.barStep}>
              {gameOver ? "Game over" : <><span className={s.stepWord}>Player </span>{currentIdx + 1} of {N}</>}{selectedClub && ` · ${selectedClub}`}
            </div>
            <div className={s.dots} aria-hidden="true">
              {CATS.map((_, i) => <span key={i} className={s.dot} data-s={gameOver || i < currentIdx ? "done" : i === currentIdx ? "now" : undefined} />)}
            </div>
          </div>
          {!gameOver && <div className={s.barScore}><small>Score</small><b>{scoreSoFar}</b></div>}
          <button className={s.restartBtn} onClick={restart} aria-label="Restart with 8 new players">
            <span key={spin} className={s.restartIco} data-spin={spin > 0 || undefined}><Icon name="restart" size={17} /></span>
            Restart
          </button>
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

        {gameOver ? (
          <>
            <section className={s.result} aria-live="polite">
              <div className={s.resultLabel}>Final score</div>
              <div className={s.resultScore}>{totalScore}</div>
              <div className={s.resultSub}>Best possible is 8 · lower is better</div>
              <div className={s.chips}>
                {newBest && <span className={s.chip} data-pb>New personal best</span>}
                {leaderboard.length > 0 && (
                  <span className={s.chip}>{onBoard ? `#${lbPos} on the leaderboard` : `Outside the top ${leaderboard.length}`}</span>
                )}
              </div>
              <div className={s.resultActions}>
                <button className={s.btn + " " + s.btnWide} onClick={() => startGame()}>Play again</button>
                <button className={s.link} onClick={backToLobby}>Lobby & leaderboard</button>
              </div>
            </section>

            {!username && !submitted && (
              <form className={s.save} onSubmit={e => { e.preventDefault(); const u = saveName(nameInput); if (u) submitScore(u, totalScore, assignments) }}>
                <div className={s.saveT}>Save to the leaderboard</div>
                <div className={s.saveSub}>Pick a name once; we&apos;ll remember it on this device.</div>
                <div className={s.saveRow}>
                  <input className={s.input} placeholder="Your name" value={nameInput} onChange={e => setNameInput(e.target.value)} maxLength={20} aria-label="Your name" />
                  <button className={s.btn} type="submit" disabled={!nameInput.trim()}>Save</button>
                </div>
              </form>
            )}
            {submitted && <div className={s.saved}>Saved as {username}</div>}
          </>
        ) : (
          <section className={s.player} aria-live="polite" aria-label="Player to place">
            <div key={`${spin}-${currentIdx}`} className={s.playerName} data-enter title={currentPlayer?.name}>{currentPlayer?.name ?? "…"}</div>
          </section>
        )}

        <h2 className={s.sec}>{gameOver ? "Your board" : "Categories"}</h2>
        <div className={s.board} style={{ marginTop: 0 }}>
          {CATS.map(cat => {
            const a = assignments[cat.id]
            const icon = <span className={s.tileIco}><Icon name={cat.id} size={18} /></span>
            if (!a) return (
              <button key={cat.id} className={s.tile} disabled={gameOver} onClick={() => assign(cat.id)}>
                <span className={s.tileHead}>{icon}<span className={s.tileName}>{cat.label}</span></span>
              </button>
            )
            const missed = a.bestCatId !== a.catId
            return (
              <div key={cat.id} className={s.tile} data-filled data-pop={lastFilled === cat.id || undefined}
                title={`${cat.label}: ${a.playerName}`}
                aria-label={`${cat.label}: ${a.playerName}, ${a.rank >= UNRANKED ? `not in the top ${RANKED_TOP}, ${UNRANKED} points` : `rank ${a.rank}`}`}>
                <span className={s.tileHead}>
                  {icon}
                  <span className={s.tileName}>{cat.short}</span>
                  <span className={s.rank} data-tier={tier(a.rank)}>{rankText(a.rank)}</span>
                </span>
                <span className={s.tilePlayer}>{a.playerName}</span>
                <span className={s.tileNote}>
                  {missed
                    ? <>Best: <em>{catShort(a.bestCatId)} #{a.bestRank}</em></>
                    : a.rank >= UNRANKED ? <>Not in top {RANKED_TOP}</> : <>Best pick</>}
                </span>
              </div>
            )
          })}
        </div>

        {gameOver && leaderboard.length > 0 && <>
          <h2 className={s.sec}>Leaderboard</h2>
          <div className={s.group}><Leaderboard rows={leaderboard} me={username} limit={10} /></div>
        </>}
      </main>
    </div>
  )
}
