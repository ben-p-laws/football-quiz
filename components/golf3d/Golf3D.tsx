'use client'
// 3D Football Golf, M1 (agents/game-designer/proposals/014-3d-golf-m1-playable-hole.md):
// one seeded random hole, the photoreal scene, the 2D game's question flow and scoring, a score.
// Scoring is the 2D rules copied into lib/golf; the 3D scene only shows the result.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import World, { type WorldApi, type HudLive } from './World'
import { buildCourse } from './course'
import { chooseTier, lowerTier, type TierName } from './QualityTier'
import { HUD_CSS } from './hudCss'
import { generateHole } from '@/lib/golf/holeGen'
import { scoreShot, calcNewBallState, strokesAfter, finishStrokes, clubMax, scoreName, type ShotResult } from '@/lib/golf/shot'
import {
  nextCategory, pickBadLieCategory, playerValue, searchNames, normSearch, bunkerQuestion, parseMeta, newMemory,
  EMPTY_META, BAD_LIE_SEASONS, type Category, type GolfMeta, type PlayerData, type SeasonData, type BunkerQ,
} from '@/lib/golf/questions'

type Stage = 'aim' | 'flying' | 'result' | 'bunker' | 'lie' | 'done'

function splitMatch(name: string, value: string): [string, string, string] {
  const at = normSearch(name).indexOf(normSearch(value.trim()))
  if (at < 0 || !value.trim()) return [name, '', '']
  const n = value.trim().length
  return [name.slice(0, at), name.slice(at, at + n), name.slice(at + n)]
}

