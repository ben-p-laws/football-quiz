'use client'
// Bingo — spin a player, drop them on a square they've achieved. Minimise design language:
// lobby with levels, HUD with one-tap Restart, bingo lines light up, concise full time.
import { Fragment, useEffect, useRef, useState } from 'react'
import { Page, Title, Group, Row, HowTo, Seg, Icon, k } from './ui/kit'
import { isNameAllowed } from '@/lib/name-filter'
import c from './Bingo.module.css'

type Level = 'easy' | 'intermediate' | 'hard'
type Achievement = { position: number; id: string; name: string }
type Player      = { reveal_order: number; id: string; name: string }
type Puzzle      = { achievements: Achievement[]; players: Player[]; playerAchievements: Record<string, string[]> }
type LevelStats  = { bestScore: number; perfects: number }

const STORAGE_KEY_USERNAME = 'footballiq_username'
const STORAGE_KEY_STATS    = 'bingo_level_stats'

const LEVEL_CFG: Record<Level, { gridSize: number; gridCols: number; skips: number; label: string }> = {
  easy:         { gridSize: 9,  gridCols: 3, skips: 3, label: 'Easy' },
  intermediate: { gridSize: 12, gridCols: 4, skips: 1, label: 'Intermediate' },
  hard:         { gridSize: 16, gridCols: 4, skips: 0, label: 'Hard' },
}
const LEVELS: Level[] = ['easy', 'intermediate', 'hard']

function loadAllStats(): Record<string, LevelStats> {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY_STATS) || '{}') }
  catch { return {} }
}

function saveStat(key: string, score: number, gridSize: number): Record<string, LevelStats> {
  const all = loadAllStats()
  const existing = all[key] || { bestScore: 0, perfects: 0 }
  all[key] = {
    bestScore: Math.max(existing.bestScore, score),
    perfects:  existing.perfects + (score === gridSize ? 1 : 0),
  }
  localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(all))
  return all
}

function generateClientPuzzle(
  allAchievements: Achievement[],
  allPlayers: Player[],
  playerAchievements: Record<string, string[]>,
  gridSize: number,
  maxSkips: number
) {
  const useAll = gridSize >= allAchievements.length
  const achievements = useAll
    ? [...allAchievements]
    : [...allAchievements].sort(() => Math.random() - 0.5).slice(0, gridSize)
  const achIds = new Set(achievements.map(a => a.id))

  const qualifying = allPlayers.filter(p => (playerAchievements[p.id] || []).some(a => achIds.has(a)))
  if (qualifying.length < gridSize + maxSkips) return null

  const players = [...qualifying].sort(() => Math.random() - 0.5).slice(0, gridSize + maxSkips)
    .map((p, i) => ({ ...p, reveal_order: i }))

  return { achievements: achievements.map((a, i) => ({ ...a, position: i })), players }
}


type Placed = { playerId: string; playerName: string; correct: boolean }
type LbRow = { username: string; levels: Record<string, number>; total: number }
const LEVEL_SHORT: Record<Level, string> = { easy: 'Easy', intermediate: 'Medium', hard: 'Hard' }

// Every complete row, column (and diagonal on square grids)
function lines(size: number, cols: number): number[][] {
  const rows = size / cols, out: number[][] = []
  for (let r = 0; r < rows; r++) out.push(Array.from({ length: cols }, (_, i) => r * cols + i))
  for (let col = 0; col < cols; col++) out.push(Array.from({ length: rows }, (_, i) => i * cols + col))
  if (rows === cols) { out.push(Array.from({ length: cols }, (_, i) => i * cols + i)); out.push(Array.from({ length: cols }, (_, i) => i * cols + (cols - 1 - i))) }
  return out
}

