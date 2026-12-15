'use client'
// Tenable — name the top 10. Minimise design language: lobby with three modes and a daily streak,
// the ten as lanes with bars, a pill guess field, HUD with lives and one-tap New ten.
import { useState, useEffect, useRef } from 'react'
import { Page, Title, Group, Row, HowTo, Icon, Chevron, k } from './ui/kit'
import t from './Tenable.module.css'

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
  const dp = Array.from({ length: a.length + 1 }, (_, i) => i)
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



function dateShort(ds: string): string {
  return new Date(ds + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
// Consecutive finished dailies ending today (or yesterday, if today isn't played yet)
function dailyStreak(today: string): number {
  let n = 0
  const d = new Date(today + 'T00:00:00')
  if (!loadDailyState(today)?.gameOver) d.setDate(d.getDate() - 1)
  for (;;) {
    const st = loadDailyState(getDateStr(d))
    if (!st?.gameOver) break
    n++; d.setDate(d.getDate() - 1)
  }
  return n
}
const STATS: [string, string][] = [['apps', 'Appearances'], ['goals', 'Goals'], ['assists', 'Assists'], ['goals_p90', 'Goals per 90'], ['clean_sheets', 'Clean sheets'], ['yellow_cards', 'Yellow cards']]

export default function TenableQuiz() {
  const TODAY = getDateStr()
  const last14 = getLast14Days()
  const [phase, setPhase] = useState<'lobby' | 'play'>('lobby')
  const [allQuizzes, setAllQuizzes] = useState<Quiz[]>([])
  const [allPlayers, setAllPlayers] = useState<string[]>([])
  const [availableClubs, setAvailableClubs] = useState<string[]>([])
  const [availableNats, setAvailableNats] = useState<string[]>([])
  const [statsLoading, setStatsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'daily' | 'random' | 'custom'>('daily')
  const [selectedDate, setSelectedDate] = useState(TODAY)
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null)
  const [customStat, setCustomStat] = useState('apps')
  const [customClub, setCustomClub] = useState('')
  const [customNat, setCustomNat] = useState('')
  const [customLoading, setCustomLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [guessed, setGuessed] = useState<Record<number, boolean>>({})
  const [lives, setLives] = useState(3)
  const [input, setInput] = useState('')
  const [message, setMessage] = useState<{ type: 'correct' | 'wrong' | 'already'; text: string } | null>(null)
  const [gameOver, setGameOver] = useState(false)
  const [showClues, setShowClues] = useState(false)
  const [shake, setShake] = useState(false)
  const [showSugg, setShowSugg] = useState(false)
  const [active, setActive] = useState(-1)
  const [lastFound, setLastFound] = useState(-1)
  const [how, setHow] = useState(false)
  const [build, setBuild] = useState(false)
  const [menu, setMenu] = useState(false)
  const [streak, setStreak] = useState(0)
  const [spin, setSpin] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const msgTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function flash(m: { type: 'correct' | 'wrong' | 'already'; text: string } | null) {
    if (msgTimer.current) clearTimeout(msgTimer.current)
    setMessage(m)
    if (m) msgTimer.current = setTimeout(() => setMessage(null), 2500)
  }
  const focusSoon = () => setTimeout(() => inputRef.current?.focus(), 60)

  function applyDailyForDate(quizzes: Quiz[], ds: string) {
    const quiz = pickDailyForSeed(quizzes, seedFromDateStr(ds))
    const saved = loadDailyState(ds)
    setCurrentQuiz(quiz)
    if (saved && saved.quizKey === quiz.key) { setGuessed(saved.guessed); setLives(saved.lives); setGameOver(saved.gameOver) }
    else { setGuessed({}); setLives(3); setGameOver(false) }
    flash(null); setShowClues(false); setShake(false); setShowSugg(false); setInput(''); setLastFound(-1)
  }

  useEffect(() => {
    setStreak(dailyStreak(TODAY))
    const sp = new URLSearchParams(window.location.search)
    const isCustom = sp.get('custom') === '1'
    fetch('/api/tenables').then(r => r.json()).then(data => {
      const quizzes: Quiz[] = data.quizzes || []
      setAllQuizzes(quizzes); setAllPlayers(data._allPlayers || [])
      setAvailableClubs(data._allClubs || []); setAvailableNats(data._topNationalities || [])
      setStatsLoading(false)
      if (isCustom) {
        const stat = sp.get('stat') || 'apps', club = sp.get('club') || '', nat = sp.get('nat') || ''
        setCustomStat(stat); setCustomClub(club); setCustomNat(nat); setActiveTab('custom'); setBuild(true)
        loadCustom(stat, club, nat)
      } else if (quizzes.length > 0) applyDailyForDate(quizzes, TODAY)
    }).catch(() => setStatsLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function resetGameFull() {
    setGuessed({}); setLives(3); setInput(''); flash(null); setGameOver(false); setShowClues(false); setShake(false); setShowSugg(false); setLastFound(-1)
    setSpin(x => x + 1); focusSoon()
  }
  function playDaily(ds = selectedDate) {
    if (!allQuizzes.length) return
    setActiveTab('daily'); setSelectedDate(ds); applyDailyForDate(allQuizzes, ds); setPhase('play'); setMenu(false); focusSoon()
  }
  function playRandom() {
    if (!allQuizzes.length) return
    setActiveTab('random'); setCurrentQuiz(pickRandom(allQuizzes)); resetGameFull(); setPhase('play'); setMenu(false)
  }
  async function loadCustom(stat = customStat, club = customClub, nat = customNat) {
    const params = new URLSearchParams({ custom: '1', stat })
    if (club) params.set('club', club)
    if (nat) params.set('nat', nat)
    setCustomLoading(true); setPhase('play'); setActiveTab('custom'); setMenu(false)
    try {
      const d = await (await fetch(`/api/tenables?${params}`)).json()
      if (d.custom) { setCurrentQuiz(d.custom); resetGameFull() }
    } finally { setCustomLoading(false) }
  }
  function shareCustom() {
    const params = new URLSearchParams({ custom: '1', stat: customStat })
    if (customClub) params.set('club', customClub)
    if (customNat) params.set('nat', customNat)
    navigator.clipboard.writeText(`${window.location.origin}/tenables?${params}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }
  // New ten in the same mode: one tap, like Minimise's Restart
  function again() { if (activeTab === 'custom') resetGameFull(); else playRandom() }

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
        setLastFound(matchIdx)
      }
      if (activeTab === 'daily') { saveDailyState(selectedDate, currentQuiz.key, newGuessed, lives, isWin); if (isWin) setStreak(dailyStreak(TODAY)) }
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
      if (activeTab === 'daily') { saveDailyState(selectedDate, currentQuiz.key, guessed, newLives, isLose); if (isLose) setStreak(dailyStreak(TODAY)) }
    }
  }

  function giveUp() {
    if (!currentQuiz) return
    setGameOver(true); flash(null); setMenu(false)
    if (activeTab === 'daily') { saveDailyState(selectedDate, currentQuiz.key, guessed, lives, true); setStreak(dailyStreak(TODAY)) }
  }

  const quiz = currentQuiz
  const answers = quiz?.answers ?? []
  const total = answers.length || 10
  const barMax = answers[0]?.rawValue || 1
  const foundCount = Object.keys(guessed).length
  const allFound = foundCount === answers.length && answers.length > 0
  const strip = answers.map((_, i) => guessed[i] ? '🟩' : '⬛').join('')

  async function shareResult() {
    if (!quiz) return
    const text = `Tenable ${activeTab === 'daily' ? dateShort(selectedDate) + ' · ' : ''}${quiz.label}\n${strip} ${foundCount}/${total}`
    const url = `${window.location.origin}/tenables`
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Tenable', text, url }); return } catch (e) { if ((e as Error)?.name === 'AbortError') return }
    }
    navigator.clipboard.writeText(`${text}\n${window.location.host}/tenables`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) }).catch(() => {})
  }

  const sugg = showSugg && input.trim().length >= 2 ? allPlayers.filter(n => normalize(n).includes(normalize(input))).slice(0, 6) : []
  function highlight(name: string) {
    const q = input.trim().toLowerCase(), i = name.toLowerCase().indexOf(q)
    if (!q || i === -1) return name
    return <>{name.slice(0, i)}<b>{name.slice(i, i + q.length)}</b>{name.slice(i + q.length)}</>
  }

  // ── Lobby ──────────────────────────────────────────────────────────────
  if (phase === 'lobby') {
    const daily = allQuizzes.length ? pickDailyForSeed(allQuizzes, seedFromDateStr(selectedDate)) : null
    const dState = loadDailyState(selectedDate)
    const dDone = !!(dState?.gameOver && daily && dState.quizKey === daily.key)
    const dFound = dState && daily && dState.quizKey === daily.key ? Object.keys(dState.guessed).length : 0
    return (
      <Page>
        <Title title="Tenable" sub="Name the top ten. Three lives." />
        <section className={k.hero} aria-label="Today's ten">
          <div className={t.heroHead}>
            <span className={k.eyebrow}>{selectedDate === TODAY ? "Today's ten" : `Daily · ${dateShort(selectedDate)}`}</span>
            {streak > 0 && <span className={k.chip}><Icon name="bolt" size={13} />{streak}-day streak</span>}
          </div>
          <div className={t.heroQ}>{statsLoading ? 'Loading…' : daily?.label ?? 'No quiz today'}</div>
          {daily && <div className={t.heroLadder} aria-hidden="true">
            {daily.answers.map((a, i) => <span key={i} style={{ width: `${Math.max(14, a.rawValue / (daily.answers[0].rawValue || 1) * 100)}%` }} data-found={(dState?.quizKey === daily.key && dState.guessed[i]) || undefined} />)}
          </div>}
          <div className={k.heroFoot}>
            <div className={k.heroText}>{dDone ? `Done: ${dFound}/10. New one at midnight.` : dFound ? `${dFound}/10 so far. Pick up where you left off.` : 'Same ten for everyone today.'}</div>
            <button type="button" className={k.btn} onClick={() => playDaily()} disabled={!daily}>{dDone ? 'See it' : dFound ? 'Continue' : 'Play'}</button>
          </div>
        </section>

        <Group label="More ways to play">
          <Row icon="restart" label="Random ten" chevron onClick={playRandom} />
          <label className={k.row}>
            <span className={k.ico}><Icon name="calendar" /></span>
            <span className={k.rowT}>Past dailies</span>
            <span className={k.rowV}>{formatDateLabel(selectedDate, TODAY)}</span>
            <span className={k.chev}><Chevron /></span>
            <select className={k.overlaySelect} value={selectedDate} onChange={e => setSelectedDate(e.target.value)} aria-label="Pick a daily">
              {last14.map(ds => <option key={ds} value={ds}>{formatDateLabel(ds, TODAY)}</option>)}
            </select>
          </label>
          <Row icon="ladder" label="Build your own" chevron open={build} onClick={() => setBuild(v => !v)} ariaExpanded={build} />
          {build && <div className={t.build}>
            {([['Stat', customStat, setCustomStat, STATS.map(([v, l]) => [v, l])], ['Club', customClub, setCustomClub, [['', 'All clubs'], ...availableClubs.map(c => [c, c])]], ['Nationality', customNat, setCustomNat, [['', 'All nationalities'], ...availableNats.map(n => [n, n])]]] as [string, string, (v: string) => void, string[][]][]).map(([lab, val, set, opts]) => (
              <label key={lab} className={k.row + ' ' + k.rowFlush}>
                <span className={k.rowT}>{lab}</span>
                <span className={k.rowV}>{opts.find(o => o[0] === val)?.[1]}</span>
                <span className={k.chev}><Chevron /></span>
                <select className={k.overlaySelect} value={val} onChange={e => set(e.target.value)} aria-label={lab}>
                  {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
            ))}
            <div className={t.buildGo}><button type="button" className={k.btn + ' ' + k.btnBlock} onClick={() => loadCustom()}>Make my ten</button></div>
          </div>}
          <HowTo open={how} onToggle={() => setHow(v => !v)}>
            <p>Each quiz is a Premier League top ten: most appearances for a club, most goals by a nationality and so on.</p>
            <p>Type a name to guess. Right answers drop into their place on the ladder; a wrong one costs a life. Three lives.</p>
            <p>Finish the daily each day to build a streak. Random and Build your own are unlimited.</p>
          </HowTo>
        </Group>
      </Page>
    )
  }

  // ── Play ───────────────────────────────────────────────────────────────
  const loading = statsLoading || customLoading || !quiz
  const endKind = allFound ? 'win' : lives <= 0 ? 'lose' : 'gaveup'
  const verdict = endKind === 'win' ? (lives === 3 ? 'Perfect ten' : 'All ten') : endKind === 'lose' ? 'Out of lives' : 'Gave up'
  const step = activeTab === 'daily' ? (selectedDate === TODAY ? "Today's ten" : `Daily · ${dateShort(selectedDate)}`) : activeTab === 'random' ? 'Random ten' : 'Your ten'
  return (
    <Page back={{ label: 'Tenable', onClick: () => { setPhase('lobby'); setMenu(false) } }}>
      <div className={k.hud}>
        <div className={k.hudMain}>
          <div className={k.hudStep}>{gameOver ? `${step} · ${verdict}` : step}</div>
          <div className={k.hudLine}>
            <span className={k.hudScore}>{foundCount}<span className={t.of}> / {total}</span></span>
            {!gameOver && <span className={t.lives} aria-label={`${lives} lives left`}>{[0, 1, 2].map(i => <span key={i} data-on={i < lives || undefined} />)}</span>}
          </div>
        </div>
        {(activeTab !== 'daily' || gameOver) && (
          <button type="button" className={k.restartBtn} data-hot={gameOver || undefined} onClick={again}>
            <span className={k.restartIco} key={spin} data-spin><Icon name="restart" size={17} /></span>{activeTab === 'custom' ? 'Replay' : 'New ten'}
          </button>
        )}
        <div className={k.menuWrap}>
          <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="dots" /></button>
          {menu && <div className={k.menu}>
            <Row icon="hint" label={showClues ? 'Hide clues' : 'Show clues'} onClick={() => { setShowClues(v => !v); setMenu(false) }} />
            {gameOver && <Row icon="share" label={copied ? 'Copied' : 'Share result'} onClick={() => { shareResult(); setMenu(false) }} />}
            {activeTab === 'custom' && <Row icon="share" label={copied ? 'Copied' : 'Share this quiz'} onClick={() => { shareCustom(); setMenu(false) }} />}
            {!gameOver && <div className={k.menuDanger}><Row icon="flag" label="Give up" onClick={giveUp} /></div>}
          </div>}
        </div>
      </div>

      <div className={t.q}>
        <div className={t.qLabel}>{loading ? 'Loading…' : quiz!.label}</div>
        {!loading && quiz!.description && <div className={t.qDesc}>{quiz!.description}</div>}
      </div>

      {!loading && !gameOver && (
        <div className={t.guessWrap + (shake ? ' ' + t.shake : '')}>
          <input ref={inputRef} className={t.guess} value={input} autoComplete="off" spellCheck={false}
            placeholder="Name a player" aria-label="Player name"
            onChange={e => { setInput(e.target.value); setShowSugg(true); setActive(-1) }}
            onFocus={() => setShowSugg(true)} onBlur={() => setTimeout(() => setShowSugg(false), 150)}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, sugg.length - 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, -1)) }
              else if (e.key === 'Enter') { if (active >= 0 && sugg[active]) processGuess(sugg[active], true); else processGuess(input); setActive(-1) }
            }} />
          {sugg.length > 0 && <div className={t.sugg} role="listbox">
            {sugg.map((n, i) => <button key={n} type="button" role="option" aria-selected={i === active} className={t.suggRow} onMouseDown={e => { e.preventDefault(); processGuess(n, true) }}>{highlight(n)}</button>)}
          </div>}
        </div>
      )}
      {!loading && !gameOver && <div className={t.msg} aria-live="polite">
        {message && <span key={message.text} data-type={message.type}>{message.type === 'correct' && <Icon name="check" size={15} />}{message.text}</span>}
      </div>}
      {gameOver && <div className={t.over}>
        <span className={t.strip} aria-label={`${foundCount} of ${total} found`}>{answers.map((_, i) => <i key={i} data-on={!!guessed[i] || undefined} />)}</span>
        <button type="button" className={t.shareBtn} onClick={shareResult}><Icon name="share" size={16} />{copied ? 'Copied' : 'Share'}</button>
      </div>}

      {loading ? <div className={t.loading}>{Array.from({ length: 10 }, (_, i) => <span key={i} style={{ animationDelay: `${i * .08}s` }} />)}</div> : (
        <div className={t.ladder} data-testid="tq-board">
          {answers.map((a, i) => {
            const found = !!guessed[i], shown = found || gameOver
            return (
              <div key={i} className={t.rung} data-found={found || undefined} data-missed={(gameOver && !found) || undefined} data-new={i === lastFound || undefined} data-clue={showClues || undefined}
                style={{ '--w': found ? Math.max(.08, a.rawValue / barMax) : 0 } as React.CSSProperties}>
                <span className={t.rungFill} />
                <span className={t.rungPos}>{i + 1}</span>
                <span className={t.rungText}>
                  <span className={t.rungName}>{shown ? a.display : ''}</span>
                  {showClues && <span className={t.rungClue}>{a.nationality} · {a.team}</span>}
                </span>
                <span className={t.rungVal}>{a.value}</span>
              </div>
            )
          })}
        </div>
      )}
      {gameOver && activeTab === 'daily' && <p className={t.foot}>{selectedDate === TODAY ? 'Same ten for everyone today. New one at midnight.' : "Today's ten is waiting in the lobby."}</p>}
    </Page>
  )
}