export default function Golf3D() {
  const params = useMemo(() => new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search), [])
  const [seed] = useState(() => { const s = Number(params.get('seed')); return Number.isFinite(s) && s > 0 ? Math.floor(s) : 1 + Math.floor(Math.random() * 1e6) })
  const hole = useMemo(() => generateHole(seed), [seed])
  const course = useMemo(() => buildCourse(hole, seed), [hole, seed])
  const debug = params.get('debug')          // any value: test hook; 1: also the fps/camera overlay
  const overlay = debug === '1'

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
  const [tier, setTier] = useState<TierName | null>(null)
  const [worldReady, setWorldReady] = useState(false)
  const [status, setStatus] = useState('Loading course…')
  const api = useRef<WorldApi | null>(null)
  const hud = useRef<HudLive>({ flying: false, maxYds: 300, remaining: hole.distance, pastPin: false, typing: false, flyYds: 0 })
  const panelRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => { chooseTier(params.get('q')).then(setTier) }, [params])
  const onDecline = useCallback(() => {
    setTier(t => { const n = t ? lowerTier(t) : null; if (!n || params.get('q')) return t; api.current?.setTier(n); return n })
  }, [params])

  // game state, in the 2D game's terms
  const [remaining, setRemaining] = useState(hole.distance)
  const [pastPin, setPastPin] = useState(false)
  const [strokes, setStrokes] = useState(0)
  const [question, setQuestion] = useState<Category | null>(null)
  const [inputs, setInputs] = useState(['', '', ''])
  const [picks, setPicks] = useState<(string | null)[]>([null, null, null])
  const [active, setActive] = useState(-1)
  const [hi, setHi] = useState(0)
  const [stage, setStage] = useState<Stage>('aim')
  const [result, setResult] = useState<ShotResult | null>(null)
  const [bunkerQ, setBunkerQ] = useState<BunkerQ | null>(null)
  const [lie, setLie] = useState<'good' | 'bad' | null>(null)
  const [final, setFinal] = useState<number | null>(null)
  const [mapBig, setMapBig] = useState(false)
  const [kb, setKb] = useState(0)
  const [flyYds, setFlyYds] = useState(0)

  const ready = worldReady && !!meta && !!players && names.length > 0
  useEffect(() => { if (meta && !question) setQuestion(nextCategory(hole.distance, mem.current, meta)) }, [meta, question, hole.distance])

  const max = clubMax(remaining)
  const typing = active >= 0
  useEffect(() => { Object.assign(hud.current, { maxYds: max, remaining, pastPin, typing }) }, [max, remaining, pastPin, typing])

  // keyboard: panel bottom = keyboard top + 8 (visualViewport)
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return
    const on = () => setKb(Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)))
    vv.addEventListener('resize', on); vv.addEventListener('scroll', on)
    return () => { vv.removeEventListener('resize', on); vv.removeEventListener('scroll', on) }
  }, [])
  // flight yards counter
  useEffect(() => {
    if (stage !== 'flying') return
    let raf = 0; const tick = () => { setFlyYds(hud.current.flyYds); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [stage])
  function onInput(i: number, v: string) {
    setInputs(p => { const n = [...p]; n[i] = v; return n })
    setPicks(p => { const n = [...p]; n[i] = null; return n })
    setHi(0)
  }
  function choose(i: number, name: string) {
    const np = [...picks]; np[i] = name
    setPicks(np); setInputs(p => { const n = [...p]; n[i] = name; return n }); setHi(0)
    const next = [i + 1, i + 2].map(k => k % 3).find(k => !np[k])
    if (next === undefined) { setActive(-1); (document.activeElement as HTMLElement | null)?.blur?.() }
    else { setActive(next); requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-testid="g3d-pick-${next}"]`)?.focus({ preventScroll: true })) }
  }
  function clearPick(i: number) {
    setPicks(p => { const n = [...p]; n[i] = null; return n }); setInputs(p => { const n = [...p]; n[i] = ''; return n })
  }
  function closeKeyboard() { setActive(-1); (document.activeElement as HTMLElement | null)?.blur?.() }

  async function takeShot() {
    if (!question || !players || stage !== 'aim') return
    const named = picks.filter(Boolean) as string[]
    if (!named.length) return
    closeKeyboard()
    const breakdown = named.map(name => ({ name, value: playerValue(name, question, players, season.current.data) }))
    const r = scoreShot({ breakdown, remaining, pastPin, hole })
    setResult(r)
    if (r.oobKind === 'club-max') { setStage('result'); return } // 2D: over the club max is a penalty, the ball stays
    setStage('flying'); setFlyYds(0)
    await api.current?.shoot({ yards: r.total, holed: r.isHoled, noRoll: r.oobKind === 'water' })
    setStage('result')
  }

  function advance(r: ShotResult, lieNow: 'good' | 'bad' | null) {
    if (r.isHoled || r.isGimme) { setFinal(finishStrokes(strokes, r)); setStage('done'); return }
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

  const diff = final != null ? final - hole.par : 0
  const vsPar = final == null ? 'E' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : String(diff)
  const left = remaining
  const named = picks.filter(Boolean).length
  const suggestions = active >= 0 ? searchNames(names, norm, inputs[active]) : []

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
      setDbgText(`${d.fps.at(-1) ?? '--'} fps · ${d.info?.tier ?? tier} · ${d.info?.calls ?? 0} calls · ${((d.info?.tris ?? 0) / 1e6).toFixed(2)}M tris · cam ${c ? (fails ? `FAIL ${fails}` : 'ok') : '--'}`)
    }, 500)
    return () => clearInterval(id)
  }, [overlay, tier])

  const shotLine = `Shot ${strokes + 1} · ${left} yds`
  const resTone = result ? (result.isOOB && result.oobKind !== 'water' ? 'error' : (result.oobKind === 'water' || result.isInBunker) ? 'warning' : (result.isHoled || result.isGimme) ? 'success' : 'normal') : 'normal'
  const overshoot = result ? result.total - remaining : 0
  const resHead = !result ? '' : result.oobKind === 'water' ? 'Water hazard' : result.isOOB ? 'Out of bounds' : result.isInBunker ? 'In the bunker'
    : result.isHoled ? 'In the hole' : result.isGimme ? 'Gimme' : overshoot > 0 ? `${result.total} yds, past the flag` : `${result.total} yds`
  const resSub = !result ? '' : result.isOOB ? result.penaltyReason : result.isInBunker ? 'Ball in the sand. Answer a question to play on.'
    : result.isHoled ? 'Holed out.' : result.isGimme ? `${Math.abs(overshoot)} yds away, tap-in conceded` : overshoot > 0 ? `${overshoot} yds past the flag, playing back from the other side` : `${remaining - result.total} yds remaining`
  const resBtn = !result ? '' : result.oobKind === 'water' ? 'Take Drop' : result.isOOB ? 'Retake Shot' : result.isInBunker ? 'Answer the bunker question' : (result.isHoled || result.isGimme) ? 'Finish Hole' : 'Next Shot'
  const hr = diff <= -1 ? 'var(--color-success)' : diff === 0 ? 'var(--color-ink)' : diff === 1 ? 'var(--color-warning)' : 'var(--color-error)'

  return (
    <div className={`g3d${typing ? ' typing' : ''}${params.get('noblur') ? ' noblur' : ''}`}>
      <style>{HUD_CSS}</style>
      {tier && (
        <Canvas flat shadows="percentage" dpr={Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio, tier === 'high' ? 2 : tier === 'med' ? 1.5 : 1)}
          gl={{ antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' }}
          camera={{ fov: 50, near: 0.05, far: 4000, position: [0, 2, 5] }} style={{ position: 'fixed', inset: 0 }}>
          <World course={course} tier={tier} api={api} hud={hud} panelRef={panelRef} mapRef={mapRef} onStatus={setStatus} onReady={() => setWorldReady(true)} />
          {ready && !params.get('q') && <PerformanceMonitor ms={300} iterations={10} bounds={() => [50, 1000]} onDecline={onDecline} />}
        </Canvas>
      )}

      <div className="top glass">
        <Link className="back" href="/football-golf" aria-label="Back to Football Golf">&larr;</Link>
        <table className="sc" aria-label="Scorecard"><tbody>
          <tr><th>HOLE</th><td className="cur">1</td><td>2</td><td>3</td></tr>
          <tr><th>PAR</th><td className="cur">{hole.par}</td><td>&ndash;</td><td>&ndash;</td></tr>
          <tr><th>SCORE</th><td className="cur" data-testid="g3d-score">{final == null ? <span className="dot">&bull;</span> : diff < 0 ? <span className="bird">{final}</span> : diff > 0 ? <span className="bog">{final}</span> : final}</td><td><span className="dot">&bull;</span></td><td><span className="dot">&bull;</span></td></tr>
        </tbody></table>
        <div className="overall"><div className="lbl">Overall</div><b data-testid="g3d-overall" style={{ color: final != null && diff < 0 ? 'var(--color-success)' : undefined }}>{vsPar}</b></div>
      </div>

      <button type="button" className={`mapwrap glass${mapBig ? ' big' : ''}`} onClick={() => setMapBig(b => !b)} aria-label={mapBig ? 'Shrink map' : 'Enlarge map'} data-testid="g3d-map">
        <canvas ref={mapRef} /><span className="mapexp" aria-hidden="true">&#x2922;</span>
      </button>

      {stage !== 'done' && (
        <div className="info glass" role="region" aria-label="Shot">
          <div className="lbl">Hole 1 &middot; Par {hole.par}</div>
          <div className="shot" data-testid="g3d-shotline">{shotLine}</div>
          <div className="max">Max {max} yds</div>
        </div>
      )}

      {stage === 'aim' && question && (
        <div ref={panelRef} className="panel glass" role="region" aria-label="Question" data-testid="g3d-panel" style={typing && kb > 0 ? { bottom: kb + 8 } : undefined}>
          <div className="target"><span>{shotLine}</span><span className="m">Max {max} yds</span></div>
          <div className="cat" data-testid="g3d-cat">{question.label}</div>
          <div className="rule" />
          <div className="lbl pickl">Pick up to 3 players</div>
          <div className={`chips${picks.some((p, i) => p && i !== active) ? ' has' : ''}`}>
            {picks.map((p, i) => p && i !== active ? (
              <div className="chip" key={i}><span className="t">&#x2713;</span><span className="n">{p}</span>
                <button type="button" aria-label={`Remove ${p}`} onPointerDown={e => { e.preventDefault(); clearPick(i) }}>&times;</button></div>
            ) : null)}
          </div>
          {[0, 1, 2].map(i => (
            <div key={i} className={`prow${picks[i] ? ' done' : ''}${active === i ? ' active' : ''}`}>
              {picks[i] && <span className="tick">&#x2713;</span>}
              <input data-testid={`g3d-pick-${i}`} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" aria-label={`Player ${i + 1}`}
                placeholder={i === 0 ? 'Player 1 (required)' : `Player ${i + 1} (optional)`} value={inputs[i]}
                onFocus={() => { setActive(i); setHi(0) }}
                onChange={e => onInput(i, e.target.value)}
                onKeyDown={e => {
                  const n = suggestions.length
                  if (e.key === 'ArrowDown' && n) { setHi(h => (h + 1) % n); e.preventDefault() }
                  else if (e.key === 'ArrowUp' && n) { setHi(h => (h - 1 + n) % n); e.preventDefault() }
                  else if (e.key === 'Enter') { if (n && !picks[i]) choose(i, suggestions[Math.min(hi, n - 1)]); else closeKeyboard(); e.preventDefault() }
                  else if (e.key === 'Escape') closeKeyboard()
                }} />
              {(inputs[i] || picks[i]) && <button type="button" className="clr" aria-label={`Clear player ${i + 1}`} onPointerDown={e => { e.preventDefault(); clearPick(i) }}>&times;</button>}
              {active === i && !picks[i] && inputs[i].trim().length >= 2 && (
                <div className="list" role="listbox" data-testid="g3d-pick-list">
                  {suggestions.length ? suggestions.map((n, j) => { const [a, m, b] = splitMatch(n, inputs[i]); return (
                    <div key={n} role="option" aria-selected={j === hi} className={j === hi ? 'hi' : ''} data-testid="g3d-pick-opt"
                      onPointerDown={e => { e.preventDefault(); setHi(j) }} onPointerUp={() => choose(i, n)}>
                      <span style={{ whiteSpace: 'pre' }}>{a}<b>{m}</b>{b}</span></div>) }) : <div className="none">No players match</div>}
                </div>
              )}
            </div>
          ))}
          <button type="button" className="take" data-testid="g3d-take" disabled={!named || !ready} onClick={takeShot}>&#x26F3; Take Shot</button>
        </div>
      )}
      {typing && <div style={{ position: 'fixed', inset: 0, zIndex: 3 }} onPointerDown={closeKeyboard} aria-hidden="true" />}

      {stage === 'flying' && (
        <div className="fly glass" aria-live="polite"><span className="lbl">Shot {strokes + 1}</span><b data-testid="g3d-fly">{flyYds}</b><span className="lbl">yds</span></div>
      )}

      {stage === 'result' && result && (
        <div ref={panelRef} className="panel glass res" role="status" data-tone={resTone} data-testid="g3d-result">
          <div className="head">{resHead}</div>
          <div className="sub">{resSub}</div>
          <div style={{ marginTop: 8 }}>
            {result.breakdown.map(b => <div className="br" key={b.name}><span>{b.name}</span><b className={b.value === 0 ? 'zero' : undefined}>{b.value}</b></div>)}
            <div className="br tot"><span>Total</span><b>{result.total} yds</b></div>
          </div>
          <button type="button" className="next" data-testid="g3d-next" autoFocus onClick={onContinue}>{resBtn}</button>
        </div>
      )}

      {stage === 'bunker' && bunkerQ && (
        <div ref={panelRef} className="panel glass res" data-tone="warning" data-testid="g3d-bunker">
          <div className="lbl">Sand trap &middot; Answer to play on</div>
          <div className="q">{bunkerQ.q}</div>
          <div className="sub">Wrong answer means a bad lie next shot</div>
          <div className="opts">{bunkerQ.opts.map((o, i) => <button type="button" key={i} className="opt" data-testid="g3d-bunker-opt" onClick={() => answerBunker(i)}>{o}</button>)}</div>
        </div>
      )}

      {stage === 'lie' && lie && result && (
        <div ref={panelRef} className="panel glass res" data-tone={lie === 'good' ? 'success' : 'warning'} data-testid="g3d-lie">
          <div className="head">{lie === 'good' ? 'Good lie' : 'Bad lie'}</div>
          <div className="sub">{lie === 'good' ? 'Correct answer. Your next shot plays normally from the sand.' : 'Wrong answer. Bad lie: next category is harder.'}</div>
          <button type="button" className="next" autoFocus onClick={() => advance(result, lie)}>Play from the bunker</button>
        </div>
      )}

      {stage === 'done' && final != null && (
        <div className="pop glass" style={{ ['--hr' as string]: hr }} data-testid="g3d-hole-result" role="status">
          <div className="lbl">Hole 1 &middot; Par {hole.par}</div>
          <b>{scoreName(diff)}</b>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{final} {final === 1 ? 'shot' : 'shots'} &middot; {vsPar}</div>
          <button type="button" className="next" style={{ marginTop: 14, whiteSpace: 'nowrap', padding: '0 22px' }} onClick={() => { window.location.href = window.location.pathname + window.location.search.replace(/([?&])seed=\d+&?/, '$1').replace(/[?&]$/, '') }}>Play another hole</button>
        </div>
      )}

      {!ready && (
        <div className="load" data-testid="g3d-loading" role="status">
          {dataError ? <div style={{ textAlign: 'center' }}>Couldn&rsquo;t load player stats.<br /><button type="button" className="next" style={{ width: 200, marginTop: 12 }} onClick={() => window.location.reload()}>Retry</button></div> : status}
        </div>
      )}
      {overlay && <div className="dbg">{dbgText}</div>}
    </div>
  )
}
