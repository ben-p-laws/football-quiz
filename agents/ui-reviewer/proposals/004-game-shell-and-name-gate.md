# Site: one game shell, one name screen and one primary button across the games
status: approved
severity: P2
type: ui
area: other-games
source: ui-reviewer · run 2026-11-28-1417
change: Every game has the same header, name screen, button

## Problem
Most players' first screen in a game is a "type your name" gate, and each game builds its own: Minimise, Footy Countdown, Bingo, Stat Clash, FPL Draft and Roulette. They share a layout but differ in title font (Impact or not), eyebrow ("TOPBINS" in red, "FPL DRAFT 11", none), card fill, input size, label colour, and button. All six use a red `#dc2626` filled button, while the landing page and golf lobby use a lime (landing) or green (lobby) pill. On Stat Clash and FPL Draft the red disabled button looks like an error. Countdown and Bingo say "Saved across all TopBins games", but each game stores the name under its own key (`topbins_countdown_username`, `footballiq_username`, `topbins_minimise_username`, `topbins_statclash_username`, `fpl_draft_name`, `topbins_teammates_username`), so the player types it again in every game.

The geography pages (`/geo`, `/geo/circle`, `/geo/population`, `/geo/challenge`) render no NavBar and no wordmark; they roll their own back arrow + title header, so they look like a separate site.

Scores for the name-gate screens today: consistency 2/5, quality 3/5. Geography headers: consistency 1/5.

## Evidence
1. Open each game cold (no name in `localStorage`) at 390x844.
- Name gates: `agents/ui-reviewer/log/evidence/2026-11-28-1417/minimise-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/countdown-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/bingo-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/stat-clash-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/fpl-draft-mobile.png`; desktop `agents/ui-reviewer/log/evidence/2026-11-28-1417/minimise-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/countdown-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/bingo-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/stat-clash-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/fpl-draft-desktop.png`
- Geography headers: `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo_circle-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo_population-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo_challenge-mobile.png` and the `-desktop` versions
- Reference: `agents/ui-reviewer/log/evidence/2026-11-28-1417/football-golf-mobile.png` (lobby header and pill), `agents/ui-reviewer/log/evidence/2026-11-28-1417/landing-mobile.png` (lime CTA)
- Code: name gates at `components/MinimiseGame.tsx:297`, `components/FootyCountdown.tsx:444`, `components/BingoPageClient.tsx:451`, `components/PLStatClash.tsx:498`, `components/fpl-draft/FplDraftGame.tsx:436`, `components/Roulette.tsx:524`

## Proposed change
Uses `design-system.md` components Screen header, Buttons, Inputs, Cards; tokens `--color-paper`, `--color-paper-2`, `--color-paper-3`, `--color-ink`, `--color-muted`, `--color-accent-2`, `--color-accent-ink`, `--color-error`, `--color-rule`, radii `lg 16`, `sm 12`, `pill`. If proposal 001 is built, use its `components/ui` parts; if not, create the three components below in `components/ui/` with the same specs.

1. **`components/ui/NameGate.tsx`** `({ game, hue, eyebrow, title, sub, onContinue, storageKey })`
   - Layout (mobile): inside `GameScreen` width `menu` (420). 28px top padding. Eyebrow pill in the game's hue (lobby spec: 10/700 uppercase, hue text, hue/.1 fill, hue/.22 border, radius pill, 4px 10px) with the game's line icon from the landing set. Title 32/800/-0.04em, line height 0.95, `--color-ink`, left aligned (like the lobby, not centred). Sub 14/400 `--color-muted`, max 34ch, 8px below.
   - Card 24px below: `--color-paper-2`, 1px `--color-rule`, radius 16, padding 16. Label "Your name" 12/600 `--color-ink-2` (not red, not uppercase). Input 48px, `--color-paper-3`, radius 12, 16px text, placeholder "e.g. Big Sam" (FPL Draft's line, it reads better than "Enter your name"). Hint below 12px `--color-muted`: "Shown on the leaderboard. Saved for every TopBins game."
   - Button 16px below the card: primary lime pill, full width, 52px, "Continue →".
   - Desktop: same 420 column, centred, top padding 64px. Optional right-side preview is out of scope.
   - States: empty (button disabled: `rgb(255 255 255 / .08)` fill, `rgb(255 255 255 / .35)` text, no red); typing; invalid (over 20 chars or only spaces: border `--color-error`, message "Use 1 to 20 characters" in `--color-error` 12px); submitting (button label "Saving…", disabled); returning player (name prefilled, button enabled, focus on button not input). Enter submits. FPL Draft's "you can't skip" behaviour stays; Blackjack's optional name stays optional with a secondary "Skip" text button.
   - Storage: read `localStorage.topbins_username` first, then the game's legacy key; on continue write both. No server change, no leaderboard change.
2. **Apply** `NameGate` to the six gates listed in Evidence. Each keeps its own submit handler; only the UI changes. Eyebrow per game: "Minimise", "Footy Countdown", "Bingo", "Stat Clash", "FPL Draft", "Roulette"; hue from `design-system.md` 1.2.
3. **Primary button colour across these six games:** every filled `#dc2626` / `#ef4444` / `#e3232c` primary action button in these six files becomes the lime primary (`Button variant="primary"`). "Give up" / "Quit" buttons become `variant="destructive"` (text, `--color-error`). Red stays for wrong-answer feedback and lives.
4. **Geography header:** wrap `app/geo/page.tsx`, `components/geo/PopulationCircle.tsx`, `components/geo/PopulationGuesser.tsx`, `components/geo/ChallengeMode.tsx` in `GameScreen` so they get `NavBar`. Replace their back-arrow + title header block with `ScreenHeader` (eyebrow "Geography", title, sub, `onBack` to `/geo`). In `PopulationCircle.tsx` change only the header JSX (lines ~170-190); do not touch the scoring code or the map container (`agents/protected.md`).

## Acceptance check
- Each of the six games, cold at 390x844 and 1440x900: the name screen matches the spec above; title is Inter, not Impact; button is lime; disabled state is grey, not red. Screenshots next to the before ones.
- Type a name in Minimise, then open Countdown, Bingo and Stat Clash: the name is prefilled in each.
- A returning player with only a legacy key (set `topbins_countdown_username` by hand) still sees their name prefilled.
- Leaderboard writes still carry the name (check the request payload with writes blocked, as in `agents/shared/environment.md`; do not submit a real score).
- `/geo`, `/geo/circle`, `/geo/population`, `/geo/challenge` show the NavBar with the wordmark and a working back link. Population Circle scoring code unchanged (`git diff` shows header JSX only in that file).

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build after 001 (uses its kit). 006 reuses NameGate, so 004 before 006.

- PM 2026-11-29 18:55: Ben decided. Primary = **lime** (`--color-accent-2`), the option with least friction: every approved UI proposal is already specced in lime and the landing page uses it. Green `#22c55e` stays for "you"/success (ux-tester 002 as built), red for errors only. Brand red = `#E3232C` (already in `app/tokens.css:3` and the kit). No longer blocked.
