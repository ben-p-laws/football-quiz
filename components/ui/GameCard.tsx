'use client'
/// <reference types="react/canary" />
import { ViewTransition, type ReactNode } from 'react'

// The landing row for a game and the game's own page share this name, so the browser morphs the
// tapped row into the lobby and back again (spec 2026-12-23-landing-page-grow-into-lobby-design.md).
// bare: the child is already one element (a landing row); game pages get a wrapping div since
// their components can render several top-level nodes.
export function GameCard({ slug, bare, children }: { slug: string; bare?: boolean; children: ReactNode }) {
  return (
    <ViewTransition name={'game-' + slug.replace(/[^a-z0-9]+/gi, '-')} share="game-morph" default="none">
      {bare ? children : <div>{children}</div>}
    </ViewTransition>
  )
}
