# Population Guesser: every guess is a full red card, the 7px rank label is unreadable, and the result has no "copied" feedback
status: approved
severity: P2
type: ui
area: geo
source: ui-reviewer · run 2026-11-29-1840
change: Population Guesser guesses and ranks are easier to read

## Problem
`/geo/population` (`components/geo/PopulationGuesser.tsx`) in play and at the end:
- **Guess list:** each guess is a 64px card filled and bordered in its distance colour (`diffColor`, `lib/geo/city-data.ts:90-94`). Most early guesses are far off, so the screen fills with four or five red cards (`pop-play-mobile.png`). Red reads as an error, not "far away", and the list pushes the input off screen on a 844 tall phone after 4 guesses.
- **Rank badge:** "RANK" is 7px (`:374`), "#11260" 14/900 in the tier colour. The number is the only feedback that matters and the label next to it cannot be read. Nothing on the screen says what rank means (position among all cities by closeness to the mystery city; lower is better).
- **Mystery card** (`:266-270`) is a 140px box with a 🔍 emoji and "Use your guesses to find it" at `#4a5568` on `#111827` (2.3:1). It never changes during play, so it costs the first third of the screen for nothing.
- **Clue slots** use three different hues (blue, purple, amber, `:278-286`) and emoji; "Locked" is `#4a5568` on near-black (about 1.6:1).
- **Buttons:** submit "→" red `#dc2626`, at 40% opacity when disabled, which looks like an error; "Give up" is a full-width card with red text and an emoji; header "New city" navy `#1e2d4a`; on the end card "New city" red and "Share" navy; on a win "Copy result" green `#22c55e`. Four button styles, no primary.
- **Input focus** border turns red `#dc2626` (`:247`), and the highlighted suggestion is red-tinted (`:310`).
- **Result:** "You gave up" in red with 🏳️, city name 28/800, then Share / New city. "Copy result" (win) and "Share" (gave up) copy to the clipboard with no confirmation (`:226-239`), so on a phone nothing visible happens. No share sheet.
- Fonts: DM Sans `@import` (`:245`), covered by proposal 003.

Scores today: consistency 2, quality 2.

## Evidence
1. `/geo/population` at 390x844. Type "Lon", pick London. Guess Tokyo, Paris, Lagos. Tap the first clue. Tap "Give up".
- Start: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/pop-start-mobile.png`, `pop-start-desktop.png`
- Suggestions open: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/pop-suggest-mobile.png`
- In play, 4 guesses + 1 clue: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/pop-play-mobile.png`, `pop-play-full-mobile.png`, `pop-play-desktop.png`
- Gave up: `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/pop-gaveup-mobile.png`, `pop-gaveup-full-mobile.png`, `pop-gaveup-desktop.png`
- Win state not reached by script (the target is random and hidden); specced from code `:335-345`.
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Cards", "Buttons", "Inputs and selects", "Autocomplete", "Pills, tags, badges", "Result and share cards", colour roles 1.4, hue 1.2 (Population Guesser hue **175**), page glow 1.3. Primary lime `--color-accent-2` (Ben, via PM 2026-11-29). Header and NavBar come from proposal 004 (`GameScreen` + `ScreenHeader`, eyebrow "Geography"); this proposal is the body below the header. Build after 004 and 003.

1. **Page:** `GameScreen` with the hue-175 glow, column max-width 560, gutter 16, gap 12.
2. **Status strip** replaces the mystery card: one row, 56px, `--color-paper-2`, radius 16, 1px `--color-rule`. Left: "Mystery city" 11/700 uppercase `--color-muted` over "Guess 5" 15/800 `--color-ink` tabular. Right: best rank so far "Best #312" 15/800 tabular in its tier colour, or "No guesses yet" `--color-muted`. Under the strip, one line 13/500 `--color-muted`: "Each guess shows its rank: how many cities are closer in population to the mystery city. #1 is the answer." Hide this line after the first guess.
3. **Clues:** three equal slots in one row, `--color-paper-2`, radius 12, min 56px, 1px `--color-rule`. All three use the game hue 175 (no per-clue colours). States: next unlocked "Reveal continent" 13/600 `--color-ink-2` with a hue-175 dashed border; revealed value 14/700 `--color-ink` with an 11/700 uppercase `--color-muted` label (CONTINENT / COUNTRY / FIRST LETTER); locked 13/600 `--color-muted` (4.6:1) with a line lock icon, no emoji. Each reveal costs nothing today; keep that.
4. **Guess input:** standard input (48px, `--color-paper-3`, radius 12, 1px `--color-rule`, focus ring `--color-focus`, not red), submit button a 48px square primary (lime, line arrow icon); disabled = `rgb(255 255 255 / .06)` fill with `--color-muted` icon. Autocomplete per the standard: `paper-3` dropdown, rows 44px, city 14/600 `--color-ink`, country 13/500 `--color-muted` right-aligned, highlighted row `rgb(255 255 255 / .06)` + 2px hue-175 left bar, "already guessed" rows 40% opacity with the label. Empty: "No city matches" `--color-muted`.
5. **Guess rows:** compact list rows, not cards. One `--color-paper-2` card (radius 16, 1px `--color-rule`) holding rows of 52px: rank pill on the left (min-width 64, radius 8, 14/800 tabular, text and 1px border in the tier colour, fill the tier colour at `/.12`, no "RANK" label inside), city 15/700 `--color-ink` over country 12/500 `--color-muted`, population 14/700 tabular `--color-ink-2` right-aligned with a 12px up/down arrow in `--color-muted` (mystery city is bigger/smaller). Tier colours: within 10% `--color-success`, 25% `--color-accent-2`, 50% `--color-warning`, worse `--color-error` (only the pill carries colour, not the row). Newest guess gets a 400ms hue-175 row flash (opacity only under reduced motion). Header above the card: "4 GUESSES · CLOSEST FIRST" 11/700 uppercase `--color-muted`.
6. **Give up:** destructive text button "Give up" 14/600 `--color-error`, no fill, centred under the input, 44px tap target. Header "New city" moves into the overflow of the header as a ghost icon button (refresh icon, aria-label "New city") so it is not a second primary.
7. **Result card** (win or gave up), placed directly under the clues where the input was, per "Result and share cards": `--color-paper-2`, radius 16, 1px hue-175 border at `/.3`, padding 20, centred. Eyebrow 11/700 uppercase: "FOUND IT IN 5" `--color-success` or "THE CITY WAS" `--color-muted`. City 32/800 -0.03em `--color-ink`; "Netherlands · 1,477,213" 14/500 `--color-ink-2` tabular. Then the emoji strip of the guesses (tier squares, as the share text already builds) 20px. Buttons: primary pill "Share" full width (Web Share API, clipboard fallback swapping the label to "Copied" for 2s), secondary pill "New city" full width below. Same card for win and gave up; only the eyebrow differs.
8. **Desktop 1440x900:** same column at 560, centred. Nothing else changes.

States: no guesses, guesses (1 to many), clue locked / next / revealed for each of 3, suggestions open / empty / already guessed, submit disabled, invalid entry error (one line 13/500 `--color-error` under the input), win, gave up, share copied.

## Acceptance check
- No `#dc2626`, `#1e2d4a`, `#111827`, `#4a5568` left in `PopulationGuesser.tsx`.
- After 5 guesses at 390x844 the input is still on the first screen (guess list below it scrolls).
- Rank label and all meta text measure at least 4.5:1.
- Share shows "Copied" (desktop) or opens the share sheet (phone).
- One primary button visible per state.
- Before/after at 390x844 and 1440x900: start, 4 guesses, gave up.
