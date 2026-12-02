'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { geoEqualEarth, geoPath } from 'd3-geo'
import NavBar from '@/components/NavBar'
import {
  type HCity, type Pair, type LatLng, type SearchIndex,
  greatCircleMidpoint, haversineKm, bearing, compass, closestCity,
  buildSearchIndex, searchCities, dailyPairs, randomPair, trapPair, endpointPool,
  BANDS, TRAP_PAIRS, MAX_GUESSES, emojiFor, cityKey, formatKm,
} from '@/lib/geo/halfway'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ComposableMap, Geographies, Geography } = require('react-simple-maps')

const GEO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json'
const SITE_URL = 'https://www.topbinsfooty.com/geo/halfway'
const W = 800, H = 520

const C = {
  bg: '#0a0f1e', card: '#111827', line: '#1e2d4a', text: '#ffffff', sub: '#8899bb', dim: '#4a5568',
  accent: '#dc2626', green: '#22c55e', yellow: '#eab308', red: '#ef4444', arc: '#60a5fa', guess: '#facc15',
}

type Mode = 'daily' | 'free'
type Saved = { pairs: string[][] } // per pair: city keys guessed, in order

function today() { return new Date().toISOString().slice(0, 10) }
function yesterday() { return new Date(Date.now() - 86400000).toISOString().slice(0, 10) }

function readJSON<T>(key: string): T | null {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) as T : null } catch { return null }
}
function writeJSON(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ }
}

function kmColor(km: number, exact: boolean) {
  if (exact || km < 300) return C.green
  if (km < 1000) return C.yellow
  return C.red
}

type PairState = {
  pair: Pair
  mid: LatLng
  answer: number          // index of the closest city
  guesses: number[]       // city indices
  done: boolean
  exact: boolean
  bestKm: number          // 0 on an exact hit
  best: number            // index of the best guess, -1 if none
}

function evalPair(pool: HCity[], pair: Pair, guesses: number[]): PairState {
  const mid = greatCircleMidpoint(pool[pair.a], pool[pair.b])
  const answer = closestCity(mid, pool).index
  const exact = guesses.includes(answer)
  let best = -1, bestKm = Infinity
  for (const g of guesses) {
    const d = g === answer ? 0 : haversineKm(pool[g], mid)
    if (d < bestKm) { bestKm = d; best = g }
  }
  return { pair, mid, answer, guesses, exact, best, bestKm, done: exact || guesses.length >= MAX_GUESSES }
}

