'use client'
// Daily Run progress for the home page's "Daily challenges" row: today's played games and a progress ring
import { useEffect, useState } from 'react'
import { RUN_STEPS, nextStep, type RunStepId } from '@/lib/daily-run/steps'
import { stepsDoneToday } from '@/lib/daily-run/done'
import s from './DailyRun.module.css'

export function useRunProgress() {
  const [done, setDone] = useState<Set<RunStepId> | null>(null)   // null until today's games are known
  useEffect(() => {
    let live = true
    stepsDoneToday().then(d => { if (live) setDone(d) })
    return () => { live = false }
  }, [])
  const next = done ? nextStep(done) : null
  return { done, next, all: !!done && next === null }
}

// One segment per game, filled green once played; a full ring with a tick when all are done
const R = 8.5, C = 2 * Math.PI * R, SEG = C / RUN_STEPS.length, GAP = 1.6
export function RunRing({ played, all }: { played: number; all: boolean }) {
  return (
    <svg className={s.ring} viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
      {all ? (
        <>
          <circle cx="10" cy="10" r="10" fill="#22c55e" />
          <path d="M6 10.3l2.6 2.6 5.4-5.6" fill="none" stroke="#052e16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : RUN_STEPS.map((st, i) => (
        <circle key={st.id} cx="10" cy="10" r={R} fill="none" strokeWidth="2.2"
          stroke={i < played ? '#22c55e' : 'rgba(255,255,255,.18)'}
          strokeDasharray={`${SEG - GAP} ${C}`} strokeDashoffset={-i * SEG}
          transform="rotate(-90 10 10)" />
      ))}
    </svg>
  )
}
