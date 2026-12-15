'use client'
// Stat Clash — name the player whose stat is closest to the target. Minimise design language:
// lobby with options and the round-count board, HUD with one-tap Restart, a gauge showing how close you landed.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Page, Title, Group, Row, HowTo, Seg, Icon, Chevron, k } from './ui/kit'
import c from './StatClash.module.css'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Entity { pid: number; name: string }
interface Category {
  id: string; label: string; unit: string; weight: number; floor: number
  range: { min: number; max: number }
  playerMap: Record<number, { name: string; value: number }>
}
type ClubStatKey = 'goals' | 'assists' | 'games' | 'clean_sheets'
type PMEntry = { playerMap: Record<number, { name: string; value: number }>; range: { min: number; max: number } }
type ClubData = Record<string, Partial<Record<ClubStatKey, PMEntry>>>
interface RoundResult {
  category: Category; target: number
  p1: { player: Entity; value: number; score: number } | null
  p2: { player: Entity; value: number; score: number } | null
}

// ─── Closest answer helper ────────────────────────────────────────────────────

function findClosest(cat: Category, target: number): { name: string; value: number } | null {
  let best: { name: string; value: number } | null = null
  let minDiff = Infinity
  for (const d of Object.values(cat.playerMap as Record<string, { name: string; value: number }>)) {
    const diff = Math.abs(d.value - target)
    if (diff < minDiff) { minDiff = diff; best = d }
  }
  return best
}

// ─── Club stat display config ─────────────────────────────────────────────────

const CLUB_STAT: Record<ClubStatKey, { labelPrefix: string; unit: string; floor: number }> = {
  goals:        { labelPrefix: 'Goals for',        unit: 'goals',        floor: 1 },
  assists:      { labelPrefix: 'Assists for',      unit: 'assists',      floor: 1 },
  games:        { labelPrefix: 'Apps for',         unit: 'apps',         floor: 5 },
  clean_sheets: { labelPrefix: 'Clean Sheets for', unit: 'clean sheets', floor: 1 },
}

// ─── Scoring ──────────────────────────────────────────────────────────────────

function calcScore(guess: number, target: number, floor: number): number {
  if (guess === 0 && target > 0) return 30
  if (guess === target) return 0
  const diff = Math.abs(guess - target)
  const divisor = Math.max(floor, target * 0.05)
  return Math.min(20, Math.ceil(diff / divisor))
}




// Bands in the Minimise palette: 1 green … out red
const band = (score: number) => score === 0 ? '1' : score <= 3 ? '2' : score <= 6 ? '3' : score <= 10 ? '4' : 'out'
const bandText = (score: number) => score === 0 ? 'Perfect' : score <= 3 ? 'Very close' : score <= 6 ? 'Close' : score <= 10 ? 'Not bad' : score <= 20 ? 'Far off' : 'No stat'

// ─── Round generation ─────────────────────────────────────────────────────────

function buildRounds(
  n: number,
  careerCats: Category[],
  clubData: ClubData
): RoundResult[] {
  const clubNames = Object.keys(clubData)
  const hasClubs = clubNames.length > 0

  // Build weighted career pool
  const careerPool: Category[] = []
  for (const cat of careerCats) {
    const times = Math.max(1, Math.round(cat.weight * 4))
    for (let i = 0; i < times; i++) careerPool.push(cat)
  }

  return Array.from({ length: n }, () => {
    // 50% career, 50% club-specific when club data is available
    if (hasClubs && Math.random() < 0.5) {
      const club = clubNames[Math.floor(Math.random() * clubNames.length)]
      const statKeys = (Object.keys(clubData[club]) as ClubStatKey[])
      const statKey = statKeys[Math.floor(Math.random() * statKeys.length)]
      const pm = clubData[club][statKey]!
      const cfg = CLUB_STAT[statKey]
      const cat: Category = {
        id: `${statKey}_${club}`,
        label: `${cfg.labelPrefix} ${club}`,
        unit: cfg.unit,
        weight: 1,
        floor: cfg.floor,
        range: pm.range,
        playerMap: pm.playerMap,
      }
      const target = Math.round(cat.range.min + Math.random() * (cat.range.max - cat.range.min))
      return { category: cat, target, p1: null, p2: null }
    }

    // Career round
    if (!careerPool.length) {
      // Fallback: shouldn't happen but guard anyway
      return { category: careerCats[0], target: 10, p1: null, p2: null }
    }
    const cat = careerPool[Math.floor(Math.random() * careerPool.length)]
    const target = Math.round(cat.range.min + Math.random() * (cat.range.max - cat.range.min))
    return { category: cat, target, p1: null, p2: null }
  })
}


