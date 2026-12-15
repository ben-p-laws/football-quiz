'use client'
// Grid: name a PL player for every row × column. Played twice per grid: once for rarity, once for popularity.
// Minimise design language: lobby with today's grid, HUD, tap-a-cell + pill search, answers after reveal.
import { Fragment, useEffect, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Page, Title, Group, Row, HowTo, Seg, Icon, Chevron, k } from './ui/kit'
import g from './Grid.module.css'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)

// ── Types ───────────────────────────────────────────────────────────────────
type Slot    = { label: string; tooltip: string }
type Puzzle  = { date: string; rows: Slot[]; cols: Slot[]; answerCounts: Record<string, number> }
type Guess   = { name: string; score: number; rank: number; valid: boolean }
type Answer  = { player_name: string; combined_appearances: number; display_rank: number; score: number; rank: number; popularity_score: number; popularity_rank: number }
type LBEntry = { player_name: string; score: number; correct: number; rarity_score?: number | null; popularity_score?: number | null }

// ── Constants ────────────────────────────────────────────────────────────────
const INVALID_SCORE = 25
const MAX_GUESSES   = 9
const STORAGE_KEY   = (date: string, mode: string) => `topbins_grid_${date}_${mode}`
const SEEN_KEY      = (date: string) => `topbins_grid_${date}_seen`
const NAME_KEY      = 'topbins_grid_username'

const TEAM_OPTIONS = [
  'Arsenal', 'Aston Villa', 'Birmingham City', 'Blackburn Rovers', 'Blackpool',
  'Bolton Wanderers', 'Bradford City', 'Brentford', 'Brighton & Hove Albion', 'Burnley',
  'Cardiff City', 'Charlton Athletic', 'Chelsea', 'Coventry City', 'Crystal Palace',
  'Derby County', 'Everton', 'Fulham', 'Huddersfield Town', 'Hull City',
  'Ipswich Town', 'Leeds United', 'Leicester City', 'Liverpool', 'Manchester City',
  'Manchester United', 'Middlesbrough', 'Newcastle United', 'Norwich City',
  'Nottingham Forest', 'Oldham Athletic', 'Portsmouth', 'Queens Park Rangers',
  'Reading', 'Sheffield United', 'Sheffield Wednesday', 'Southampton', 'Stoke City',
  'Sunderland', 'Swansea City', 'Swindon Town', 'Tottenham Hotspur', 'Watford',
  'West Bromwich Albion', 'West Ham United', 'Wigan Athletic', 'Wimbledon',
  'Wolverhampton Wanderers',
]

const STAT_OPTIONS = [
  { value: 'won_pl',           label: 'PL Winner' },
  { value: 'won_3plus_pl',     label: '3+ PL Wins' },
  { value: 'relegated',        label: 'Relegated' },
  { value: 'golden_boot',      label: 'Golden Boot' },
  { value: 'golden_glove',     label: 'Golden Glove' },
  { value: 'scored_100_goals', label: '100+ PL Goals' },
]


// Abbreviate long team names so they fit in the grid header
const SHORT_NAMES: Record<string, string> = {
  'Manchester United':        'Man Utd',
  'Manchester City':          'Man City',
  'Tottenham Hotspur':        'Spurs',
  'Newcastle United':         'Newcastle',
  'West Ham United':          'West Ham',
  'Wolverhampton Wanderers':  'Wolves',
  'Sheffield Wednesday':      'Sheff Wed',
  'Sheffield United':         'Sheff Utd',
  'Queens Park Rangers':      'QPR',
  'Nottingham Forest':        'Nott\'m Forest',
  'Blackburn Rovers':         'Blackburn',
  'Leicester City':           'Leicester',
  'Crystal Palace':           'C. Palace',
  'Middlesbrough':            'Middlesbrough',
  'Huddersfield Town':        'Huddersfield',
  'Stoke City':               'Stoke',
  'Swansea City':             'Swansea',
  'Cardiff City':             'Cardiff',
  'Brighton & Hove Albion':   'Brighton',
  'Brentford':                'Brentford',
  'Oldham Athletic':          'Oldham',
  'Ipswich Town':             'Ipswich',
  'Coventry City':            'Coventry',
  'Sunderland':               'Sunderland',
  'West Bromwich Albion':     'West Brom',
  'Bolton Wanderers':         'Bolton',
  'Charlton Athletic':        'Charlton',
  'Birmingham City':          'Birmingham',
  'Wigan Athletic':           'Wigan',
}

