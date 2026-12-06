'use client'
// 3D Football Golf. M1 (game-designer 014): one seeded random hole, the photoreal scene, the 2D game's
// question flow and scoring. M2 (game-designer 015, ui-reviewer 021): the 2D game's own HUD pieces
// (HudParts.tsx) on one glass surface over the canvas, the keyboard-open layout where the question is
// never covered, the baked course-art map in its slot (phone sheet, desktop always on), loading,
// lost-context and leave dialogs. Scoring is the 2D rules copied into lib/golf; the scene only shows it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import World, { type WorldApi, type HudLive, type WorldEvent } from './World'
import { createSound, soundPref } from './Sound'
import { buildCourse } from './course'
import { chooseTier, lowerTier, type TierName } from './QualityTier'
import { HUD_CSS } from './hudCss'
import { Scorecard, ShotResultPanel, BunkerPanel, LieResultPanel, CategoryLine, PlayerInputRow, PICK_CSS, RESULT_CSS } from './HudParts'
import GolfRulesDialog from '@/components/GolfRulesDialog'
import { generateHole } from '@/lib/golf/holeGen'
import { scoreShot, calcNewBallState, strokesAfter, finishStrokes, clubMax, getClub, scoreName, type ShotResult } from '@/lib/golf/shot'
import {
  nextCategory, pickBadLieCategory, playerValue, searchNames, normSearch, bunkerQuestion, parseMeta, newMemory,
  EMPTY_META, BAD_LIE_SEASONS, type Category, type GolfMeta, type PlayerData, type SeasonData, type BunkerQ,
} from '@/lib/golf/questions'

type Stage = 'aim' | 'flying' | 'result' | 'bunker' | 'lie' | 'done'
// ?kb=sim: an iOS keyboard stand-in for recordings, keys + QuickType + Safari form bar as 021 measured it (380 at 390x844, 304 at 375x667)
const simKbHeight = () => (typeof window !== 'undefined' && window.innerHeight >= 800 ? 380 : 304)

