'use client'
import React, { useEffect, useRef } from 'react'

// Golf "How to play": bottom sheet on phones, centred dialog on desktop.
// onClose(true) = "Got it" (mark rules as seen); onClose(false) = scrim, Escape or close button.

const I = ({ children }: { children: React.ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const IconUsers = () => <I><circle cx="9" cy="8" r="3.2" /><path d="M3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><circle cx="17" cy="9" r="2.4" /><path d="M16.5 14.1c2.6.2 4.5 2.1 4.5 4.9" /></I>
const IconBall = () => <I><circle cx="12" cy="12" r="9" /><path d="M12 7.2l4.2 3-1.6 4.9H9.4L7.8 10.2z" /><path d="M12 3v4.2M20.6 9.6l-4.4.6M17.5 19.3l-2.9-4.2M6.5 19.3l2.9-4.2M3.4 9.6l4.4.6" /></I>
const IconFlag = () => <I><path d="M5 21V4" /><path d="M5 4h11l-2 3.5L16 11H5" /></I>
const IconTarget = () => <I><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /></I>

const CSS = `
.grd-scrim{position:fixed;inset:0;z-index:1200;background:rgb(0 0 0 / .6);display:flex;align-items:flex-end;justify-content:center;animation:grd-fade 220ms var(--ease-out) both}
.grd{--h:150;position:relative;width:100%;background:var(--color-paper-2);border-top:1px solid var(--color-rule);border-radius:20px 20px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom));font-family:inherit;color:var(--color-ink);animation:grd-up 220ms var(--ease-out) both;outline:none}
.grd-handle{width:36px;height:4px;border-radius:4px;background:rgb(255 255 255 / .2);margin:-8px auto 14px}
.grd-x{position:absolute;top:6px;right:6px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;background:transparent;border:none;border-radius:12px;color:var(--color-muted);cursor:pointer}
.grd-x:hover{color:var(--color-ink);background:rgb(255 255 255 / .06)}
.grd-x:focus-visible,.grd-cta:focus-visible{outline:2px solid var(--color-accent-2);outline-offset:2px}
.grd-eyebrow{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--color-muted)}
.grd-title{margin:4px 0 18px;font-size:22px;font-weight:800;letter-spacing:-.03em;line-height:1.15;color:var(--color-ink)}
.grd-rows{display:flex;flex-direction:column;gap:14px;margin:0 0 20px;padding:0;list-style:none}
.grd-row{display:flex;align-items:center;gap:12px}
.grd-tile{flex-shrink:0;width:36px;height:36px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg, oklch(55% .15 var(--h) / .45), oklch(35% .1 var(--h) / .35));border:1px solid oklch(75% .13 var(--h) / .3);color:oklch(88% .12 var(--h))}
.grd-text{font-size:15px;font-weight:500;line-height:1.4;color:var(--color-ink-2)}
.grd-text b{font-weight:700;color:var(--color-ink)}
.grd-cta{width:100%;min-height:48px;border:none;border-radius:100px;background:var(--color-accent-2);color:var(--color-accent-ink);font-size:15px;font-weight:800;font-family:inherit;cursor:pointer;box-shadow:0 8px 20px -8px color-mix(in oklch,var(--color-accent-2) 70%,transparent)}
@media (min-width:720px){
  .grd-scrim{align-items:center;padding:24px}
  .grd{width:420px;max-width:100%;border:1px solid var(--color-rule);border-radius:16px;padding:24px;box-shadow:0 24px 50px -16px rgb(0 0 0 / .6);animation-name:grd-pop}
  .grd-handle{display:none}
}
@keyframes grd-fade{from{opacity:0}to{opacity:1}}
@keyframes grd-up{from{transform:translateY(100%)}to{transform:none}}
@keyframes grd-pop{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.grd{animation-name:grd-fade}}
`

export default function GolfRulesDialog({ onClose }: { onClose: (seen: boolean) => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const ctaRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ctaRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current(false); return }
      if (e.key !== 'Tab' || !boxRef.current) return
      const els = Array.from(boxRef.current.querySelectorAll<HTMLElement>('button'))
      if (!els.length) return
      const first = els[0], last = els[els.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      else if (!boxRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (prev && prev.isConnected && prev !== document.body) prev.focus()
    }
  }, [])

  return (
    <div className="grd-scrim" data-testid="golf-rules" onClick={() => onClose(false)}>
      <style>{CSS}</style>
      <div ref={boxRef} className="grd" role="dialog" aria-modal="true" aria-labelledby="golf-rules-title" onClick={e => e.stopPropagation()}>
        <div className="grd-handle" aria-hidden="true" />
        <button type="button" className="grd-x" aria-label="Close" data-testid="golf-rules-close" onClick={() => onClose(false)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div className="grd-eyebrow">Football Golf</div>
        <h2 id="golf-rules-title" className="grd-title">How to play</h2>
        <ul className="grd-rows">
          <li className="grd-row"><span className="grd-tile"><IconUsers /></span><span className="grd-text">Pick up to 3 players per shot</span></li>
          <li className="grd-row"><span className="grd-tile"><IconBall /></span><span className="grd-text">Their <b>combined stat is the shot distance</b> in yards</span></li>
          <li className="grd-row"><span className="grd-tile"><IconFlag /></span><span className="grd-text">Driver is capped at 300 yds. Anything over is out of bounds</span></li>
          <li className="grd-row"><span className="grd-tile"><IconTarget /></span><span className="grd-text">Land within 5 yards of the pin for an auto gimme</span></li>
          <li className="grd-row"><span className="grd-tile"><IconFlag /></span><span className="grd-text">1v1: miss on your last shot before triple par and you pick up (12 on a par 4)</span></li>
        </ul>
        <button ref={ctaRef} type="button" className="grd-cta" data-testid="golf-rules-ok" onClick={() => onClose(true)}>Got it</button>
      </div>
    </div>
  )
}
