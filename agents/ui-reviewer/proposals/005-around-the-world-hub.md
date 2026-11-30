# Around the World: rebuild the mode picker in the lobby's style
status: approved
severity: P2
type: ui
area: other-games
source: ui-reviewer · run 2026-11-28-1417
change: Around the World mode picker shows today's daily first

## Problem
Around the World is the second game in the landing footer and the lowest-scoring hub on the site. Its first screen is five boxy cards in a 2-column grid with emoji titles (💣 🌍 🔗 👑 📈), an Impact-font page title under a lone 🌍, and ten small buttons with 2px red or navy borders ("⚡ Daily" / "🎲 Free Play"). At 390 wide the 2-column grid squeezes titles onto two lines and leaves the fifth card alone. At 1440 the whole hub is a 620px block of small text. Nothing on it says which mode to start with, and "Daily" looks like an error state because of the red border.

Scores today: consistency 2/5, quality 2/5.

## Evidence
1. Open `/around-the-world` cold at 390x844, then 1440x900.
- Screenshots: `agents/ui-reviewer/log/evidence/2026-11-28-1417/around-the-world-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/around-the-world-mobile-full.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/around-the-world-desktop.png`
- Reference: `agents/ui-reviewer/log/evidence/2026-11-28-1417/football-golf-mobile.png` (lobby), `agents/ui-reviewer/log/evidence/2026-11-28-1417/landing-mobile.png`
- Code: hub at `components/AroundTheWorld.tsx:1404-1560` (cards from `:1414`), daily-played flags `:666-670`.

## Proposed change
Components: `GameScreen` (width `menu` 420 on mobile, `hub` 960 on desktop), `ScreenHeader`, `Card` (variant `hero` and `row`), `IconTile`, `Tag`, `Button` (from proposal 001, or built inline to the same spec). Tokens: `--color-paper-2`, `--color-ink`, `--color-muted`, `--color-accent-2`, `--color-success`, radii `md 14`, `lg 16`, `pill`. Hue 220 (Around the World on the landing).
Only the hub JSX changes. All handlers (`startMinefieldDailyGame`, `viewMinefieldDailyLeaderboard`, `setChallengeType(...)`, `setGameMode('freeplay')`, etc.) are reused as they are.

**Mobile 390:**
1. `ScreenHeader`: eyebrow pill "Around the World" with the landing globe icon (hue 220); title "Around the World in 80 Goals" 32/800/-0.04em, left aligned, wraps to two lines; sub "Name PL players from across the globe. Five ways to play, a new daily each day." 14px `--color-muted`.
2. **Hero card** (`Card variant="hero"`, hue 220, min height 150): the first mode whose daily is not yet played today (order: Minefield, Continent Challenge, Complete the Chain, Kings of the Continent, Higher or Lower). Contents: pill "Today's daily" with live dot, mode name 24/800, one-line rule, primary lime button "Play daily →". Art: a small static `ComposableMap` world map (react-simple-maps is already used in this file, `components/AroundTheWorld.tsx:5` and `:2028`), countries filled `oklch(55% .14 220 / .35)` with `rgb(255 255 255 / .08)` strokes, positioned bleeding off the right edge and rotated -12deg, like the lobby hero art. Decorative: `aria-hidden`, no interaction. If every daily is played: hero says "All five dailies done" with tag "✓ Played" in `--color-success` and a secondary button "See today's leaderboards" (first mode's leaderboard handler).
3. Section label "All modes" (10/700 uppercase `--color-muted`, 8px top margin).
4. **Five row cards**, one per mode, stacked, gap 8. Each: `IconTile` with a line icon (Minefield: hexagon with dot; Continent Challenge: globe; Complete the Chain: two linked rings; Kings: crown; Higher or Lower: up/down arrows; draw at 24px, stroke 1.7, like the landing set), per-mode hue (Minefield 25, Continent 220, Chain 175, Kings 55, Higher or Lower 145). Title 16/700, description 12px `--color-muted` two-line clamp (existing copy). Right side: tag "Today" (lime) or "✓ Played" (success tint) above a chevron. Tapping the card body starts the daily (or opens the daily leaderboard if played, as today). Below the description, a secondary small pill button "Free play" (32px tall, 12/700) that runs the existing free-play handler; it stops propagation.
5. Remove the emoji from mode titles and buttons.

**Desktop 1440:** header and hero span the 960 column; the hero is 220px tall with the map art larger. Row cards go into 2 columns (gap 10) like the landing grid; the fifth card spans one column.

**States:**
- Loading players (`!players`): daily buttons and card taps disabled; tags show a 40px skeleton bar; hero button label "Loading…".
- Daily loading (`mineDailyLoading` etc.): that card shows a spinner in place of the chevron.
- Played: as above.
- Hover/focus/active: card spec in `design-system.md`.
- Reduced motion: no hero art tilt animation.

## Acceptance check
- `/around-the-world` at 390x844 and 1440x900 matches the spec; screenshots next to the before ones. No emoji in UI chrome; title is Inter 800.
- Every mode's daily and free play still start the same game as on `main` (tap through all 10 entry points once; do not submit daily results).
- With `atw_mine_daily_<today>` set in `localStorage`, Minefield shows "✓ Played" and the hero moves to Continent Challenge.
- Nothing below the hub (setup and play screens) changes.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build after 001. Independent of 004 and 006.
