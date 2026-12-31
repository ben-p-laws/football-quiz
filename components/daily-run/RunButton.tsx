'use client'
// Home page Daily Run button: progress today, and a tap goes to the next game in the run
import { useEffect, useState } from 'react'
import { RUN_STEPS, nextStep, type RunStepId } from '@/lib/daily-run/steps'
import { stepsDoneToday } from '@/lib/daily-run/done'
import { goToStep } from './RunBar'
import s from './DailyRun.module.css'

export function RunButton() {
  const [done, setDone] = useState<Set<RunStepId> | null>(null)
  useEffect(() => {
    let live = true
    stepsDoneToday().then(d => { if (live) setDone(d) })
    return () => { live = false }
  }, [])
  const next = done ? nextStep(done) : null
  const all = !!done && next === null
  return (
    <button type="button" className={s.home} data-done={all || undefined} disabled={!done || all}
      onClick={() => next && goToStep(next)} aria-label={done ? (all ? 'Daily challenges: done' : `Daily challenges: ${done.size} of ${RUN_STEPS.length} played`) : 'Daily challenges'}>
      <span className={s.homeDot} aria-hidden="true" />
      Daily challenges{done && <span className={s.homeCount}> · {all ? 'Done ✓' : `${done.size} of ${RUN_STEPS.length}`}</span>}
    </button>
  )
}
