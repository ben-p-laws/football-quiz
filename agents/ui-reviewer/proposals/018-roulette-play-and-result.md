# Roulette: 9px bet rows, red Spin, and an end screen with no share; redesign play and result
status: approved
severity: P2
type: ui
area: other-games
source: ui-reviewer · run 2026-12-02-0400
change: Roulette has 44px bet buttons, a lime Spin and a Share result button

## Problem
The Roulette table works, but everything around it is off-system and hard to use on a phone. At 390 the bet type and player picker sit side by side in two 170px columns: bet descriptions are 9px, the multipliers 10px, rows about 32px tall (under 44), and every section label is 9px. Spin, Submit and Next Round are red `#dc2626` (red is the brand mark, not the action colour), Finish Game is amber. The result line lower-cases the category ("Harry Amass has 0 yellow cards for liverpool", "assists (portuguese players)"). The end screen is a 36px emoji, "Nothing!", a leaderboard and a red Play Again: no breakdown of the 10 spins and no way to share, although `history` is already recorded per round (`components/Roulette.tsx:476`) and never shown.

Scores today: Roulette play consistency 2/5, quality 3/5. Roulette end consistency 2/5, quality 2/5.

## Evidence
1. Open `/blackjack/roulette` on main (:3000), spin, pick Third and a player, submit, repeat to round 10, Finish Game. Do not save a score.
- Screenshots (390x844 and 1440x900): `agents/ui-reviewer/log/evidence/2026-12-02-0400/roulette-intro-*.png`, `roulette-betting-*.png`, `roulette-suggest-*.png`, `roulette-result-*.png`, `roulette-result-full-*.png`, `roulette-gameover-full-*.png`
- Script: `agents/ui-reviewer/log/scripts/roulette.mjs <base> <outDir> mobile|desktop` (blocks non-GET /api)
- Code: play `components/Roulette.tsx:580-746`, result `:715-733`, end `:504-577`, result message `:470-473`

## Proposed change
Header (eyebrow "Casino", title "Roulette", warm gold winnings) is proposal 006 step 4; build it with 006 or reuse it here, do not redo it. Do not touch the wheel SVG, `FeltTable`, `spin`, `submit` scoring, `validate` or the leaderboard API.

Tokens: `--color-paper-2`, `--color-paper-3`, `--color-ink`, `--color-ink-2`, `--color-muted`, `--color-rule`, `--color-accent-2`, `--color-accent-ink`, `--color-success`, `--color-error`, warm gold `oklch(80% .14 85)` (006, numbers only). Components (design-system.md section 5): Buttons, Segmented control, Inputs, Autocomplete, Result and share cards.

1. **Section labels** ("TARGET", "STAT CATEGORY", "TABLE", "SELECT BET TYPE", "PICK A PLAYER"): 10/700 uppercase, letter-spacing .08em, `--color-muted`.
2. **Target and category boxes** (`:625-634`): `--color-paper-2`, radius 12, 1px `--color-rule`. Target number 28/800 tabular `--color-ink` ("?" in `--color-muted` before spin). Category 14/700 `--color-ink` (was amber 14/800).
3. **Spin** (`:636-641`): Primary button, full width, label "Spin". Disabled after spinning per the Buttons disabled state.
4. **Below the table, stack instead of two columns** (`:651`), at all widths:
   - "Bet type": Segmented control, three options, each min-height 44: "Number 36x", "Street 12x", "Third 3x" (multiplier in warm gold, 13/800 tabular; label 14/700). Under it one line 13/500 `--color-ink-2`: the selected bet's range ("Score 13 to 24"), or "Pick a bet" in `--color-muted`. Before the spin: whole control disabled (40% opacity, not focusable), line reads "Spin first".
   - "Pick a player": standard input (48px, 16px text, radius 12), placeholder "Type player name". Dropdown = Autocomplete standard (rows 44px, `paper-3`, highlighted row 2px `accent-2` left bar), "No players match" empty row, Arrow keys + Enter select, Escape closes. Chosen state: border `--color-success`, small "Change" text button at the right.
   - "Place bet": Primary full width; disabled until bet and player are both set, label stays "Place bet" (drop "Select bet + player" and "SUBMIT").
5. **Result card** (`:715-733`), replaces the bet area after submit, not under it: `--color-paper-2`, radius 16, padding 16, 1px border `--color-success` /.3 on a win, `--color-error` /.3 on a miss. Eyebrow 12/800 uppercase in the outcome colour: "Win +12" or "Miss". Line 15/600 `--color-ink`: "Harry Amass: 0" then 14/500 `--color-ink-2` "Yellow Cards for Liverpool. Needed 13 to 24." Keep the category label's own capitalisation (remove `.toLowerCase()` at `:471-472`). Button: Primary, full width, autofocus, "Next round" or, on round 10, "See final score" (no arrow glyph, no amber).
6. **End screen** (`:504-577`), Result and share cards standard, column max 480:
   - Header: eyebrow "Roulette · 10 spins" 10/700 uppercase `muted`; big number = winnings 64/800 tabular `--color-ink` (it is a total with no par, so no outcome colour); sub 14/500 `muted` "3 of 10 bets landed". Remove the emoji and the "Nothing!" / "Big winner!" titles.
   - Breakdown card: one card, 10 rows of 52px from `history.current` (add `betType` and `mult` to the pushed object): round number 13/800 tabular `muted`; target + category 14/600 `ink-2` ("14 · Yellow Cards for Liverpool"); player and stat 13/500 `muted`; right side "+12" 14/800 `--color-success` or "Miss" 14/700 `--color-error`.
   - Share block: Primary "Share result". Text: `TopBins Roulette: +39 in 10 spins` newline, one emoji per round (🟩 win, 🟥 miss), newline `https://topbinsfooty.com/blackjack/roulette`. Web Share API on coarse pointers, clipboard otherwise with the in-button "Copied" swap for 2s (same pattern as `components/geo/PopulationGuesser.tsx:226`). Emoji strip preview under the button, 18px.
   - Save score: standard input + Secondary "Save" (Share is the main action). Saved state: one line 13/600 `--color-success` "Saved". Error: one line `--color-error`.
   - Leaderboard rows: standard (44px, rank 13/800 tabular `muted`, top 3 may keep gold/silver/bronze, name 14/600 `ink-2`, score 14/800 tabular warm gold). Loading: 5 skeleton rows. Empty: "No scores yet. Be the first."
   - "Play again": Secondary, full width, last.
7. **Desktop 1440**: same stack in the existing 640 column; nothing side by side under the table.

States covered: intro (before spin), spinning, betting (no bet, bet only, player only, both), result win, result miss, round 10 result, end with 0 winnings, end with winnings, leaderboard loading / empty / error, save saved / error, share copied.

## Acceptance check
- `grep -n "#dc2626\|#f59e0b" components/Roulette.tsx` only hits the wheel and table (lines inside `Wheel` and `FeltTable`).
- At 390x844: every bet option, the input and every button is at least 44px tall; no text under 10px outside the wheel and table.
- Result line keeps "Liverpool" capitalised.
- End screen shows 10 breakdown rows and Share result; share text matches the format above (check the clipboard on desktop).
- `roulette.mjs` runs all 10 rounds on the branch at both viewports (selectors may need the new labels); wheel and table rects match main.
- No score saved during the check.

## Updates
- 2026-12-02 (PM): Same header as 006 (casino lobby and headers); build next to it. Ranked low (12) because casino is off the football audience; the Share button is the part that helps the goal.
