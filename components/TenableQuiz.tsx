'use client'

import { useState, useEffect, useRef } from 'react'
import NavBar from './NavBar'

// ── Daily pick: accepts a numeric seed instead of reading new Date() ──────────
function pickDailyForSeed(quizzes: Quiz[], seed: number): Quiz {
  const byUnit: Record<string, Quiz[]> = {}
  for (const q of quizzes) {
    if (!byUnit[q.unit]) byUnit[q.unit] = []
    byUnit[q.unit].push(q)
  }
  const units = Object.keys(byUnit).sort()
  const unit  = units[seed % units.length]
  const pool  = byUnit[unit]
  return pool[Math.floor(seed / units.length) % pool.length]
}

function pickRandom(quizzes: Quiz[]): Quiz {
  const UNITS = ['apps', 'goals', 'assists', 'clean sheets', 'yellow cards', 'per 90']
  const unit  = UNITS[Math.floor(Math.random() * UNITS.length)]
  const pool  = quizzes.filter(q => q.unit === unit)
  if (!pool.length) return quizzes[Math.floor(Math.random() * quizzes.length)]
  const allTime = pool.filter(q => q.type === 'alltime')
  const clubs   = pool.filter(q => q.type === 'club')
  const nats    = pool.filter(q => q.type === 'nationality')
  const r = Math.random()
  if (r < 0.2 && allTime.length) return allTime[Math.floor(Math.random() * allTime.length)]
  if (r < 0.6 && clubs.length)   return clubs[Math.floor(Math.random() * clubs.length)]
  if (nats.length)                return nats[Math.floor(Math.random() * nats.length)]
  return pool[Math.floor(Math.random() * pool.length)]
}

