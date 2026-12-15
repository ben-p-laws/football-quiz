'use client'
// Footy Countdown — 4 letters rounds, 2 numbers rounds, a conundrum. Minimise design language:
// lobby, HUD with one-tap Restart, tap-to-spell letter tiles, concise full time.
import { Fragment, useEffect, useRef, useState } from 'react'
import { Page, Title, Group, Row, HowTo, Icon, k } from './ui/kit'
import c from './Countdown.module.css'

const ROUND_TYPES = ['letters', 'letters', 'numbers', 'letters', 'letters', 'numbers', 'conundrum'] as const
type RoundType = typeof ROUND_TYPES[number]

const LETTERS_TIME  = 60
const CONUNDRUM_TIME = 30
const LS_USERNAME   = 'topbins_countdown_username'

type NumberPlayer = {
  name: string; seasons: number; appearances: number; goals: number
  clubs: number; assists: number; reds: number
  nationality: string; seasonRange: string; clubList: string
}
type SurnameEntry = { surname: string; fullName: string }
type ConundrumCandidate = { name: string; surname: string }
type LbEntry = { username: string; score: number; created_at: string }
type LetterResult = { word: string; valid: boolean; score: number; best: string; bestFullName: string; bestScore: number }
type NumberResult  = { correct: boolean; score: number; player: NumberPlayer }
type ConundrumResult = { correct: boolean; answer: string }

// Letter pools weighted by frequency
const VOWELS     = 'AAAAAAAAAAEEEEEEEEEEEEEEEIIIIIIIIIOOOOOOOOOUUUU'.split('')
const CONSONANTS = 'BBBCCCCDDDDDDFFFFFFGGGGHHHHHJJKKLLLLLLLMMMMMMNNNNNNNNNNPPPPQRRRRRRRRSSSSSSSSSSTTTTTTTTTTTTVVWWXXYYZZ'.split('')

const LETTERS_COUNT = 16

function generateLetters(): string[] {
  const nVow = 5 + Math.floor(Math.random() * 3) // 5–7 vowels from 16
  const v = [...VOWELS].sort(() => Math.random() - 0.5).slice(0, nVow)
  const c = [...CONSONANTS].sort(() => Math.random() - 0.5).slice(0, LETTERS_COUNT - nVow)
  return [...v, ...c].sort(() => Math.random() - 0.5)
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '')
}

function canFormWord(word: string, letters: string[]): boolean {
  const avail = [...letters]
  for (const ch of word) {
    const idx = avail.indexOf(ch)
    if (idx === -1) return false
    avail.splice(idx, 1)
  }
  return true
}

function getBestEntry(letters: string[], entries: SurnameEntry[]): SurnameEntry | null {
  return entries
    .filter(e => canFormWord(e.surname, letters))
    .sort((a, b) => b.surname.length - a.surname.length)[0] || null
}

function jumble(word: string): string {
  const chars = word.split('')
  for (let t = 0; t < 50; t++) {
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[chars[i], chars[j]] = [chars[j], chars[i]]
    }
    if (chars.join('') !== word) return chars.join('')
  }
  return chars.join('')
}

function getRoundLabel(idx: number): string {
  const type = ROUND_TYPES[idx]
  if (type === 'letters') {
    const n = ROUND_TYPES.slice(0, idx + 1).filter(t => t === 'letters').length
    return `Letters Round ${n}`
  }
  if (type === 'numbers') {
    const n = ROUND_TYPES.slice(0, idx + 1).filter(t => t === 'numbers').length
    return `Numbers Round ${n}`
  }
  return 'Final Conundrum'
}


const LS_BEST = 'topbins_countdown_best'
const nat = (n: string) => n.replace(/^[a-z]{2,3}\s+/, '')
const MAX_TOTAL = 70
const band = (score: number, max: number) => score >= max ? '1' : score >= max * .7 ? '2' : score >= max * .4 ? '3' : score > 0 ? '4' : 'out'
const roundMax = (t: RoundType, best = 10) => t === 'letters' ? Math.max(best, 1) : 10
const short = (t: RoundType) => t === 'letters' ? 'L' : t === 'numbers' ? 'N' : 'C'
type Review = { type: RoundType; score: number; max: number; line: string; sub: string }

