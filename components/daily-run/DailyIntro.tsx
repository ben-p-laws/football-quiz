'use client'
// First-time "how it works" card at the top of a daily game: shows once per game per device, gone after "Got it".
// The run's links skip the games' lobbies, where their full how-to lives, so a newcomer lands here.
import { useEffect, useState, type ReactNode } from 'react'
import s from './DailyRun.module.css'

export function DailyIntro({ game, title, children }: { game: 'goalmap' | 'club' | 'p10' | 'fpl'; title: string; children: ReactNode }) {
  const key = `topbins_intro_seen_${game}`
  const [show, setShow] = useState(false)   // false until mount, so it never flashes for someone who has seen it
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (!localStorage.getItem(key)) setShow(true) }, [key])
  if (!show) return null
  const close = () => { localStorage.setItem(key, '1'); setShow(false) }
  return (
    <aside className={s.intro} aria-label={`How ${title} works`}>
      <div className={s.introText}>
        <p className={s.introTitle}>How it works</p>
        <p className={s.introBody}>{children}</p>
      </div>
      <button type="button" className={s.introBtn} onClick={close}>Got it</button>
    </aside>
  )
}
