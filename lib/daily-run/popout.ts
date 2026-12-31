export const POPOUT_KEY = 'topbins_run_dismissed'

/** Show the "The Daily 8" popout once per day, never inside the run or a game. */
export function shouldShowPopout(o: { today: string; dismissedOn: string | null; allDone: boolean; inRun: boolean; inGame: boolean }): boolean {
  return o.dismissedOn !== o.today && !o.allDone && !o.inRun && !o.inGame
}
