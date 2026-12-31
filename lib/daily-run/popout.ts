export const POPOUT_KEY = 'topbins_run_dismissed'

/** Show the "Today's Daily Run" popout once per day, never inside the run or a game. */
export function shouldShowPopout(o: { today: string; dismissedOn: string | null; allDone: boolean; inRun: boolean; inGame: boolean }): boolean {
  return o.dismissedOn !== o.today && !o.allDone && !o.inRun && !o.inGame
}
