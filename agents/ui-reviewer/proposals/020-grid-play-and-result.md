# Grid: third column clipped at 390 and a daily puzzle with no share; fix the board and redo the end card
status: approved
severity: P2
type: ui
area: other-games
source: ui-reviewer · run 2026-12-02-0400
change: Grid fits a phone and the daily grid has Share result

## Problem
At 390x844 the board does not fit: the template is `117px 1fr 1fr 1fr` (`components/PLGridGame.tsx:857`) and long club names set the column min-width, so the three columns come out 63, 105 and 88px wide and the third cell ends at x=394, 4px past the screen ("NEWCASTLE" is cut). Cells are 64px tall but their widths differ by 40px, so it doesn't read as a grid. The mode tabs are emoji pills in green and orange, Give Up is an outlined red pill next to them, scores are green / orange / white with no meaning attached (rarity is lower-is-better, so green 225 after giving up reads as good). The end card is "Game Over", three numbers and a name field with an orange "Submit Score": a daily puzzle with no share button, which is the thing that brings friends in. Dev overlay shows "1 Issue" (duplicate React key in `PLGridGame`).

Scores today: Grid play consistency 2/5, quality 3/5. Grid end consistency 2/5, quality 2/5.

## Evidence
1. Open `/grid` on main (:3000) at 390x844, look at the right edge; Give Up both modes, See Answers. Do not submit a score.
- Screenshots (390x844 and 1440x900): `agents/ui-reviewer/log/evidence/2026-12-02-0400/grid-start-full-*.png`, `grid-switch-*.png`, `grid-both-done-*.png`, `grid-end-full-*.png`
- Measure: `agents/ui-reviewer/log/scripts/grid-width.mjs` prints cell rects (third cell right edge 394 at 390) and console errors.
- Scripts: `log/scripts/grid.mjs <base> <outDir> mobile|desktop` (non-GET /api blocked)
- Code: board `:855-1000`, mode bar `:780-799`, end card `:1144-1230`

## Proposed change
Shell and name gate: cite 004, not repeated. Tokens: `--color-paper-2`, `--color-paper-3`, `--color-ink`, `--color-ink-2`, `--color-muted`, `--color-rule`, `--color-accent-2`, `--color-error`, `--color-success`. Components: Segmented control, Buttons, Result and share cards (design-system.md section 5). Grid hue: keep the existing orange only for club header text.

1. **Board fits and is square-ish** (`:857`): `gridTemplateColumns: 'minmax(0,88px) repeat(3, minmax(0,1fr))'` at under 480px wide, `'117px repeat(3, minmax(0,1fr))'` above. Column and row headers: 11/800 uppercase, `overflow-wrap: anywhere`, max 2 lines, centred, so "SOUTHAMPTON" wraps instead of widening its column. Cells min-height 72 at 390, 88 at 1440. Board max width 600, centred. Check: at 390 all three cells in a row have equal width (±1px) and the last cell's right edge is at most 390 - 16.
2. **Mode bar** (`:780-799`): Segmented control, two options "Rarity" and "Popularity" (no emoji), a check icon after a finished mode; active option per spec. Under it one line 12/500 `--color-muted`: "Pick rarer players. Lower score wins." or "Pick well-known players. Higher score wins." Give Up moves out of the bar to a Destructive text button under the board, "Give up on Rarity". Confirm card stays, with Destructive "Give up" and Secondary "Keep playing".
3. **Score row** (`:765-775`): labels 10/700 uppercase `muted`, numbers 22/800 tabular `--color-ink` (no green/orange; these totals have no win/lose).
4. **Switch mode and both-done prompts**: one card style (`paper-2`, radius 16, 1px `rule`), text 14/700 `ink`, Primary button ("Play Popularity", "See answers"). No emoji in the title.
5. **End card** (`:1144-1230`), Result and share cards standard:
   - Header: eyebrow "Grid · 2 Dec" 10/700 uppercase `muted`; big number = combined 56/800 tabular `ink`; sub 14/500 `muted` "Rarity 225 · Popularity 225 · 7 of 9 found per mode".
   - Share block: Primary "Share result". Text: `TopBins Grid 2 Dec` newline, two 3x3 emoji blocks side by side per row (Rarity then Popularity; 🟩 found, 🟥 empty or given up), newline `Rarity 225 · Popularity 225`, newline `https://topbinsfooty.com/grid`. Web Share on coarse pointers, clipboard otherwise with "Copied" swap (pattern: `components/geo/PopulationGuesser.tsx:226`). Emoji preview under the button. Custom grids share the same with "Custom grid" instead of the date and no leaderboard.
   - Save score: standard input (48px, 16px) + Secondary "Save". Saved: 13/600 `success` "Saved". Custom grid note stays, 12px `muted`.
   - Leaderboard: open by default (drop the Show toggle), standard rows 44px, tabs as Segmented control; loading 5 skeleton rows, empty "No scores yet. Be the first."
6. **Top controls** (`:720-745`): date select, Random, Build your own as Secondary pills min-height 40, no emoji.
7. **Duplicate key**: give the row at `:1039` (and any list keyed only by name) a unique key (index + name), so the dev overlay is clean.

States: daily fresh, mid (some cells filled), one mode done, both done, given up, answers shown, custom building / ready, leaderboard loading / empty / error, share copied. Mobile 390 and desktop 1440.

## Acceptance check
- `grid-width.mjs` on the branch: three equal cell widths per row, right edge at most 374 at 390; no console errors; no "1 Issue" overlay on `/grid`.
- End card has Share result; clipboard text matches the format above on desktop.
- No green/orange score numbers outside the leaderboard row icons.
- Play one daily grid start to end at both viewports without saving a score.

## Updates
- 2026-12-02 (PM): Suggested queue rank 2 once approved: daily puzzle with no Share and a clipped column at 390. Duplicate-key dev warning on /grid matches the unowned dev overlay "1 Issue" noted 2026-11-29; this proposal can own it.
