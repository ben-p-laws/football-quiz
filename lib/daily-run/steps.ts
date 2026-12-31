export type RunStepId = 'pin' | 'drive' | 'putt' | 'chip' | 'goalmap' | 'club' | 'p10' | 'fpl'

export const RUN_STEPS: readonly { id: RunStepId; label: string; href: string }[] = [
  { id: 'pin', label: 'Closest to the pin', href: '/football-golf?daily=pin&run=1' },
  { id: 'drive', label: 'Longest drive', href: '/football-golf?daily=drive&run=1' },
  { id: 'putt', label: 'Putting gauntlet', href: '/football-golf?daily=putt&run=1' },
  { id: 'chip', label: 'Chip-on challenge', href: '/football-golf?daily=chip&run=1' },
  { id: 'goalmap', label: 'Goal Map', href: '/goal-map?play=daily&run=1' },
  { id: 'club', label: 'Ultimate Club', href: '/minimise?play=daily&run=1' },
  { id: 'p10', label: 'Perfect Player', href: '/perfect10?play=daily&run=1' },
  { id: 'fpl', label: 'FPL Draft', href: '/fpl-draft?play=daily&run=1' },
]

/** First step in run order that is not done; null when all are done. */
export function nextStep(done: ReadonlySet<RunStepId>): RunStepId | null {
  return RUN_STEPS.find(s => !done.has(s.id))?.id ?? null
}

/** 1-based position of a step in the run. */
export function runPosition(id: RunStepId): number {
  return RUN_STEPS.findIndex(s => s.id === id) + 1
}
