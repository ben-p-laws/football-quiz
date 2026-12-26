'use client'
// A row on the landing page grows into this card in place, the same way the Football Golf lobby
// boxes open (BoardSheet in FootballGolf.tsx). The panel sits at full size and a clip shaped like
// the row it came from opens out to the panel; closing runs it back into the row.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import s from './GrowSheet.module.css'

export type SheetRect = { top: number; left: number; width: number; height: number }

export function GrowSheet({ from, title, sub, onClose, children }: { from: SheetRect | null; title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const closing = useRef(false)
  const clipFrom = useCallback(() => {
    const p = panel.current?.getBoundingClientRect()
    if (!p || !from) return 'inset(40% 10% 40% 10% round 14px)'
    const t = Math.max(0, from.top - p.top), l = Math.max(0, from.left - p.left)
    const b = Math.max(0, p.bottom - (from.top + from.height)), r = Math.max(0, p.right - (from.left + from.width))
    return `inset(${t}px ${r}px ${b}px ${l}px round 14px)`
  }, [from])
  useLayoutEffect(() => {
    const el = panel.current; if (!el) return
    el.style.clipPath = clipFrom()
    const id = requestAnimationFrame(() => requestAnimationFrame(() => { setOpen(true); el.style.clipPath = 'inset(0px 0px 0px 0px round 20px)' }))
    return () => cancelAnimationFrame(id)
  }, [clipFrom])
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    setOpen(false)
    if (panel.current) panel.current.style.clipPath = clipFrom()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(onClose, reduce ? 0 : 380)
  }, [clipFrom, onClose])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [close])
  return (
    <div className={s.wrap} data-open={open || undefined}>
      <div className={s.scrim} onClick={close} aria-hidden />
      <div ref={panel} className={s.sheet} role="dialog" aria-modal="true" aria-label={title}>
        <div className={s.head}>
          <div>
            <h2 className={s.t}>{title}</h2>
            {sub && <div className={s.sub}>{sub}</div>}
          </div>
          <button className={s.x} onClick={close} aria-label="Close" autoFocus>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className={s.body}>{children}</div>
      </div>
    </div>
  )
}