export default function BingoPageClient() {
  const [phase, setPhase] = useState<'lobby' | 'play' | 'over'>('lobby')
  const [level, setLevel] = useState<Level>('easy')
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [placed, setPlaced] = useState<Record<number, Placed>>({})
  const [idx, setIdx] = useState(0)
  const [skipsLeft, setSkipsLeft] = useState(LEVEL_CFG.easy.skips)
  const [spinning, setSpinning] = useState(false)
  const [shown, setShown] = useState('')
  const [last, setLast] = useState<number | null>(null)
  const [allAch, setAllAch] = useState<Achievement[]>([])
  const [allPlayers, setAllPlayers] = useState<Player[]>([])
  const [matrix, setMatrix] = useState<Record<string, string[]>>({})
  const [stats, setStats] = useState<Record<string, LevelStats>>({})
  const [leaderboard, setLeaderboard] = useState<LbRow[]>([])
  const [userName, setUserName] = useState('')
  const [draft, setDraft] = useState('')
  const [nameErr, setNameErr] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [newBest, setNewBest] = useState(false)
  const [how, setHow] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [review, setReview] = useState(false)
  const [menu, setMenu] = useState(false)
  const [spinKey, setSpinKey] = useState(0)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    Promise.resolve().then(() => {
      const n = localStorage.getItem(STORAGE_KEY_USERNAME) ?? ''
      setUserName(n); setDraft(n); setStats(loadAllStats())
    })
    fetch('/api/bingo').then(r => r.json()).then(({ achievements, players, playerAchievements }) => {
      setAllAch(achievements.map((a: Achievement, i: number) => ({ ...a, position: i })))
      setAllPlayers(players.map((p: Player, i: number) => ({ ...p, reveal_order: i })))
      setMatrix(playerAchievements)
    }).catch(() => {})
    fetch('/api/bingo-leaderboard').then(r => r.json()).then(d => setLeaderboard(d.leaderboard || [])).catch(() => {})
    return () => { if (timer.current) clearInterval(timer.current) }
  }, [])

  const cfg = LEVEL_CFG[level]
  const loaded = allAch.length > 0
  const current = puzzle?.players[idx]
  const score = Object.values(placed).filter(p => p.correct).length
  const best = stats[level]?.bestScore ?? 0

  function spinTo(pz: Puzzle, i: number) {
    if (timer.current) clearInterval(timer.current)
    const names = pz.players.map(p => p.name)
    setSpinning(true); setSpinKey(x => x + 1)
    let n = 0
    timer.current = setInterval(() => {
      setShown(names[Math.floor(Math.random() * names.length)])
      if (++n >= 10) { clearInterval(timer.current!); setShown(pz.players[i]?.name ?? ''); setSpinning(false) }
    }, 70)
  }
  function start(lv = level) {
    const conf = LEVEL_CFG[lv]
    const gen = generateClientPuzzle(allAch, allPlayers, matrix, conf.gridSize, conf.skips)
    if (!gen) return
    const pz = { achievements: gen.achievements, players: gen.players, playerAchievements: matrix }
    setLevel(lv); setPuzzle(pz); setPlaced({}); setIdx(0); setSkipsLeft(conf.skips); setLast(null)
    setSubmitted(false); setNewBest(false); setReview(false); setMenu(false); setPhase('play')
    spinTo(pz, 0)
  }
  async function post(name: string, lv: Level) {
    setSubmitted(true)
    try {
      const d = await (await fetch('/api/bingo-leaderboard', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: name, level: lv }) })).json()
      if (d.leaderboard) setLeaderboard(d.leaderboard)
      localStorage.setItem(STORAGE_KEY_USERNAME, name); setUserName(name)
    } catch { setSubmitted(false) }
  }
  function finish(final: number) {
    setPhase('over')
    const prev = loadAllStats()[level]?.bestScore ?? 0
    setStats(saveStat(level, final, cfg.gridSize))
    setNewBest(prev > 0 && final > prev)
    const n = (localStorage.getItem(STORAGE_KEY_USERNAME) ?? '').trim()
    if (final === cfg.gridSize && n) post(n, level)
  }
  function place(pos: number) {
    if (!puzzle || !current || spinning || placed[pos] || phase !== 'play') return
    const correct = (puzzle.playerAchievements[current.id] || []).includes(puzzle.achievements[pos].id)
    const next = { ...placed, [pos]: { playerId: current.id, playerName: current.name, correct } }
    setPlaced(next); setLast(pos)
    const ni = idx + 1
    setIdx(ni)
    if (Object.keys(next).length === cfg.gridSize || ni >= puzzle.players.length) { setShown(''); finish(Object.values(next).filter(p => p.correct).length) }
    else setTimeout(() => spinTo(puzzle, ni), 350)
  }
  function skip() {
    if (!puzzle || spinning || skipsLeft <= 0) return
    const ni = idx + 1
    setSkipsLeft(s => s - 1); setIdx(ni)
    if (ni >= puzzle.players.length) { setShown(''); finish(score) } else spinTo(puzzle, ni)
  }

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => { keyRef.current = e => { if (e.target instanceof HTMLInputElement) return; if ((e.key === 'r' || e.key === 'R') && phase !== 'lobby') start(); if ((e.key === 's' || e.key === 'S') && phase === 'play') skip() } })
  useEffect(() => { const h = (e: KeyboardEvent) => keyRef.current(e); document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h) }, [])

  const myPos = userName ? leaderboard.findIndex(r => r.username === userName) + 1 : 0
  const lbRows = (limit: number) => {
    const shownRows = leaderboard.slice(0, limit)
    return <>
      {!leaderboard.length && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No perfect grids yet. Be the first.</span></div>}
      {shownRows.map((r, i) => {
        const me = !!userName && r.username === userName
        return <div key={i} className={k.row + (me ? ' ' + k.me : '')}>
          <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
          <span className={k.rowT}>{r.username}</span>
          <span className={c.lv}>{(['hard', 'intermediate', 'easy'] as Level[]).map(l => <i key={l} data-l={l} data-z={!r.levels[l] || undefined} title={LEVEL_SHORT[l]}>{r.levels[l] || 0}</i>)}</span>
          <span className={k.rowV} data-me={me || undefined}>{r.total}</span>
        </div>
      })}
    </>
  }

  // ── Lobby ──────────────────────────────────────────────────────────────
  if (phase === 'lobby') return (
    <Page>
      <Title title="Bingo" sub="A player spins up. Drop them on a square they’ve achieved. Fill the card without a miss." />
      <section className={k.hero} aria-label="New game">
        <div className={c.peek} data-cols={cfg.gridCols} aria-hidden="true">
          {Array.from({ length: cfg.gridSize }).map((_, i) => <span key={i} data-on={[0, cfg.gridCols + 1, 2 * cfg.gridCols + 2, 3 * cfg.gridCols + 3].includes(i) || undefined} />)}
        </div>
        <div className={k.heroFoot}>
          <div className={k.heroText}>{LEVEL_SHORT[level]} · {cfg.gridSize} squares · {cfg.skips ? `${cfg.skips} skip${cfg.skips > 1 ? 's' : ''}` : 'no skips'}</div>
          <button type="button" className={k.btn} disabled={!loaded} onClick={() => start()}>{loaded ? 'Play' : 'Loading…'}</button>
        </div>
      </section>
      <Group label="Options">
        <div className={k.row}><span className={k.ico}><Icon name="grid" /></span><span className={k.rowT}>Level</span>
          <Seg label="Level" value={level} onChange={setLevel} options={LEVELS.map(l => ({ v: l, l: LEVEL_SHORT[l] }))} /></div>
        <HowTo open={how} onToggle={() => setHow(v => !v)}>
          <p>Each square is an achievement: won the league, played for Chelsea, scored 100 goals. A player spins up; tap a square they’ve done.</p>
          <p>One player per square, no take-backs. Skips let you pass on a player you can’t place.</p>
          <p>Fill the whole card correctly for a perfect grid. Perfect grids go on the board.</p>
        </HowTo>
        {stats[level] && <Row icon="trophy" label={`Best on ${LEVEL_SHORT[level]}`} value={`${stats[level].bestScore}/${cfg.gridSize}${stats[level].perfects ? ` · ${stats[level].perfects} perfect` : ''}`} />}
      </Group>
      <div className={k.secRow}><h2 className={k.sec}>Perfect grids{myPos ? ` · you're #${myPos}` : ''}</h2><span className={c.lvKey}><i data-l="hard">H</i><i data-l="intermediate">M</i><i data-l="easy">E</i></span></div>
      <div className={k.group + ' ' + k.lbCompact}>
        {lbRows(showAll ? leaderboard.length : 5)}
        {leaderboard.length > 5 && <Row label={showAll ? 'Show less' : `Top ${leaderboard.length}`} chevron open={showAll} onClick={() => setShowAll(v => !v)} />}
      </div>
    </Page>
  )

  if (!puzzle) return null
  const over = phase === 'over'
  const allLines = lines(cfg.gridSize, cfg.gridCols)
  const bingo = new Set(allLines.filter(l => l.every(p => placed[p]?.correct)).flat())
  const lineCount = allLines.filter(l => l.every(p => placed[p]?.correct)).length
  const perfect = over && score === cfg.gridSize
  const hud = (
    <div className={k.hud}>
      <div className={k.hudMain}>
        <div className={k.hudStep}>{over ? (perfect ? 'Perfect grid!' : 'Full time') : `${LEVEL_SHORT[level]} · ${Object.keys(placed).length} of ${cfg.gridSize} placed`}</div>
        <div className={k.hudLine}>
          <span className={k.hudScore}>{score}<span className={c.pts}> / {cfg.gridSize}</span></span>
          <span className={k.hudPb} data-pb={(over && (newBest || perfect)) || undefined}>{over && newBest ? 'new best!' : lineCount ? `${lineCount} bingo line${lineCount > 1 ? 's' : ''}` : best ? `best ${best}` : 'correct'}</span>
        </div>
      </div>
      <button type="button" className={k.restartBtn} data-hot={over || undefined} onClick={() => start()} aria-label="Restart (R)">
        <span className={k.restartIco} key={spinKey} data-spin><Icon name="restart" size={17} /></span>{over ? 'Play again' : 'Restart'}
      </button>
      <div className={k.menuWrap}>
        <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="dots" /></button>
        {menu && <div className={k.menu}><Row icon="list" label="Change level" onClick={() => { setPhase('lobby'); setMenu(false); if (timer.current) clearInterval(timer.current) }} /></div>}
      </div>
    </div>
  )

  const board = (
    <div className={c.board} style={{ gridTemplateColumns: `repeat(${cfg.gridCols}, minmax(0, 1fr))` }}>
      {puzzle.achievements.map(a => {
        const p = placed[a.position]
        return (
          <button key={a.position} type="button" className={c.sq} onClick={() => place(a.position)} disabled={over || !!p}
            data-state={p ? (p.correct ? 'good' : 'bad') : undefined} data-bingo={bingo.has(a.position) || undefined} data-last={last === a.position || undefined}
            aria-label={`${a.name}${p ? `: ${p.playerName}, ${p.correct ? 'correct' : 'wrong'}` : ''}`}>
            <span className={c.ach}>{a.name}</span>
            {p && <span className={c.who}>{p.correct ? <Icon name="check" size={12} /> : <Icon name="cross" size={12} />}{p.playerName}</span>}
          </button>
        )
      })}
    </div>
  )

  if (over) {
    const wrong = puzzle.achievements.filter(a => placed[a.position] && !placed[a.position].correct)
    return (
      <Page>
        {hud}
        {perfect
          ? (userName && submitted
            ? <div className={c.card}><span className={c.note}>Perfect grid saved for <b>{userName}</b></span></div>
            : <form className={c.card + ' ' + c.saveCard} onSubmit={e => { e.preventDefault(); const n = draft.trim(); if (!n) return; if (!isNameAllowed(n)) { setNameErr(true); return } post(n, level) }}>
                <input className={c.saveInput} value={draft} onChange={e => { setDraft(e.target.value); setNameErr(false) }} placeholder={nameErr ? 'Try another name' : 'Name for the perfect-grid board'} maxLength={20} aria-label="Your name" />
                <button className={k.btn + ' ' + c.saveBtn} disabled={!draft.trim() || submitted}>Save</button>
              </form>)
          : <div className={c.card}><span className={c.note}>{cfg.gridSize - score} off a perfect grid. Only perfect grids go on the board.</span></div>}
        {board}
        {wrong.length > 0 && <div className={k.group} style={{ marginTop: 10 }}>
          <Row icon="list" label={`Where the misses belonged (${wrong.length})`} chevron open={review} onClick={() => setReview(v => !v)} ariaExpanded={review} />
          {review && wrong.map(a => {
            const p = placed[a.position]
            const fits = puzzle.achievements.filter(x => (puzzle.playerAchievements[p.playerId] || []).includes(x.id)).map(x => x.name)
            return <div key={a.position} className={c.rev}><b>{p.playerName}</b><span>{fits.length ? `fitted: ${fits.join(', ')}` : 'fitted nothing on this card'}</span></div>
          })}
        </div>}
        <h2 className={k.sec}>Perfect grids</h2>
        <div className={k.group + ' ' + k.lbCompact}>{lbRows(5)}</div>
      </Page>
    )
  }

  return (
    <Page>
      {hud}
      <div className={c.spin}>
        <div className={c.reel} key={spinKey} data-spinning={spinning || undefined}>
          <span className={k.eyebrow}>{spinning ? 'Spinning…' : `Player ${idx + 1}`}</span>
          <span className={c.name}>{shown || current?.name}</span>
        </div>
        <button type="button" className={c.skip} onClick={skip} disabled={spinning || skipsLeft <= 0} aria-label="Skip player (S)">
          <Icon name="swap" size={16} /><span>Skip</span><b>{skipsLeft}</b>
        </button>
      </div>
      {board}
      <p className={c.hint}>Tap a square {current && !spinning ? <><b>{current.name}</b> has achieved</> : 'they’ve achieved'}. No take-backs.</p>
    </Page>
  )
}
