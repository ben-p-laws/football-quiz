'use client'
// "The Daily 8" popout: home page and the run games' lobbies only, once per London day.
// Mount it only while a lobby is on screen; it also stays away from any address that opens a game.
import { useEffect, useState } from 'react'
import { RUN_STEPS, nextStep, type RunStepId } from '@/lib/daily-run/steps'
import { POPOUT_KEY, shouldShowPopout } from '@/lib/daily-run/popout'
import { stepsDoneToday } from '@/lib/daily-run/done'
import { londonToday } from '@/lib/goal-map/deal'
import { fetchBoard, type BoardRow } from '@/lib/daily-run/boards'
import { goToStep } from './RunBar'
import s from './DailyRun.module.css'

// The home page's The Daily 8 row opens the popout on demand, whatever "Not now" said today
export const OPEN_RUN_POPOUT = 'topbins:open-run-popout'
export const openRunPopout = () => window.dispatchEvent(new Event(OPEN_RUN_POPOUT))

export function RunPopout() {
  const [done, setDone] = useState<Set<RunStepId> | null>(null)   // null: hidden (also until today's games are known)
  const [board, setBoard] = useState<RunStepId | null>(null)
  const [boards, setBoards] = useState<Partial<Record<RunStepId, BoardRow[] | 'error'>>>({})
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const inRun = q.get('run') === '1'
    const inGame = ['play', 'daily', 'room'].some(k => q.has(k))
    const today = londonToday()
    const dismissedOn = localStorage.getItem(POPOUT_KEY)
    if (!shouldShowPopout({ today, dismissedOn, allDone: false, inRun, inGame })) return
    let live = true
    stepsDoneToday().then(d => {
      if (live && shouldShowPopout({ today, dismissedOn, allDone: nextStep(d) === null, inRun, inGame })) setDone(d)
    })
    return () => { live = false }
  }, [])
  useEffect(() => {
    let live = true
    const open = () => { setBoard(null); stepsDoneToday().then(d => { if (live) setDone(d) }) }
    window.addEventListener(OPEN_RUN_POPOUT, open)
    return () => { live = false; window.removeEventListener(OPEN_RUN_POPOUT, open) }
  }, [])
  // Played games' boards load as soon as the popout opens, so tapping a row shows one straight away
  useEffect(() => {
    if (!done) return
    let live = true
    for (const id of done) fetchBoard(id).then(rows => rows, () => 'error' as const).then(v => { if (live) setBoards(b => ({ ...b, [id]: v })) })
    return () => { live = false }
  }, [done])
  const notNow = () => { localStorage.setItem(POPOUT_KEY, londonToday()); setDone(null) }
  // Start also hides it for the rest of the London day, so a run in progress isn't interrupted again
  const start = (next: RunStepId) => { localStorage.setItem(POPOUT_KEY, londonToday()); goToStep(next) }
  useEffect(() => {
    if (!done) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (board) { setBoard(null); return }
      localStorage.setItem(POPOUT_KEY, londonToday()); setDone(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, board])
  useEffect(() => {
    if (!done) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'   // the faded page stays put behind the card
    return () => { document.body.style.overflow = prev }
  }, [done])
  if (!done) return null
  const next = nextStep(done)
  const open = (id: RunStepId) => { localStorage.setItem(POPOUT_KEY, londonToday()); goToStep(id) }
  if (board) {
    const st = RUN_STEPS.find(x => x.id === board)!
    const rows = boards[board]
    return (
      <div className={s.pop} role="dialog" aria-modal="true" aria-labelledby="run-pop-title">
        <div className={s.popCard} tabIndex={-1} ref={el => el?.focus({ preventScroll: true })}>
          <button type="button" className={s.popBack} onClick={() => setBoard(null)}>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 4l-4 4 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            The Daily 8
          </button>
          <h2 id="run-pop-title" className={s.popTitle}>{st.label}</h2>
          <p className={s.popSub}>Today’s leaderboard</p>
          {rows === undefined ? <p className={s.boardNote}>Loading…</p>
            : rows === 'error' ? <p className={s.boardNote}>Couldn’t load the leaderboard.</p>
            : rows.length === 0 ? <p className={s.boardNote}>No scores yet today.</p>
            : (
              <ol className={s.board}>
                {rows.map((r, i) => (
                  <li key={i} data-me={r.me || undefined}>
                    <span className={s.boardPos}>{i + 1}</span>
                    <span className={s.boardName}>{r.name}{r.me ? ' (you)' : ''}</span>
                    <span className={s.boardVal}>{r.value}</span>
                  </li>
                ))}
              </ol>
            )}
          <button type="button" className={s.popLater + ' ' + s.popWide} onClick={() => open(board)}>See your result</button>
        </div>
      </div>
    )
  }
  return (
    <div className={s.pop} role="dialog" aria-modal="true" aria-labelledby="run-pop-title">
      <div className={s.popCard} tabIndex={-1} ref={el => el?.focus({ preventScroll: true })}>
        <h2 id="run-pop-title" className={s.popTitle}>The Daily 8</h2>
        <p className={s.popSub}>
          {!next ? 'All 8 played today. Tap one for its leaderboard.' : done.size ? `${done.size} of 8 played` : '8 challenges, one after another'}
        </p>
        {/* Every row opens its game: today's daily if it's still to play, its result and leaderboard once played */}
        <ol className={s.steps} aria-label="Today’s challenges">
          {RUN_STEPS.map(st => {
            const played = done.has(st.id)
            return (
              <li key={st.id}>
                <button type="button" className={s.step} data-done={played || undefined} data-next={st.id === next || undefined}
                  onClick={() => (played ? setBoard(st.id) : open(st.id))} aria-label={`${st.label}${played ? ', played: see the leaderboard' : st.id === next ? ', up next' : ''}`}>
                  <i aria-hidden="true" />
                  <span className={s.stepName}>{st.label}</span>
                  <span className={s.stepTag} aria-hidden="true">{played ? 'Board' : st.id === next ? 'Next' : ''}</span>
                  <svg className={s.stepChev} width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              </li>
            )
          })}
        </ol>
        {next ? (
          <div className={s.popRow}>
            <button type="button" className={s.popStart} onClick={() => start(next)}>{done.size ? 'Continue' : 'Start'}</button>
            <button type="button" className={s.popLater} onClick={notNow}>Not now</button>
          </div>
        ) : (
          <button type="button" className={s.popLater + ' ' + s.popWide} onClick={() => setDone(null)}>Close</button>
        )}
      </div>
    </div>
  )
}
