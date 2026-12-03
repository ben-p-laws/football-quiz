'use client'

import { useState, useEffect, useRef } from 'react'
import NavBar from './NavBar'
import { isNameAllowed } from '@/lib/name-filter'

const LOADING_HINTS = [
  "Alan Shearer scored 260 PL goals — the all-time record",
  "Wayne Rooney made 491 PL appearances for Man Utd & Everton",
  "Thierry Henry's best PL season was 30 goals in 2003–04",
  "Kevin Phillips scored 30 PL goals in the 1999–00 season",
  "Ryan Giggs made 632 PL appearances — the most ever",
  "Cesc Fàbregas has 111 PL assists — a record",
  "Frank Lampard scored 177 PL goals from midfield",
  "Andrew Cole scored 187 PL goals across 8 clubs",
  "Harry Kane's best PL season was 29 goals in 2016–17",
  "Mohamed Salah scored 32 PL goals in his debut season (2017–18)",
  "Roy Keane won 7 PL titles with Manchester United",
  "Gareth Barry made 653 PL appearances — second only to Giggs",
  "Robbie Fowler scored 163 PL goals, 36 of them penalties",
  "Patrick Vieira received 9 red cards in the PL",
  "Emile Heskey scored 110 PL goals across 5 clubs",
  "Nicolas Anelka played for 6 different PL clubs",
  "Paul Scholes won 11 PL titles with Manchester United",
  "Dion Dublin scored 111 PL goals for 5 different clubs",
  "Les Ferdinand scored 149 PL goals across 7 clubs",
  "Sergio Agüero scored 184 PL goals — the most by an overseas player",
  "Andrew Cole scored 34 goals in the 1993–94 season (42 games)",
  "Luis Suárez scored 31 PL goals in just 33 games in 2013–14",
  "Gary Speed made 535 PL appearances for 4 different clubs",
  "Jamie Carragher made 508 PL appearances, every single one for Liverpool",
  "Roy Keane received 11 red cards in the PL",
  "Lee Bowyer received 100 yellow cards — the PL record",
  "Alan Shearer scored 56 PL penalties",
  "Craig Bellamy played for 6 PL clubs across his career",
  "John Terry won 5 PL titles, all with Chelsea",
  "Eric Cantona won 4 PL titles in his first 5 seasons in England",
  "Wayne Rooney has 103 PL assists — second only to Ryan Giggs",
  "Michael Owen scored 118 PL goals, 71 of them for Liverpool",
  "Robbie Keane scored 126 PL goals across 8 clubs",
  "Marcus Bent played for 8 different PL clubs",
  "Matthew Le Tissier scored 47 of his 48 career penalties",
  "Sol Campbell made 448 PL appearances for Tottenham, Arsenal & Portsmouth",
  "Duncan Ferguson received 8 red cards in the PL",
  "Dennis Bergkamp scored 87 PL goals and provided 94 assists for Arsenal",
]

function LoadingAnimation() {
  const [lit, setLit] = useState<number[]>([])
  const [hint] = useState(() => LOADING_HINTS[Math.floor(Math.random() * LOADING_HINTS.length)])

  useEffect(() => {
    let cancelled = false
    const delay = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

    async function cycle() {
      while (!cancelled) {
        const order = [...Array(9).keys()].sort(() => Math.random() - 0.5)
        setLit([])
        await delay(300)
        for (const sq of order) {
          if (cancelled) return
          setLit(prev => [...prev, sq])
          await delay(180)
        }
        await delay(700)
      }
    }

    cycle()
    return () => { cancelled = true }
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, maxWidth: 280, textAlign: 'center' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, width: 120 }}>
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} style={{
            height: 36, borderRadius: 6,
            background: lit.includes(i) ? '#22c55e' : '#111827',
            border: `1px solid ${lit.includes(i) ? '#22c55e' : '#1e2d4a'}`,
            transition: 'background 0.2s ease, border-color 0.2s ease',
          }} />
        ))}
      </div>
      <p style={{ color: '#4a5568', fontSize: 12, margin: 0 }}>Loading Bingo</p>
      <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: 10, padding: '10px 14px' }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: '#dc2626', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 5 }}>Hint</div>
        <p style={{ fontSize: 12, color: '#8899bb', margin: 0, lineHeight: 1.5 }}>{hint}</p>
      </div>
    </div>
  )
}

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

