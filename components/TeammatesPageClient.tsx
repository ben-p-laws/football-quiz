'use client'
// Teammates — guess the mystery player from four of their teammates. Minimise design language:
// lobby with leaderboard, HUD with one-tap Restart, clue ladder, concise game over.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Page, Title, Group, Row, HowTo, Hero, Icon, k } from './ui/kit'
import s from './Teammates.module.css'

const GROUP_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
  'Arsenal':                 { bg: '#EF0107', fg: '#ffffff', label: 'Arsenal' },
  'Chelsea':                 { bg: '#034694', fg: '#ffffff', label: 'Chelsea' },
  'Liverpool':               { bg: '#C8102E', fg: '#ffffff', label: 'Liverpool' },
  'Manchester City':         { bg: '#6CABDD', fg: '#1c2c5b', label: 'Man City' },
  'Manchester United':       { bg: '#DA291C', fg: '#ffffff', label: 'Man Utd' },
  'Tottenham Hotspur':       { bg: '#132257', fg: '#ffffff', label: 'Spurs' },
  'Tottenham':               { bg: '#132257', fg: '#ffffff', label: 'Spurs' },
  'Newcastle United':        { bg: '#241F20', fg: '#ffffff', label: 'Newcastle' },
  'Newcastle':               { bg: '#241F20', fg: '#ffffff', label: 'Newcastle' },
  'Everton':                 { bg: '#003399', fg: '#ffffff', label: 'Everton' },
  'Aston Villa':             { bg: '#670E36', fg: '#95BFE5', label: 'Aston Villa' },
  'West Ham United':         { bg: '#7A263A', fg: '#F0A500', label: 'West Ham' },
  'West Ham':                { bg: '#7A263A', fg: '#F0A500', label: 'West Ham' },
  'Leicester City':          { bg: '#003090', fg: '#FDBE11', label: 'Leicester' },
  'Leicester':               { bg: '#003090', fg: '#FDBE11', label: 'Leicester' },
  'Leeds United':            { bg: '#FFCD00', fg: '#1D428A', label: 'Leeds' },
  'Leeds':                   { bg: '#FFCD00', fg: '#1D428A', label: 'Leeds' },
  'Wolverhampton Wanderers': { bg: '#FDB913', fg: '#231F20', label: 'Wolves' },
  'Wolves':                  { bg: '#FDB913', fg: '#231F20', label: 'Wolves' },
  'Southampton':             { bg: '#D71920', fg: '#ffffff', label: 'Southampton' },
  'Brighton & Hove Albion':  { bg: '#0057B8', fg: '#ffffff', label: 'Brighton' },
  'Brighton':                { bg: '#0057B8', fg: '#ffffff', label: 'Brighton' },
  'Brentford':               { bg: '#E30613', fg: '#ffffff', label: 'Brentford' },
  'Crystal Palace':          { bg: '#1B458F', fg: '#C4122E', label: 'C. Palace' },
  'Fulham':                  { bg: '#CC0000', fg: '#ffffff', label: 'Fulham' },
  'Bournemouth':             { bg: '#DA291C', fg: '#000000', label: 'Bournemouth' },
  'AFC Bournemouth':         { bg: '#DA291C', fg: '#000000', label: 'Bournemouth' },
  'Nottingham Forest':       { bg: '#DD0000', fg: '#ffffff', label: 'Forest' },
  'Nottm Forest':            { bg: '#DD0000', fg: '#ffffff', label: 'Forest' },
  'Burnley':                 { bg: '#6C1D45', fg: '#99D6EA', label: 'Burnley' },
  'Watford':                 { bg: '#FBEE23', fg: '#ED2127', label: 'Watford' },
  'Norwich City':            { bg: '#00A650', fg: '#FFF200', label: 'Norwich' },
  'Norwich':                 { bg: '#00A650', fg: '#FFF200', label: 'Norwich' },
  'Swansea City':            { bg: '#121212', fg: '#ffffff', label: 'Swansea' },
  'Swansea':                 { bg: '#121212', fg: '#ffffff', label: 'Swansea' },
  'Cardiff City':            { bg: '#0070B5', fg: '#ffffff', label: 'Cardiff' },
  'Cardiff':                 { bg: '#0070B5', fg: '#ffffff', label: 'Cardiff' },
  'Sunderland':              { bg: '#EB172B', fg: '#ffffff', label: 'Sunderland' },
  'Stoke City':              { bg: '#E03A3E', fg: '#1B1464', label: 'Stoke' },
  'Stoke':                   { bg: '#E03A3E', fg: '#1B1464', label: 'Stoke' },
  'Bolton Wanderers':        { bg: '#263C7E', fg: '#ffffff', label: 'Bolton' },
  'Bolton':                  { bg: '#263C7E', fg: '#ffffff', label: 'Bolton' },
  'Wigan Athletic':          { bg: '#1D59AF', fg: '#ffffff', label: 'Wigan' },
  'Wigan':                   { bg: '#1D59AF', fg: '#ffffff', label: 'Wigan' },
  'Blackburn Rovers':        { bg: '#009EE0', fg: '#ffffff', label: 'Blackburn' },
  'Blackburn':               { bg: '#009EE0', fg: '#ffffff', label: 'Blackburn' },
  'Queens Park Rangers':     { bg: '#1D5BA4', fg: '#ffffff', label: 'QPR' },
  'QPR':                     { bg: '#1D5BA4', fg: '#ffffff', label: 'QPR' },
  'Reading':                 { bg: '#004494', fg: '#ffffff', label: 'Reading' },
  'Hull City':               { bg: '#F5A12D', fg: '#231F20', label: 'Hull' },
  'Hull':                    { bg: '#F5A12D', fg: '#231F20', label: 'Hull' },
  'Middlesbrough':           { bg: '#D71920', fg: '#ffffff', label: 'Boro' },
  'Derby County':            { bg: '#e2e8f0', fg: '#231F20', label: 'Derby' },
  'Derby':                   { bg: '#e2e8f0', fg: '#231F20', label: 'Derby' },
  'Sheffield United':        { bg: '#EE2737', fg: '#ffffff', label: 'Sheff Utd' },
  'Sheffield Wednesday':     { bg: '#003366', fg: '#ffffff', label: 'Sheff Wed' },
  'Birmingham City':         { bg: '#0000DD', fg: '#ffffff', label: 'Birmingham' },
  'Birmingham':              { bg: '#0000DD', fg: '#ffffff', label: 'Birmingham' },
  'Charlton Athletic':       { bg: '#D4021D', fg: '#ffffff', label: 'Charlton' },
  'Charlton':                { bg: '#D4021D', fg: '#ffffff', label: 'Charlton' },
  'Coventry City':           { bg: '#45BAFF', fg: '#ffffff', label: 'Coventry' },
  'Coventry':                { bg: '#45BAFF', fg: '#ffffff', label: 'Coventry' },
  'Ipswich Town':            { bg: '#0044A9', fg: '#ffffff', label: 'Ipswich' },
  'Ipswich':                 { bg: '#0044A9', fg: '#ffffff', label: 'Ipswich' },
  'Portsmouth':              { bg: '#001489', fg: '#ffffff', label: 'Portsmouth' },
  'Blackpool':               { bg: '#F06520', fg: '#ffffff', label: 'Blackpool' },
  'Wimbledon':               { bg: '#0066CC', fg: '#FFFF00', label: 'Wimbledon' },
  'West Bromwich Albion':    { bg: '#122F67', fg: '#ffffff', label: 'West Brom' },
  'West Brom':               { bg: '#122F67', fg: '#ffffff', label: 'West Brom' },
  'Luton Town':              { bg: '#F47920', fg: '#ffffff', label: 'Luton' },
  'Luton':                   { bg: '#F47920', fg: '#ffffff', label: 'Luton' },
  'Oldham Athletic':         { bg: '#1B4398', fg: '#ffffff', label: 'Oldham' },
  'Oldham':                  { bg: '#1B4398', fg: '#ffffff', label: 'Oldham' },
  'Barnsley':                { bg: '#D71920', fg: '#ffffff', label: 'Barnsley' },
  'Huddersfield Town':       { bg: '#0E63AD', fg: '#ffffff', label: 'Huddersfield' },
  'Huddersfield':            { bg: '#0E63AD', fg: '#ffffff', label: 'Huddersfield' },
  'Bradford City':           { bg: '#800000', fg: '#FFDE00', label: 'Bradford' },
  'Bradford':                { bg: '#800000', fg: '#FFDE00', label: 'Bradford' },
}


