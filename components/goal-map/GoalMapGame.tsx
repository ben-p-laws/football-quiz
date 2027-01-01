'use client'
// Goal Map (spec docs/superpowers/specs/2026-12-31-goal-map-design.md): a club season on the world map,
// shaded by its players' countries for one stat. Two guesses: 3 points first time, 1 after the clue, 0 if not.
// Today's 5 are the same for everyone and saved on the server guess by guess; practice is endless.
import { DailyIntro } from '@/components/daily-run/DailyIntro'
import { clearDailyCoverSoon } from '@/components/daily-run/DailyLinkCover'
import { useCallback, useEffect, useState } from 'react'
import NavBar from '../NavBar'
import { GoalMapView, ClueList } from './GoalMapView'
import { CLUB_CREST, CLUB_SHORT } from '@/lib/goal-map/clubs'
import { STAT_LABEL } from '@/lib/goal-map/types'
import type { DailyState } from '@/lib/goal-map/daily-store'
import type { GuessResult, MapPublic } from '@/lib/goal-map/play'
import s from './GoalMap.module.css'
import { RunBar } from '../daily-run/RunBar'
import { RunPopout } from '../daily-run/RunPopout'

const LS_DEVICE = 'goal_map_device_id'
const LS_NAME = 'topbins_goal_map_username'
type Mode = 'lobby' | 'daily' | 'practice' | 'dayover'
type Board = { player_name: string; points: number }[]

function deviceId(): string {
  let id = localStorage.getItem(LS_DEVICE)
  if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(LS_DEVICE, id) }
  return id
}
const seasonLabel = (s: string) => `${s.slice(0, 4)}/${s.slice(7, 9)}`
const pointsOf = (r?: GuessResult) => (r && r.status !== 'wrong' ? r.points : null)

const Crest = ({ club, size }: { club: string; size: number }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img className={s.crest} src={`/minimise-crests/${CLUB_CREST[club]}.png`} width={size} height={size} alt="" decoding="async" />
)

