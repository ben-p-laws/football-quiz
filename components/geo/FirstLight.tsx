'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { geoCircle, geoEqualEarth, geoPath } from 'd3-geo'
import NavBar from '@/components/NavBar'
import { type HCity, cityKey } from '@/lib/geo/halfway'
import { dayLengthMinutes, subsolarPoint, NIGHT_RADIUS } from '@/lib/geo/sun'
import {
  type FLSet, dailySets, randomSet, answerOrder, longitudeOrder, positionsDiffer, scoreOrder, strip,
  formatUtc, flag, puzzleNumber, SETS_PER_DAY, MAX_PER_SET,
} from '@/lib/geo/first-light'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ComposableMap, Geographies, Geography } = require('react-simple-maps')

const GEO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json'
const SITE_URL = 'https://www.topbinsfooty.com/geo/first-light'
const W = 800, H = 380
const ROW = 58 // card height 52 + gap 6
const REVEAL_MS = 4000
const LETTERS = ['A', 'B', 'C', 'D', 'E']

const C = {
  bg: '#0a0f1e', card: '#111827', line: '#1e2d4a', text: '#ffffff', sub: '#8899bb', dim: '#4a5568',
  accent: '#dc2626', green: '#22c55e', red: '#ef4444', sun: '#facc15', unlit: '#64748b',
}

type Mode = 'daily' | 'free'
type Saved = { orders: (string[] | null)[] } // per set: submitted order as city keys

function today() { return new Date().toISOString().slice(0, 10) }
function yesterday() { return new Date(Date.now() - 86400000).toISOString().slice(0, 10) }
function readJSON<T>(key: string): T | null {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) as T : null } catch { return null }
}
function writeJSON(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* private mode */ }
}
function reducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}
function span(set: FLSet): [number, number] {
  const r = set.cities.map(c => c.rise)
  return [Math.min(...r) - 30 * 60000, Math.max(...r) + 30 * 60000]
}
function hm(min: number) { return `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m` }

// ── Map ───────────────────────────────────────────────────────────────
function SunMap({ pool, set, t }: { pool: HCity[]; set: FLSet; t: number | null }) {
  const { projection, path } = useMemo(() => {
    // Centre on the circular mean longitude, then fit the five cities.
    const sx = set.cities.reduce((a, c) => a + Math.cos(pool[c.i].lng * Math.PI / 180), 0)
    const sy = set.cities.reduce((a, c) => a + Math.sin(pool[c.i].lng * Math.PI / 180), 0)
    const mid = Math.atan2(sy, sx) * 180 / Math.PI
    const pts = set.cities.map(c => [pool[c.i].lng, pool[c.i].lat])
    const proj = geoEqualEarth().rotate([-mid, 0])
      .fitExtent([[60, 40], [W - 60, H - 40]], { type: 'MultiPoint', coordinates: pts })
    // Never zoom in past a few countries' width.
    if (proj.scale() > 900) {
      const c = proj.invert!([W / 2, H / 2])!
      proj.scale(900)
      const p = proj(c)!
      const [tx, ty] = proj.translate()
      proj.translate([tx + W / 2 - p[0], ty + H / 2 - p[1]])
    }
    return { projection: proj, path: geoPath(proj) }
  }, [pool, set])

  const night = useMemo(() => {
    if (t === null) return ''
    const s = subsolarPoint(t)
    const anti: [number, number] = [s.lng + 180 > 180 ? s.lng - 180 : s.lng + 180, -s.lat]
    return path(geoCircle().center(anti).radius(NIGHT_RADIUS)()) ?? ''
  }, [t, path])

  return (
    <div data-testid="fl-map" style={{ background: '#0b1222', borderRadius: 14, overflow: 'hidden', border: `1px solid ${C.line}` }}>
      <ComposableMap projection={projection} width={W} height={H} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <path d={path({ type: 'Sphere' }) ?? ''} fill="#0b1222" />
        <Geographies geography={GEO_URL}>
          {({ geographies }: { geographies: { rsmKey: string }[] }) => geographies.map(geo => (
            <Geography key={geo.rsmKey} geography={geo} fill="#2a3858" stroke="#3d4d72" strokeWidth={0.6}
              style={{ default: { outline: 'none' }, hover: { outline: 'none' }, pressed: { outline: 'none' } }} />
          ))}
        </Geographies>
        {night && <path data-testid="fl-night" d={night} fill="rgba(2,6,23,0.7)" stroke="#fde68a" strokeWidth={2} strokeOpacity={0.7} />}
        {set.cities.map((c, k) => {
          const p = projection([pool[c.i].lng, pool[c.i].lat]) ?? [0, 0]
          const lit = t !== null && c.rise <= t
          return (
            <g key={c.i} data-testid="fl-dot" data-lit={lit ? '1' : '0'}>
              {lit && <circle cx={p[0]} cy={p[1]} r={22} fill={C.sun} opacity={0.25} />}
              <circle cx={p[0]} cy={p[1]} r={12} fill={lit ? C.sun : C.unlit} stroke="#fff" strokeWidth={3} />
              <text x={p[0]} y={p[1] - 20} textAnchor="middle" fontSize={26} fontWeight={900} fill="#fff"
                stroke={C.bg} strokeWidth={6} paintOrder="stroke" style={{ fontFamily: 'inherit' }}>{LETTERS[k]}</text>
            </g>
          )
        })}
      </ComposableMap>
    </div>
  )
}