function shortName(team: string): string {
  return SHORT_NAMES[team] ?? team
}

function getTodayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function getLast14Days(): string[] {
  const dates: string[] = []
  const now = new Date()
  for (let i = 0; i < 14; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    dates.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  }
  return dates
}

function resolveSlot(type: string, ref: string | null): Slot {
  if (type === 'team') {
    return { label: shortName(ref!), tooltip: `Played for ${ref}` }
  }
  const slots: Record<string, Slot> = {
    won_pl:            { label: 'PL Winner',    tooltip: 'Won the Premier League at least once' },
    won_3plus_pl:      { label: '3+ PL Wins',   tooltip: 'Won the Premier League 3 or more times' },
    relegated:         { label: 'Relegated',    tooltip: 'Been relegated from the Premier League at least once' },
    golden_boot:       { label: 'Golden Boot',  tooltip: 'Won the PL Golden Boot (top scorer in a season)' },
    golden_glove:      { label: 'Golden Glove', tooltip: 'Won the PL Golden Glove (GK with most clean sheets in a season)' },
    scored_100_goals:  { label: '100+ PL Goals', tooltip: 'Scored 100 or more Premier League goals' },
  }
  return slots[type] ?? { label: type, tooltip: type }
}


type Mode = 'rarity' | 'popularity'
type ModeState = { guesses: Record<string, Guess>; score: number; done: boolean }
const EMPTY: ModeState = { guesses: {}, score: 0, done: false }
const SUBMITTED_KEY = (date: string) => `topbins_grid_${date}_submitted`
const KEYS = [0, 1, 2].flatMap(r => [0, 1, 2].map(c => `${r}_${c}`))
const band = (gs?: Guess) => !gs ? undefined : !gs.valid ? 'out' : gs.score <= 2 ? '1' : gs.score <= 6 ? '2' : gs.score <= 12 ? '3' : '4'
const word = (score: number, mode: Mode) => mode === 'rarity'
  ? (score <= 2 ? 'Ultra rare' : score <= 6 ? 'Rare' : score <= 12 ? 'Average' : 'Common')
  : (score <= 2 ? 'Top pick' : score <= 6 ? 'Popular' : score <= 12 ? 'Average' : 'Obscure')
const dayLabel = (d: string, today: string) => d === today ? 'Today' : new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const enc = (s: string) => s // stored as 'team:Arsenal' or a stat key
const slotOf = (v: string): Slot | null => !v ? null : v.startsWith('team:') ? resolveSlot('team', v.slice(5)) : resolveSlot(v, null)
const readMode = (date: string, m: Mode): ModeState => {
  try { const s = JSON.parse(localStorage.getItem(STORAGE_KEY(date, m)) ?? 'null'); return s ? { guesses: s.guesses || {}, score: s.score || 0, done: !!s.done } : EMPTY } catch { return EMPTY }
}

