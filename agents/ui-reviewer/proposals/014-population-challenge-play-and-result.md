# Population Challenge: a red-on-red results screen with a six-digit score that means nothing at a glance
status: approved
severity: P2
type: ui
area: geo
source: ui-reviewer · run 2026-11-29-1840
change: Population Challenge results explain what your score means

## Problem
`/geo/challenge` (`components/geo/ChallengeMode.tsx`), 10 rounds, one guess each, score = sum of ranks:
- **Final score** is a red 40px number like "103,807" with "total rank (lower = better · perfect = 10)" in `#4a5568` (`ch-end-full-mobile.png`). A typical score is five or six digits, so there is no sense of "good" or "bad", and it is red whatever happens.
- **Breakdown:** 10 full cards, each filled and bordered in the tier colour. A normal game is 10 red cards stacked (about 1,300px at 390). Rank "#11260" 18/900 red plus "▲659.4%". The target city and its population are 13px `#8899bb` above the guess.
- **Buttons:** "Copy result" green `#22c55e` (no "copied" feedback, `:106-118`), "Play again" red `#dc2626` with 🔄, and a second "Play again" navy in the header. In play, "Next round →" is a full-width red button and the submit arrow is red.
- **Input:** red `#dc2626` border at rest on round 1 (`ch-start-mobile.png`), already flagged in the 2026-11-28 audit; highlighted suggestion red-tinted.
- **Progress:** 4px red bar; "Score so far" 12px `#4a5568`.
- **Target card:** population 26/900 red. Red here is just "the number", not an error.
- Previous rounds list: 11px rank in red on each row.
- Next dev overlay shows "2 Issues" on this route (was 1 on 2026-11-28). Not UI; passed on in the run report.

Scores today: consistency 2, quality 2.

## Evidence
1. `/geo/challenge` at 390x844. Each round type the first three letters of a big city (Lon, Tok, Par, Lag, Mum, Ber, Mad, Rom, Cai, Lim), pick the first suggestion, "Next round →". After round 10, "See final score →".
- Start: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/ch-start-mobile.png`, `ch-start-desktop.png`
- Suggestions: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/ch-suggest-mobile.png`
- Round 1 revealed: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/ch-revealed-1-mobile.png`; round 5 revealed: `ch-revealed-5-mobile.png`, `ch-revealed-5-desktop.png`
- End: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/ch-end-mobile.png`, `ch-end-full-mobile.png`, `ch-end-desktop.png`, `ch-end-full-desktop.png`
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Result and share cards", "Cards", "Buttons", "Inputs and selects", "Autocomplete", "Progress bar", colour roles 1.4, Population Challenge hue **235**. Primary lime. Header and NavBar from proposal 004. Guess input, autocomplete and rank pill are the same components as proposal 013; build 013 first and reuse them (one `RankPill`, one `CityInput` in `components/geo/`).

1. **Round header:** "ROUND 4 OF 10" 11/700 uppercase `--color-muted` left, "Score 312" 15/800 tabular `--color-ink` right. Progress bar per the standard (6px, track `rgb(255 255 255 / .08)`, fill hue 235 `oklch(72% .14 235)`), not red.
2. **Target card:** `--color-paper-2`, radius 16, 1px hue-235 border at `/.3`, padding 20, centred. "TARGET CITY" 11/700 uppercase `--color-muted`; city 32/800 `--color-ink`; country 14/500 `--color-ink-2`; population 28/800 tabular in hue 235 `oklch(80% .12 235)` (not red), "population" 12/500 `--color-muted`. Instruction under the card on round 1 only: "Name a different city with the closest population. Lower rank is better." 13/500 `--color-muted`.
3. **Input:** shared `CityInput` from 013 (rest border `--color-rule`, focus ring `--color-focus`).
4. **Round result** (replaces the input): one row in a `--color-paper-2` card, `RankPill` left, guessed city 15/700 `--color-ink` and country 12/500 `--color-muted`, population 14/700 tabular right with the % difference 12/600 `--color-muted` ("+659%"). Then primary pill "Next round" full width (lime), Enter key also advances (focus moves to the button).
5. **Previous rounds:** one card, rows 44px: "R1" 12/700 `--color-muted` tabular, "Onitsha → London" 14/600 `--color-ink-2`, `RankPill` (small, 13/800) right. Newest first.
6. **End screen,** per "Result and share cards", top to bottom:
   - Header: eyebrow "FINAL SCORE · 10 ROUNDS"; big number 56/800 tabular `--color-ink` (not red); sub line 14/500 `--color-muted`: "Average rank #10,381 · best #2,463 (Rome)". Below it a 10-square emoji strip (tier colours, already built by `shareResult`) at 24px.
   - Primary pill "Share result" (Web Share API, clipboard fallback with "Copied" for 2s). Secondary pill "Play again". Remove the header "Play again" duplicate on this screen.
   - Breakdown card: 10 rows of 52px (not 10 cards): "R1" muted, target "Onitsha" 14/700 `--color-ink` with population 12/500 `--color-muted` tabular, "→ London" 14/600 `--color-ink-2`, `RankPill` right. Only the pill carries tier colour.
7. **Desktop 1440x900:** column 560 centred for play; on the end screen two columns inside 960: header + share on the left (sticky), breakdown on the right, so the whole result fits in 900 tall.

States: round 1 (with instruction), rounds 2 to 10 guessing, suggestions open / empty, revealed, last round ("See final score"), end, share copied / share sheet.

## Acceptance check
- No `#dc2626`, `#1e2d4a`, `#111827`, `#4a5568`, `#8899bb` left in `ChallengeMode.tsx`.
- Final score is not red; tier colour appears only in rank pills and the emoji strip.
- At 390x844 the end header, emoji strip and both buttons are visible without scrolling.
- Breakdown is one card of 10 rows (about 520px), not 10 cards.
- Input border at rest is `--color-rule`.
- Before/after at both viewports: round 1, round 5 revealed, end.