const MAX_GUESSES = 5
const TOTAL_ROUNDS = 5
const MAX_SCORE = MAX_GUESSES * TOTAL_ROUNDS
const LS_USERNAME = 'topbins_teammates_username'
const LS_BEST = 'topbins_teammates_best'

const SHIRT_PATH = 'M 12,32 L 2,44 L 20,56 C 22,55 24,51 24,48 L 24,90 L 76,90 L 76,48 C 76,51 78,55 80,56 L 98,44 L 88,32 C 80,20 70,16 62,16 A 12,10 0 0 1 38,16 C 30,16 20,20 12,32 Z'
function Shirt({ club, size = 40 }: { club?: string; size?: number }) {
  const st = club ? GROUP_STYLE[club] : null
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }} aria-hidden="true">
      <path d={SHIRT_PATH} fill={st ? st.bg : 'rgba(255,255,255,.05)'} fillOpacity={st ? .6 : 1}
        stroke={st ? st.bg : 'rgba(255,255,255,.18)'} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  )
}
const clubLabel = (c: string) => GROUP_STYLE[c]?.label ?? c

type Clue = { name: string; sharedGroups: string[]; sharedYears: string[] }
type Puzzle = { targetEntity: string; targetGroups: string[]; targetPos: string; clues: Clue[] }
type LbEntry = { username: string; score: number }
type Result = { name: string; pts: number }