const LS_USERNAME = 'topbins_statclash_username'
const LS_BEST = (n: number) => `topbins_statclash_best_${n}`
type LbEntry = { display_name: string; username: string; score: number; created_at: string }

// Player search: pill field with a suggestion list
function PlayerSearch({ allPlayers, onLock, excludePid, placeholder }: { allPlayers: Entity[]; onLock: (p: Entity) => void; excludePid?: number; placeholder: string }) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(-1)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  const results = q.trim().length > 1 ? allPlayers.filter(p => p.pid !== excludePid && p.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : []
  const pick = (p: Entity) => { setQ(''); setActive(-1); onLock(p) }
  return (
    <div className={c.searchWrap}>
      <input ref={ref} className={c.search} value={q} placeholder={placeholder} aria-label={placeholder} autoComplete="off" spellCheck={false}
        onChange={e => { setQ(e.target.value); setActive(-1) }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, -1)) }
          else if (e.key === 'Enter' && results.length) pick(results[Math.max(0, active)])
        }} />
      {results.length > 0 && <div className={c.sugg} role="listbox">
        {results.map((p, i) => <button key={p.pid} type="button" role="option" aria-selected={i === active} className={c.suggRow} onMouseDown={e => { e.preventDefault(); pick(p) }}>{p.name}</button>)}
      </div>}
    </div>
  )
}

// How close: target in the middle, your value placed on a ±range line
function Gauge({ target, value, closest }: { target: number; value: number; closest?: number }) {
  const span = Math.max(Math.abs(value - target), Math.abs((closest ?? target) - target), Math.max(4, target * .25))
  const at = (v: number) => 50 + Math.max(-1, Math.min(1, (v - target) / span)) * 46
  return (
    <div className={c.gauge} aria-hidden="true">
      <span className={c.gaugeLine} />
      <span className={c.gaugeTarget} style={{ left: '50%' }} />
      {closest !== undefined && closest !== value && <span className={c.gaugeClosest} style={{ left: `${at(closest)}%` }} />}
      <span className={c.gaugeYou} style={{ left: `${at(value)}%` }} />
    </div>
  )
}