/** One map being played: the map, the clue after a miss, the crest grid, and the reveal. */
function MapRound({ map, guesses, result, onGuess, busy, onNext, nextLabel }: {
  map: MapPublic; guesses: string[]; result?: GuessResult; onGuess: (club: string) => void; busy: boolean; onNext: () => void; nextLabel: string
}) {
  // The tapped club lights up at once while the server checks the guess
  const [pending, setPending] = useState<string | null>(null)
  const done = !!result && result.status !== 'wrong'
  const answer = done ? result.reveal.club : null
  const stat = STAT_LABEL[map.stat]
  const status = !result ? `Which club? Two guesses.`
    : result.status === 'wrong' ? `Not ${CLUB_SHORT[guesses[0]]}. Here's the breakdown: one more guess.`
    : result.status === 'right' ? (result.points === 3 ? 'First time: 3 points' : 'Got it after the clue: 1 point')
    : `It was ${result.reveal.club}`
  const tone = !result ? undefined : result.status === 'wrong' ? 'bad' : result.status === 'right' ? (result.points === 3 ? 'good' : 'ok') : 'bad'
  return (
    <>
      <GoalMapView shade={map.shade} />
      <p className={s.status} data-tone={tone} aria-live="polite">{status}</p>
      {result?.status === 'wrong' && <ClueList clue={result.clue} statLabel={stat} />}
      {done && (
        <div className={s.reveal}>
          <div className={s.revealHead}>
            <Crest club={answer!} size={36} />
            <b>{answer}</b>
            <span className={s.pts} data-p={result.points}>+{result.points}</span>
          </div>
          <ul className={s.top} aria-label={`Top players for ${stat.toLowerCase()}`}>
            {result.reveal.top.map(t => <li key={t.name}><span>{t.name} · {t.nat}</span><b>{t.value}</b></li>)}
          </ul>
          <button className={s.btn} onClick={onNext} autoFocus>{nextLabel}</button>
        </div>
      )}
      {!done && (
        <div className={s.grid} role="group" aria-label="Clubs that season">
          {map.clubs.map(c => {
            const wrong = guesses.includes(c)
            return (
              <button key={c} className={s.club} data-state={wrong ? 'wrong' : busy && pending === c ? 'pending' : undefined} disabled={busy || wrong}
                onClick={() => { setPending(c); onGuess(c) }} aria-label={c}>
                <Crest club={c} size={26} /><span>{CLUB_SHORT[c]}</span>
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}

export default function GoalMapGame({ embedded }: { embedded?: { onPlay: (mode?: string) => void } }) {
  const [mode, setMode] = useState<Mode>('lobby')
  const [autoPlay, setAutoPlay] = useState<string | null>(null)
  const [daily, setDaily] = useState<{ date: string; state: DailyState } | null>(null)
  const [viewSlot, setViewSlot] = useState(0)       // the map on screen (stays on a finished map until Next)
  const [practice, setPractice] = useState<{ map: MapPublic; guesses: string[]; result?: GuessResult } | null>(null)
  const [practiceTotal, setPracticeTotal] = useState({ points: 0, played: 0 })
  const [seen, setSeen] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [board, setBoard] = useState<Board>([])
  const [name, setName] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [teaser, setTeaser] = useState<MapPublic | null>(null)

  const loadDaily = useCallback(async () => {
    const r = await fetch(`/api/goal-map?mode=daily&device=${deviceId()}`)
    if (!r.ok) throw new Error('load')
    const d = await r.json() as { date: string; state: DailyState }
    setDaily(d)
    setViewSlot(Math.min(d.state.slot, 4))
    return d
  }, [])
  const loadBoard = useCallback(async () => {
    try { setBoard((await (await fetch('/api/goal-map?mode=board')).json()).leaderboard ?? []) } catch { /* offline */ }
  }, [])
  const nextPractice = useCallback(async (exclude: number[]) => {
    const r = await fetch(`/api/goal-map?mode=practice&exclude=${exclude.slice(-30).join(',')}`)
    const { map } = await r.json() as { map: MapPublic }
    setPractice({ map, guesses: [] })
    setSeen(prev => [...prev, map.id])
  }, [])

  useEffect(() => {
    setName(localStorage.getItem(LS_NAME) ?? '')
    const play = new URLSearchParams(window.location.search).get('play')
    if (play) setAutoPlay(play)
    loadDaily().catch(() => {})
    fetch('/api/goal-map?mode=practice').then(r => r.json()).then(d => setTeaser(d.map)).catch(() => {})
  }, [loadDaily])

  const startDaily = useCallback(async () => {
    setError('')
    try {
      const d = daily ?? await loadDaily()
      if (d.state.finished) { setMode('dayover'); loadBoard() } else setMode('daily')
    } catch { setError('Couldn’t load today’s maps. Check your connection.') }
  }, [daily, loadDaily, loadBoard])
  const startPractice = useCallback(async () => {
    setError(''); setPracticeTotal({ points: 0, played: 0 })
    try { await nextPractice(seen); setMode('practice') } catch { setError('Couldn’t load a map. Check your connection.') }
  }, [nextPractice, seen])

  useEffect(() => {
    if (!autoPlay) return
    setAutoPlay(null)
    ;(autoPlay === 'practice' ? startPractice() : startDaily()).finally(clearDailyCoverSoon)
  }, [autoPlay, startDaily, startPractice])

  async function post(body: object): Promise<GuessResult | null> {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/goal-map/guess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const j = await r.json()
      if (!r.ok || 'error' in j) {
        setError(r.status >= 500 ? 'Couldn’t save that guess. Try again.' : j.error === 'new-day' ? 'A new day’s maps are out. Loading them…' : 'That guess didn’t count. Reloading…')
        return null
      }
      return j as GuessResult
    } catch { setError('Couldn’t reach the server. Try again.'); return null }
    finally { setBusy(false) }
  }

  async function guessDaily(club: string) {
    if (!daily) return
    const res = await post({ mode: 'daily', device: deviceId(), date: daily.date, slot: viewSlot, club })
    if (!res) { loadDaily().catch(() => {}); return }
    const maps = daily.state.maps.map((m, k) => (k === viewSlot ? { ...m, guesses: [...m.guesses, club], result: res } : m))
    const points = maps.reduce((a, m) => a + (pointsOf(m.result) ?? 0), 0)
    const slot = maps.findIndex(m => !m.result || m.result.status === 'wrong')
    setDaily({ ...daily, state: { maps, points, slot: slot === -1 ? 5 : slot, finished: slot === -1 } })
  }
  async function nextDaily() {
    if (!daily) return
    if (daily.state.finished) {
      setMode('dayover')
      if (name) await saveName(name)
      loadBoard()
    } else setViewSlot(daily.state.slot)
  }
  async function saveName(n: string) {
    const r = await fetch('/api/goal-map', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device: deviceId(), name: n, date: daily?.date }) }).catch(() => null)
    if (r?.ok) { localStorage.setItem(LS_NAME, n); setName(n); loadBoard() }
    else setError(r?.status === 400 ? 'Try a different name.' : 'Couldn’t save your score.')
  }

  async function guessPractice(club: string) {
    if (!practice) return
    const res = await post({ mode: 'practice', id: practice.map.id, prior: practice.guesses, club })
    if (!res) return
    setPractice({ ...practice, guesses: [...practice.guesses, club], result: res })
    const p = pointsOf(res)
    if (p !== null) setPracticeTotal(t => ({ points: t.points + p, played: t.played + 1 }))
  }

  const shell = (children: React.ReactNode) => embedded ? <div className={s.embed}>{children}</div> : (
    <div className={s.page}><NavBar /><main className={s.wrap}>{children}</main></div>
  )
  const errorLine = error && <p className={s.status} data-tone="bad" role="alert">{error}</p>

  if (mode === 'lobby') {
    const done = daily?.state.finished
    return shell(<>
      {!embedded && <><h1 className={s.title}>Goal Map</h1><p className={s.sub}>A club season on the world map, shaded by where its players are from. Name the club.</p></>}
      <section className={s.lobby} style={embedded ? undefined : { marginTop: 18 }} aria-label="New game">
        <div className={s.lobbyCard}>
          <div className={s.lobbyMap} aria-hidden="true">{teaser && <GoalMapView shade={teaser.shade} interactive={false} />}</div>
          <p className={s.lobbyNote}>Darker countries did more: goals, appearances, assists or yellow cards. 3 points first time, 1 after the clue.</p>
          <div className={s.lobbyRow}>
            <button className={s.btn} onClick={() => embedded ? embedded.onPlay('daily') : startDaily()}>
              {done ? `Today: ${daily!.state.points} / 15` : 'Today’s 5'}
            </button>
            <button className={`${s.btn} ${s.btnGhost}`} onClick={() => embedded ? embedded.onPlay('practice') : startPractice()}>Practice</button>
          </div>
        </div>
      </section>
      {errorLine}
      {!embedded && <RunPopout />}
    </>)
  }

  if (mode === 'daily' && daily) {
    const m = daily.state.maps[viewSlot]
    return shell(<>
      {!daily.state.finished && <DailyIntro game="goalmap" title="Goal Map">
        Name the club from its season on the map. Darker countries did more. 3 points first time, 1 after the clue.
      </DailyIntro>}
      <div className={s.hud}>
        <div className={s.hudLeft}>
          <div className={s.hudKicker}>Map {viewSlot + 1} of 5</div>
          <div className={s.hudTitle}>{seasonLabel(m.map.season)} · {STAT_LABEL[m.map.stat]}</div>
        </div>
        <div className={s.hudScore}>Today<b>{daily.state.points}</b></div>
      </div>
      <MapRound map={m.map} guesses={m.guesses} result={m.result} onGuess={guessDaily} busy={busy}
        onNext={nextDaily} nextLabel={daily.state.finished ? 'See your day' : 'Next map'} />
      {errorLine}
    </>)
  }

  if (mode === 'dayover' && daily) {
    return shell(<>
      <div className={s.hud}>
        <div className={s.hudLeft}><div className={s.hudKicker}>Today’s 5</div><div className={s.hudTitle}>{daily.state.points} / 15</div></div>
      </div>
      <ul className={s.results}>
        {daily.state.maps.map((m, i) => {
          const r = m.result
          const club = r && r.status !== 'wrong' ? r.reveal.club : ''
          return (
            <li key={i}>
              {club && <Crest club={club} size={24} />}
              <span><strong>{club}</strong> · {seasonLabel(m.map.season)} {STAT_LABEL[m.map.stat].toLowerCase()}</span>
              <b className={s.pts} data-p={pointsOf(r) ?? 0}>+{pointsOf(r) ?? 0}</b>
            </li>
          )
        })}
      </ul>
      {!name && (
        <form className={s.save} onSubmit={e => { e.preventDefault(); const n = nameInput.trim(); if (n) saveName(n) }}>
          <input placeholder="Name for the board" value={nameInput} onChange={e => setNameInput(e.target.value)} maxLength={20} aria-label="Your name, for today’s board" />
          <button className={s.btn} disabled={!nameInput.trim()}>Save</button>
        </form>
      )}
      <h2 className={s.sec}>Today’s board</h2>
      <ol className={s.board}>
        {board.length ? board.slice(0, 10).map((r, i) => (
          <li key={i} data-me={r.player_name === name || undefined}><span>{i + 1}</span><span>{r.player_name}</span><b>{r.points}</b></li>
        )) : <li className={s.empty}>No scores yet today.</li>}
      </ol>
      <RunBar current="goalmap" />
      {errorLine}
      <div className={s.actions}>
        <button className={s.btn} onClick={startPractice}>Play practice</button>
        <button className={`${s.btn} ${s.btnGhost}`} onClick={() => setMode('lobby')}>Done</button>
      </div>
    </>)
  }

  if (mode === 'practice' && practice) {
    return shell(<>
      <div className={s.hud}>
        <div className={s.hudLeft}>
          <div className={s.hudKicker}>Practice</div>
          <div className={s.hudTitle}>{seasonLabel(practice.map.season)} · {STAT_LABEL[practice.map.stat]}</div>
        </div>
        <div className={s.hudScore}>{practiceTotal.played} played<b>{practiceTotal.points}</b></div>
      </div>
      <MapRound map={practice.map} guesses={practice.guesses} result={practice.result} onGuess={guessPractice} busy={busy}
        onNext={() => nextPractice(seen).catch(() => setError('Couldn’t load a map.'))} nextLabel="Next map" />
      {errorLine}
      <button className={s.back} onClick={() => setMode('lobby')}>← Back</button>
    </>)
  }

  return shell(errorLine || null)
}