const getInitials = (name: string) => name.split(' ').map(w => w[0]).join('.') + '.'
function formatSpells(years: string[]): string[] {
  if (years.length === 0) return []

  const parsed: { start: number; end: number }[] = []
  for (const y of years) {
    // "2007-2008" or "2007/2008"
    const m4 = y.match(/^(\d{4})[-\/](\d{4})$/)
    if (m4) { parsed.push({ start: parseInt(m4[1]), end: parseInt(m4[2]) }); continue }
    // "2007/08"
    const m2 = y.match(/^(\d{4})\/(\d{2})$/)
    if (m2) { const s = parseInt(m2[1]); parsed.push({ start: s, end: s + 1 }); continue }
  }

  if (parsed.length === 0) return years

  parsed.sort((a, b) => a.start - b.start)

  const spells: string[] = []
  let { start, end } = parsed[0]

  for (let i = 1; i < parsed.length; i++) {
    if (parsed[i].start === end) {
      end = parsed[i].end   // consecutive — extend spell
    } else {
      spells.push(`${start}-${end}`)
      ;({ start, end } = parsed[i])
    }
  }
  spells.push(`${start}-${end}`)
  return spells
}


// The clue ladder: each wrong guess (or asking for a clue) unlocks the next rung and costs a point
const LADDER = ['Clubs they shared', 'When they were teammates', 'Position', 'Initials']