// ── Date helpers ──────────────────────────────────────────────────────────────
function getDateStr(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function seedFromDateStr(ds: string): number { return Number(ds.replace(/-/g, '')) }
function getLast14Days(): string[] {
  const dates: string[] = []
  const now = new Date()
  for (let i = 0; i < 14; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    dates.push(getDateStr(d))
  }
  return dates
}
function formatDateLabel(ds: string, today: string): string {
  if (ds === today) return 'Today'
  const d = new Date(ds + 'T00:00:00')
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

// ── localStorage ──────────────────────────────────────────────────────────────
type DailyState = { quizKey: string; guessed: Record<number, boolean>; lives: number; gameOver: boolean }
const DAILY_KEY = (ds: string) => `topbins_tenable_${ds}`
function saveDailyState(ds: string, quizKey: string, guessed: Record<number, boolean>, lives: number, gameOver: boolean) {
  try { localStorage.setItem(DAILY_KEY(ds), JSON.stringify({ quizKey, guessed, lives, gameOver })) } catch {}
}
function loadDailyState(ds: string): DailyState | null {
  try { const raw = localStorage.getItem(DAILY_KEY(ds)); return raw ? JSON.parse(raw) : null } catch { return null }
}

// ── Fuzzy matching ────────────────────────────────────────────────────────────
function normalize(str: string) {
  return str.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '')
}
function fuzzyMatch(input: string, target: string) {
  const a = normalize(input)
  const b = normalize(target)
  if (a === b) return true
  if (b.includes(a) && a.length >= 4) return true
  if (Math.abs(a.length - b.length) > 3) return false
  let dp = Array.from({ length: a.length + 1 }, (_, i) => i)
  for (let j = 1; j <= b.length; j++) {
    let prev = dp[0]; dp[0] = j
    for (let i = 1; i <= a.length; i++) {
      const temp = dp[i]
      dp[i] = a[i-1] === b[j-1] ? prev : 1 + Math.min(prev, dp[i], dp[i-1])
      prev = temp
    }
  }
  return dp[a.length] <= Math.max(1, Math.floor(b.length * 0.25))
}

// ── Types ─────────────────────────────────────────────────────────────────────
type Answer = {
  player:      string
  display:     string
  value:       string
  rawValue:    number
  nationality: string
  team:        string
}
type Quiz = {
  key:         string
  label:       string
  description: string
  unit:        string
  type:        'alltime' | 'club' | 'nationality'
  answers:     Answer[]
}


// ── Styles (design-system tokens, see agents/ui-reviewer/design-system.md) ──
const HUE = 330 // Tenable game hue
const tab: React.CSSProperties = { fontVariantNumeric: 'tabular-nums' }
const s = {
  page: {
    minHeight: '100vh', fontFamily: 'inherit', paddingBottom: 60,
    background: `radial-gradient(700px 360px at 50% -80px, oklch(55% .14 ${HUE} / .16), transparent 70%), var(--color-paper)`,
  } as React.CSSProperties,
  eyebrow: { fontSize: 11, fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' } as React.CSSProperties,
  fieldLabel: { display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--color-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 } as React.CSSProperties,
  select: {
    width: '100%', height: 48, background: 'var(--color-paper-3)', border: '1px solid rgb(255 255 255 / .12)', borderRadius: 12,
    padding: '0 14px', fontSize: 16, fontWeight: 600, color: 'var(--color-ink)', cursor: 'pointer', fontFamily: 'inherit',
  } as React.CSSProperties,
  primary: (enabled = true) => ({
    height: 48, borderRadius: 999, border: 'none', padding: '0 24px', fontSize: 15, fontWeight: 800, fontFamily: 'inherit',
    background: enabled ? 'var(--color-accent-2)' : 'rgb(255 255 255 / .08)',
    color: enabled ? 'var(--color-accent-ink)' : 'rgb(255 255 255 / .35)',
    cursor: enabled ? 'pointer' : 'not-allowed',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  } as React.CSSProperties),
  secondary: {
    minHeight: 40, borderRadius: 999, padding: '0 18px', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
    background: 'rgb(255 255 255 / .06)', border: '1px solid var(--color-rule)', color: 'var(--color-ink)',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  } as React.CSSProperties,
  textBtn: { minHeight: 40, background: 'none', border: 'none', padding: '0 8px', fontSize: 13, fontWeight: 600, color: 'var(--color-muted)', cursor: 'pointer', fontFamily: 'inherit' } as React.CSSProperties,
  segTrack: { display: 'flex', gap: 4, padding: 4, borderRadius: 12, background: 'rgb(255 255 255 / .06)' } as React.CSSProperties,
  segOpt: (active: boolean) => ({
    flex: 1, minHeight: 40, borderRadius: 8, border: 'none', fontFamily: 'inherit', fontSize: 14,
    fontWeight: active ? 700 : 500, cursor: active ? 'default' : 'pointer',
    background: active ? 'var(--color-paper-3)' : 'transparent',
    color: active ? 'var(--color-ink)' : 'var(--color-muted)',
  } as React.CSSProperties),
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function dateShort(ds: string): string {
  return new Date(ds + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

// ── Loading animation ─────────────────────────────────────────────────────────
function LoadingAnimation() {
  const BARS = 10
  const cycle = 2.2
  const stagger = cycle / BARS
  return (
    <div style={{ padding: '40px 20px', display: 'flex', justifyContent: 'center' }}>
      <style>{`
        @keyframes ten-bar {
          0%, 9.9% { background: rgba(34,197,94,0.7); }
          10%, 100% { background: rgb(255 255 255 / .08); }
        }
        @keyframes ten-pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
      `}</style>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {Array.from({ length: BARS }, (_, i) => (
            <div key={i} style={{
              width: 16, height: `${(i + 1) * 8}px`, borderRadius: 3,
              background: 'rgb(255 255 255 / .08)',
              animation: `ten-bar ${cycle}s ease ${i * stagger}s infinite`,
            }} />
          ))}
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-muted)', animation: 'ten-pulse 1.5s ease infinite' }}>
          Loading Tenable...
        </div>
      </div>
    </div>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function TenableQuiz() {
  const TODAY = getDateStr()
  const last14 = getLast14Days()

  const [allQuizzes, setAllQuizzes]           = useState<Quiz[]>([])
  const [allPlayers, setAllPlayers]           = useState<string[]>([])
  const [availableClubs, setAvailableClubs]   = useState<string[]>([])
  const [availableNats, setAvailableNats]     = useState<string[]>([])
  const [statsLoading, setStatsLoading]       = useState(true)
  const [activeTab, setActiveTab]             = useState<'daily' | 'random' | 'custom'>('daily')
  const [selectedDate, setSelectedDate]       = useState(TODAY)
  const [currentQuiz, setCurrentQuiz]         = useState<Quiz | null>(null)
  const [customStat, setCustomStat]           = useState('apps')
  const [customClub, setCustomClub]           = useState('')
  const [customNat, setCustomNat]             = useState('')
  const [customQuiz, setCustomQuiz]           = useState<Quiz | null>(null)
  const [customLoading, setCustomLoading]     = useState(false)
  const [copied, setCopied]                   = useState(false)
  const [resultCopied, setResultCopied]       = useState(false)
  const [guessed, setGuessed]                 = useState<Record<number, boolean>>({})
  const [lives, setLives]                     = useState(3)
  const [input, setInput]                     = useState('')
  const [message, setMessage]                 = useState<{ type: 'correct' | 'wrong' | 'already'; text: string } | null>(null)
  const [gameOver, setGameOver]               = useState(false)
  const [showClues, setShowClues]             = useState(false)
  const [shake, setShake]                     = useState(false)
  const [showSugg, setShowSugg]               = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const msgTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function flash(m: { type: 'correct' | 'wrong' | 'already'; text: string } | null) {
    if (msgTimer.current) clearTimeout(msgTimer.current)
    setMessage(m)
    if (m) msgTimer.current = setTimeout(() => setMessage(null), 2500)
  }

  // Apply saved/fresh daily state for a given date + quiz
  function applyDailyForDate(quizzes: Quiz[], ds: string) {
    const quiz  = pickDailyForSeed(quizzes, seedFromDateStr(ds))
    const saved = loadDailyState(ds)
    setCurrentQuiz(quiz)
    if (saved && saved.quizKey === quiz.key) {
      setGuessed(saved.guessed)
      setLives(saved.lives)
      setGameOver(saved.gameOver)
    } else {
      setGuessed({})
      setLives(3)
      setGameOver(false)
    }
    flash(null)
    setShowClues(false)
    setShake(false)
    setShowSugg(false)
    setInput('')
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  // Mount: load data + handle URL params
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    const isCustom = sp.get('custom') === '1'

    fetch('/api/tenables')
      .then(r => r.json())
      .then(data => {
        const quizzes: Quiz[] = data.quizzes || []
        const players: string[] = data._allPlayers || []
        setAllQuizzes(quizzes)
        setAllPlayers(players)
        setAvailableClubs(data._allClubs || [])
        setAvailableNats(data._topNationalities || [])
        setStatsLoading(false)

        if (isCustom) {
          const stat = sp.get('stat') || 'apps'
          const club = sp.get('club') || ''
          const nat  = sp.get('nat')  || ''
          setCustomStat(stat)
          setCustomClub(club)
          setCustomNat(nat)
          setActiveTab('custom')
          const params = new URLSearchParams({ custom: '1', stat })
          if (club) params.set('club', club)
          if (nat)  params.set('nat', nat)
          setCustomLoading(true)
          fetch(`/api/tenables?${params}`)
            .then(r => r.json())
            .then(d => {
              if (d.custom) { setCustomQuiz(d.custom); setCurrentQuiz(d.custom) }
              setCustomLoading(false)
            })
            .catch(() => setCustomLoading(false))
        } else if (quizzes.length > 0) {
          applyDailyForDate(quizzes, TODAY)
        }
      })
      .catch(() => setStatsLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function selectDate(ds: string) {
    if (allQuizzes.length === 0) return
    setActiveTab('daily')
    setSelectedDate(ds)
    applyDailyForDate(allQuizzes, ds)
  }

  function switchToDaily() {
    if (allQuizzes.length === 0) return
    setActiveTab('daily')
    applyDailyForDate(allQuizzes, selectedDate)
  }

  function switchToRandom() {
    if (allQuizzes.length === 0) return
    setCurrentQuiz(pickRandom(allQuizzes))
    setActiveTab('random')
    resetGameFull()
  }

  function newRandom() {
    if (allQuizzes.length === 0) return
    setCurrentQuiz(pickRandom(allQuizzes))
    resetGameFull()
  }

  function switchToCustom() {
    setActiveTab('custom')
    setCurrentQuiz(customQuiz)
    resetGameFull()
  }

  // Full reset — for random/custom tabs
  function resetGameFull() {
    setGuessed({})
    setLives(3)
    setInput('')
    flash(null)
    setGameOver(false)
    setShowClues(false)
    setShake(false)
    setShowSugg(false)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  async function generateCustom() {
    const params = new URLSearchParams({ custom: '1', stat: customStat })
    if (customClub) params.set('club', customClub)
    if (customNat)  params.set('nat', customNat)
    setCustomLoading(true)
    try {
      const r = await fetch(`/api/tenables?${params}`)
      const d = await r.json()
      if (d.custom) { setCustomQuiz(d.custom); setCurrentQuiz(d.custom); resetGameFull() }
    } finally { setCustomLoading(false) }
  }

  function shareCustom() {
    const params = new URLSearchParams({ custom: '1', stat: customStat })
    if (customClub) params.set('club', customClub)
    if (customNat)  params.set('nat', customNat)
    const url = `${window.location.origin}/tenables?${params}`
    navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  function processGuess(name: string, isExact = false) {
    if (!currentQuiz || gameOver) return
    const answers = currentQuiz.answers

    if (isExact) {
      const alreadyIdx = answers.findIndex((a, i) => guessed[i] && a.display === name)
      if (alreadyIdx !== -1) {
        setInput(''); setShowSugg(false)
        flash({ type: 'already', text: `${name} is already found` })
        return
      }
    }

    let matchIdx = -1
    if (isExact) {
      matchIdx = answers.findIndex((a, i) => !guessed[i] && a.display === name)
    } else {
      const q = name.trim()
      for (let i = 0; i < answers.length; i++) {
        if (guessed[i]) continue
        const ans = answers[i]
        if (
          fuzzyMatch(q, ans.player) ||
          fuzzyMatch(q, ans.display) ||
          ans.display.split(' ').some(p => p.length >= 3 && fuzzyMatch(q, p))
        ) { matchIdx = i; break }
      }
    }

    setInput('')
    setShowSugg(false)

    if (matchIdx !== -1) {
      const newGuessed = { ...guessed, [matchIdx]: true }
      setGuessed(newGuessed)
      const ans = answers[matchIdx]
      const isWin = Object.keys(newGuessed).length === answers.length
      if (isWin) {
        setGameOver(true)
        flash(null)
      } else {
        flash({ type: 'correct', text: `${ans.display} · #${matchIdx + 1}` })
      }
      if (activeTab === 'daily') saveDailyState(selectedDate, currentQuiz.key, newGuessed, lives, isWin)
    } else {
      const newLives = lives - 1
      setLives(newLives)
      setShake(true)
      setTimeout(() => setShake(false), 500)
      const isLose = newLives <= 0
      if (isLose) {
        setGameOver(true)
        flash(null)
      } else {
        flash({ type: 'wrong', text: `Not in the top 10 · ${newLives} ${newLives === 1 ? 'life' : 'lives'} left` })
      }
      if (activeTab === 'daily') saveDailyState(selectedDate, currentQuiz.key, guessed, newLives, isLose)
    }
  }

  function giveUp() {
    if (!currentQuiz) return
    setGameOver(true)
    flash(null)
    if (activeTab === 'daily') saveDailyState(selectedDate, currentQuiz.key, guessed, lives, true)
  }

  const quiz       = currentQuiz
  const answers    = quiz?.answers ?? []
  const total      = answers.length || 10
  const barMax     = answers[0]?.rawValue || 1
  const foundCount = Object.keys(guessed).length
  const allFound   = foundCount === answers.length && answers.length > 0
  const strip      = answers.map((_, i) => guessed[i] ? '🟩' : '⬛').join('')

  async function shareResult() {
    if (!quiz) return
    const text = `Tenables ${dateShort(selectedDate)} · ${quiz.label}\n${strip} ${foundCount}/${total}`
    const url  = `${window.location.origin}/tenables`
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Tenables', text, url }); return }
      catch (e) { if ((e as Error)?.name === 'AbortError') return }
    }
    navigator.clipboard.writeText(`${text}\n${window.location.host}/tenables`)
      .then(() => { setResultCopied(true); setTimeout(() => setResultCopied(false), 2000) })
      .catch(() => {})
  }

  const sugg = showSugg && input.trim().length >= 2
    ? allPlayers.filter(n => normalize(n).includes(normalize(input))).slice(0, 10)
    : []

  function highlight(name: string) {
    const q = input.trim().toLowerCase()
    const i = name.toLowerCase().indexOf(q)
    if (!q || i === -1) return name
    return <>{name.slice(0, i)}<b style={{ fontWeight: 800, color: 'var(--color-ink)' }}>{name.slice(i, i + q.length)}</b>{name.slice(i + q.length)}</>
  }

  const modeLabel = activeTab === 'daily' ? 'Daily' : activeTab === 'random' ? 'Random' : 'Build your own'
  const title     = quiz?.label ?? (activeTab === 'custom' ? 'Build your own' : 'Tenables')
  const endKind: 'win' | 'lose' | 'gaveup' = allFound ? 'win' : lives <= 0 ? 'lose' : 'gaveup'
  const livesLost = 3 - lives
  const endSub =
    endKind === 'win'  ? `All ${total} found · ${livesLost === 0 ? 'no lives lost' : `${livesLost} ${livesLost === 1 ? 'life' : 'lives'} lost`}` :
    endKind === 'lose' ? `${total - foundCount} to go next time` :
                         `Gave up at ${foundCount}/${total}`
  const resultEyebrow = activeTab === 'daily' ? `Daily · ${dateShort(selectedDate)}` : modeLabel
  const showGame = !statsLoading && !!quiz && !customLoading

  return (
    <div style={s.page}>
      <style>{`
        @keyframes slideIn { from{transform:scaleX(0);opacity:0} to{transform:scaleX(1);opacity:1} }
        @keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(8px)} 60%{transform:translateX(-5px)} 80%{transform:translateX(5px)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(-4px)} to{opacity:1;transform:translateY(0)} }
        .bar-fill { transform-origin:left; animation:slideIn 0.4s cubic-bezier(0.34,1.56,0.64,1) forwards }
        .shake { animation:shake 0.5s ease }
        .msg { animation:fadeIn 0.2s ease }
        .tq-wrap { max-width: 960px; margin: 0 auto; padding: 20px 16px 0; }
        .tq-grid { display: flex; flex-direction: column; gap: 20px; }
        .tq-left { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
        @media (min-width: 900px) {
          .tq-wrap { padding-top: 32px; }
          .tq-grid { display: grid; grid-template-columns: 420px 1fr; gap: 32px; align-items: start; }
        }
        .tq-input { height: 48px; background: var(--color-paper-3); border: 1px solid rgb(255 255 255 / .12); border-radius: 12px;
          padding: 0 16px; font-size: 16px; color: var(--color-ink); outline: none; font-family: inherit; box-sizing: border-box; min-width: 0; }
        .tq-input::placeholder { color: var(--color-muted); }
        .tq-input:focus { border-color: var(--color-accent-2); box-shadow: 0 0 0 3px oklch(88% .195 115 / .2); }
        .tq-sugg { min-height: 44px; display: flex; align-items: center; padding: 0 14px; font-size: 15px; font-weight: 600;
          color: var(--color-ink-2); cursor: pointer; border-left: 2px solid transparent; }
        .tq-sugg + .tq-sugg { border-top: 1px solid var(--color-rule); }
        .tq-sugg:hover { background: rgb(255 255 255 / .06); border-left-color: oklch(70% .14 ${HUE}); }
        .tq-date { appearance: none; -webkit-appearance: none; background: none; border: none; font: inherit; font-size: 13px;
          font-weight: 600; color: var(--color-muted); cursor: pointer; padding: 6px 16px 6px 4px; }
        .tq-date:hover { color: var(--color-ink); }
        .tq-date option { background: var(--color-paper-3); color: var(--color-ink); }
      `}</style>

      <NavBar />

      <div className="tq-wrap">
        {statsLoading && <LoadingAnimation />}

        {!statsLoading && (
          <div className="tq-grid">
            <div className="tq-left">
              {/* Screen header */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 }}>
                  <div style={s.eyebrow}>Tenables · {modeLabel}</div>
                  {activeTab === 'daily' && (
                    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                      <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Quiz date</span>
                      <select className="tq-date" value={selectedDate} onChange={e => selectDate(e.target.value)} data-testid="tq-date">
                        {last14.map(ds => <option key={ds} value={ds}>{formatDateLabel(ds, TODAY)}</option>)}
                      </select>
                      <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" style={{ position: 'absolute', right: 2, pointerEvents: 'none', color: 'var(--color-muted)' }}>
                        <path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </label>
                  )}
                </div>
                <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800, color: 'var(--color-ink)', letterSpacing: '-0.01em' }}>{title}</h1>
                {quiz && <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 500, color: 'var(--color-muted)' }}>{quiz.description}</p>}
              </div>

              {/* Mode switch */}
              <div style={s.segTrack} role="tablist" aria-label="Quiz mode">
                {(['daily', 'random', 'custom'] as const).map(t => (
                  <button key={t} role="tab" aria-selected={activeTab === t} style={s.segOpt(activeTab === t)}
                    onClick={() => { if (activeTab === t) return; if (t === 'daily') switchToDaily(); else if (t === 'random') switchToRandom(); else switchToCustom() }}>
                    {t === 'daily' ? 'Daily' : t === 'random' ? 'Random' : 'Build your own'}
                  </button>
                ))}
              </div>

              {activeTab === 'random' && quiz && !gameOver && (
                <div><button onClick={newRandom} style={s.secondary}>New challenge</button></div>
              )}

              {/* Custom controls */}
              {activeTab === 'custom' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label style={s.fieldLabel}>Stat</label>
                      <select value={customStat} onChange={e => setCustomStat(e.target.value)} style={s.select}>
                        <option value="apps">Appearances</option>
                        <option value="goals">Goals</option>
                        <option value="assists">Assists</option>
                        <option value="goals_p90">Goals per 90</option>
                        <option value="clean_sheets">Clean Sheets</option>
                        <option value="yellow_cards">Yellow Cards</option>
                      </select>
                    </div>
                    <div>
                      <label style={s.fieldLabel}>Club</label>
                      <select value={customClub} onChange={e => setCustomClub(e.target.value)} style={s.select}>
                        <option value="">All Clubs</option>
                        {availableClubs.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={s.fieldLabel}>Nationality</label>
                      <select value={customNat} onChange={e => setCustomNat(e.target.value)} style={s.select}>
                        <option value="">All Nationalities</option>
                        {availableNats.map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  </div>
                  <button onClick={generateCustom} disabled={customLoading} style={{ ...s.primary(!customLoading), width: '100%' }}>
                    {customLoading ? 'Loading…' : 'Generate quiz'}
                  </button>
                  {customQuiz && (
                    <div><button onClick={shareCustom} style={s.secondary}>{copied ? 'Copied' : 'Share this quiz'}</button></div>
                  )}
                </div>
              )}

              {/* Result block (win, loss, give up) */}
              {showGame && gameOver && (
                <div data-testid="tq-result" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 4 }}>
                  <div style={s.eyebrow}>{resultEyebrow}</div>
                  <div data-testid="tq-score" style={{ ...tab, fontSize: 64, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.04em', margin: '6px 0 2px',
                    color: endKind === 'win' ? 'var(--color-success)' : 'var(--color-ink)' }}>
                    {foundCount}/{total}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-muted)' }}>{endSub}</div>
                  {activeTab === 'daily' && (
                    <>
                      <button data-testid="tq-share" onClick={shareResult} style={{ ...s.primary(), width: '100%', marginTop: 14 }}>
                        {resultCopied ? 'Copied' : 'Share result'}
                      </button>
                      <div aria-label={`${foundCount} of ${total} found`} style={{ fontSize: 20, letterSpacing: 2, marginTop: 10 }}>{strip}</div>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-muted)', marginTop: 2 }}>
                        {selectedDate === TODAY ? 'Same 10 for everyone today. New one at midnight.' : `The daily from ${dateShort(selectedDate)}. Today's is waiting.`}
                      </div>
                      <button onClick={switchToRandom} style={{ ...s.secondary, marginTop: 10 }}>Play a random one</button>
                    </>
                  )}
                  {activeTab === 'random' && (
                    <button onClick={newRandom} style={{ ...s.primary(), width: '100%', marginTop: 14 }}>New challenge</button>
                  )}
                </div>
              )}

              {/* Status row + progress */}
              {showGame && !gameOver && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <div>
                      <span style={{ ...tab, fontSize: 20, fontWeight: 800, color: 'var(--color-ink)' }}>{foundCount}/{total}</span>
                      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-muted)', marginLeft: 6 }}>found</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} data-testid="tq-lives">
                      {[0, 1, 2].map(i => (
                        <span key={i} aria-hidden="true" style={{
                          width: 10, height: 10, borderRadius: '50%', boxSizing: 'border-box',
                          background: i < lives ? 'var(--color-ink)' : 'transparent',
                          border: i < lives ? 'none' : '1px solid rgb(255 255 255 / .3)',
                          transition: 'background 0.2s',
                        }} />
                      ))}
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-muted)', marginLeft: 2 }}>
                        {lives} {lives === 1 ? 'life' : 'lives'}
                      </span>
                    </div>
                  </div>
                  <div style={{ height: 6, borderRadius: 6, background: 'rgb(255 255 255 / .08)', overflow: 'hidden', marginTop: 8 }}>
                    <div style={{ width: `${(foundCount / total) * 100}%`, height: '100%', background: 'var(--color-success)', borderRadius: 6, transition: 'width 0.3s ease' }} />
                  </div>
                </div>
              )}

              {/* Input + feedback */}
              {showGame && !gameOver && (
                <div>
                  <div style={{ position: 'relative' }}>
                    <div className={shake ? 'shake' : ''} style={{ display: 'flex', gap: 8 }}>
                      <input
                        ref={inputRef}
                        className="tq-input"
                        value={input}
                        onChange={e => { setInput(e.target.value); setShowSugg(true) }}
                        onFocus={() => setShowSugg(true)}
                        onBlur={() => setTimeout(() => setShowSugg(false), 150)}
                        onKeyDown={e => { if (e.key === 'Enter') processGuess(input) }}
                        placeholder="Type a player name..."
                        aria-label="Player name"
                        style={{ flex: 1 }}
                        autoComplete="off"
                      />
                      <button onClick={() => processGuess(input)} disabled={!input.trim()} style={s.primary(!!input.trim())}>
                        Guess
                      </button>
                    </div>
                    {sugg.length > 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--color-paper-3)', border: '1px solid var(--color-rule)', borderRadius: 12, marginTop: 6, zIndex: 50, overflow: 'hidden', boxShadow: '0 12px 32px rgb(0 0 0 / .45)' }}>
                        {sugg.map(name => (
                          <div key={name} className="tq-sugg" onMouseDown={() => processGuess(name, true)}>
                            <span>{highlight(name)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ minHeight: 22, marginTop: 8 }} aria-live="polite">
                    {message && (
                      <div key={message.text} className="msg" data-testid="tq-feedback" style={{
                        display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600,
                        color: message.type === 'correct' ? 'var(--color-success)' : message.type === 'wrong' ? 'var(--color-ink-2)' : 'var(--color-muted)',
                      }}>
                        {message.type === 'correct' && <CheckIcon />}
                        {message.text}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Controls */}
              {showGame && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: gameOver ? 'center' : 'flex-start' }}>
                  <button onClick={() => setShowClues(v => !v)} style={s.secondary} aria-pressed={showClues}>
                    {showClues ? 'Hide clues' : 'Show clues'}
                  </button>
                  {!gameOver && <button onClick={giveUp} style={s.textBtn}>Give up</button>}
                  {gameOver && activeTab !== 'daily' && <button onClick={resetGameFull} style={s.secondary}>Replay</button>}
                </div>
              )}
            </div>

            {/* Right column: answer board */}
            <div style={{ minWidth: 0 }}>
              {activeTab === 'custom' && !currentQuiz && !customLoading && (
                <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--color-muted)', fontSize: 14 }}>
                  Pick a stat, club and nationality, then Generate quiz.
                </div>
              )}
              {activeTab === 'custom' && customLoading && <LoadingAnimation />}
              {showGame && (
                <div data-testid="tq-board" style={{ background: 'var(--color-paper-2)', borderRadius: 16, border: '1px solid var(--color-rule)', overflow: 'hidden' }}>
                  {answers.map((ans, i) => {
                    const isGuessed  = !!guessed[i]
                    const isRevealed = gameOver && !isGuessed
                    const barPct     = Math.max(8, (ans.rawValue / barMax) * 100)
                    return (
                      <div key={i} data-testid="tq-row" style={{
                        position: 'relative', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px',
                        height: showClues ? 56 : 48, borderTop: i === 0 ? 'none' : '1px solid var(--color-rule)',
                      }}>
                        {isGuessed && (
                          <div className="bar-fill" style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: `${barPct}%`, background: 'oklch(76% 0.13 150 / .14)' }} />
                        )}
                        <span style={{ ...tab, position: 'relative', width: 24, flexShrink: 0, fontSize: 13, fontWeight: 800, color: 'var(--color-muted)' }}>{i + 1}</span>
                        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                          <div style={{
                            fontSize: 15, fontWeight: isRevealed ? 600 : 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                            color: isGuessed ? 'var(--color-ink)' : 'var(--color-muted)',
                          }}>
                            {(isGuessed || isRevealed) ? ans.display : '?'}
                          </div>
                          {showClues && (
                            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {ans.nationality} · {ans.team}
                            </div>
                          )}
                        </div>
                        <span style={{ ...tab, position: 'relative', flexShrink: 0, fontSize: 14, fontWeight: 800, color: isGuessed ? 'var(--color-success)' : 'var(--color-muted)' }}>
                          {ans.value}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