export default function BingoPageClient() {
  const [puzzle, setPuzzle]           = useState<Puzzle | null>(null)
  const [assignments, setAssignments] = useState<Record<number, { playerId: string; playerName: string; correct: boolean } | null>>({})
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0)
  const [spinning, setSpinning]       = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [selectedSquare, setSelectedSquare] = useState<number | null>(null)
  const [gameOver, setGameOver]       = useState(false)
  const [score, setScore]             = useState(0)
  const [userName, setUserName]       = useState('')
  const [nameError, setNameError]     = useState(false)
  const [usernameSet, setUsernameSet] = useState(false)
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [level, setLevel]             = useState<Level>('easy')
  const [skipsLeft, setSkipsLeft]     = useState(LEVEL_CFG['easy'].skips)
  const [submitted, setSubmitted]     = useState(false)
  const [allAchievements, setAllAchievements] = useState<Achievement[]>([])
  const [allPlayers, setAllPlayers]   = useState<Player[]>([])
  const [allMatrix, setAllMatrix]     = useState<Record<string, string[]>>({})
  const [allStats, setAllStats]       = useState<Record<string, LevelStats>>({})
  const [showLevelPicker, setShowLevelPicker] = useState(true)
  const spinInterval = useRef<any>(null)

  const currentPlayer = puzzle?.players[currentPlayerIdx]
  const { gridSize, gridCols, skips } = LEVEL_CFG[level]

  useEffect(() => {
    async function loadAndGenerate() {
      const res = await fetch('/api/bingo')
      const { achievements, players, playerAchievements } = await res.json()
      const achs: Achievement[] = achievements.map((a: any, i: number) => ({ ...a, position: i }))
      const pls: Player[]       = players.map((p: any, i: number) => ({ ...p, reveal_order: i }))
      setAllAchievements(achs)
      setAllPlayers(pls)
      setAllMatrix(playerAchievements)
      const cfg = LEVEL_CFG['easy']
      const generated = generateClientPuzzle(achs, pls, playerAchievements, cfg.gridSize, cfg.skips)
      if (generated) setPuzzle({ achievements: generated.achievements, players: generated.players, playerAchievements })
    }
    loadAndGenerate()
    const saved = localStorage.getItem(STORAGE_KEY_USERNAME)
    if (saved) { setUserName(saved); setUsernameSet(true) }
    setAllStats(loadAllStats())
    fetch('/api/bingo-leaderboard').then(r => r.json()).then(d => setLeaderboard(d.leaderboard || []))
  }, [])

  function saveUsername() {
    if (!userName.trim()) return
    if (!isNameAllowed(userName.trim())) { setNameError(true); return }
    localStorage.setItem(STORAGE_KEY_USERNAME, userName.trim())
    setUsernameSet(true)
  }

  function switchLevel(newLevel: Level) {
    if (allAchievements.length === 0) return
    const cfg = LEVEL_CFG[newLevel]
    const newPuzzle = generateClientPuzzle(allAchievements, allPlayers, allMatrix, cfg.gridSize, cfg.skips)
    if (!newPuzzle) return
    setLevel(newLevel)
    setSkipsLeft(cfg.skips)
    setPuzzle({ achievements: newPuzzle.achievements, players: newPuzzle.players, playerAchievements: allMatrix })
    setAssignments({})
    setCurrentPlayerIdx(0)
    setGameOver(false)
    setScore(0)
    setSpinning(false)
    setDisplayName('')
    setSelectedSquare(null)
    setSubmitted(false)
    setShowLevelPicker(false)
  }

  async function submitScore(name: string, lv: Level, finalScore: number) {
    if (submitted) return
    setSubmitted(true)
    const cfg = LEVEL_CFG[lv]
    const newStats = saveStat(lv, finalScore, cfg.gridSize)
    setAllStats(newStats)
    if (finalScore === cfg.gridSize) {
      try {
        const res = await fetch('/api/bingo-leaderboard', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: name, level: lv }),
        })
        const data = await res.json()
        if (data.leaderboard) setLeaderboard(data.leaderboard)
      } catch {}
    }
  }

  function handleSkip() {
    if (!puzzle || spinning || skipsLeft <= 0 || gameOver) return
    const nextIdx = currentPlayerIdx + 1
    const isExhausted = nextIdx >= puzzle.players.length
    setSkipsLeft(s => s - 1)
    setCurrentPlayerIdx(nextIdx)
    setDisplayName('')
    if (isExhausted) {
      setGameOver(true)
      if (userName) submitScore(userName, level, score)
    } else {
      setTimeout(() => {
        setSpinning(true)
        const allNames = puzzle!.players.map(p => p.name)
        let count = 0
        spinInterval.current = setInterval(() => {
          setDisplayName(allNames[Math.floor(Math.random() * allNames.length)])
          count++
          if (count >= 10) {
            clearInterval(spinInterval.current)
            setDisplayName(puzzle!.players[nextIdx].name)
            setSpinning(false)
          }
        }, 80)
      }, 100)
    }
  }

  function spinAndReveal() {
    if (!puzzle || spinning) return
    setShowLevelPicker(false)
    setSpinning(true)
    setSelectedSquare(null)
    const allNames = puzzle.players.map(p => p.name)
    let count = 0
    spinInterval.current = setInterval(() => {
      setDisplayName(allNames[Math.floor(Math.random() * allNames.length)])
      count++
      if (count >= 10) {
        clearInterval(spinInterval.current)
        setDisplayName(currentPlayer!.name)
        setSpinning(false)
      }
    }, 80)
  }

  function assignToSquare(position: number) {
    if (!puzzle || spinning || !currentPlayer || gameOver) return
    if (assignments[position]) return

    const qualifies = (puzzle.playerAchievements[currentPlayer.id] || []).includes(puzzle.achievements[position].id)
    const newAssignments = { ...assignments, [position]: { playerId: currentPlayer.id, playerName: currentPlayer.name, correct: qualifies } }
    const nextIdx   = currentPlayerIdx + 1
    const allFilled = Object.keys(newAssignments).length === gridSize
    const isExhausted = nextIdx >= puzzle.players.length
    const newScore  = Object.values(newAssignments).filter(a => a?.correct).length

    setAssignments(newAssignments)
    setCurrentPlayerIdx(nextIdx)
    setSelectedSquare(position)
    setDisplayName('')
    setScore(newScore)

    if (allFilled || isExhausted) {
      setGameOver(true)
      if (userName) submitScore(userName, level, newScore)
    } else {
      setTimeout(() => {
        setSpinning(true)
        const allNames = puzzle!.players.map(p => p.name)
        let count = 0
        spinInterval.current = setInterval(() => {
          setDisplayName(allNames[Math.floor(Math.random() * allNames.length)])
          count++
          if (count >= 10) {
            clearInterval(spinInterval.current)
            setDisplayName(puzzle!.players[nextIdx].name)
            setSpinning(false)
          }
        }, 80)
      }, 100)
    }
  }

  function levelCards() {
    const LEVEL_META: Record<Level, { emoji: string; grid: string; color: string }> = {
      easy:         { emoji: '🟢', grid: '3×3', color: '#22c55e' },
      intermediate: { emoji: '🟡', grid: '3×4', color: '#f59e0b' },
      hard:         { emoji: '🔴', grid: '4×4', color: '#ef4444' },
    }
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        {LEVELS.map(lv => {
          const cfg  = LEVEL_CFG[lv]
          const meta = LEVEL_META[lv]
          const stats = allStats[lv]
          const active = lv === level
          return (
            <button key={lv} onClick={() => switchLevel(lv)}
              style={{
                background: active ? 'rgba(220,38,38,0.12)' : '#0a0f1e',
                border: `2px solid ${active ? '#dc2626' : '#1e2d4a'}`,
                borderRadius: 10, padding: '7px 8px', cursor: 'pointer',
                display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 6,
                transition: 'border-color 0.15s', width: '100%',
              }}>
              <span style={{ fontSize: 14, lineHeight: 1 }}>{meta.emoji}</span>
              <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: active ? 'white' : '#cbd5e1', lineHeight: 1.2 }}>{cfg.label}</div>
                <div style={{ fontSize: 9, color: '#8899bb', lineHeight: 1.2 }}>{meta.grid} · {cfg.skips > 0 ? `${cfg.skips} skip${cfg.skips !== 1 ? 's' : ''}` : 'no skips'}</div>
              </div>
              {stats && (
                <div style={{ fontSize: 9, color: stats.perfects > 0 ? meta.color : '#4a5568', textAlign: 'right', flexShrink: 0 }}>
                  {stats.perfects > 0 ? `⭐×${stats.perfects}` : `${stats.bestScore}/${cfg.gridSize}`}
                </div>
              )}
            </button>
          )
        })}
      </div>
    )
  }

  function renderLeaderboard() {
    if (leaderboard.length === 0) return null
    const top10 = leaderboard.slice(0, 10)
    const userIdx = leaderboard.findIndex((r: any) => r.username === userName)
    const userInTop10 = userIdx >= 0 && userIdx < 10

    const row$ = (row: any, rank: number, highlight: boolean) => {
      const hT = row.levels['hard']         || 0
      const iT = row.levels['intermediate'] || 0
      const eT = row.levels['easy']         || 0
      return (
        <div key={rank} style={{ display: 'grid', gridTemplateColumns: '26px 1fr 34px 34px 34px 38px', gap: 4, padding: '5px 0', borderBottom: '1px solid #1e2d4a', alignItems: 'center', background: highlight ? 'rgba(220,38,38,0.06)' : 'transparent', borderRadius: highlight ? 6 : 0, paddingLeft: highlight ? 6 : 0, paddingRight: highlight ? 6 : 0 }}>
          <span style={{ fontSize: 11, color: rank === 1 ? '#f59e0b' : highlight ? '#dc2626' : '#4a5568', fontWeight: (rank === 1 || highlight) ? 700 : 400 }}>#{rank}</span>
          <span style={{ fontSize: 13, color: highlight ? '#dc2626' : 'white', fontWeight: highlight ? 700 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.username}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: hT > 0 ? '#fbbf24' : '#2a3d5e', textAlign: 'center' }}>{hT || '—'}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: iT > 0 ? '#60a5fa' : '#2a3d5e', textAlign: 'center' }}>{iT || '—'}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: eT > 0 ? '#4ade80' : '#2a3d5e', textAlign: 'center' }}>{eT || '—'}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: highlight ? '#dc2626' : '#8899bb', textAlign: 'center' }}>{row.total} ⭐</span>
        </div>
      )
    }

    return (
      <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: '12px', padding: '16px 20px', marginBottom: 16 }}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: 'white', marginBottom: '10px' }}>🏆 Leaderboard — Perfect Games</div>
        <div style={{ display: 'grid', gridTemplateColumns: '26px 1fr 34px 34px 34px 38px', gap: 4, marginBottom: 6 }}>
          <div /><div />
          {(['H', 'I', 'E', '∑'] as const).map(h => (
            <div key={h} style={{ fontSize: 10, fontWeight: 700, color: '#4a5568', textAlign: 'center' }}>{h}</div>
          ))}
        </div>
        {top10.map((row: any, i: number) => row$(row, i + 1, row.username === userName))}
        {!userInTop10 && userIdx >= 0 && (
          <>
            <div style={{ padding: '3px 0', color: '#2a3d5e', fontSize: 11 }}>···</div>
            {row$(leaderboard[userIdx], userIdx + 1, true)}
          </>
        )}
      </div>
    )
  }

  const bingoGrid = puzzle && (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${gridCols}, 1fr)`, gap: '8px', marginBottom: '16px' }}>
      {puzzle.achievements.map(ach => {
        const assigned = assignments[ach.position]
        const isSelected = selectedSquare === ach.position
        let bg     = '#111827'
        let border = '#1e2d4a'
        let cursor = 'default'
        if (assigned) {
          bg     = assigned.correct ? '#0d2818' : '#2a1010'
          border = assigned.correct ? '#22c55e' : '#ef4444'
        } else if (!gameOver && displayName && !spinning) {
          bg = '#1a2535'; border = '#2a3d5e'; cursor = 'pointer'
        }
        if (isSelected) border = assigned?.correct ? '#22c55e' : '#ef4444'
        return (
          <div key={ach.position}
            onClick={() => !assigned && !spinning && displayName && !gameOver && assignToSquare(ach.position)}
            style={{ background: bg, border: `1px solid ${border}`, borderRadius: '10px', padding: '10px 8px', minHeight: '90px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', cursor, transition: 'all 0.2s' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: assigned ? (assigned.correct ? '#22c55e' : '#ef4444') : '#cbd5e1', lineHeight: 1.3, marginBottom: assigned ? '6px' : 0 }}>
              {ach.name}
            </div>
            {assigned && (
              <div style={{ fontSize: '10px', color: assigned.correct ? '#22c55e' : '#ef444480', marginTop: '2px' }}>
                {assigned.correct ? '✓' : '✗'} {assigned.playerName}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )

  const pageStyle = { background: '#0a0f1e', minHeight: '100vh', fontFamily: 'inherit' }

  if (!puzzle) return (
    <div style={pageStyle}>
      <NavBar />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh' }}>
        <LoadingAnimation />
      </div>
    </div>
  )

  if (!usernameSet) return (
    <div style={pageStyle}>
      <NavBar />
      <div style={{ maxWidth: 400, margin: '80px auto', padding: '0 20px' }}>
        <div style={{ marginBottom: 32, textAlign: 'center' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 8 }}>TopBins</div>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: 'white', margin: '0 0 8px' }}>Footballer Bingo</h1>
          <p style={{ fontSize: 13, color: '#8899bb', margin: 0 }}>Enter your name to track your scores on the leaderboard.</p>
        </div>
        <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: 12, padding: '16px 20px', marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>Your name</div>
          <input
            style={{ background: '#0a0f1e', border: '1px solid #1e2d4a', borderRadius: 10, padding: '12px 16px', fontSize: 16, color: 'white', outline: 'none', width: '100%', fontFamily: 'inherit', boxSizing: 'border-box' }}
            placeholder="Enter your name" value={userName}
            onChange={e => { setUserName(e.target.value); setNameError(false) }}
            onKeyDown={e => e.key === 'Enter' && saveUsername()} autoFocus />
          {nameError && <div data-testid="name-error" style={{ fontSize: 12, color: 'var(--color-error)', marginTop: 6 }}>Pick a different name</div>}
          <p style={{ fontSize: 11, color: '#4a5568', margin: '8px 0 0' }}>Saved across all TopBins games</p>
        </div>
        <button onClick={saveUsername} style={{ background: '#dc2626', border: 'none', borderRadius: 10, padding: '14px', fontSize: 15, fontWeight: 700, color: 'white', cursor: 'pointer', width: '100%' }}>
          Continue
        </button>
      </div>
    </div>
  )

  const playersLeft  = puzzle.players.length - currentPlayerIdx
  const gameStarted  = currentPlayerIdx > 0 || spinning || !!displayName

  return (
    <div style={pageStyle}>
      <NavBar />
      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '20px 16px' }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'white', margin: '0 0 4px', letterSpacing: '-0.5px' }}>
            Footballer Bingo
          </h1>
          <p style={{ fontSize: '13px', color: '#8899bb', margin: '0 0 12px' }}>
            Assign each player to an achievement square — can you go perfect?
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            {/* Level pill — toggles level picker (only before game starts) */}
            <button
              onClick={() => { if (!gameOver && !gameStarted) setShowLevelPicker(v => !v) }}
              style={{ background: showLevelPicker && !gameStarted ? '#dc2626' : '#1e2d4a', border: `1px solid ${showLevelPicker && !gameStarted ? '#dc2626' : '#2a3d5e'}`, borderRadius: '10px', padding: '8px 16px', textAlign: 'center', cursor: (!gameOver && !gameStarted) ? 'pointer' : 'default', outline: 'none' }}>
              <div style={{ fontSize: '15px', fontWeight: 800, color: '#cbd5e1' }}>{LEVEL_CFG[level].label}</div>
              <div style={{ fontSize: '10px', color: '#8899bb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{skips > 0 ? `${skips} skip${skips !== 1 ? 's' : ''}` : 'no skips'}</div>
            </button>
            <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: '10px', padding: '8px 16px', textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#dc2626' }}>{score}/{gridSize}</div>
              <div style={{ fontSize: '10px', color: '#8899bb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Score</div>
            </div>
            <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: '10px', padding: '8px 16px', textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#dc2626' }}>{gameOver ? 0 : playersLeft}</div>
              <div style={{ fontSize: '10px', color: '#8899bb', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Players left</div>
            </div>
            <button onClick={() => switchLevel(level)}
              style={{ background: '#1e2d4a', border: '1px solid #2a3d5e', borderRadius: '10px', padding: '8px 14px', fontSize: '13px', fontWeight: 700, color: '#cbd5e1', cursor: 'pointer' }}>
              Restart
            </button>
          </div>
        </div>

        {/* Level switcher panel — shown on first load only */}
        {showLevelPicker && !gameStarted && !gameOver && (
          <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: 12, padding: '14px 16px', marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#4a5568', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Select difficulty</div>
            {levelCards()}
          </div>
        )}

        {/* Reveal card (lobby, above grid) */}
        {!gameStarted && !gameOver && (
          <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: '12px', padding: '16px 20px', marginBottom: '16px', textAlign: 'center' }}>
            <p style={{ color: '#8899bb', fontSize: '13px', margin: '0 0 12px' }}>Tap reveal to get your first player!</p>
            <button onClick={spinAndReveal} style={{ background: '#dc2626', border: 'none', borderRadius: '8px', padding: '12px 32px', fontSize: '15px', fontWeight: 700, color: 'white', cursor: 'pointer' }}>
              Reveal player →
            </button>
          </div>
        )}

        {/* Grid (lobby) */}
        {!gameStarted && !gameOver && bingoGrid}

        {/* Leaderboard (lobby) */}
        {!gameStarted && !gameOver && renderLeaderboard()}

        {/* Current player card (in-game) */}
        {!gameOver && gameStarted && (
          <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: '12px', padding: '16px 20px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 64 }}>
              <div style={{ width: 72, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {!spinning && displayName && skipsLeft > 0 ? (
                  <button onClick={handleSkip} style={{ background: '#dc2626', border: 'none', borderRadius: 8, padding: '6px 10px', fontSize: 11, fontWeight: 700, color: 'white', cursor: 'pointer', textAlign: 'center', width: '100%' }}>
                    Skip<br /><span style={{ fontSize: 10 }}>({skipsLeft} left)</span>
                  </button>
                ) : !spinning && displayName && skipsLeft === 0 ? (
                  <span style={{ fontSize: 10, color: '#2a3d5e', textAlign: 'center' }}>No skips</span>
                ) : null}
              </div>
              <div style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: '11px', color: '#8899bb', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {spinning ? 'Your player is...' : 'Assign to a square'}
                </div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: spinning ? '#dc2626' : 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {displayName || '···'}
                </div>
              </div>
              <div style={{ width: 72, flexShrink: 0 }} />
            </div>
          </div>
        )}

        {/* Grid (in-game / game over) */}
        {(gameStarted || gameOver) && bingoGrid}

        {/* Tap hint */}
        {!gameOver && displayName && !spinning && currentPlayerIdx < puzzle.players.length && (
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <p style={{ fontSize: '12px', color: '#4a5568', margin: 0 }}>Tap a square above to assign {displayName}</p>
          </div>
        )}

        {/* Game over: score + play again */}
        {gameOver && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
            <div style={{ background: '#111827', border: '1px solid #1e2d4a', borderRadius: '10px', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, color: '#8899bb' }}>Final score</span>
              <span style={{ fontSize: 15, fontWeight: 800, color: '#dc2626' }}>{score}/{gridSize}</span>
              {score === gridSize && <span style={{ fontSize: 13 }}>🎉</span>}
            </div>
            <button onClick={() => switchLevel(level)} style={{ background: '#dc2626', border: 'none', borderRadius: '10px', padding: '10px 16px', fontSize: 13, fontWeight: 700, color: 'white', cursor: 'pointer' }}>
              Play Again →
            </button>
          </div>
        )}

        {/* Leaderboard (game over) */}
        {gameOver && renderLeaderboard()}

      </div>
    </div>
  )
}
