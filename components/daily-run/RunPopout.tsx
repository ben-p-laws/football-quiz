'use client'
// "Today's Daily Run" popout: home page and the run games' lobbies only, once per London day.
// Mount it only while a lobby is on screen; it also stays away from any address that opens a game.
import { useEffect, useState } from 'react'
import { RUN_STEPS, nextStep, type RunStepId } from '@/lib/daily-run/steps'
import { POPOUT_KEY, shouldShowPopout } from '@/lib/daily-run/popout'
import { stepsDoneToday } from '@/lib/daily-run/done'
import { londonToday } from '@/lib/goal-map/deal'
import { goToStep } from './RunBar'
import s from './DailyRun.module.css'

// The home page's Speed run row opens the popout on demand, whatever "Not now" said today
export const OPEN_RUN_POPOUT = 'topbins:open-run-popout'
export const openRunPopout = () => window.dispatchEvent(new Event(OPEN_RUN_POPOUT))

export function RunPopout() {
  const [done, setDone] = useState<Set<RunStepId> | null>(null)   // null: hidden (also until today's games are known)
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
    const open = () => { stepsDoneToday().then(d => { if (live) setDone(d) }) }
    window.addEventListener(OPEN_RUN_POPOUT, open)
    return () => { live = false; window.removeEventListener(OPEN_RUN_POPOUT, open) }
  }, [])
  const notNow = () => { localStorage.setItem(POPOUT_KEY, londonToday()); setDone(null) }
  // Start also hides it for the rest of the London day, so a run in progress isn't interrupted again
  const start = (next: RunStepId) => { localStorage.setItem(POPOUT_KEY, londonToday()); goToStep(next) }
  useEffect(() => {
    if (!done) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { localStorage.setItem(POPOUT_KEY, londonToday()); setDone(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done])
  useEffect(() => {
    if (!done) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'   // the faded page stays put behind the card
    return () => { document.body.style.overflow = prev }
  }, [done])
  if (!done) return null
  const next = nextStep(done)
  return (
    <div className={s.pop} role="dialog" aria-modal="true" aria-labelledby="run-pop-title">
      <div className={s.popCard} tabIndex={-1} ref={el => el?.focus({ preventScroll: true })}>
        <h2 id="run-pop-title" className={s.popTitle}>Daily challenge speed run</h2>
        <p className={s.popSub}>{done.size ? `${done.size} of 8 played` : '8 challenges'}</p>
        <ol className={s.steps} aria-label="Today’s challenges">
          {RUN_STEPS.map(st => {
            const played = done.has(st.id)
            return (
              <li key={st.id} className={s.step} data-done={played || undefined}>
                <i aria-hidden="true" />
                {st.label}
                {played && <span className={s.srOnly}>, played</span>}
              </li>
            )
          })}
        </ol>
        <div className={s.popRow}>
          <button type="button" className={s.popStart} onClick={() => next && start(next)} disabled={!next}>Start</button>
          <button type="button" className={s.popLater} onClick={notNow}>Not now</button>
        </div>
      </div>
    </div>
  )
}