export default function TeammatesPageClient() {
  const [phase, setPhase] = useState<'lobby' | 'play' | 'over'>('lobby')
  const [puzzles, setPuzzles] = useState<Puzzle[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [round, setRound] = useState(1)
  const [results, setResults] = useState<Result[]>([])
  const [guess, setGuess] = useState('')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [active, setActive] = useState(-1)
  const [wrong, setWrong] = useState<string[]>([])
  const [hints, setHints] = useState(0)
  const [won, setWon] = useState(false)
  const [gaveUp, setGaveUp] = useState(false)
  const [shake, setShake] = useState(0)

  const [leaderboard, setLeaderboard] = useState<LbEntry[]>([])
  const [username, setUsername] = useState('')
  const [draft, setDraft] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [best, setBest] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const [how, setHow] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [review, setReview] = useState(false)
  const [menu, setMenu] = useState(false)
  const [spin, setSpin] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const loadId = useRef(0)

  const startRef = useRef<() => void>(() => {})
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.target instanceof HTMLInputElement) return; if (e.key === 'r' || e.key === 'R') startRef.current() }
    document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h)
  }, [])
  const puzzle = puzzles[round - 1] ?? null
  const level = wrong.length + hints
  const out = !won && level >= MAX_GUESSES
  const roundDone = won || gaveUp || out
  const roundScore = won ? MAX_GUESSES - level : 0
  const total = results.reduce((t, r) => t + r.pts, 0)

  const getLb = useCallback(async () => {
    try { const d = await (await fetch('/api/teammates?leaderboard=true')).json(); setLeaderboard(d.leaderboard ?? []) } catch { /* offline */ }
  }, [])
  useEffect(() => {
    setUsername(localStorage.getItem(LS_USERNAME) ?? '')
    setBest(Number(localStorage.getItem(LS_BEST)) || 0)
    getLb()
  }, [getLb])

  function resetRound() { setGuess(''); setSuggestions([]); setActive(-1); setWrong([]); setHints(0); setWon(false); setGaveUp(false) }

  async function start() {
    const id = ++loadId.current
    setPhase('play'); setLoading(true); setError(false); setPuzzles([]); setRound(1); setResults([])
    setSubmitted(false); setNewBest(false); setReview(false); setMenu(false); setSpin(x => x + 1); resetRound()
    try {
      const res = await fetch('/api/teammates')
      const data = await res.json()
      if (id !== loadId.current) return
      if (!res.ok || data.error || !data.puzzles?.length) throw new Error()
      setPuzzles(data.puzzles)
    } catch { if (id === loadId.current) setError(true) }
    finally { if (id === loadId.current) setLoading(false) }
  }

  startRef.current = () => { if (phase !== 'lobby') start() }

  async function save(name: string, score: number) {
    if (submitting) return
    setSubmitting(true)
    try {
      const d = await (await fetch('/api/teammates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: name, score }) })).json()
      if (d.leaderboard) setLeaderboard(d.leaderboard)
      localStorage.setItem(LS_USERNAME, name); setUsername(name); setSubmitted(true)
    } catch { /* offline */ }
    setSubmitting(false)
  }

  function next() {
    const res = [...results, { name: puzzle!.targetEntity, pts: roundScore }]
    setResults(res)
    if (round >= TOTAL_ROUNDS) {
      const sum = res.reduce((t, r) => t + r.pts, 0)
      const prev = Number(localStorage.getItem(LS_BEST)) || 0
      if (sum > prev) { localStorage.setItem(LS_BEST, String(sum)); setBest(sum); setNewBest(prev > 0) }
      setPhase('over'); getLb()
      const n = (localStorage.getItem(LS_USERNAME) ?? '').trim()
      if (n) save(n, sum)
    } else { setRound(r => r + 1); resetRound(); setTimeout(() => inputRef.current?.focus(), 50) }
  }

  function onGuessChange(val: string) {
    setGuess(val); setActive(-1)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (val.trim().length < 2) { setSuggestions([]); return }
    debounceRef.current = setTimeout(async () => {
      try { const d = await (await fetch(`/api/teammates?search=${encodeURIComponent(val.trim())}`)).json(); setSuggestions(d.suggestions ?? []) }
      catch { setSuggestions([]) }
    }, 200)
  }
  function submitGuess(name: string) {
    if (!puzzle || !name.trim() || roundDone) return
    if (name.trim().toLowerCase() === puzzle.targetEntity.toLowerCase()) setWon(true)
    else { setWrong(w => [...w, name.trim()]); setShake(x => x + 1) }
    setGuess(''); setSuggestions([]); setActive(-1)
  }

  // ── Lobby ──────────────────────────────────────────────────────────────
  const mine = username.trim().toLowerCase()
  const myPos = mine ? leaderboard.findIndex(r => r.username.trim().toLowerCase() === mine) + 1 : 0
  const lbRows = (limit: number, slot = -1) => {
    const shown = leaderboard.slice(0, limit)
    return <>
      {!leaderboard.length && slot < 0 && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No scores yet. Be the first.</span></div>}
      {shown.map((r, i) => {
        const me = !!mine && r.username.trim().toLowerCase() === mine
        return (
          <Fragment key={i}>
            {slot === i && thisGame(i + 1)}
            <div className={k.row + (me ? ' ' + k.me : '')}>
              <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
              <span className={k.rowT}>{r.username}</span>
              <span className={k.rowV} data-me={me || undefined}>{r.score}</span>
            </div>
          </Fragment>
        )
      })}
      {slot >= shown.length && <>{leaderboard.length > shown.length && <div className={k.gap}>…</div>}{thisGame(slot + 1)}</>}
    </>
  }
  const thisGame = (pos: number) => (
    <div className={k.row + ' ' + k.me}><span className={k.pos}>{pos > 20 ? '20+' : pos}</span><span className={k.rowT}>This game</span><span className={k.rowV} data-me>{total}</span></div>
  )

  if (phase === 'lobby') return (
    <Page>
      <Title title="Teammates" sub="Four players. One teammate they all share. Who is it?" />
      <Hero play={start} text={<>5 rounds, up to 5 points each.<br />Fewer clues, more points.</>}>
        <div className={s.heroGrid}>
          {[['Arsenal', 'Thierry Henry'], ['Chelsea', 'Frank Lampard'], ['Liverpool', 'Steven Gerrard'], ['Manchester United', 'Paul Scholes']].map(([c, n]) => (
            <div key={n} className={s.heroTile}><Shirt club={c} size={26} /><span>{n}</span></div>
          ))}
        </div>
      </Hero>
      <Group label="Options">
        <HowTo open={how} onToggle={() => setHow(v => !v)}>
          <p>You see four players who all played alongside one mystery player. Name the mystery player.</p>
          <p>Each wrong guess, or asking for a clue, unlocks the next clue: the clubs they shared, when, the position, then the initials. A right first guess scores 5; each clue costs a point.</p>
          <p>Five rounds, 25 points max. Restart any time with one tap (or R).</p>
        </HowTo>
        {best > 0 && <Row icon="trophy" label="Your best" value={`${best} / ${MAX_SCORE}`} />}
      </Group>
      {leaderboard.length > 0 && <>
        <h2 className={k.sec}>Leaderboard{myPos ? ` · you're #${myPos}` : ''}</h2>
        <div className={k.group + ' ' + k.lbCompact}>
          {lbRows(showAll ? leaderboard.length : 5)}
          {leaderboard.length > 5 && <Row label={showAll ? 'Show less' : `Top ${leaderboard.length}`} chevron open={showAll} onClick={() => setShowAll(v => !v)} />}
        </div>
      </>}
    </Page>
  )

  // ── HUD (play + over) ──────────────────────────────────────────────────
  const over = phase === 'over'
  const hud = (
    <div className={k.hud}>
      <div className={k.hudMain}>
        <div className={k.hudStep}>{over ? 'Full time' : `Round ${round} of ${TOTAL_ROUNDS}`}</div>
        <div className={k.hudLine}>
          <span className={k.hudScore}>{over ? total : total}<span className={s.of}> / {MAX_SCORE}</span></span>
          <span className={k.hudPb} data-pb={(over && newBest) || undefined}>{over && newBest ? 'new best!' : best ? `best ${best}` : ''}</span>
        </div>
      </div>
      <button type="button" className={k.restartBtn} data-hot={over || undefined} onClick={start} aria-label="Restart (R)">
        <span className={k.restartIco} key={spin} data-spin><Icon name="restart" size={17} /></span>{over ? 'Play again' : 'Restart'}
      </button>
      <div className={k.menuWrap}>
        <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => setMenu(v => !v)}><Icon name="dots" /></button>
        {menu && <div className={k.menu}>
          {!over && !roundDone && <Row icon="flag" label="Give up this round" onClick={() => { setGaveUp(true); setMenu(false) }} />}
          <Row icon="list" label="Back to lobby" onClick={() => { loadId.current++; setPhase('lobby'); setMenu(false); getLb() }} />
        </div>}
      </div>
    </div>
  )

  if (over) {
    const slot = submitted ? -1 : leaderboard.filter(r => r.score > total).length
    return (
      <Page>
        {hud}
        {username && submitted ? (
          <div className={s.card}><span className={s.note}>Saved to the leaderboard as <b>{username}</b></span></div>
        ) : (
          <form className={s.card + ' ' + s.saveCard} onSubmit={e => { e.preventDefault(); const n = draft.trim(); if (n) save(n, total) }}>
            <input className={s.saveInput} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Name to save your score" maxLength={30} aria-label="Your name" />
            <button className={k.btn + ' ' + s.saveBtn} disabled={!draft.trim() || submitting}>{submitting ? '…' : 'Save'}</button>
          </form>
        )}
        <div className={s.dots} aria-label="Points per round">
          {results.map((r, i) => <span key={i} data-pts={r.pts}>{r.pts}</span>)}
        </div>
        <div className={k.group} style={{ marginTop: 10 }}>
          <Row icon="list" label="Review the answers" chevron open={review} onClick={() => setReview(v => !v)} ariaExpanded={review} />
          {review && results.map((r, i) => (
            <div key={i} className={k.row}>
              <span className={k.ico}><Icon name={r.pts ? 'check' : 'cross'} size={18} /></span>
              <span className={k.rowT}>{r.name}</span>
              <span className={k.rowV + ' ' + (r.pts ? k.good : k.bad)}>+{r.pts}</span>
            </div>
          ))}
        </div>
        <h2 className={k.sec}>Leaderboard</h2>
        <div className={k.group + ' ' + k.lbCompact}>{lbRows(5, slot)}</div>
      </Page>
    )
  }

  if (loading || error || !puzzle) return (
    <Page>
      {hud}
      <div className={s.loading}>
        {error ? <><p>Couldn&apos;t load the puzzles.</p><button className={k.btn} onClick={start}>Try again</button></> : <div className={s.loadGrid}>{[0, 1, 2, 3].map(i => <div key={i} className={s.loadTile} style={{ animationDelay: `${i * .12}s` }}><Shirt /></div>)}</div>}
      </div>
    </Page>
  )

  // ── Play ───────────────────────────────────────────────────────────────
  const pips = Array.from({ length: MAX_GUESSES }, (_, i) => i < level ? 'used' : 'left')
  return (
    <Page>
      {hud}
      <div className={s.clues}>
        {puzzle.clues.map((c, i) => (
          <div key={i} className={s.clue}>
            <div className={s.shirts}>{level >= 1 ? c.sharedGroups.slice(0, 3).map(g => <Shirt key={g} club={g} size={30} />) : <Shirt size={30} />}</div>
            <div className={s.clueName}>{c.name}</div>
            {level >= 1 && <div className={s.clueMeta}>{c.sharedGroups.map(clubLabel).join(' · ')}</div>}
            {level >= 2 && c.sharedYears.length > 0 && <div className={s.clueMeta}>{formatSpells(c.sharedYears).join(', ')}</div>}
          </div>
        ))}
      </div>

      {(level >= 3 || roundDone) && (
        <div className={s.facts}>
          {level >= 3 && puzzle.targetPos && <span className={k.chip}>Position · {puzzle.targetPos}</span>}
          {level >= 4 && <span className={k.chip}>Initials · {getInitials(puzzle.targetEntity)}</span>}
        </div>
      )}

      {!roundDone ? (
        <>
          <div className={s.guessWrap} key={shake} data-shake={shake > 0 || undefined}>
            <input ref={inputRef} className={s.guess} value={guess} autoComplete="off" spellCheck={false}
              placeholder="Who's the mystery player?" aria-label="Your guess"
              onChange={e => onGuessChange(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, suggestions.length - 1)) }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, -1)) }
                else if (e.key === 'Enter') submitGuess(active >= 0 ? suggestions[active] : guess)
              }} />
            {suggestions.length > 0 && (
              <div className={s.sugg} role="listbox">
                {suggestions.slice(0, 6).map((n, i) => (
                  <button key={n} type="button" role="option" aria-selected={i === active} className={s.suggRow} onMouseDown={e => { e.preventDefault(); submitGuess(n) }}>{n}</button>
                ))}
              </div>
            )}
          </div>
          <div className={s.bar}>
            <div className={s.pips} aria-label={`${MAX_GUESSES - level} points left this round`}>
              {pips.map((p, i) => <span key={i} data-p={p} />)}
              <span className={s.pipText}>{MAX_GUESSES - level} pts left</span>
            </div>
            {level < LADDER.length
              ? <button type="button" className={s.hintBtn} onClick={() => setHints(h => h + 1)}><Icon name="hint" size={16} />Clue: {LADDER[level].toLowerCase()}</button>
              : <span className={s.pipText}>Last guess</span>}
          </div>
          {wrong.length > 0 && <div className={s.wrong}>{wrong.map((w, i) => <span key={i} className={s.wrongChip}><Icon name="cross" size={13} />{w}</span>)}</div>}
        </>
      ) : (
        <div className={s.result} data-won={won || undefined}>
          <div className={s.resultTop}>
            <span className={s.resultName}>{puzzle.targetEntity}</span>
            <span className={s.resultPts}>+{roundScore}</span>
          </div>
          <div className={s.resultMeta}>{won ? (level === 0 ? 'First guess, no clues. Top bins.' : `Got there with ${level} clue${level > 1 ? 's' : ''}.`) : gaveUp ? 'Gave up.' : 'Out of guesses.'} {puzzle.targetGroups.map(clubLabel).join(' · ')}</div>
          <button type="button" className={k.btn + ' ' + k.btnBlock} onClick={next}>{round < TOTAL_ROUNDS ? `Next round` : 'See full time'}</button>
        </div>
      )}
    </Page>
  )
}