export default function PLGridGame() {
  const todayStr = getTodayStr()
  const [view, setView] = useState<'lobby' | 'play'>('lobby')
  const [gridMode, setGridMode] = useState<'daily' | 'custom'>('daily')
  const [activeDate, setActiveDate] = useState(todayStr)
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [cells, setCells] = useState<Record<string, Answer[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [mode, setMode] = useState<Mode>('rarity')
  const [st, setSt] = useState<Record<Mode, ModeState>>({ rarity: EMPTY, popularity: EMPTY })
  const [seen, setSeen] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<string[]>([])
  const [hi, setHi] = useState(-1)
  const [better, setBetter] = useState<string | null>(null)
  const [lb, setLb] = useState<{ rarity: LBEntry[]; popularity: LBEntry[]; combined: LBEntry[] }>({ rarity: [], popularity: [], combined: [] })
  const [lbTab, setLbTab] = useState<'combined' | 'rarity' | 'popularity'>('combined')
  const [userName, setUserName] = useState('')
  const [draft, setDraft] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [menu, setMenu] = useState(false)
  const [armGiveUp, setArmGiveUp] = useState(false)
  const [how, setHow] = useState(false)
  const [build, setBuild] = useState(false)
  const [custom, setCustom] = useState<string[]>(['', '', '', '', '', ''])
  const [customRows, setCustomRows] = useState<Slot[]>([])
  const [customCols, setCustomCols] = useState<Slot[]>([])
  const [building, setBuilding] = useState(false)
  const [todayPeek, setTodayPeek] = useState<{ p: Puzzle; r: ModeState; q: ModeState; seen: boolean } | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  async function loadLb(date: string) {
    const sel = 'player_name, score, correct, rarity_score, popularity_score'
    const q = () => supabase.from('pl_grid_leaderboard').select(sel).eq('puzzle_date', date)
    const [r, p, c] = await Promise.all([
      q().not('rarity_score', 'is', null).order('rarity_score', { ascending: true }).limit(20),
      q().not('popularity_score', 'is', null).order('popularity_score', { ascending: true }).limit(20),
      q().order('score', { ascending: true }).limit(20),
    ])
    const map = (rows: LBEntry[] | null, f: (e: LBEntry) => number) => (rows || []).map(e => ({ ...e, score: f(e) }))
    setLb({ rarity: map(r.data, e => e.rarity_score!), popularity: map(p.data, e => e.popularity_score!), combined: map(c.data, e => e.score) })
  }

  async function loadDaily(date: string, open: boolean) {
    setLoading(true); setError(false); setGridMode('daily'); setActiveDate(date)
    setActive(null); setBetter(null); setMenu(false); setArmGiveUp(false); setSearch(''); setResults([])
    try {
      const res = await fetch(`/api/grid?date=${date}`)
      if (!res.ok) throw new Error('fetch failed')
      const { date: d, rows, cols, cells: cl, answerCounts } = await res.json()
      if (!d) throw new Error('no puzzle')
      const p: Puzzle = { date: d, rows, cols, answerCounts: answerCounts || {} }
      const r = readMode(date, 'rarity'), q = readMode(date, 'popularity')
      const sn = !!localStorage.getItem(SEEN_KEY(date))
      setPuzzle(p); setCells(cl || {})
      setSt({ rarity: r, popularity: q }); setSeen(sn)
      setMode(r.done && !q.done ? 'popularity' : 'rarity')
      setSubmitted(!!localStorage.getItem(SUBMITTED_KEY(date)))
      if (date === todayStr) setTodayPeek({ p, r, q, seen: sn })
      if (open) setView('play')
    } catch { setError(true) }
    setLoading(false)
    loadLb(date)
  }

  useEffect(() => {
    Promise.resolve().then(() => {
      const n = localStorage.getItem(NAME_KEY) ?? ''
      setUserName(n); setDraft(n)
      loadDaily(todayStr, false)
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Player search (debounced, from all PL players)
  useEffect(() => {
    if (search.trim().length < 2) return
    const t = setTimeout(async () => {
      const { data } = await supabase.from('player_seasons').select('name_display').ilike('name_display', `%${search.trim()}%`).limit(50)
      setResults([...new Set((data || []).map((r: { name_display: string }) => r.name_display))].sort().slice(0, 6)); setHi(-1)
    }, 220)
    return () => clearTimeout(t)
  }, [search])
  useEffect(() => { if (active) searchRef.current?.focus({ preventScroll: true }) }, [active])

  const daily = gridMode === 'daily'
  const rows = daily ? (puzzle?.rows ?? []) : customRows
  const cols = daily ? (puzzle?.cols ?? []) : customCols
  const cur = st[mode]
  const other: Mode = mode === 'rarity' ? 'popularity' : 'rarity'
  const bothDone = st.rarity.done && st.popularity.done
  const combined = (st.rarity.done ? st.rarity.score : 0) + (st.popularity.done ? st.popularity.score : 0)
  const counts = (key: string) => daily ? (puzzle?.answerCounts[key] ?? cells[key]?.length ?? 0) : (cells[key]?.length ?? 0)
  const rankOf = (a: Answer, m: Mode) => m === 'rarity' ? a.rank : a.popularity_rank
  const scoreOf = (a: Answer, m: Mode) => m === 'rarity' ? a.score : a.popularity_score

  function commit(m: Mode, next: ModeState) {
    setSt(s => ({ ...s, [m]: next }))
    if (daily) localStorage.setItem(STORAGE_KEY(activeDate, m), JSON.stringify(next))
    if (daily && activeDate === todayStr) setTodayPeek(tp => tp && { ...tp, [m === 'rarity' ? 'r' : 'q']: next })
  }
  function guess(name: string) {
    if (!active || cur.guesses[active]) return
    const a = (cells[active] || []).find(x => x.player_name === name)
    const gs: Guess = a ? { name, score: scoreOf(a, mode), rank: rankOf(a, mode), valid: true } : { name, score: INVALID_SCORE, rank: 0, valid: false }
    const guesses = { ...cur.guesses, [active]: gs }
    commit(mode, { guesses, score: cur.score + gs.score, done: Object.keys(guesses).length >= MAX_GUESSES })
    setSearch(''); setResults([])
    const nextEmpty = KEYS.find(key => !guesses[key])
    setActive(nextEmpty && Object.keys(guesses).length < MAX_GUESSES ? nextEmpty : null)
  }
  function giveUp() {
    if (!armGiveUp) { setArmGiveUp(true); return }
    const guesses = { ...cur.guesses }; let add = 0
    for (const key of KEYS) if (!guesses[key]) { guesses[key] = { name: 'Given up', score: INVALID_SCORE, rank: 0, valid: false }; add += INVALID_SCORE }
    commit(mode, { guesses, score: cur.score + add, done: true })
    setActive(null); setMenu(false); setArmGiveUp(false)
  }
  async function save(name: string) {
    if (!puzzle || !daily || submitted) return
    setSubmitted(true)
    const correct = Math.max(...(['rarity', 'popularity'] as Mode[]).map(m => Object.values(st[m].guesses).filter(x => x.valid).length))
    const { error: e } = await supabase.from('pl_grid_leaderboard').insert({
      puzzle_date: puzzle.date, player_name: name, score: combined,
      rarity_score: st.rarity.done ? st.rarity.score : null, popularity_score: st.popularity.done ? st.popularity.score : null, correct,
    })
    if (e) { setSubmitted(false); return }
    localStorage.setItem(NAME_KEY, name); localStorage.setItem(SUBMITTED_KEY(activeDate), '1'); setUserName(name)
    loadLb(puzzle.date)
  }
  function reveal() {
    setSeen(true); setActive(null); setBetter(null); setMenu(false)
    if (daily) {
      localStorage.setItem(SEEN_KEY(activeDate), 'true')
      if (activeDate === todayStr) setTodayPeek(tp => tp && { ...tp, seen: true })
      const n = (localStorage.getItem(NAME_KEY) ?? '').trim()
      if (n && !submitted) save(n)
      loadLb(activeDate)
    }
    setActive(KEYS[0])
  }
  // When a mode finishes, hop to the other one
  const prevDone = useRef({ rarity: false, popularity: false })
  useEffect(() => {
    const was = prevDone.current; prevDone.current = { rarity: st.rarity.done, popularity: st.popularity.done }
    if (view !== 'play' || seen) return
    if (st[mode].done && !was[mode] && !st[other].done) Promise.resolve().then(() => setMode(other))
  }, [st, mode, other, view, seen])

  async function makeCustom() {
    if (custom.some(v => !v)) return
    setBuilding(true)
    try {
      const p = new URLSearchParams({ row0: enc(custom[0]), row1: enc(custom[1]), row2: enc(custom[2]), col0: enc(custom[3]), col1: enc(custom[4]), col2: enc(custom[5]) })
      const data = await (await fetch(`/api/grid-custom?${p}`)).json()
      setCells(data.cells || {}); setCustomRows(custom.slice(0, 3).map(v => slotOf(v)!)); setCustomCols(custom.slice(3).map(v => slotOf(v)!))
      setGridMode('custom'); setSt({ rarity: EMPTY, popularity: EMPTY }); setSeen(false); setMode('rarity'); setActive(null); setBetter(null); setSubmitted(false); setMenu(false)
      setView('play')
    } catch { /* offline */ }
    setBuilding(false)
  }
  function anotherGrid() {
    const others = getLast14Days().filter(d => d !== activeDate)
    loadDaily(others[Math.floor(Math.random() * others.length)], true)
  }
  const backToLobby = () => { setView('lobby'); setMenu(false); if (!daily || activeDate !== todayStr) loadDaily(todayStr, false) }

  // ── Board ──────────────────────────────────────────────────────────────
  const lbRows = lb[lbTab]
  const thisScore = lbTab === 'combined' ? combined : st[lbTab].done ? st[lbTab].score : null
  const slot = seen && daily && !submitted && thisScore !== null ? lbRows.filter(r => r.score < thisScore).length : -1
  const thisGame = (pos: number) => (
    <div className={k.row + ' ' + k.me}><span className={k.pos}>{pos > 20 ? '20+' : pos}</span><span className={k.rowT}>This game</span><span className={k.rowV} data-me>{thisScore}</span></div>
  )
  const board = (limit: number) => {
    const shown = lbRows.slice(0, limit)
    return <>
      {!lbRows.length && slot < 0 && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No scores for this grid yet.</span></div>}
      {shown.map((r, i) => {
        const me = !!userName && submitted && r.player_name === userName
        return <Fragment key={i}>
          {slot === i && thisGame(i + 1)}
          <div className={k.row + (me ? ' ' + k.me : '')}>
            <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
            <span className={k.rowT}>{r.player_name}</span>
            <span className={k.rowV} data-me={me || undefined}>{r.score}</span>
          </div>
        </Fragment>
      })}
      {slot >= shown.length && <>{lbRows.length > shown.length && <div className={k.gap}>…</div>}{thisGame(slot + 1)}</>}
    </>
  }

  // ── Lobby ──────────────────────────────────────────────────────────────
  if (view === 'lobby') {
    const tp = todayPeek
    const placed = (s?: ModeState) => s ? Object.keys(s.guesses).length : 0
    const started = !!tp && (placed(tp.r) > 0 || placed(tp.q) > 0)
    const finished = !!tp && (tp.seen || (tp.r.done && tp.q.done))
    const pastDays = getLast14Days().filter(d => d !== todayStr)
    return (
      <Page>
        <Title title="Grid" sub="Name a Premier League player for every row and column. Play it twice: rarest picks, then most popular." />
        <section className={k.hero} aria-label="Today's grid">
          {tp ? <div className={g.peek} aria-hidden="true">
            <span />
            {tp.p.cols.map((c, i) => <span key={i} className={g.peekHead}>{c.label}</span>)}
            {tp.p.rows.map((r, ri) => <Fragment key={ri}>
              <span className={g.peekHead}>{r.label}</span>
              {[0, 1, 2].map(ci => { const gs = tp.r.guesses[`${ri}_${ci}`]; return <span key={ci} className={g.peekCell} data-q={band(gs)} /> })}
            </Fragment>)}
          </div> : <div className={g.peek} aria-hidden="true">{Array.from({ length: 16 }).map((_, i) => <span key={i} className={i < 4 || i % 4 === 0 ? g.peekHead : g.peekCell} />)}</div>}
          <div className={k.heroFoot}>
            <div className={k.heroText}>
              <span className={k.eyebrow}>Today&apos;s grid</span><br />
              {error && !tp ? 'Couldn’t load today’s grid' : !tp ? 'Loading…' : finished ? `Done · ${(tp.r.done ? tp.r.score : 0) + (tp.q.done ? tp.q.score : 0)} pts` : `Rarity ${placed(tp.r)}/9 · Popularity ${placed(tp.q)}/9`}
            </div>
            <button type="button" className={k.btn} disabled={!tp} onClick={() => loadDaily(todayStr, true)}>{finished ? 'See it' : started ? 'Continue' : 'Play'}</button>
          </div>
        </section>
        <Group label="More ways to play">
          <Row icon="bolt" label="Random past grid" chevron onClick={anotherGrid} />
          <label className={k.row}>
            <span className={k.ico}><Icon name="calendar" /></span><span className={k.rowT}>Past grids</span><span className={k.rowV}>Last 2 weeks</span><span className={k.chev}><Chevron /></span>
            <select className={k.overlaySelect} value="" aria-label="Past grids" onChange={e => e.target.value && loadDaily(e.target.value, true)}>
              <option value="">Pick a day</option>
              {pastDays.map(d => <option key={d} value={d}>{dayLabel(d, todayStr)}</option>)}
            </select>
          </label>
          <Row icon="grid" label="Build your own" chevron open={build} ariaExpanded={build} onClick={() => setBuild(v => !v)} />
          {build && <div className={g.builder}>
            {custom.map((v, i) => (
              <label key={i} className={g.pickRow}>
                <span className={g.pickLab}>{i < 3 ? `Row ${i + 1}` : `Column ${i - 2}`}</span>
                <span className={g.pickVal} data-empty={!v || undefined}>{slotOf(v)?.label ?? 'Choose'}</span>
                <span className={k.chev}><Chevron /></span>
                <select className={k.overlaySelect} value={v} aria-label={i < 3 ? `Row ${i + 1}` : `Column ${i - 2}`} onChange={e => setCustom(cs => cs.map((x, j) => j === i ? e.target.value : x))}>
                  <option value="">Choose</option>
                  <optgroup label="Achievements">{STAT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>
                  <optgroup label="Clubs">{TEAM_OPTIONS.map(t => <option key={t} value={`team:${t}`}>{t}</option>)}</optgroup>
                </select>
              </label>
            ))}
            <button type="button" className={k.btn + ' ' + k.btnBlock} disabled={custom.some(v => !v) || building} onClick={makeCustom}>{building ? 'Building…' : 'Make my grid'}</button>
          </div>}
          <HowTo open={how} onToggle={() => setHow(v => !v)}>
            <p>Tap a square and name a player who fits both its row and its column. Nine squares, one guess each.</p>
            <p><b>Rarity</b>: the fewer appearances your pick has, the lower (better) your score. <b>Popularity</b>: the opposite. A wrong guess costs 25.</p>
            <p>Finish both, then reveal every answer. Lowest combined score tops the daily board.</p>
          </HowTo>
        </Group>
        <h2 className={k.sec}>Today&apos;s leaderboard</h2>
        <div className={k.group + ' ' + k.lbCompact}>{board(5)}</div>
      </Page>
    )
  }

  // ── Play ───────────────────────────────────────────────────────────────
  if (loading || (daily && (error || !puzzle))) return (
    <Page back={{ label: 'Grid', onClick: backToLobby }}>
      <div className={g.loading}>{error ? 'Couldn’t load this grid.' : 'Loading grid…'}</div>
    </Page>
  )
  const filled = Object.keys(cur.guesses).length
  const [ar, ac] = active ? active.split('_').map(Number) : [0, 0]
  const activeAnswers = active ? [...(cells[active] || [])].sort((a, b) => mode === 'popularity' ? b.combined_appearances - a.combined_appearances : a.combined_appearances - b.combined_appearances) : []
  return (
    <Page back={{ label: 'Grid', onClick: backToLobby }}>
      <div className={k.hud}>
        <div className={k.hudMain}>
          <div className={k.hudStep}>{daily ? dayLabel(activeDate, todayStr) : 'Your grid'} · {seen ? 'answers' : mode === 'rarity' ? 'Rarity' : 'Popularity'}</div>
          <div className={k.hudLine}>
            <span className={k.hudScore}>{seen ? st.rarity.score + st.popularity.score : cur.score}<span className={g.pts}> pts</span></span>
            <span className={k.hudPb}>{seen ? `R ${st.rarity.score} · P ${st.popularity.score}` : cur.done ? 'done' : `${filled}/9 placed`}</span>
          </div>
        </div>
        {(seen || !daily) && <button type="button" className={k.restartBtn} data-hot={seen || undefined} onClick={seen ? anotherGrid : () => { setSt({ rarity: EMPTY, popularity: EMPTY }); setMode('rarity'); setActive(null) }} aria-label={seen ? 'Another grid' : 'Restart'}>
          <span className={k.restartIco}><Icon name="restart" size={17} /></span>{seen ? 'Another' : 'Restart'}
        </button>}
        <div className={k.menuWrap}>
          <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menu} onClick={() => { setMenu(v => !v); setArmGiveUp(false) }}><Icon name="dots" /></button>
          {menu && <div className={k.menu}>
            {!seen && !cur.done && <button type="button" className={k.row + ' ' + k.menuDanger} onClick={giveUp}><span className={k.ico}><Icon name="flag" /></span><span className={k.rowT}>{armGiveUp ? 'Tap again: empty squares cost 25' : `Give up ${mode}`}</span></button>}
            {!seen && (st.rarity.done || st.popularity.done) && <Row icon="list" label={bothDone ? 'See the answers' : 'Reveal answers (ends both modes)'} onClick={reveal} />}
            <Row icon="grid" label="Back to lobby" onClick={backToLobby} />
          </div>}
        </div>
      </div>

      {!seen && <div className={g.modes}>
        <Seg label="Mode" value={mode} onChange={m => { setMode(m); setActive(null); setBetter(null) }} options={[{ v: 'rarity', l: `Rarity${st.rarity.done ? ' ✓' : ''}` }, { v: 'popularity', l: `Popularity${st.popularity.done ? ' ✓' : ''}` }]} />
        <span className={g.modeHint}>{mode === 'rarity' ? 'Fewer apps score better' : 'More apps score better'}</span>
      </div>}

      <div className={g.grid} lang="en" data-seen={seen || undefined}>
        <span />
        {cols.map((c, i) => <span key={i} className={g.head} title={c.tooltip}>{c.label}</span>)}
        {rows.map((r, ri) => <Fragment key={ri}>
          <span className={g.head} title={r.tooltip}>{r.label}</span>
          {[0, 1, 2].map(ci => {
            const key = `${ri}_${ci}`, gs = cur.guesses[key], n = counts(key)
            return (
              <button key={key} type="button" className={g.cell} data-q={seen ? undefined : band(gs)} data-active={active === key || undefined}
                aria-label={`${r.label} and ${cols[ci]?.label}${gs ? `: ${gs.name}` : ''}`}
                onClick={() => {
                  if (seen) { setActive(key); return }
                  if (gs) { setBetter(b => b === key ? null : key); setActive(null); return }
                  if (cur.done) return
                  setBetter(null); setActive(a => a === key ? null : key); setSearch(''); setResults([])
                }}>
                {seen ? <>
                  <span className={g.cellName}>{n} answers</span>
                  {(['rarity', 'popularity'] as Mode[]).map(m => st[m].guesses[key] && <span key={m} className={g.cellMini} data-q={band(st[m].guesses[key])}>{m === 'rarity' ? 'R' : 'P'} {st[m].guesses[key].valid ? st[m].guesses[key].score : '✗'}</span>)}
                </> : gs ? <>
                  <span className={g.cellName}>{gs.name === 'Given up' ? '—' : gs.name}</span>
                  <span className={g.cellScore}>{gs.valid ? `+${gs.score}` : `✗ +${INVALID_SCORE}`}</span>
                  {gs.valid && n > 0 && <span className={g.cellRank}>#{gs.rank} of {n}</span>}
                </> : <>
                  <span className={g.plus}>{active === key ? '?' : '+'}</span>
                  {n > 0 && <span className={g.cellRank}>{n} answers</span>}
                </>}
              </button>
            )
          })}
        </Fragment>)}
      </div>

      {!seen && active && !cur.guesses[active] && <div className={g.searchCard}>
        <div className={g.searchLab}><b>{rows[ar]?.label}</b> × <b>{cols[ac]?.label}</b></div>
        <div className={g.searchWrap}>
          <input ref={searchRef} className={g.search} value={search} placeholder="Name a player" aria-label="Name a player" autoComplete="off" spellCheck={false}
            onChange={e => { setSearch(e.target.value); if (e.target.value.trim().length < 2) setResults([]) }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(h + 1, results.length - 1)) }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(h - 1, -1)) }
              else if (e.key === 'Enter' && results.length) guess(results[Math.max(0, hi)])
              else if (e.key === 'Escape') setActive(null)
            }} />
          {results.length > 0 && search.trim().length >= 2 && <div className={g.sugg} role="listbox">
            {results.map((n, i) => <button key={n} type="button" role="option" aria-selected={i === hi} className={g.suggRow} onMouseDown={e => { e.preventDefault(); guess(n) }}>{n}</button>)}
          </div>}
        </div>
      </div>}

      {!seen && better && cur.guesses[better] && (() => {
        const gs = cur.guesses[better]
        const list = gs.valid ? (cells[better] || []).filter(a => rankOf(a, mode) < gs.rank).sort((a, b) => rankOf(a, mode) - rankOf(b, mode)) : []
        const [br, bc] = better.split('_').map(Number)
        return <div className={g.panel}>
          <div className={g.panelHead}><span><b>{rows[br]?.label}</b> × <b>{cols[bc]?.label}</b></span><button type="button" className={g.x} aria-label="Close" onClick={() => setBetter(null)}><Icon name="cross" size={14} /></button></div>
          <div className={g.panelNote}>{gs.valid ? <>{gs.name}: <b>{word(gs.score, mode)}</b>, #{gs.rank} of {counts(better)}. {list.length ? `${list.length} ${mode === 'rarity' ? 'rarer' : 'more popular'} pick${list.length > 1 ? 's' : ''} existed.` : 'Nobody beats that.'}</> : <>{gs.name === 'Given up' ? 'Given up.' : `${gs.name} doesn’t fit both.`} Answers show when you reveal.</>}</div>
          {list.length > 0 && <div className={g.blurList} aria-label="Hidden until you reveal">{list.slice(0, 5).map((a, i) => <span key={i} className={g.blur}>{a.player_name.replace(/\S/g, '•')}<b>+{scoreOf(a, mode)}</b></span>)}</div>}
        </div>
      })()}

      {!seen && cur.done && !bothDone && <div className={g.nudge}>
        <span>{mode === 'rarity' ? 'Rarity' : 'Popularity'} done: {cur.score} pts.</span>
        <button type="button" className={k.btn} onClick={() => setMode(other)}>Play {other}</button>
      </div>}
      {!seen && bothDone && <div className={g.nudge}>
        <span>Both done: <b>{st.rarity.score + st.popularity.score}</b> pts.</span>
        <button type="button" className={k.btn} onClick={reveal}>See answers</button>
      </div>}

      {seen && active && <div className={g.panel}>
        <div className={g.panelHead}><span><b>{rows[ar]?.label}</b> × <b>{cols[ac]?.label}</b></span>
          <Seg label="Sort" value={mode} onChange={setMode} options={[{ v: 'rarity', l: 'Fewest' }, { v: 'popularity', l: 'Most' }]} /></div>
        <div className={g.answers}>
          {activeAnswers.map((a, i) => {
            const mine = (['rarity', 'popularity'] as Mode[]).filter(m => st[m].guesses[active]?.name === a.player_name)
            return <div key={a.player_name} className={g.ans} data-mine={mine.length > 0 || undefined}>
              <span className={g.ansPos}>{i + 1}</span>
              <span className={g.ansName}>{a.player_name}{mine.map(m => <em key={m}>{m === 'rarity' ? 'R' : 'P'}</em>)}</span>
              <span className={g.ansApps}>{a.combined_appearances} apps</span>
            </div>
          })}
          {!activeAnswers.length && <div className={g.panelNote}>No valid answers.</div>}
        </div>
      </div>}

      {seen && daily && <>
        {submitted && userName
          ? <div className={g.card}><span className={g.note}>Saved to the leaderboard as <b>{userName}</b></span></div>
          : <form className={g.card + ' ' + g.saveCard} onSubmit={e => { e.preventDefault(); const n = draft.trim(); if (n) save(n) }}>
              <input className={g.saveInput} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Name to save your score" maxLength={20} aria-label="Your name" />
              <button className={k.btn + ' ' + g.saveBtn} disabled={!draft.trim() || submitted}>Save</button>
            </form>}
        <div className={k.secRow}><h2 className={k.sec}>Leaderboard</h2>
          <Seg label="Board" value={lbTab} onChange={setLbTab} options={[{ v: 'combined', l: 'Both' }, { v: 'rarity', l: 'Rarity' }, { v: 'popularity', l: 'Pop.' }]} /></div>
        <div className={k.group + ' ' + k.lbCompact}>{board(5)}</div>
      </>}
      {seen && !daily && <div className={g.card}><span className={g.note}>Your own grids don’t go on the leaderboard.</span></div>}
    </Page>
  )
}