// Letter tiles you can tap to spell; used letters dim as you type.
function Tiles({ letters, word, onTap, big }: { letters: string[]; word: string; onTap?: (i: number) => void; big?: boolean }) {
  const used = new Set<number>()
  for (const ch of normalize(word)) { const i = letters.findIndex((l, j) => l === ch && !used.has(j)); if (i >= 0) used.add(i) }
  return (
    <div className={c.tiles} data-big={big || undefined}>
      {letters.map((l, i) => (
        <button key={i} type="button" className={c.tile} data-used={used.has(i) || undefined} disabled={!onTap || used.has(i)} onMouseDown={e => e.preventDefault()} onClick={() => onTap?.(i)} aria-label={l}>{l}</button>
      ))}
    </div>
  )
}

function Timer({ left, total }: { left: number; total: number }) {
  const pct = left / total
  return (
    <div className={c.timer} data-low={left <= 10 || undefined} data-crit={left <= 5 || undefined}>
      <span className={c.timerBar}><span style={{ transform: `scaleX(${pct})` }} /></span>
      <span className={c.timerNum}>{left}s</span>
    </div>
  )
}

export default function FootyCountdown() {
  const [loaded, setLoaded] = useState(false)
  const [surnameEntries, setSurnameEntries] = useState<SurnameEntry[]>([])
  const [numberPlayers, setNumberPlayers] = useState<NumberPlayer[]>([])
  const [conundrumCandidates, setConundrumCandidates] = useState<ConundrumCandidate[]>([])
  const [leaderboard, setLeaderboard] = useState<LbEntry[]>([])
  const [username, setUsername] = useState('')
  const [draft, setDraft] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [best, setBest] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [phase, setPhase] = useState<'lobby' | 'play' | 'result' | 'over'>('lobby')
  const [ri, setRi] = useState(0)
  const [reviews, setReviews] = useState<Review[]>([])
  const [np, setNp] = useState<[NumberPlayer, NumberPlayer] | null>(null)
  const [con, setCon] = useState<ConundrumCandidate | null>(null)
  const [conJ, setConJ] = useState('')
  const [letters, setLetters] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [left, setLeft] = useState(LETTERS_TIME)
  const [letterResult, setLetterResult] = useState<LetterResult | null>(null)
  const [clues, setClues] = useState<0 | 1 | 2 | 3>(0)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(-1)
  const [numberResult, setNumberResult] = useState<NumberResult | null>(null)
  const [conResult, setConResult] = useState<ConundrumResult | null>(null)
  const [how, setHow] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [review, setReview] = useState(false)
  const [menu, setMenu] = useState(false)
  const [spin, setSpin] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    Promise.resolve().then(() => {
      const n = localStorage.getItem(LS_USERNAME) ?? ''
      setUsername(n); setDraft(n); setBest(Number(localStorage.getItem(LS_BEST)) || 0)
    })
    fetch('/api/countdown').then(r => r.json()).then(d => {
      setSurnameEntries(d.surnameEntries || []); setNumberPlayers(d.numberPlayers || []); setConundrumCandidates(d.conundrumCandidates || []); setLeaderboard(d.leaderboard || []); setLoaded(true)
    }).catch(() => setLoaded(true))
  }, [])

  const type: RoundType = ROUND_TYPES[ri] ?? 'letters'
  const total = reviews.reduce((t, r) => t + r.score, 0)

  function begin(idx: number) {
    const t = ROUND_TYPES[idx]
    setRi(idx); setInput(''); setQ(''); setHi(-1); setLetterResult(null); setNumberResult(null); setConResult(null); setClues(0)
    if (t === 'letters') { setLetters(generateLetters()); setLeft(LETTERS_TIME) }
    if (t === 'conundrum') setLeft(CONUNDRUM_TIME)
    setPhase('play')
  }
  function start() {
    if (!loaded || !numberPlayers.length) return
    const sh = [...numberPlayers].sort(() => Math.random() - 0.5)
    const players: [NumberPlayer, NumberPlayer] = [sh[0], sh[1] ?? sh[0]]
    const cand = conundrumCandidates[Math.floor(Math.random() * conundrumCandidates.length)] ?? null
    setNp(players); setCon(cand); setConJ(cand ? jumble(cand.surname) : '')
    setReviews([]); setSubmitted(false); setNewBest(false); setReview(false); setMenu(false); setSpin(x => x + 1)
    begin(0)
  }
  const numberPlayer = type === 'numbers' && np ? np[ROUND_TYPES.slice(0, ri + 1).filter(t => t === 'numbers').length - 1] : null

  function finishLetters(word: string) {
    const up = normalize(word), bestEntry = getBestEntry(letters, surnameEntries)
    const valid = up.length > 0 && canFormWord(up, letters) && surnameEntries.some(e => e.surname === up)
    const score = valid ? up.length : 0
    const res: LetterResult = { word: up, valid, score, best: bestEntry?.surname || '', bestFullName: bestEntry?.fullName || '', bestScore: bestEntry?.surname.length || 0 }
    setLetterResult(res)
    setReviews(r => [...r, { type: 'letters', score, max: roundMax('letters', res.bestScore), line: up ? `${up}${valid ? '' : ' ✗'}` : 'No answer', sub: res.best ? `Best: ${res.best} (${res.bestScore})` : '' }])
    setPhase('result')
  }
  function finishNumbers(guess: NumberPlayer | null) {
    if (!numberPlayer) return
    const correct = !!guess && normalize(guess.name) === normalize(numberPlayer.name)
    const score = correct ? (clues === 0 ? 10 : clues === 1 ? 7 : clues === 2 ? 5 : 3) : 0
    setNumberResult({ correct, score, player: numberPlayer })
    setReviews(r => [...r, { type: 'numbers', score, max: 10, line: numberPlayer.name, sub: guess ? (correct ? `${clues} clue${clues === 1 ? '' : 's'} used` : `You said ${guess.name}`) : 'Gave up' }])
    setPhase('result')
  }
  function finishConundrum(word: string) {
    if (!con) return
    const correct = normalize(word) === con.surname
    setConResult({ correct, answer: con.surname })
    setReviews(r => [...r, { type: 'conundrum', score: correct ? 10 : 0, max: 10, line: con.surname, sub: con.name }])
    setPhase('result')
  }
  function submitWord() { if (type === 'letters') finishLetters(input); else if (type === 'conundrum') finishConundrum(input) }

  // Timer — ticks in a callback; time-up submits whatever is typed.
  const finishRef = useRef<() => void>(() => {})
  useEffect(() => { finishRef.current = submitWord })
  useEffect(() => {
    if (phase !== 'play' || type === 'numbers') return
    const id = setTimeout(() => { if (left <= 1) { setLeft(0); finishRef.current() } else setLeft(left - 1) }, 1000)
    return () => clearTimeout(id)
  }, [phase, type, left])
  useEffect(() => { if (phase === 'play') inputRef.current?.focus({ preventScroll: true }) }, [phase, ri])

  async function save(name: string, score: number) {
    setSubmitted(true)
    try {
      const d = await (await fetch('/api/countdown', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: name, score }) })).json()
      if (d.leaderboard) setLeaderboard(d.leaderboard)
      localStorage.setItem(LS_USERNAME, name); setUsername(name)
    } catch { setSubmitted(false) }
  }
  function next() {
    if (ri + 1 < ROUND_TYPES.length) { begin(ri + 1); return }
    setPhase('over')
    const prev = Number(localStorage.getItem(LS_BEST)) || 0
    if (total > prev) { localStorage.setItem(LS_BEST, String(total)); setBest(total); setNewBest(prev > 0) }
    const n = (localStorage.getItem(LS_USERNAME) ?? '').trim()
    if (n) save(n, total)
  }

  // R restarts (outside text fields), Enter advances from a result
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keyRef.current = e => {
      if (e.target instanceof HTMLInputElement) return
      if ((e.key === 'r' || e.key === 'R') && phase !== 'lobby') start()
      if (e.key === 'Enter' && phase === 'result') next()
    }
  })
  useEffect(() => { const h = (e: KeyboardEvent) => keyRef.current(e); document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h) }, [])

  const myPos = username ? leaderboard.findIndex(r => r.username === username) + 1 : 0
  const thisGame = (pos: number) => <div className={k.row + ' ' + k.me}><span className={k.pos}>{pos > 20 ? '20+' : pos}</span><span className={k.rowT}>This game</span><span className={k.rowV} data-me>{total}</span></div>
  const lbRows = (limit: number, slot = -1) => {
    const shown = leaderboard.slice(0, limit)
    return <>
      {!leaderboard.length && slot < 0 && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No scores yet.</span></div>}
      {shown.map((r, i) => {
        const me = !!username && r.username === username
        return <Fragment key={i}>
          {slot === i && thisGame(i + 1)}
          <div className={k.row + (me ? ' ' + k.me : '')}><span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span><span className={k.rowT}>{r.username}</span><span className={k.rowV} data-me={me || undefined}>{r.score}</span></div>
        </Fragment>
      })}
      {slot >= shown.length && <>{leaderboard.length > shown.length && <div className={k.gap}>…</div>}{thisGame(slot + 1)}</>}
    </>
  }

  // ── Lobby ──────────────────────────────────────────────────────────────
  if (phase === 'lobby') return (
    <Page>
      <Title title="Footy Countdown" sub="Spell surnames from random letters, name players from their numbers, crack the conundrum." />
      <section className={k.hero} aria-label="New game">
        <div className={c.heroTiles} aria-hidden="true">{'ARESHERA'.split('').map((l, i) => <span key={i} className={c.tile} data-hl={i < 7 || undefined}>{l}</span>)}</div>
        <div className={c.heroWord} aria-hidden="true">SHEARER <b>+7</b></div>
        <div className={k.heroFoot}>
          <div className={k.heroText}>7 rounds · up to {MAX_TOTAL} pts</div>
          <button type="button" className={k.btn} onClick={start} disabled={!loaded}>{loaded ? 'Play' : 'Loading…'}</button>
        </div>
      </section>
      <Group label="The rounds">
        <Row icon="cards" label="Letters ×4" value="60s" />
        <Row icon="ten" label="Numbers ×2" value="10 pts" />
        <Row icon="swap" label="Conundrum" value="30s" />
        <HowTo open={how} onToggle={() => setHow(v => !v)}>
          <p><b>Letters</b>: make the longest Premier League surname you can from 16 letters. Type it or tap the tiles. Points = letters used.</p>
          <p><b>Numbers</b>: six career stats, one mystery player. Name them for 10, or take clues for 7, 5 or 3.</p>
          <p><b>Conundrum</b>: unscramble a surname in 30 seconds for 10.</p>
        </HowTo>
        {best > 0 && <Row icon="trophy" label="Your best" value={`${best} / ${MAX_TOTAL}`} />}
      </Group>
      <h2 className={k.sec}>Leaderboard{myPos ? ` · you're #${myPos}` : ''}</h2>
      <div className={k.group + ' ' + k.lbCompact}>
        {lbRows(showAll ? leaderboard.length : 5)}
        {leaderboard.length > 5 && <Row label={showAll ? 'Show less' : `Top ${leaderboard.length}`} chevron open={showAll} onClick={() => setShowAll(v => !v)} />}
      </div>
    </Page>
  )

  const over = phase === 'over'
  const hud = (
    <div className={k.hud}>
      <div className={k.hudMain}>
        <div className={k.hudStep}>{over ? 'Full time' : `${getRoundLabel(ri)} · ${ri + 1} of ${ROUND_TYPES.length}`}</div>
        <div className={k.hudLine}>
          <span className={k.hudScore}>{total}<span className={c.pts}> / {MAX_TOTAL}</span></span>
          <span className={k.hudPb} data-pb={(over && newBest) || undefined}>{over && newBest ? 'new best!' : best ? `best ${best}` : 'higher is better'}</span>
        </div>
      </div>
      <button type="button" className={k.restartBtn} data-hot={over || undefined} onClick={start} aria-label="Restart (R)">
        <span className={k.restartIco} key={spin} data-spin><Icon name="restart" size={17} /></span>{over ? 'Play again' : 'Restart'}
      </button>
      <div className={k.menuWrap}>
        <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="dots" /></button>
        {menu && <div className={k.menu}><Row icon="list" label="Back to lobby" onClick={() => { setPhase('lobby'); setMenu(false) }} /></div>}
      </div>
    </div>
  )
  const strip = <div className={c.strip}>{ROUND_TYPES.map((t, i) => {
    const r = reviews[i]
    return <span key={i} data-q={r ? band(r.score, r.max) : undefined} data-now={(!over && i === ri) || undefined}>{r ? r.score : short(t)}</span>
  })}</div>
  const nextBtn = <button type="button" className={k.btn + ' ' + k.btnBlock} onClick={next}>{ri + 1 >= ROUND_TYPES.length ? 'See full time' : 'Next round'}</button>

  // ── Full time ──────────────────────────────────────────────────────────
  if (over) {
    const slot = !submitted ? leaderboard.filter(r => r.score > total).length : -1
    return (
      <Page>
        {hud}
        {username && submitted
          ? <div className={c.card}><span className={c.note}>Saved to the leaderboard as <b>{username}</b></span></div>
          : <form className={c.card + ' ' + c.saveCard} onSubmit={e => { e.preventDefault(); const n = draft.trim(); if (n) save(n, total) }}>
              <input className={c.saveInput} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Name to save your score" maxLength={20} aria-label="Your name" />
              <button className={k.btn + ' ' + c.saveBtn} disabled={!draft.trim() || submitted}>Save</button>
            </form>}
        {strip}
        <div className={k.group} style={{ marginTop: 10 }}>
          <Row icon="list" label="Review the rounds" chevron open={review} onClick={() => setReview(v => !v)} ariaExpanded={review} />
          {review && reviews.map((r, i) => (
            <div key={i} className={c.rev}>
              <span className={c.revL}>{getRoundLabel(i)}</span>
              <span className={c.revW}>{r.line}<em>{r.sub}</em></span>
              <b data-q={band(r.score, r.max)}>{r.score}</b>
            </div>
          ))}
        </div>
        <h2 className={k.sec}>Leaderboard</h2>
        <div className={k.group + ' ' + k.lbCompact}>{lbRows(5, slot)}</div>
      </Page>
    )
  }

  // ── Results ────────────────────────────────────────────────────────────
  if (phase === 'result') {
    const last = reviews[reviews.length - 1]
    return (
      <Page>
        {hud}
        {strip}
        {type === 'letters' && letterResult && <>
          <Tiles letters={letters} word={letterResult.valid ? letterResult.word : ''} />
          <div className={c.res} data-q={band(last.score, last.max)}>
            <span className={k.eyebrow}>{letterResult.word ? (letterResult.valid ? 'Real PL surname' : 'Not a PL surname') : 'No answer'}</span>
            <span className={c.resWord}>{letterResult.word || '—'}</span>
            <span className={c.resPts}>+{letterResult.score}</span>
          </div>
          {letterResult.best && <div className={c.best}><span>Best possible: <b>{letterResult.best}</b> · {letterResult.bestFullName}</span><span>{letterResult.bestScore}</span></div>}
        </>}
        {type === 'numbers' && numberResult && <>
          <div className={c.res} data-q={band(last.score, 10)}>
            <span className={k.eyebrow}>{numberResult.correct ? 'Got him' : 'It was'}</span>
            <span className={c.resWord}>{numberResult.player.name}</span>
            <span className={c.resPts}>+{numberResult.score}</span>
          </div>
          <div className={c.best}><span>{nat(numberResult.player.nationality)} · {numberResult.player.seasonRange} · {numberResult.player.clubList}</span></div>
        </>}
        {type === 'conundrum' && conResult && <>
          <Tiles letters={conResult.answer.split('')} word="" big />
          <div className={c.res} data-q={band(last.score, 10)}>
            <span className={k.eyebrow}>{conResult.correct ? 'Cracked it' : 'It was'}</span>
            <span className={c.resWord}>{con?.name}</span>
            <span className={c.resPts}>+{last.score}</span>
          </div>
        </>}
        <div style={{ marginTop: 12 }}>{nextBtn}</div>
      </Page>
    )
  }

  // ── Play ───────────────────────────────────────────────────────────────
  const tap = (src: string[]) => (i: number) => { setInput(v => (v + src[i]).slice(0, 16)); inputRef.current?.focus({ preventScroll: true }) }
  const wordField = (placeholder: string, max: number) => (
    <form className={c.wordRow} onSubmit={e => { e.preventDefault(); submitWord() }}>
      <input ref={inputRef} className={c.word} value={input} placeholder={placeholder} aria-label={placeholder} autoComplete="off" spellCheck={false} maxLength={max}
        onChange={e => setInput(e.target.value.replace(/[^a-zA-Z]/g, ''))} />
      {input && <button type="button" className={c.clear} aria-label="Clear" onClick={() => { setInput(''); inputRef.current?.focus() }}><Icon name="cross" size={14} /></button>}
      <button className={k.btn + ' ' + c.go}>{input ? `Go · ${normalize(input).length}` : 'Go'}</button>
    </form>
  )
  if (type === 'letters') return (
    <Page>
      {hud}{strip}
      <Timer left={left} total={LETTERS_TIME} />
      <Tiles letters={letters} word={input} onTap={tap(letters)} />
      {wordField('Type or tap a surname', 16)}
      <p className={c.hint}>Longest Premier League surname you can make. Tiles can only be used once.</p>
    </Page>
  )
  if (type === 'conundrum') return (
    <Page>
      {hud}{strip}
      <Timer left={left} total={CONUNDRUM_TIME} />
      <Tiles letters={conJ.split('')} word={input} onTap={tap(conJ.split(''))} big />
      {wordField('Unscramble the surname', 20)}
      <p className={c.hint}>One PL player&apos;s surname, jumbled. 10 points.</p>
    </Page>
  )
  // Numbers
  const p = numberPlayer
  const results = q.trim().length >= 2 ? numberPlayers.filter(x => x.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : []
  const playingFor = clues === 0 ? 10 : clues === 1 ? 7 : clues === 2 ? 5 : 3
  const clueDefs: { label: string; val?: string }[] = p ? [{ label: 'Nationality', val: nat(p.nationality) }, { label: 'Seasons', val: p.seasonRange }, { label: 'Clubs', val: p.clubList }] : []
  return (
    <Page>
      {hud}{strip}
      {!p ? <div className={c.hint}>No players loaded. Refresh and try again.</div> : <>
        <div className={c.stats}>
          {[['Seasons', p.seasons], ['Apps', p.appearances], ['Goals', p.goals], ['Assists', p.assists], ['Clubs', p.clubs], ['Reds', p.reds]].map(([l, v]) => (
            <div key={l as string} className={c.stat}><b>{v}</b><span>{l}</span></div>
          ))}
        </div>
        <div className={c.clues}>
          {clueDefs.map((cl, i) => i < clues
            ? <div key={i} className={c.clue} data-open><span>{cl.label}</span><b>{cl.val}</b></div>
            : <button key={i} type="button" className={c.clue} disabled={i !== clues} onClick={() => setClues((clues + 1) as 1 | 2 | 3)}><span>{cl.label}</span><b>{i === clues ? `Reveal · ${[7, 5, 3][i]} pts` : 'Locked'}</b></button>)}
        </div>
        <div className={c.forRow}><span>Playing for</span><b>{playingFor}</b></div>
        <div className={c.searchWrap}>
          <input ref={inputRef} className={c.search} value={q} placeholder="Who is it?" aria-label="Who is it?" autoComplete="off" spellCheck={false}
            onChange={e => { setQ(e.target.value); setHi(-1) }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(h + 1, results.length - 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, -1)) }
              else if (e.key === 'Enter' && results.length) finishNumbers(results[Math.max(0, hi)])
            }} />
          {results.length > 0 && <div className={c.sugg} role="listbox">
            {results.map((x, i) => <button key={x.name + i} type="button" role="option" aria-selected={i === hi} className={c.suggRow} onMouseDown={e => { e.preventDefault(); finishNumbers(x) }}>{x.name}</button>)}
          </div>}
        </div>
        <button type="button" className={k.btn + ' ' + k.btnGhost + ' ' + c.giveUp} onClick={() => finishNumbers(null)}>Give up</button>
      </>}
    </Page>
  )
}