// ── Map ───────────────────────────────────────────────────────────────
function PairMap({ pool, st }: { pool: HCity[]; st: PairState }) {
  const A = pool[st.pair.a], B = pool[st.pair.b]
  const { projection, path } = useMemo(() => {
    const feats: GeoJSON.Feature[] = [
      { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[A.lng, A.lat], [B.lng, B.lat]] } },
      // Near guesses widen the view; far ones would shrink the pair to a dot (their km and arrow still show below).
      ...st.guesses.filter(g => haversineKm(pool[g], st.mid) < 3000)
        .map(g => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: [pool[g].lng, pool[g].lat] } })),
    ]
    if (st.done) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [pool[st.answer].lng, pool[st.answer].lat] } })
    const proj = geoEqualEarth().rotate([-st.mid.lng, 0])
      .fitExtent([[70, 50], [W - 70, H - 50]], { type: 'FeatureCollection', features: feats })
    return { projection: proj, path: geoPath(proj) }
  }, [A, B, pool, st])

  const xy = (p: LatLng) => projection([p.lng, p.lat]) ?? [0, 0]
  const arc = path({ type: 'LineString', coordinates: [[A.lng, A.lat], [B.lng, B.lat]] }) ?? ''
  const pa = xy(A), pb = xy(B), pm = xy(st.mid)
  const label = (p: [number, number], text: string, color: string, key: string) => {
    const anchor = p[0] > W * 0.72 ? 'end' : p[0] < W * 0.28 ? 'start' : 'middle'
    const dy = p[1] < 70 ? 40 : -18
    return (
      <text key={key} x={p[0]} y={p[1] + dy} textAnchor={anchor} fontSize={26} fontWeight={800} fill={color}
        stroke={C.bg} strokeWidth={6} paintOrder="stroke" style={{ fontFamily: 'inherit' }}>{text}</text>
    )
  }
  const best = st.best >= 0 ? pool[st.best] : null

  return (
    <div data-testid="halfway-map" style={{ background: '#0b1222', borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.line}` }}>
      <ComposableMap projection={projection} width={W} height={H} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <path d={path({ type: 'Sphere' }) ?? ''} fill="#0b1222" />
        <Geographies geography={GEO_URL}>
          {({ geographies }: { geographies: { rsmKey: string }[] }) => geographies.map(geo => (
            <Geography key={geo.rsmKey} geography={geo} fill="#2a3858" stroke="#3d4d72" strokeWidth={0.6}
              style={{ default: { outline: 'none' }, hover: { outline: 'none' }, pressed: { outline: 'none' } }} />
          ))}
        </Geographies>
        <path d={arc} fill="none" stroke={C.arc} strokeWidth={4} strokeLinecap="round" />
        {st.done && best && (
          <line x1={xy(best)[0]} y1={xy(best)[1]} x2={pm[0]} y2={pm[1]} stroke={C.guess} strokeWidth={3} strokeDasharray="10 8" />
        )}
        {st.guesses.map((g, i) => {
          const p = xy(pool[g])
          return <circle key={i} cx={p[0]} cy={p[1]} r={9} fill={C.guess} stroke={C.bg} strokeWidth={3} />
        })}
        {[pa, pb].map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={11} fill={C.arc} stroke="#fff" strokeWidth={3} />)}
        {label(pa, A.name, '#fff', 'la')}
        {label(pb, B.name, '#fff', 'lb')}
        {st.done && (
          <g data-testid="halfway-midpoint">
            <circle cx={pm[0]} cy={pm[1]} r={13} fill={C.accent} stroke="#fff" strokeWidth={3} />
            {!st.exact && st.answer !== st.best && (() => {
              const pc = xy(pool[st.answer])
              return <circle cx={pc[0]} cy={pc[1]} r={8} fill={C.green} stroke={C.bg} strokeWidth={3} />
            })()}
            {label(pm, pool[st.answer].name, C.green, 'lm')}
          </g>
        )}
      </ComposableMap>
    </div>
  )
}

// ── Game ──────────────────────────────────────────────────────────────
export default function Halfway() {
  const [pool, setPool] = useState<HCity[] | null>(null)
  const [index, setIndex] = useState<SearchIndex | null>(null)
  const [mode, setMode] = useState<Mode>('daily')
  const [date, setDate] = useState('')
  const [daily, setDaily] = useState<Pair[]>([])
  const [saved, setSaved] = useState<Saved>({ pairs: [[], [], [], [], []] })
  const [viewPair, setViewPair] = useState(0)
  const [free, setFree] = useState<{ pairs: Pair[]; guesses: number[][] }>({ pairs: [], guesses: [] })
  const [input, setInput] = useState('')
  const [sugg, setSugg] = useState<number[]>([])
  const [hl, setHl] = useState(0)
  const [msg, setMsg] = useState('')
  const [shared, setShared] = useState('')
  const [streak, setStreak] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    import('@/lib/geo/halfway-cities.json').then(m => {
      if (!alive) return
      const p = (m.default ?? m) as unknown as HCity[]
      const d = today()
      const pairs = dailyPairs(p, d)
      setPool(p); setIndex(buildSearchIndex(p)); setDate(d); setDaily(pairs)
      const s = readJSON<Saved>(`halfway_daily_${d}`)
      const keyToIdx = new Map(p.map((c, i) => [cityKey(c), i]))
      const restored: Saved = { pairs: [0, 1, 2, 3, 4].map(i => (s?.pairs?.[i] ?? []).filter(k => keyToIdx.has(k))) }
      setSaved(restored)
      const states = pairs.map((pr, i) => evalPair(p, pr, restored.pairs[i].map(k => keyToIdx.get(k)!)))
      const first = states.findIndex(x => !x.done)
      setViewPair(first < 0 ? 5 : first)
      setStreak(readJSON<{ last: string; count: number }>('halfway_streak')?.count ?? 0)
    })
    return () => { alive = false }
  }, [])

  const keyToIdx = useMemo(() => pool ? new Map(pool.map((c, i) => [cityKey(c), i])) : new Map<string, number>(), [pool])

  const dailyStates = useMemo(() => {
    if (!pool) return []
    return daily.map((pr, i) => evalPair(pool, pr, saved.pairs[i].map(k => keyToIdx.get(k)!).filter(x => x !== undefined)))
  }, [pool, daily, saved, keyToIdx])

  const freeStates = useMemo(() => {
    if (!pool) return []
    return free.pairs.map((pr, i) => evalPair(pool, pr, free.guesses[i]))
  }, [pool, free])

  const dailyDone = dailyStates.length === 5 && dailyStates.every(s => s.done)
  const total = dailyStates.reduce((t, s) => t + (s.done ? s.bestKm : 0), 0)

  // Streak: counted once when the day's 5 pairs are finished.
  useEffect(() => {
    if (!dailyDone || !date) return
    const s = readJSON<{ last: string; count: number }>('halfway_streak')
    if (s?.last === date) { setStreak(s.count); return }
    const count = s?.last === yesterday() ? s.count + 1 : 1
    writeJSON('halfway_streak', { last: date, count })
    setStreak(count)
  }, [dailyDone, date])

  const st: PairState | null = mode === 'daily'
    ? (viewPair < 5 ? dailyStates[viewPair] ?? null : null)
    : freeStates[freeStates.length - 1] ?? null

  function newFreePair() {
    if (!pool) return
    const ends = endpointPool(pool)
    const n = free.pairs.length
    const pr = n % 5 === 4
      ? trapPair(pool, Math.floor(Math.random() * TRAP_PAIRS.length))
      : randomPair(pool, ends, BANDS[n % 5], Math.random, new Set())
    setFree(f => ({ pairs: [...f.pairs, pr], guesses: [...f.guesses, []] }))
  }

  function startFree() {
    setMode('free'); setInput(''); setSugg([]); setMsg('')
    if (free.pairs.length === 0 || freeStates[freeStates.length - 1]?.done) newFreePair()
  }

  function onType(v: string) {
    setInput(v); setMsg(''); setHl(0)
    setSugg(pool && index && v.trim().length >= 2 ? searchCities(v, pool, index) : [])
  }

  function submit(ci: number) {
    if (!pool || !st || st.done) return
    if (st.guesses.includes(ci)) { setMsg(`You already tried ${pool[ci].name}`); return }
    setInput(''); setSugg([]); setMsg('')
    if (mode === 'daily') {
      const next = { pairs: saved.pairs.map((g, i) => i === viewPair ? [...g, cityKey(pool[ci])] : g) }
      setSaved(next)
      writeJSON(`halfway_daily_${date}`, next)
    } else {
      setFree(f => ({ ...f, guesses: f.guesses.map((g, i) => i === f.guesses.length - 1 ? [...g, ci] : g) }))
    }
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHl(h => Math.min(h + 1, sugg.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHl(h => Math.max(h - 1, 0)) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (sugg.length) submit(sugg[hl] ?? sugg[0])
      else if (input.trim()) setMsg('No city with that name. Cities of 100,000+ people only.')
    }
  }

  function nextPair() {
    setInput(''); setSugg([]); setMsg('')
    if (mode === 'free') { newFreePair(); return }
    const nxt = dailyStates.findIndex(s => !s.done)
    setViewPair(nxt < 0 ? 5 : nxt)
  }

  function shareText() {
    const strip = dailyStates.map(s => emojiFor(s.bestKm, s.exact)).join('')
    return `Halfway ${date}\n${strip}\n${formatKm(total)} off in total\n${SITE_URL}`
  }

  async function share() {
    const text = shareText()
    const touch = typeof window !== 'undefined' && 'ontouchstart' in window
    if (touch && navigator.share) {
      try { await navigator.share({ text }); return } catch { /* cancelled */ }
    }
    try { await navigator.clipboard.writeText(text); setShared('Copied to clipboard') }
    catch { setShared('Could not copy') }
    setTimeout(() => setShared(''), 2500)
  }

  // ── Render ──────────────────────────────────────────────────────────
  const btn = (primary: boolean): React.CSSProperties => ({
    minHeight: 48, padding: '0 18px', borderRadius: 12, fontSize: 16, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit',
    background: primary ? C.accent : 'transparent', color: primary ? '#fff' : C.text,
    border: primary ? 'none' : `1px solid ${C.line}`, width: '100%',
  })

  const header = (
    <div style={{ padding: '14px 0 10px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: C.text, margin: 0, letterSpacing: '-0.5px' }}>Halfway</h1>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['daily', 'free'] as Mode[]).map(m => (
            <button key={m} data-testid={`halfway-mode-${m}`}
              onClick={() => m === 'free' ? startFree() : (setMode('daily'), nextPairDailyView())}
              style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                background: mode === m ? '#fff' : 'transparent', color: mode === m ? C.bg : C.sub, border: `1px solid ${mode === m ? '#fff' : C.line}` }}>
              {m === 'daily' ? 'Daily' : 'Free play'}
            </button>
          ))}
        </div>
      </div>
      <p style={{ fontSize: 14, color: C.sub, margin: '4px 0 0' }}>Name the city closest to the middle of the line.</p>
    </div>
  )

  function nextPairDailyView() {
    setInput(''); setSugg([]); setMsg('')
    const nxt = dailyStates.findIndex(s => !s.done)
    setViewPair(nxt < 0 ? 5 : nxt)
  }

  const footer = (
    <p style={{ fontSize: 11, color: C.dim, textAlign: 'center', margin: '24px 0 0' }}>
      City data: <a href="https://www.geonames.org" style={{ color: C.dim }}>GeoNames</a> (CC BY 4.0) · Cities of 100,000+ people
    </p>
  )

  if (!pool) {
    return (
      <div style={{ background: C.bg, minHeight: '100vh' }}>
        <NavBar />
        <div style={{ maxWidth: 560, margin: '0 auto', padding: '0 16px' }}>
          {header}
          <div style={{ color: C.sub, fontSize: 14, padding: '40px 0', textAlign: 'center' }}>Loading cities…</div>
        </div>
      </div>
    )
  }

  const pairNo = mode === 'daily' ? viewPair + 1 : free.pairs.length

  return (
    <div style={{ background: C.bg, minHeight: '100vh', paddingBottom: 40 }}>
      <style>{`
        .hw-input::placeholder { color: ${C.dim}; }
        .hw-input:focus { outline: none; border-color: ${C.arc} !important; }
      `}</style>
      <NavBar />
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '0 16px' }}>
        {header}

        {/* Daily end screen */}
        {mode === 'daily' && viewPair >= 5 && (
          <div data-testid="halfway-result" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }}>
            <div style={{ fontSize: 13, color: C.sub, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Today · {date}</div>
            <div data-testid="halfway-total" style={{ fontSize: 34, fontWeight: 900, color: C.text, margin: '6px 0 2px' }}>{formatKm(total)}</div>
            <div style={{ fontSize: 14, color: C.sub }}>off in total over 5 pairs · lower is better</div>
            <div data-testid="halfway-strip" style={{ fontSize: 28, letterSpacing: 4, margin: '12px 0 4px' }}>
              {dailyStates.map(s => emojiFor(s.bestKm, s.exact)).join('')}
            </div>
            {streak > 0 && <div style={{ fontSize: 14, color: C.sub, marginBottom: 12 }}>Streak: <b style={{ color: C.text }}>{streak} {streak === 1 ? 'day' : 'days'}</b></div>}
            <button data-testid="halfway-share" onClick={share} style={btn(true)}>{shared || 'Share result'}</button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: '16px 0' }}>
              {dailyStates.map((s, i) => (
                <div key={i} data-testid="halfway-row" style={{ display: 'grid', gridTemplateColumns: '22px 1fr auto', gap: 10, alignItems: 'center', background: C.bg, borderRadius: 10, padding: '10px 12px' }}>
                  <span style={{ fontSize: 13, color: C.dim, fontWeight: 700 }}>{i + 1}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {pool[s.pair.a].name} – {pool[s.pair.b].name}
                    </div>
                    <div style={{ fontSize: 13, color: C.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      Halfway: {pool[s.answer].name} · You: {s.best >= 0 ? pool[s.best].name : '–'}
                    </div>
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 800, color: kmColor(s.bestKm, s.exact) }}>{s.exact ? '🎯 0' : Math.round(s.bestKm).toLocaleString('en-GB')}</span>
                </div>
              ))}
            </div>
            <button data-testid="halfway-free" onClick={startFree} style={btn(false)}>Free play</button>
            <div style={{ fontSize: 13, color: C.dim, textAlign: 'center', marginTop: 10 }}>New pairs tomorrow</div>
          </div>
        )}

        {st && (
          <>
            {/* Pair header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '4px 0 8px' }}>
              <div data-testid="halfway-pair" style={{ fontSize: 13, color: C.sub, fontWeight: 700 }}>
                Pair {pairNo}{mode === 'daily' ? ' of 5' : ''}{st.pair.trap ? ' · the tricky one' : ''}
              </div>
              {mode === 'daily' && (
                <div style={{ display: 'flex', gap: 5 }}>
                  {dailyStates.map((s, i) => (
                    <span key={i} style={{ width: 10, height: 10, borderRadius: 5, background: s.done ? kmColor(s.bestKm, s.exact) : i === viewPair ? '#fff' : C.line }} />
                  ))}
                </div>
              )}
            </div>
            <div style={{ fontSize: 20, fontWeight: 900, color: C.text, marginBottom: 10 }}>
              {pool[st.pair.a].name} <span style={{ color: C.arc }}>→</span> {pool[st.pair.b].name}
            </div>

            <PairMap pool={pool} st={st} />

            {/* Input or reveal */}
            {!st.done ? (
              <div style={{ position: 'relative', marginTop: 12 }}>
                <input ref={inputRef} data-testid="halfway-input" className="hw-input" value={input}
                  onChange={e => onType(e.target.value)} onKeyDown={onKey}
                  placeholder={`Which city is halfway? (${MAX_GUESSES - st.guesses.length} ${MAX_GUESSES - st.guesses.length === 1 ? 'guess' : 'guesses'} left)`}
                  autoComplete="off" autoCorrect="off" spellCheck={false}
                  style={{ width: '100%', boxSizing: 'border-box', minHeight: 48, background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: '0 14px', fontSize: 16, color: C.text, fontFamily: 'inherit' }} />
                {sugg.length > 0 && (
                  <div data-testid="halfway-suggestions" style={{ position: 'absolute', left: 0, right: 0, top: 52, zIndex: 20, background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: 'hidden', boxShadow: '0 12px 30px rgba(0,0,0,.5)' }}>
                    {sugg.map((ci, i) => (
                      <button key={ci} data-testid="halfway-suggestion" onMouseDown={e => { e.preventDefault(); submit(ci) }}
                        style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 44, padding: '10px 14px', fontSize: 15, fontFamily: 'inherit', cursor: 'pointer', border: 'none',
                          borderTop: i ? `1px solid ${C.line}` : 'none', background: i === hl ? 'rgba(255,255,255,.07)' : 'transparent', color: C.text }}>
                        {pool[ci].name}<span style={{ color: C.sub }}>, {pool[ci].country}</span>
                      </button>
                    ))}
                  </div>
                )}
                {msg && <div data-testid="halfway-msg" style={{ fontSize: 13, color: C.yellow, marginTop: 6 }}>{msg}</div>}
                {st.guesses.length === 0 && !msg && (
                  <div style={{ fontSize: 13, color: C.dim, marginTop: 8 }}>
                    The blue line is the shortest route, the way planes fly. You get {MAX_GUESSES} guesses.
                  </div>
                )}
              </div>
            ) : (
              <div data-testid="halfway-reveal" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, marginTop: 12 }}>
                <div style={{ fontSize: 13, color: C.sub, fontWeight: 700 }}>{st.exact ? 'Spot on' : 'Halfway is nearest to'}</div>
                <div style={{ fontSize: 20, fontWeight: 900, color: C.green, margin: '2px 0' }}>
                  {pool[st.answer].name}, {pool[st.answer].country}
                </div>
                <div data-testid="halfway-score" style={{ fontSize: 15, color: C.text }}>
                  {st.exact
                    ? '🎯 0 km for this pair'
                    : <>Your best: {pool[st.best].name}, <b style={{ color: kmColor(st.bestKm, false) }}>{formatKm(st.bestKm)}</b> off</>}
                </div>
                {st.pair.trap && (
                  <div style={{ fontSize: 13, color: C.sub, marginTop: 6 }}>
                    On a flat map the line looks straight, but the shortest route bends towards the pole.
                  </div>
                )}
                <button data-testid="halfway-next" onClick={nextPair} style={{ ...btn(true), marginTop: 12 }}>
                  {mode === 'daily' ? (dailyStates.filter(s => !s.done).length === 0 ? 'See your result' : 'Next pair') : 'Next pair'}
                </button>
              </div>
            )}

            {/* Guesses */}
            {st.guesses.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12 }}>
                {st.guesses.map((g, i) => {
                  const hit = g === st.answer
                  const km = hit ? 0 : haversineKm(pool[g], st.mid)
                  const dir = compass(bearing(pool[g], st.mid))
                  return (
                    <div key={i} data-testid="halfway-guess" style={{ display: 'grid', gridTemplateColumns: '1fr auto 44px', gap: 10, alignItems: 'center', background: C.card, border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pool[g].name}</div>
                        <div style={{ fontSize: 12, color: C.sub }}>{pool[g].country}</div>
                      </div>
                      <span style={{ fontSize: 15, fontWeight: 800, color: kmColor(km, hit) }}>{hit ? '🎯 Exact' : formatKm(km)}</span>
                      <span title={hit ? '' : `Halfway is ${dir.dir}`} style={{ fontSize: 22, color: C.text, textAlign: 'center' }}>{hit ? '' : dir.arrow}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {footer}
      </div>
    </div>
  )
}