// ── Game ──────────────────────────────────────────────────────────────
export default function FirstLight() {
  const [pool, setPool] = useState<HCity[] | null>(null)
  const [mode, setMode] = useState<Mode>('daily')
  const [date, setDate] = useState('')
  const [sets, setSets] = useState<FLSet[]>([])
  const [saved, setSaved] = useState<Saved>({ orders: [null, null, null] })
  const [view, setView] = useState(0) // daily set index; SETS_PER_DAY = result screen
  const [order, setOrder] = useState<number[]>([]) // working order, pool indices
  const [t, setT] = useState<number | null>(null) // reveal clock (UTC ms) or null before lock-in
  const [animating, setAnimating] = useState(false)
  const [drag, setDrag] = useState<{ from: number; y0: number; dy: number } | null>(null)
  const [free, setFree] = useState<{ date: string; set: FLSet | null; order: number[] | null }>({ date: '', set: null, order: null })
  const [shared, setShared] = useState('')
  const [streak, setStreak] = useState(0)
  const [countdown, setCountdown] = useState('')
  const raf = useRef(0)

  useEffect(() => {
    let alive = true
    import('@/lib/geo/halfway-cities.json').then(m => {
      if (!alive) return
      const p = (m.default ?? m) as unknown as HCity[]
      const d = today()
      const ss = dailySets(p, d)
      if (process.env.NODE_ENV !== 'production') {
        const h = ss[2]
        console.info(`[first-light] ${d} hard set differs from longitude order in ${positionsDiffer(answerOrder(h), longitudeOrder(p, h))} positions`)
      }
      const s = readJSON<Saved>(`first_light_daily_${d}`)
      const keys = new Map(p.map((c, i) => [cityKey(c), i]))
      const orders = [0, 1, 2].map(k => {
        const o = s?.orders?.[k]
        if (!o || o.length !== ss[k].cities.length) return null
        const idx = o.map(x => keys.get(x))
        return idx.every(x => x !== undefined && ss[k].cities.some(c => c.i === x)) ? o : null
      })
      const first = orders.findIndex(o => !o)
      const v = first < 0 ? SETS_PER_DAY : first
      setPool(p); setDate(d); setSets(ss); setSaved({ orders }); setView(v)
      if (v < SETS_PER_DAY) setOrder(ss[v].cities.map(c => c.i))
      setStreak(readJSON<{ last: string; count: number }>('first_light_streak')?.count ?? 0)
      setFree(f => ({ ...f, date: d }))
    })
    return () => { alive = false; cancelAnimationFrame(raf.current) }
  }, [])

  const keyToIdx = useMemo(() => pool ? new Map(pool.map((c, i) => [cityKey(c), i])) : new Map<string, number>(), [pool])
  const savedOrders = useMemo(() => saved.orders.map(o => o ? o.map(k => keyToIdx.get(k)!) : null), [saved, keyToIdx])
  const results = useMemo(() => sets.map((s, k) => savedOrders[k] ? scoreOrder(savedOrders[k]!, answerOrder(s)) : null), [sets, savedOrders])
  const dailyDone = sets.length === SETS_PER_DAY && results.every(Boolean)
  const total = results.reduce((a, r) => a + (r?.points ?? 0), 0)

  useEffect(() => {
    if (!dailyDone || !date) return
    const s = readJSON<{ last: string; count: number }>('first_light_streak')
    if (s?.last === date) { setStreak(s.count); return }
    const count = s?.last === yesterday() ? s.count + 1 : 1
    writeJSON('first_light_streak', { last: date, count })
    setStreak(count)
  }, [dailyDone, date])

  useEffect(() => {
    if (!dailyDone) return
    const tick = () => {
      const now = new Date()
      const ms = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()
      const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60
      setCountdown(`${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [dailyDone])

  // The set on screen, its submitted order (if locked) and the date its sunrises belong to.
  const cur: { set: FLSet; locked: number[] | null; date: string } | null = mode === 'daily'
    ? (view < SETS_PER_DAY && sets[view] ? { set: sets[view], locked: savedOrders[view], date } : null)
    : (free.set ? { set: free.set, locked: free.order, date: free.date } : null)

  // Locked sets that aren't animating show the final state.
  const shownT = cur?.locked ? (animating ? t : span(cur.set)[1]) : null
  const shownOrder = cur?.locked ?? order

  function runReveal(set: FLSet) {
    const [a, b] = span(set)
    cancelAnimationFrame(raf.current)
    if (reducedMotion()) { setT(b); setAnimating(false); return }
    setAnimating(true)
    const t0 = performance.now()
    const step = (now: number) => {
      const f = Math.min(1, (now - t0) / REVEAL_MS)
      setT(a + (b - a) * f)
      if (f < 1) raf.current = requestAnimationFrame(step)
      else setAnimating(false)
    }
    setT(a)
    raf.current = requestAnimationFrame(step)
  }

  function lockIn() {
    if (!pool || !cur || cur.locked) return
    if (mode === 'daily') {
      const next = { orders: saved.orders.map((o, k) => k === view ? order.map(i => cityKey(pool[i])) : o) }
      setSaved(next)
      writeJSON(`first_light_daily_${date}`, next)
    } else {
      setFree(f => ({ ...f, order: [...order] }))
    }
    runReveal(cur.set)
  }

  function nextSet() {
    cancelAnimationFrame(raf.current); setAnimating(false); setT(null)
    if (mode === 'free') { newFreeSet(free.date); return }
    const nxt = savedOrders.findIndex(o => !o)
    const v = nxt < 0 ? SETS_PER_DAY : nxt
    setView(v)
    if (v < SETS_PER_DAY) setOrder(sets[v].cities.map(c => c.i))
  }

  function newFreeSet(d: string) {
    if (!pool || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return
    cancelAnimationFrame(raf.current); setAnimating(false); setT(null)
    const s = randomSet(pool, d)
    setFree({ date: d, set: s, order: null })
    setOrder(s.cities.map(c => c.i))
  }

  function startFree() {
    setMode('free')
    if (!free.set || free.order) newFreeSet(free.date || date)
    else setOrder(o => o)
  }

  function showDaily() {
    cancelAnimationFrame(raf.current); setAnimating(false); setT(null)
    setMode('daily')
    const nxt = savedOrders.findIndex(o => !o)
    const v = nxt < 0 ? SETS_PER_DAY : nxt
    setView(v)
    if (v < SETS_PER_DAY) setOrder(sets[v].cities.map(c => c.i))
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= order.length || from === to) return
    setOrder(o => { const n = [...o]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n })
  }

  // Drag by the handle: pointer events, no library.
  function onDown(e: React.PointerEvent, k: number) {
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ from: k, y0: e.clientY, dy: 0 })
  }
  function onMove(e: React.PointerEvent) {
    if (drag) setDrag({ ...drag, dy: e.clientY - drag.y0 })
  }
  function onUp() {
    if (!drag) return
    const to = Math.max(0, Math.min(order.length - 1, Math.round(drag.from + drag.dy / ROW)))
    move(drag.from, to)
    setDrag(null)
  }
  const dragTarget = drag ? Math.max(0, Math.min(order.length - 1, Math.round(drag.from + drag.dy / ROW))) : -1

  function shareText() {
    const rows = results.map(r => strip(r!.right)).join('\n')
    return `First Light #${puzzleNumber(date)} ${total}/${SETS_PER_DAY * MAX_PER_SET}\n${rows}\n${SITE_URL}`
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
  const arrowBtn: React.CSSProperties = {
    width: 40, height: 44, borderRadius: 10, border: `1px solid ${C.line}`, background: 'transparent', color: C.text,
    fontSize: 18, cursor: 'pointer', fontFamily: 'inherit', padding: 0,
  }

  const header = (
    <div style={{ padding: '12px 0 8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: C.text, margin: 0, letterSpacing: '-0.5px' }}>First Light</h1>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['daily', 'free'] as Mode[]).map(m => (
            <button key={m} data-testid={`fl-mode-${m}`} onClick={() => m === 'free' ? startFree() : showDaily()}
              style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                background: mode === m ? '#fff' : 'transparent', color: mode === m ? C.bg : C.sub, border: `1px solid ${mode === m ? '#fff' : C.line}` }}>
              {m === 'daily' ? 'Daily' : 'Free play'}
            </button>
          ))}
        </div>
      </div>
      <p style={{ fontSize: 14, color: C.sub, margin: '4px 0 0' }}>Order the cities by sunrise, first at the top. Same moment worldwide (UTC).</p>
    </div>
  )

  const footer = (
    <p style={{ fontSize: 11, color: C.dim, textAlign: 'center', margin: '20px 0 0' }}>
      City data: <a href="https://www.geonames.org" style={{ color: C.dim }}>GeoNames</a> (CC BY 4.0) · Sunrise: NOAA solar equations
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

  const answer = cur ? answerOrder(cur.set) : []
  const res = cur?.locked ? scoreOrder(cur.locked, answer) : null
  const revealDone = !!cur?.locked && !animating
  const letterOf = (i: number) => LETTERS[cur!.set.cities.findIndex(c => c.i === i)]
  const riseOf = (i: number) => cur!.set.cities.find(c => c.i === i)!.rise

  return (
    <div style={{ background: C.bg, minHeight: '100vh', paddingBottom: 24 }}>
      <NavBar />
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '0 16px' }}>
        {header}

        {/* Daily result */}
        {mode === 'daily' && view >= SETS_PER_DAY && (
          <div data-testid="fl-result" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 18 }}>
            <div style={{ fontSize: 13, color: C.sub, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>First Light #{puzzleNumber(date)} · {date}</div>
            <div data-testid="fl-total" style={{ fontSize: 34, fontWeight: 900, color: C.text, margin: '6px 0 2px' }}>{total}/{SETS_PER_DAY * MAX_PER_SET}</div>
            <div style={{ fontSize: 14, color: C.sub }}>1 point per city in the right place, +1 for the first sunrise</div>
            <div data-testid="fl-strip" style={{ fontSize: 24, letterSpacing: 3, margin: '12px 0 4px', lineHeight: 1.35 }}>
              {results.map((r, k) => <div key={k}>{strip(r!.right)}</div>)}
            </div>
            {streak > 0 && <div style={{ fontSize: 14, color: C.sub, marginBottom: 12 }}>Streak: <b style={{ color: C.text }}>{streak} {streak === 1 ? 'day' : 'days'}</b></div>}
            <button data-testid="fl-share" onClick={share} style={btn(true)}>{shared || 'Share result'}</button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: '16px 0' }}>
              {sets.map((s, k) => (
                <div key={k} data-testid="fl-row" style={{ background: C.bg, borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: C.sub, fontWeight: 700 }}>
                    <span>Set {k + 1} · {s.level}</span><span style={{ color: C.text }}>{results[k]!.points}/{MAX_PER_SET}</span>
                  </div>
                  <div style={{ fontSize: 13, color: C.text, marginTop: 3 }}>{answerOrder(s).map(i => pool[i].name).join(' → ')}</div>
                </div>
              ))}
            </div>
            <button data-testid="fl-free" onClick={startFree} style={btn(false)}>Free play: try any date</button>
            <div data-testid="fl-countdown" style={{ fontSize: 13, color: C.dim, textAlign: 'center', marginTop: 10 }}>New cities in {countdown}</div>
          </div>
        )}

        {/* Free play date picker */}
        {mode === 'free' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '0 0 8px' }}>
            <input data-testid="fl-date" type="date" value={free.date}
              onChange={e => { const d = e.target.value; setFree(f => ({ ...f, date: d })); if (d) newFreeSet(d) }}
              style={{ flex: 1, minHeight: 44, background: C.card, color: C.text, border: `1px solid ${C.line}`, borderRadius: 10, padding: '0 12px', fontSize: 16, fontFamily: 'inherit', colorScheme: 'dark' }} />
            <button data-testid="fl-new" onClick={() => newFreeSet(free.date)} style={{ ...btn(false), width: 'auto', minHeight: 44 }}>New set</button>
          </div>
        )}

        {cur && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '2px 0 8px' }}>
              <div data-testid="fl-set" style={{ fontSize: 13, color: C.sub, fontWeight: 700 }}>
                {mode === 'daily' ? `Set ${view + 1} of ${SETS_PER_DAY} · ${cur.set.level}` : `Free play · ${cur.date}`}
              </div>
              {mode === 'daily' ? (
                <div style={{ display: 'flex', gap: 5 }}>
                  {sets.map((_, k) => (
                    <span key={k} style={{ width: 10, height: 10, borderRadius: 5, background: results[k] ? (results[k]!.points >= 4 ? C.green : C.sun) : k === view ? '#fff' : C.line }} />
                  ))}
                </div>
              ) : null}
            </div>

            <SunMap pool={pool} set={cur.set} t={shownT} />

            {/* Cards */}
            <div data-testid="fl-list" style={{ position: 'relative', height: ROW * shownOrder.length - 6, marginTop: 10, touchAction: drag ? 'none' : undefined }}>
              {shownOrder.map((i, k) => {
                const c = pool[i]
                const rise = riseOf(i)
                const lit = shownT !== null && rise <= shownT
                const ok = res?.right[k]
                let y = k * ROW
                if (drag && !cur.locked) {
                  if (k === drag.from) y += drag.dy
                  else if (drag.from < dragTarget && k > drag.from && k <= dragTarget) y -= ROW
                  else if (dragTarget < drag.from && k >= dragTarget && k < drag.from) y += ROW
                }
                const dl = lit ? dayLengthMinutes(c.lat, c.lng, cur.date) : null
                return (
                  <div key={i} data-testid="fl-card" data-city={c.name}
                    style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 52, transform: `translateY(${y}px)`,
                      transition: drag && k === drag.from ? 'none' : 'transform 150ms ease, border-color 200ms',
                      zIndex: drag && k === drag.from ? 5 : 1, boxSizing: 'border-box',
                      display: 'flex', alignItems: 'center', gap: 8, padding: '0 6px 0 8px', borderRadius: 12,
                      background: lit ? '#1a1d10' : C.card,
                      border: `1px solid ${lit && ok !== undefined ? (ok ? C.green : C.red) : drag && k === drag.from ? '#fff' : C.line}` }}>
                    <span style={{ width: 26, height: 26, flex: '0 0 26px', borderRadius: 13, background: lit ? C.sun : C.unlit, color: C.bg, fontSize: 13, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {letterOf(i)}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 800, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {flag(c.iso2)} {c.name}
                      </div>
                      <div data-testid={lit ? 'fl-time' : undefined} style={{ fontSize: 12, color: lit ? C.sun : C.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {lit ? `☀ ${formatUtc(rise, cur.date)}${dl ? ` · ${hm(dl)} of light` : ''}` : c.country}
                      </div>
                    </div>
                    {cur.locked ? (
                      lit ? (
                        <span data-testid="fl-mark" style={{ fontSize: 13, fontWeight: 800, color: ok ? C.green : C.red, whiteSpace: 'nowrap', paddingRight: 6 }}>
                          {ok ? '✓' : `✗ #${answer.indexOf(i) + 1}`}
                        </span>
                      ) : null
                    ) : (
                      <>
                        <button data-testid="fl-up" aria-label={`Move ${c.name} up`} disabled={k === 0} onClick={() => move(k, k - 1)}
                          style={{ ...arrowBtn, opacity: k === 0 ? 0.3 : 1 }}>↑</button>
                        <button data-testid="fl-down" aria-label={`Move ${c.name} down`} disabled={k === shownOrder.length - 1} onClick={() => move(k, k + 1)}
                          style={{ ...arrowBtn, opacity: k === shownOrder.length - 1 ? 0.3 : 1 }}>↓</button>
                        <span data-testid="fl-handle" aria-hidden="true" onPointerDown={e => onDown(e, k)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                          style={{ width: 36, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.sub, fontSize: 20, cursor: 'grab', touchAction: 'none', userSelect: 'none' }}>⠿</span>
                      </>
                    )}
                  </div>
                )
              })}
            </div>

            {!cur.locked ? (
              <div style={{ position: 'sticky', bottom: 0, padding: '10px 0 12px', background: `linear-gradient(transparent, ${C.bg} 30%)`, zIndex: 10 }}>
                <button data-testid="fl-lock" onClick={lockIn} style={btn(true)}>Lock in</button>
              </div>
            ) : revealDone && res ? (
              <div data-testid="fl-reveal" style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, marginTop: 10 }}>
                <div data-testid="fl-score" style={{ fontSize: 20, fontWeight: 900, color: C.text }}>
                  {res.points}/{MAX_PER_SET} <span style={{ fontSize: 22, letterSpacing: 2 }}>{strip(res.right)}</span>
                </div>
                <div style={{ fontSize: 13, color: C.sub, margin: '2px 0 10px' }}>
                  {res.right[0] ? `First sunrise right: ${pool[answer[0]].name} (+1). ` : `First sunrise was ${pool[answer[0]].name}. `}
                  {cur.set.level === 'Hard' ? 'Latitude matters: a city in its winter sees the sun later, even when it is further east.' : ''}
                </div>
                <button data-testid="fl-next" onClick={nextSet} style={btn(true)}>
                  {mode === 'free' ? 'New set' : savedOrders.every(Boolean) ? 'See your result' : 'Next set'}
                </button>
              </div>
            ) : (
              <div style={{ height: 48, marginTop: 10, color: C.sub, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>The sun is coming up…</div>
            )}
          </>
        )}

        {footer}
      </div>
    </div>
  )
}
