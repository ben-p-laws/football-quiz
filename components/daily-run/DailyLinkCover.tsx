// Covers a game's lobby from the very first paint when the address opens a daily (?daily=… golf, ?play=daily
// elsewhere), so a run step goes straight from one game to the next instead of flashing the lobby first.
// The inline script (in the root layout's head) runs before paint; the game calls clearDailyCover() once its daily (or a fallback) is up.
// A safety timer lifts it anyway, so a slow or failed load never leaves a blank screen.
import s from './DailyRun.module.css'

const COVER = 'dl-cover'
/** The pre-paint check, for the root layout's <head> (a script inside a client tree would never run). */
export const DAILY_COVER_SCRIPT = `(function(){try{var p=location.pathname,q=location.search;if((p==='/football-golf'&&/[?&]daily=(pin|drive|putt|chip)(&|$)/.test(q))||(/^\\/(goal-map|minimise|perfect10|fpl-draft)$/.test(p)&&/[?&]play=daily(&|$)/.test(q))){var d=document.documentElement;d.classList.add('${COVER}');setTimeout(function(){d.classList.remove('${COVER}')},20000)}}catch(e){}})()`

export function DailyLinkCover() {
  return <div className={s.cover} aria-hidden="true"><span className={s.coverSpin} /><span>Loading today’s game…</span></div>
}

export function clearDailyCover() {
  if (typeof document !== 'undefined') document.documentElement.classList.remove(COVER)
}

/** Lift the cover after the next paint, so the screen the game just switched to is drawn before it shows. */
export function clearDailyCoverSoon() {
  if (typeof window === 'undefined') return
  requestAnimationFrame(() => requestAnimationFrame(clearDailyCover))
}