export default function PLStatClash() {
  const [phase, setPhase] = useState<'lobby' | 'play' | 'over'>('lobby')
  const [fetching, setFetching] = useState(true)
  const [categories, setCategories] = useState<Category[]>([])
  const [clubData, setClubData] = useState<ClubData>({})
  const [allPlayers, setAllPlayers] = useState<Entity[]>([])
  const [clubs, setClubs] = useState<string[]>([])
  const [selectedClub, setSelectedClub] = useState('')
  const [username, setUsername] = useState('')
  const [draft, setDraft] = useState('')
  const [leaderboard, setLeaderboard] = useState<LbEntry[]>([])
  const [submitted, setSubmitted] = useState(false)
  const [mode, setMode] = useState<'solo' | 'vs'>('solo')
  const [numRounds, setNumRounds] = useState(10)
  const [p1Name, setP1Name] = useState('')
  const [p2Name, setP2Name] = useState('')
  const [rounds, setRounds] = useState<RoundResult[]>([])
  const [current, setCurrent] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [lockedP1, setLockedP1] = useState<Entity | null>(null)
  const [bests, setBests] = useState<Record<number, number>>({})
  const best = bests[numRounds] ?? 0
  const [newBest, setNewBest] = useState(false)
  const [how, setHow] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [review, setReview] = useState(false)
  const [menu, setMenu] = useState(false)
  const [spin, setSpin] = useState(0)


  const fetchData = useCallback(async (club?: string, n = 10) => {
    const params = new URLSearchParams({ rounds: String(n) })
    if (club) params.set('club', club)
    try {
      const data = await (await fetch(`/api/stat-clash?${params}`)).json()
      setCategories(data.categories ?? []); setClubData(data.clubData ?? {}); setAllPlayers(data.allPlayers ?? []); setLeaderboard(data.leaderboard ?? [])
      if (!club && (data.clubs ?? []).length) setClubs(data.clubs)
    } catch { /* offline */ }
    setFetching(false)
  }, [])
  useEffect(() => {
    Promise.resolve().then(() => {
      setUsername(localStorage.getItem(LS_USERNAME) ?? '')
      setBests(Object.fromEntries([5, 10, 20, 30].map(n => [n, Number(localStorage.getItem(LS_BEST(n))) || 0])))
      fetchData(undefined, 10)
    })
  }, [fetchData])
  const refreshLb = useCallback(async (n: number) => {
    try { setLeaderboard((await (await fetch(`/api/stat-clash?leaderboard_only=true&rounds=${n}`)).json()).leaderboard ?? []) } catch { /* offline */ }
  }, [])

  function start() {
    if (!categories.length && !Object.keys(clubData).length) return
    setRounds(buildRounds(numRounds, categories, clubData))
    setCurrent(0); setRevealed(false); setLockedP1(null); setSubmitted(false); setNewBest(false); setReview(false); setMenu(false)
    setSpin(x => x + 1); setPhase('play')
  }
  const startRef = useRef<() => void>(() => {})
  useEffect(() => { startRef.current = () => { if (phase !== 'lobby') start() } })
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return; if ((e.key === 'r' || e.key === 'R')) startRef.current() }
    document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h)
  }, [])

  const getVal = (p: Entity, cat: Category) => (cat.playerMap as Record<number, { value: number }>)[p.pid]?.value || 0
  function lockIn(p: Entity) {
    const r = rounds[current], val = getVal(p, r.category), score = calcScore(val, r.target, r.category.floor)
    if (mode === 'vs' && !lockedP1) { setLockedP1(p); return }
    if (mode === 'vs' && lockedP1) {
      const v1 = getVal(lockedP1, r.category)
      setRounds(rs => rs.map((x, i) => i === current ? { ...x, p1: { player: lockedP1, value: v1, score: calcScore(v1, r.target, r.category.floor) }, p2: { player: p, value: val, score } } : x))
    } else setRounds(rs => rs.map((x, i) => i === current ? { ...x, p1: { player: p, value: val, score } } : x))
    setRevealed(true)
  }

  async function save(name: string, score: number) {
    setSubmitted(true)
    try {
      await fetch('/api/stat-clash', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: name, score, num_rounds: numRounds, selected_club: selectedClub }) })
      localStorage.setItem(LS_USERNAME, name); setUsername(name)
      refreshLb(numRounds)
    } catch { setSubmitted(false) }
  }

  const total = (w: 1 | 2) => rounds.reduce((t, r) => t + ((w === 1 ? r.p1 : r.p2)?.score ?? 0), 0)
  function next() {
    if (current + 1 < rounds.length) { setCurrent(i => i + 1); setRevealed(false); setLockedP1(null); return }
    setPhase('over')
    if (mode === 'solo') {
      const sum = total(1)
      const prev = Number(localStorage.getItem(LS_BEST(numRounds))) || 0
      if (!prev || sum < prev) { localStorage.setItem(LS_BEST(numRounds), String(sum)); setBests(b => ({ ...b, [numRounds]: sum })); setNewBest(prev > 0) }
      const n = (localStorage.getItem(LS_USERNAME) ?? '').trim()
      if (n) save(n, sum); else refreshLb(numRounds)
    }
  }

  const p1Label = mode === 'vs' ? (p1Name.trim() || 'Player 1') : 'You'
  const p2Label = p2Name.trim() || 'Player 2'
  const myName = selectedClub ? `${username} (${selectedClub})` : username
  const myPos = username ? leaderboard.findIndex(r => r.display_name === myName) + 1 : 0
  const thisGame = (pos: number, score: number) => (
    <div className={k.row + ' ' + k.me}><span className={k.pos}>{pos > 20 ? '20+' : pos}</span><span className={k.rowT}>This game</span><span className={k.rowV} data-me>{score}</span></div>
  )
  const lbRows = (limit: number, slot = -1, score = 0) => {
    const shown = leaderboard.slice(0, limit)
    return <>
      {!leaderboard.length && slot < 0 && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No scores at {numRounds} rounds yet.</span></div>}
      {shown.map((r, i) => {
        const me = !!username && r.display_name === myName
        return <Fragment key={i}>
          {slot === i && thisGame(i + 1, score)}
          <div className={k.row + (me ? ' ' + k.me : '')}>
            <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
            <span className={k.rowT}>{r.display_name}</span>
            <span className={k.rowV} data-me={me || undefined}>{r.score}</span>
          </div>
        </Fragment>
      })}
      {slot >= shown.length && <>{leaderboard.length > shown.length && <div className={k.gap}>…</div>}{thisGame(slot + 1, score)}</>}
    </>
  }

  // ── Lobby ──────────────────────────────────────────────────────────────
  if (phase === 'lobby') return (
    <Page>
      <Title title="Stat Clash" sub="Name the player whose stat lands closest to the target. Lowest score wins." />
      <section className={k.hero} aria-label="New game">
        <div className={c.heroTarget}>
          <span className={k.eyebrow}>Goals for Arsenal</span>
          <span className={c.heroNum}>87</span>
          <span className={c.heroPick}>Robin van Persie · 96 <b className={k.meh}>+3</b></span>
        </div>
        <div className={k.heroFoot}>
          <div className={k.heroText}>{numRounds} rounds{selectedClub ? ` · ${selectedClub} only` : ''}{mode === 'vs' ? ' · vs a friend' : ''}</div>
          <button type="button" className={k.btn} onClick={start} disabled={fetching}>{fetching ? 'Loading…' : 'Play'}</button>
        </div>
      </section>
      <Group label="Options">
        <div className={k.row}><span className={k.ico}><Icon name="people" /></span><span className={k.rowT}>Mode</span>
          <Seg label="Mode" value={mode} onChange={setMode} options={[{ v: 'solo', l: 'Solo' }, { v: 'vs', l: 'vs Friend' }]} /></div>
        {mode === 'vs' && <div className={c.names}>
          <input className={k.input} value={p1Name} onChange={e => setP1Name(e.target.value)} placeholder="Player 1" aria-label="Player 1 name" maxLength={20} />
          <input className={k.input} value={p2Name} onChange={e => setP2Name(e.target.value)} placeholder="Player 2" aria-label="Player 2 name" maxLength={20} />
        </div>}
        <label className={k.row}>
          <span className={k.ico}><Icon name="list" /></span><span className={k.rowT}>Rounds</span><span className={k.rowV}>{numRounds}</span><span className={k.chev}><Chevron /></span>
          <select className={k.overlaySelect} value={numRounds} aria-label="Rounds" onChange={e => { const n = Number(e.target.value); setNumRounds(n); refreshLb(n) }}>
            {[5, 10, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {clubs.length > 0 && <label className={k.row}>
          <span className={k.ico}><Icon name="club" /></span><span className={k.rowT}>Club</span><span className={k.rowV}>{selectedClub || 'All clubs'}</span><span className={k.chev}><Chevron /></span>
          <select className={k.overlaySelect} value={selectedClub} aria-label="Club" onChange={e => { const cl = e.target.value; setSelectedClub(cl); setFetching(true); fetchData(cl || undefined, numRounds) }}>
            <option value="">All clubs</option>
            {clubs.map(cl => <option key={cl} value={cl}>{cl}</option>)}
          </select>
        </label>}
        <HowTo open={how} onToggle={() => setHow(v => !v)}>
          <p>Each round gives a stat and a target, like 87 Premier League goals for Arsenal. Name the player whose real number is closest.</p>
          <p>Points are how far off you were (relative to the target): 0 for exact, up to 20 if way out, 30 if they have none. Lowest total wins.</p>
          <p>Restart is one tap (or R) if a run goes badly.</p>
        </HowTo>
        {best > 0 && mode === 'solo' && <Row icon="trophy" label={`Your best at ${numRounds} rounds`} value={best} />}
      </Group>
      <h2 className={k.sec}>{numRounds}-round leaderboard{myPos ? ` · you're #${myPos}` : ''}</h2>
      <div className={k.group + ' ' + k.lbCompact}>
        {lbRows(showAll ? leaderboard.length : 5)}
        {leaderboard.length > 5 && <Row label={showAll ? 'Show less' : `Top ${leaderboard.length}`} chevron open={showAll} onClick={() => setShowAll(v => !v)} />}
      </div>
    </Page>
  )

  // ── HUD ────────────────────────────────────────────────────────────────
  const over = phase === 'over'
  const s1 = total(1), s2 = total(2)
  const hud = (
    <div className={k.hud}>
      <div className={k.hudMain}>
        <div className={k.hudStep}>{over ? (mode === 'vs' ? (s1 === s2 ? "It's a draw" : `${s1 < s2 ? p1Label : p2Label} wins`) : 'Full time') : `Round ${current + 1} of ${rounds.length}${selectedClub ? ` · ${selectedClub}` : ''}`}</div>
        <div className={k.hudLine}>
          {mode === 'vs'
            ? <span className={c.vsScore}><span>{p1Label} <b>{s1}</b></span><span>{p2Label} <b>{s2}</b></span></span>
            : <><span className={k.hudScore}>{s1}<span className={c.pts}> pts</span></span>
              <span className={k.hudPb} data-pb={(over && newBest) || undefined}>{over && newBest ? 'new best!' : best ? `best ${best}` : 'lower is better'}</span></>}
        </div>
      </div>
      <button type="button" className={k.restartBtn} data-hot={over || undefined} onClick={start} aria-label="Restart (R)">
        <span className={k.restartIco} key={spin} data-spin><Icon name="restart" size={17} /></span>{over ? 'Play again' : 'Restart'}
      </button>
      <div className={k.menuWrap}>
        <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="dots" /></button>
        {menu && <div className={k.menu}><Row icon="list" label="Back to lobby" onClick={() => { setPhase('lobby'); setMenu(false); refreshLb(numRounds) }} /></div>}
      </div>
    </div>
  )
  const strip = <div className={c.strip}>{rounds.map((r, i) => {
    const sc = r.p1?.score
    return <span key={i} data-q={sc !== undefined && (i < current || revealed || over) ? band(sc) : undefined} data-now={(!over && i === current) || undefined}>{sc !== undefined && (i < current || revealed || over) ? sc : ''}</span>
  })}</div>

  if (over) {
    const slot = mode === 'solo' && !submitted ? leaderboard.filter(r => r.score < s1).length : -1
    return (
      <Page>
        {hud}
        {mode === 'solo' && (username && submitted
          ? <div className={c.card}><span className={c.note}>Saved to the leaderboard as <b>{username}</b></span></div>
          : <form className={c.card + ' ' + c.saveCard} onSubmit={e => { e.preventDefault(); const n = draft.trim(); if (n) save(n, s1) }}>
              <input className={c.saveInput} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Name to save your score" maxLength={20} aria-label="Your name" />
              <button className={k.btn + ' ' + c.saveBtn} disabled={!draft.trim() || submitted}>Save</button>
            </form>)}
        {strip}
        <div className={k.group} style={{ marginTop: 10 }}>
          <Row icon="list" label="Review the rounds" chevron open={review} onClick={() => setReview(v => !v)} ariaExpanded={review} />
          {review && rounds.map((r, i) => (
            <div key={i} className={c.revRow}>
              <span className={c.revCat}>{r.category.label} · <b>{r.target}</b></span>
              {([r.p1, mode === 'vs' ? r.p2 : null] as const).map((e, j) => e && (
                <span key={j} className={c.revPick}><span>{mode === 'vs' ? `${j ? p2Label : p1Label}: ` : ''}{e.player.name} · {e.value}</span><b data-q={band(e.score)}>+{e.score}</b></span>
              ))}
            </div>
          ))}
        </div>
        {mode === 'solo' && <>
          <h2 className={k.sec}>{numRounds}-round leaderboard</h2>
          <div className={k.group + ' ' + k.lbCompact}>{lbRows(5, slot, s1)}</div>
        </>}
      </Page>
    )
  }

  // ── Play ───────────────────────────────────────────────────────────────
  const r = rounds[current]
  const closest = revealed ? findClosest(r.category, r.target) : null
  const picks = [r.p1, mode === 'vs' ? r.p2 : null].filter(Boolean) as NonNullable<RoundResult['p1']>[]
  return (
    <Page>
      {hud}
      {strip}
      <div className={c.target} key={current}>
        <span className={k.eyebrow}>{r.category.label}</span>
        <span className={c.targetNum}>{r.target}</span>
        <span className={c.targetUnit}>{r.category.unit}</span>
      </div>
      {!revealed ? (
        <>
          {mode === 'vs' && <div className={c.turn}><b>{lockedP1 ? p2Label : p1Label}</b> to pick{lockedP1 ? ` · ${p1Label} has locked in` : ''}</div>}
          <PlayerSearch key={`${current}-${lockedP1?.pid ?? 0}`} allPlayers={allPlayers} onLock={lockIn} excludePid={lockedP1?.pid} placeholder="Name a player" />
        </>
      ) : (
        <div className={c.result}>
          {picks.map((p, j) => (
            <div key={j} className={c.pick} data-q={band(p.score)}>
              <div className={c.pickTop}>
                <span className={c.pickName}>{mode === 'vs' && <em>{j ? p2Label : p1Label} · </em>}{p.player.name}</span>
                <span className={c.pickPts}>+{p.score}</span>
              </div>
              <div className={c.pickMeta}><b>{p.value}</b> {r.category.unit} · {p.value === r.target ? 'exact!' : `${Math.abs(p.value - r.target)} ${p.value > r.target ? 'over' : 'under'}`} · {bandText(p.score)}</div>
              <Gauge target={r.target} value={p.value} closest={closest?.value} />
            </div>
          ))}
          {closest && !picks.some(p => p.player.name === closest.name) && (
            <div className={c.closest}><span>Closest: <b>{closest.name}</b></span><span>{closest.value}</span></div>
          )}
          <button type="button" className={k.btn + ' ' + k.btnBlock} onClick={next}>{current + 1 >= rounds.length ? 'See full time' : 'Next round'}</button>
        </div>
      )}
    </Page>
  )
}
