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
      <Ring played={done?.size ?? 0} all={all} />
      Daily challenges{done && !all && <span className={s.homeCount}>{done.size}/{RUN_STEPS.length}</span>}
    </button>
  )
}

// One segment per game, filled green once played; a full ring with a tick when all are done
const R = 6.5, C = 2 * Math.PI * R, SEG = C / RUN_STEPS.length, GAP = 1.4
function Ring({ played, all }: { played: number; all: boolean }) {
  return (
    <svg className={s.homeRing} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      {all ? (
        <>
          <circle cx="8" cy="8" r="8" fill="#22c55e" />
          <path d="M4.8 8.2l2.1 2.1 4.3-4.5" fill="none" stroke="#052e16" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : RUN_STEPS.map((st, i) => (
        <circle key={st.id} cx="8" cy="8" r={R} fill="none" strokeWidth="2"
          stroke={i < played ? '#22c55e' : 'rgba(255,255,255,.18)'}
          strokeDasharray={`${SEG - GAP} ${C}`} strokeDashoffset={-i * SEG}
          transform="rotate(-90 8 8)" />
      ))}
    </svg>
  )
}
