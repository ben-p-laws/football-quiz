'use client'
// Daily Run bar: sits under a run game's daily board when the address has run=1, and opens the next game
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { RUN_STEPS, nextStep, runPosition, type RunStepId } from '@/lib/daily-run/steps'
import { RUN_NAME_KEYS, fillEmptyName } from '@/lib/daily-run/name'
import { stepsDoneToday } from '@/lib/daily-run/done'
import s from './DailyRun.module.css'

export const stepLabel = (id: RunStepId) => RUN_STEPS.find(x => x.id === id)!.label

/** Share the run name into every game that has none, then open the step with a full page load
 *  (the games read ?daily= / ?play= once on mount, and golf to golf is the same route). */
export function goToStep(id: RunStepId) {
  for (const k of RUN_NAME_KEYS) fillEmptyName(k, key => localStorage.getItem(key), (key, v) => localStorage.setItem(key, v))
  window.location.assign(RUN_STEPS.find(x => x.id === id)!.href)
}

export function RunBar({ current }: { current: RunStepId }) {
  const [inRun, setInRun] = useState(false)
  const [next, setNext] = useState<RunStepId | null | undefined>(undefined)   // undefined while loading
  useEffect(() => {
    // Read after mount, like the games' own ?play= links, so it works however the page renders
    if (new URLSearchParams(window.location.search).get('run') !== '1') return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInRun(true)
    let live = true
    stepsDoneToday().then(done => { done.add(current); if (live) setNext(nextStep(done)) })
    return () => { live = false }
  }, [current])
  if (!inRun) return null
  return (
    <nav className={s.bar} aria-label="The Daily 8">
      {next === null ? <>
        <span className={s.barStep}>Run complete ✓</span>
        <Link className={s.barBtn} href="/">Back to home</Link>
      </> : <>
        <span className={s.barStep}><b>The{'\u00a0'}Daily{'\u00a0'}8{'\u00a0'}·</b> {runPosition(current)}{'\u00a0'}of{'\u00a0'}{RUN_STEPS.length}</span>
        <button type="button" className={s.barBtn} disabled={!next} onClick={() => next && goToStep(next)}>
          {next ? <><span className={s.barLabel}>Next challenge: {stepLabel(next)}</span><span aria-hidden="true">→</span></> : 'Next challenge…'}
        </button>
      </>}
    </nav>
  )
}