export default function Golf3D() {
  const params = useMemo(() => new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search), [])
  const [seed] = useState(() => { const s = Number(params.get('seed')); return Number.isFinite(s) && s > 0 ? Math.floor(s) : 1 + Math.floor(Math.random() * 1e6) })
  const hole = useMemo(() => generateHole(seed), [seed])
  const course = useMemo(() => buildCourse(hole, seed), [hole, seed])
  const debug = params.get('debug')          // any value: test hook; 1: also the fps/camera overlay
  const overlay = debug === '1'
  const simKb = params.get('kb') === 'sim'

  // data, as the 2D game loads it
  const [names, setNames] = useState<string[]>([])
  const [players, setPlayers] = useState<Record<string, PlayerData> | null>(null)
  const [meta, setMeta] = useState<GolfMeta | null>(null)
  const [dataError, setDataError] = useState(false)
  const [badLieKey] = useState(() => BAD_LIE_SEASONS[Math.floor(Math.random() * BAD_LIE_SEASONS.length)])
  const season = useRef<{ key: string; data: Record<string, SeasonData> }>({ key: badLieKey, data: {} })
  const mem = useRef(newMemory())
  const norm = useMemo(() => names.map(normSearch), [names])

  useEffect(() => {
    let live = true
    fetch('/api/football-golf?names=1').then(r => r.json()).then(d => { if (!live) return; setNames(d.playerNames || []) }).catch(() => {})
    fetch('/api/football-golf?data=1').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then(d => {
      if (!live) return; const p = d.players || {}; if (!Object.keys(p).length) throw new Error('no players'); setPlayers(p)
    }).catch(() => { if (live) setDataError(true) })
    fetch('/api/football-golf?meta=1&v=15').then(r => r.json()).then(m => { if (live) setMeta(parseMeta(m)) }).catch(() => { if (live) setMeta(EMPTY_META) })
    fetch(`/api/football-golf?season=${season.current.key}`).then(r => r.json()).then(d => { season.current.data = d.players || {} }).catch(() => {})
    return () => { live = false }
  }, [])

  // 3D
  const [noGL] = useState(() => { try { const c = document.createElement('canvas'); return !(c.getContext('webgl2') || c.getContext('webgl')) } catch { return true } })
  const [tier, setTier] = useState<TierName | null>(null)
  const [stepped, setStepped] = useState(false)
  const [worldReady, setWorldReady] = useState(false)
  const [status, setStatus] = useState({ text: 'Loading course…', pct: 0 })
  const [slowAt, setSlowAt] = useState(-2)
  const [ctxLost, setCtxLost] = useState(false)
  const [canvasKey, setCanvasKey] = useState(0)
  const api = useRef<WorldApi | null>(null)
  const hud = useRef<HudLive>({ flying: false, maxYds: 300, remaining: hole.distance, pastPin: false, typing: false, flyYds: 0 })
  const panelRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<HTMLCanvasElement | null>(null)
  const sheetMapRef = useRef<HTMLCanvasElement | null>(null)
  const mapRefs = useMemo(() => [mapRef, sheetMapRef], [])
  useEffect(() => { if (!noGL) chooseTier(params.get('q')).then(setTier) }, [params, noGL])
  const onDecline = useCallback(() => {
    setTier(t => { const n = t ? lowerTier(t) : null; if (!n || params.get('q')) return t; api.current?.setTier(n); setStepped(true); return n })
  }, [params])
  const onStatus = useCallback((text: string, pct: number) => setStatus({ text, pct }), [])

  // M3 (016): sound, off until the player turns it on; the choice is kept on this device
  const sound = useMemo(() => (typeof window === 'undefined' ? null : createSound()), [])
  const [soundOn, setSoundOn] = useState(false)
  const [wantSound] = useState(() => typeof window !== 'undefined' && soundPref())
  useEffect(() => () => sound?.dispose(), [sound])
  // a returning player who turned sound on: start it on their first tap (browsers need a gesture)
  useEffect(() => {
    if (!wantSound || !sound) return
    const go = (e: PointerEvent) => { if ((e.target as HTMLElement | null)?.closest?.('[data-testid=g3d-sound]')) return; if (!sound.on) { sound.set(true); setSoundOn(true) } }
    window.addEventListener('pointerdown', go, { once: true, capture: true })
    return () => window.removeEventListener('pointerdown', go, { capture: true })
  }, [wantSound, sound])
  const toggleSound = () => { if (!sound) return; const v = !sound.on; sound.set(v); setSoundOn(v); sound.tick() }
  const onEvent = useCallback((e: WorldEvent) => {
    if (!sound) return
    if (e.type === 'strike') sound.strike(e.yards, e.flight)
    else if (e.type === 'land') sound.land(e.surface, e.strength)
    else sound.cup()
  }, [sound])
  const [reducedMotion] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  // game state, in the 2D game's terms
  const [remaining, setRemaining] = useState(hole.distance)
  const [pastPin, setPastPin] = useState(false)
  const [strokes, setStrokes] = useState(0)
  const [question, setQuestion] = useState<Category | null>(null)
  const [inputs, setInputs] = useState(['', '', ''])
  const [picks, setPicks] = useState<(string | null)[]>([null, null, null])
  const [active, setActive] = useState(-1)
  const [stage, setStage] = useState<Stage>('aim')
  const [result, setResult] = useState<ShotResult | null>(null)
  const [bunkerQ, setBunkerQ] = useState<BunkerQ | null>(null)
  const [lie, setLie] = useState<'good' | 'bad' | null>(null)
  const [final, setFinal] = useState<number | null>(null)
  const [shotFrom, setShotFrom] = useState(hole.distance)
  const [flyYds, setFlyYds] = useState(0)
  // HUD state
  const [kb, setKb] = useState(0)
  const [wide, setWide] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [rules, setRules] = useState(false)
  const [leave, setLeave] = useState(false)
  const [frozen, setFrozen] = useState(false)
  const [tight, setTight] = useState(false)
  // where the ball is if the scene has to reload (lost WebGL context): set when the canvas mounts
  const [start, setStart] = useState({ remaining: hole.distance, pastPin: false, onTee: true })

  const ready = worldReady && !!meta && !!players && names.length > 0
  useEffect(() => { if (meta && !question) setQuestion(nextCategory(hole.distance, mem.current, meta)) }, [meta, question, hole.distance])

  const max = clubMax(remaining)
  const driver = getClub(remaining) === 'driver'
  const typing = active >= 0 && stage === 'aim'
  useEffect(() => { Object.assign(hud.current, { maxYds: max, remaining, pastPin, typing }) }, [max, remaining, pastPin, typing])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 960px)'); const on = () => setWide(mq.matches); on()
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on)
  }, [])
  // keyboard: panel bottom = visual viewport bottom - 8 (021 point 3); ?kb=sim draws a stand-in instead
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return
    const on = () => setKb(Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)))
    vv.addEventListener('resize', on); vv.addEventListener('scroll', on)
    return () => { vv.removeEventListener('resize', on); vv.removeEventListener('scroll', on) }
  }, [])
  const kbH = typing && !wide ? (simKb ? simKbHeight() : kb) : 0
  // too tall for the space above the keyboard (3-line category on a small phone): the list drops to 2 rows, the question never gives
  useLayoutEffect(() => {
    if (!typing || wide) return
    const el = panelRef.current; if (!el) return
    const vvTop = window.visualViewport?.offsetTop ?? 0
    const h = el.getBoundingClientRect().height
    const top = window.innerHeight - kbH - 8 - h
    // measured layout decides the class, so this is the layout-effect case React documents
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!tight && top < vvTop + 8) setTight(true)
  }, [typing, wide, kbH, active, picks, question, tight])
  // while typing, once the camera has settled, stop rendering every frame (021 point 3, 015 Updates)
  useEffect(() => {
    if (!typing) return
    let raf = 0; const tick = () => { const s = !!hud.current.settled; setFrozen(s); if (!s) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [typing])
  // flight yards counter
  useEffect(() => {
    if (stage !== 'flying') return
    let raf = 0; const tick = () => { setFlyYds(hud.current.flyYds); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [stage])
  // loading: after 15 s with no progress, offer the 2D game
  useEffect(() => { if (ready) return; const t = setTimeout(() => setSlowAt(status.pct), 15000); return () => clearTimeout(t) }, [status.pct, ready])
  const slow = slowAt === status.pct && !ready

  function onInput(i: number, v: string) {
    setInputs(p => { const n = [...p]; n[i] = v; return n })
    setPicks(p => { const n = [...p]; n[i] = null; return n })
  }
  function focusPick(i: number) { requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-testid="g3d-pick-${i}"]`)?.focus({ preventScroll: true })) }
  function choose(i: number, name: string) {
    const np = [...picks]; np[i] = name
    setPicks(np); setInputs(p => { const n = [...p]; n[i] = name; return n })
    const next = [i + 1, i + 2].map(k => k % 3).find(k => !np[k])
    if (next === undefined) closeKeyboard()
    else { setActive(next); focusPick(next) }
  }
  function clearPick(i: number) {
    setPicks(p => { const n = [...p]; n[i] = null; return n }); setInputs(p => { const n = [...p]; n[i] = ''; return n })
  }
  function closeKeyboard() { setActive(-1); setTight(false); (document.activeElement as HTMLElement | null)?.blur?.() }
  // iOS "Done" blurs the field: leave the typing layout unless focus moved to another pick field
  function onPickBlur() { setTimeout(() => { if (!(document.activeElement as HTMLElement | null)?.dataset?.testid?.startsWith('g3d-pick-')) setActive(-1) }, 0) }

  async function takeShot() {
    if (!question || !players || stage !== 'aim') return
    const named = picks.filter(Boolean) as string[]
    if (!named.length) return
    closeKeyboard()
    const breakdown = named.map(name => ({ name, value: playerValue(name, question, players, season.current.data) }))
    const r = scoreShot({ breakdown, remaining, pastPin, hole })
    setResult(r); setShotFrom(remaining)
    if (r.oobKind === 'club-max') { setStage('result'); return } // 2D: over the club max is a penalty, the ball stays
    setStage('flying'); setFlyYds(0)
    await api.current?.shoot({ yards: r.total, holed: r.isHoled, noRoll: r.oobKind === 'water' })
    setStage('result')
  }

  function advance(r: ShotResult, lieNow: 'good' | 'bad' | null) {
    if (r.isHoled || r.isGimme) {
      const f = finishStrokes(strokes, r); setFinal(f); setStage('done')
      if (f - hole.par <= -1) sound?.crowd(f - hole.par <= -2) // light crowd for birdie or better
      return
    }
    const ns = calcNewBallState(r, remaining, pastPin)
    const keepBadLie = lieNow === 'bad' || (r.isOOB && !!question?.seasonFilter)
    setStrokes(strokesAfter(strokes, r)); setRemaining(ns.remaining); setPastPin(ns.pastPin)
    setQuestion(keepBadLie ? pickBadLieCategory(season.current.key) : nextCategory(ns.remaining, mem.current, meta ?? EMPTY_META))
    setInputs(['', '', '']); setPicks([null, null, null]); setResult(null); setBunkerQ(null); setLie(null)
    api.current?.place(ns.remaining, ns.pastPin)
    setStage('aim')
  }
  function onContinue() {
    if (!result) return
    if (result.isInBunker) { setBunkerQ(bunkerQuestion(players ?? {})); setStage('bunker'); return }
    advance(result, null)
  }
  function answerBunker(i: number) { if (!bunkerQ) return; setLie(i === bunkerQ.a ? 'good' : 'bad'); setStage('lie') }
  function reloadCourse() {
    setStart({ remaining, pastPin, onTee: strokes === 0 && remaining === hole.distance })
    setCtxLost(false); setWorldReady(false); setStatus({ text: 'Loading course…', pct: 0 }); api.current = null; setCanvasKey(k => k + 1)
  }

  const diff = final != null ? final - hole.par : 0
  const vsPar = final == null ? 'E' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : String(diff)
  const named = picks.filter(Boolean).length
  const suggestions = active >= 0 && !picks[active] ? searchNames(names, norm, inputs[active]) : []
  const inBunker = !pastPin && hole.bunkers.some(b => hole.distance - remaining >= b.start && hole.distance - remaining <= b.end)

  // test hook (any ?debug=): the current question's yards for a name, so scripts can pick real players
  useEffect(() => {
    if (!debug || !question || !players) return
    const w = window as unknown as { __g3dQ?: unknown }
    w.__g3dQ = { label: question.label, hole, remaining, pastPin, max, names, value: (n: string) => playerValue(n, question, players, season.current.data) }
  }, [debug, question, players, names, remaining, pastPin, max, hole])

  // live debug overlay (?debug=1): fps, tier, calls, camera check
  const [dbgText, setDbgText] = useState('')
  useEffect(() => {
    if (!overlay) return
    const id = setInterval(() => {
      const d = window.__g3d; if (!d) return
      const c = d.check, fails = c ? Object.values(c.fail).reduce((a, b) => a + b, 0) : 0
      setDbgText(`${d.fps.at(-1) ?? '--'} fps · ${d.info?.tier ?? tier} · ${d.info?.calls ?? 0} calls · ${((d.info?.tris ?? 0) / 1e6).toFixed(2)}M tris · cam ${c ? (fails ? `FAIL ${fails}` : 'ok') : '--'} · map ${d.mapMs ?? '--'} ms`)
    }, 500)
    return () => clearInterval(id)
  }, [overlay, tier])

  const shotLine = `Shot ${strokes + 1} · ${remaining} yds`
  const hr = diff <= -1 ? 'var(--color-success)' : diff === 0 ? 'var(--color-ink)' : diff === 1 ? 'var(--color-warning)' : 'var(--color-error)'
  const noblur = tier === 'low' || stepped || !!params.get('noblur')
  const loadPct = !worldReady ? Math.max(0, status.pct) : ready ? 100 : 95
  const loadText = !worldReady ? status.text : 'Loading players…'
  const playAgain = () => { window.location.href = window.location.pathname + window.location.search.replace(/([?&])seed=\d+&?/, '$1').replace(/[?&]$/, '') }

  return (
    <div className={`g3d${typing ? ' typing' : ''}${tight && typing && !wide ? ' tight' : ''}${noblur ? ' noblur' : ''}`}>
      <style>{HUD_CSS + PICK_CSS + RESULT_CSS}</style>
      {tier && (
        <Canvas key={canvasKey} flat shadows="percentage" frameloop={typing && frozen && !ctxLost ? 'demand' : 'always'}
          dpr={Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio, tier === 'high' ? 2 : tier === 'med' ? 1.5 : 1)}
          gl={{ antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' }}
          camera={{ fov: 50, near: 0.05, far: 4000, position: [0, 2, 5] }} style={{ position: 'fixed', inset: 0 }}
          onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); setCtxLost(true) })}>
          <World course={course} tier={tier} api={api} hud={hud} panelRef={panelRef} mapRefs={mapRefs} start={start} onStatus={onStatus} onReady={() => setWorldReady(true)} onEvent={onEvent} reducedMotion={reducedMotion} />
          {ready && !params.get('q') && <PerformanceMonitor ms={300} iterations={10} bounds={() => [50, 1000]} onDecline={onDecline} />}
        </Canvas>
      )}

      <div className="hud">
        {typing && <div style={{ position: 'fixed', inset: 0 }} onPointerDown={closeKeyboard} aria-hidden="true" />}

        <div className="top glass" role="region" aria-label="Scorecard">
          <button type="button" className="leave" aria-label="Leave round" onClick={() => setLeave(true)}>&larr;</button>
          <Scorecard holes={[{ number: 1, par: hole.par }]} scores={[final]} currentIdx={0} showLogo={false} />
          <div className="overall">
            <div className="ov">
              <div className="lbl">Overall</div>
              <b data-testid="g3d-overall" style={{ color: final == null || diff === 0 ? 'var(--color-ink)' : diff < 0 ? 'var(--color-success)' : 'var(--color-error)' }}>{vsPar}</b>
            </div>
            <button type="button" className="rulesbtn soundbtn" data-testid="g3d-sound" aria-pressed={soundOn} aria-label={soundOn ? 'Sound on, turn off' : 'Sound off, turn on'} onClick={toggleSound}>
              <span aria-hidden="true">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                  {soundOn ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <path d="M17 9l5 6M22 9l-5 6" />}
                </svg>
              </span>
            </button>
            <button type="button" className="rulesbtn" aria-label="How to play" onClick={() => setRules(true)}><span aria-hidden="true">?</span></button>
          </div>
        </div>

        {stage !== 'done' && (
          <div className="info glass" role="region" aria-label="Shot">
            <div className="lbl">Hole 1 &middot; Par {hole.par}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
              <span className="shot" data-testid="g3d-shotline">{shotLine}</span>
              {inBunker && <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-warning)' }}>In bunker</span>}
            </div>
            {driver && <div className="max">Max {max} yds</div>}
          </div>
        )}

        {wide ? (
          <div className="mapslot glass" role="img" aria-label="Hole map" data-testid="g3d-map"><canvas ref={mapRef} /></div>
        ) : (
          <button type="button" className="mapslot glass" aria-label="Hole map, open" data-testid="g3d-map" onClick={() => setSheet(true)}><canvas ref={mapRef} /></button>
        )}

        {stage === 'aim' && question && (
          <div ref={panelRef} className="panel glass" role="region" aria-label="Question" data-testid="g3d-panel" style={kbH ? { bottom: kbH + 8 } : undefined}>
            <div className="qblock">
              <div className="hud-target" data-testid="g3d-target"><span>{shotLine}</span>{driver && <span className="m">Max {max} yds</span>}</div>
              <CategoryLine label={question.label} statLabel={question.statLabel} />
            </div>
            <div className="picks">
              <div className="lbl pickl">Pick up to 3 players</div>
              <div className={`chips${picks.some((p, i) => p && i !== active) ? ' has' : ''}`} data-testid="g3d-chips">
                {picks.map((p, i) => p && i !== active ? (
                  <div className="chip" key={i}>
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                    <span className="n">{p}</span>
                    <button type="button" aria-label={`Remove ${p}`} onPointerDown={e => e.preventDefault()} onClick={() => clearPick(i)}>&times;</button>
                  </div>
                ) : null)}
              </div>
              {[0, 1, 2].map(i => (
                <div key={i} style={{ display: 'contents' }}>
                  {i > 0 && <div className="sep" />}
                  <PlayerInputRow idx={i} value={inputs[i]} confirmed={!!picks[i]} suggestions={active === i ? suggestions : []} loading={names.length === 0}
                    active={i === 0 || !!picks[i - 1]} focused={active === i}
                    onFocus={() => setActive(i)} onBlur={onPickBlur} onChange={v => onInput(i, v)} onConfirm={n => choose(i, n)} onClear={() => clearPick(i)} onDone={closeKeyboard} />
                </div>
              ))}
            </div>
            <button type="button" className="take" data-testid="g3d-take" disabled={!named || !ready} onClick={takeShot}>Take Shot</button>
          </div>
        )}

        {stage === 'flying' && (
          <div className="fly glass" aria-live="polite">
            <div className="l">Shot</div>
            <b data-testid="g3d-fly">{flyYds}</b>
            <div className="p"><span>pin </span>{shotFrom} yds</div>
          </div>
        )}

        {stage === 'result' && result && (
          <div ref={panelRef} className="panel glass" role="region" aria-label="Shot result">
            {question && <div className="qblock"><CategoryLine label={question.label} statLabel={question.statLabel} /></div>}
            <ShotResultPanel result={result} remaining={shotFrom} onContinue={onContinue} />
          </div>
        )}
        {stage === 'bunker' && bunkerQ && (
          <div ref={panelRef} className="panel glass" role="region" aria-label="Bunker question"><BunkerPanel q={bunkerQ.q} opts={bunkerQ.opts} onAnswer={answerBunker} /></div>
        )}
        {stage === 'lie' && lie && result && (
          <div ref={panelRef} className="panel glass" role="region" aria-label="Lie"><LieResultPanel result={lie} onContinue={() => advance(result, lie)} /></div>
        )}

        {stage === 'done' && final != null && (
          <div className="popwrap">
            <div className="fg-hole-pop" style={{ ['--hr' as string]: hr }} data-testid="g3d-hole-result" role="status">
              <div className="fg-hole-eyebrow">Hole 1 &middot; Par {hole.par}</div>
              <div className="fg-hole-label" data-testid="g3d-hole-label">{scoreName(diff)}</div>
              <div className="fg-hole-diff">{final} {final === 1 ? 'shot' : 'shots'} &middot; {vsPar}</div>
              <button type="button" className="fg-hole-btn" autoFocus onClick={playAgain}>Play another hole</button>
            </div>
          </div>
        )}
      </div>

      {simKb && kbH > 0 && <div aria-hidden="true" data-testid="g3d-kb-sim" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, height: kbH, background: 'linear-gradient(#2b2d33,#1d1e22)', zIndex: 15, borderTop: '1px solid #3a3c42', display: 'grid', placeItems: 'center', color: '#8a8d94', font: '600 13px system-ui' }}>keyboard</div>}

      {sheet && !wide && ( /* the sheet is phone only; widening the window just hides it */
        <div className="scrim" onPointerDown={e => { if (e.target === e.currentTarget) setSheet(false) }} onKeyDown={e => { if (e.key === 'Escape') setSheet(false) }}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Hole map" data-testid="g3d-map-sheet">
            <div className="lbl">Hole 1 &middot; Par {hole.par} &middot; {remaining} yds to the pin</div>
            <div className="art"><canvas ref={sheetMapRef} /></div>
            <button type="button" className="btn2" autoFocus data-testid="g3d-map-close" onClick={() => setSheet(false)}>Back to the hole</button>
          </div>
        </div>
      )}

      {rules && <GolfRulesDialog onClose={() => setRules(false)} />}

      {leave && (
        <div className="scrim center" onPointerDown={e => { if (e.target === e.currentTarget) setLeave(false) }} onKeyDown={e => { if (e.key === 'Escape') setLeave(false) }}>
          <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="g3d-leave-t">
            <div className="lbl">Football Golf 3D</div>
            <h2 id="g3d-leave-t">Leave this round?</h2>
            <p>Your score on this hole won&rsquo;t be saved.</p>
            <button type="button" className="fg-res-btn" onClick={() => { window.location.href = '/football-golf' }}>Leave round</button>
            <button type="button" className="btn2" autoFocus onClick={() => setLeave(false)}>Keep playing</button>
          </div>
        </div>
      )}

      {ctxLost && (
        <div className="scrim center">
          <div className="dlg" role="alertdialog" aria-modal="true" aria-labelledby="g3d-ctx-t">
            <div className="lbl">Display paused</div>
            <h2 id="g3d-ctx-t">The 3D view stopped</h2>
            <p>Your round is saved. Reload the course to carry on from shot {strokes + 1}.</p>
            <button type="button" className="fg-res-btn" autoFocus onClick={reloadCourse}>Reload course</button>
          </div>
        </div>
      )}

      {(!ready || noGL) && (
        <div className="load" data-testid="g3d-loading" role="status">
          <div className="lbl">Football Golf 3D</div>
          <h1>Hole 1 &middot; Par {hole.par}</h1>
          {noGL ? (
            <>
              <div className="st" style={{ fontSize: 15, color: 'var(--color-ink-2)' }}>3D isn&rsquo;t supported on this device</div>
              <a href="/football-golf" className="fg-res-btn" style={{ width: 220, textDecoration: 'none', display: 'block' }}>Play Football Golf</a>
            </>
          ) : dataError ? (
            <>
              <div className="st">Couldn&rsquo;t load player stats.</div>
              <button type="button" className="fg-res-btn" style={{ width: 220 }} onClick={() => window.location.reload()}>Retry</button>
            </>
          ) : (
            <>
              <div className="bar"><i style={{ width: `${loadPct}%` }} /></div>
              <div className="st">{status.pct < 0 ? status.text : `${loadText} ${loadPct}%`}</div>
              {slow && <><div className="st">Taking longer than usual</div><a href="/football-golf">Play the 2D version</a></>}
            </>
          )}
        </div>
      )}
      {overlay && <div className="dbg">{dbgText}</div>}
    </div>
  )
}
