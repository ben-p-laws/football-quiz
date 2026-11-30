# Casino: lobby and game headers write the brand as "Topbins" in amber; restyle to the lobby pattern
status: approved
severity: P2
type: ui
area: other-games
source: ui-reviewer · run 2026-11-28-1417
change: Casino lobby and headers match the rest of the site

## Problem
The Casino lobby (`/blackjack`) titles itself "Topbins Casino" (lower-case b, amber `#f59e0b` second word) in Impact, under a row of card suits. Blackjack's entry screen does the same ("Topbins Blackjack", `components/Blackjack.tsx:504-506`) and draws a separate "TB" logo in Arial Black (`TbBadge`, `:57-71`). It reads as a different brand from the TopBins wordmark directly above it in the NavBar. The lobby tiles are big centred emoji boxes (🃏 🎡 ♠ 🎲) where half the grid is "Coming soon" at 65% opacity, and the hover state turns the border amber. Roulette's header ("Football Roulette", `components/Roulette.tsx:597-600`) is closer but uses the same amber and Impact.

Scores today: Casino lobby consistency 2/5, quality 2/5. Roulette consistency 2/5, quality 3/5.

## Evidence
1. Open `/blackjack`, then tap Roulette, at 390x844 and 1440x900.
- Screenshots: `agents/ui-reviewer/log/evidence/2026-11-28-1417/blackjack-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/blackjack-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/blackjack_roulette-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/blackjack_roulette-desktop.png`
- Code: lobby `app/blackjack/page.tsx:37-99`; Blackjack entry `components/Blackjack.tsx:500-530`; Roulette header `components/Roulette.tsx:595-602`

## Proposed change
Components: `GameScreen` (width `menu` 420), `ScreenHeader`, `Card` row variant, `IconTile`, `Tag` (proposal 001, or inline to the same spec). Tokens: `--color-paper-2`, `--color-ink`, `--color-muted`, `--color-accent-2`, `--color-rule`, radii `md 14`, `pill`. Casino hue 0 (landing). Keep a casino accent for the games themselves: gold `#c9a84c` is already the golf "majors" colour; for Casino use `oklch(80% .14 85)` (warm gold) only for chip/winnings numbers, not for titles or borders.

1. **Lobby** (`app/blackjack/page.tsx`):
   - `ScreenHeader`: eyebrow pill "Casino" with the landing `cards` icon (hue 0); title "Casino" 32/800; sub "Football trivia meets the tables. Build your stack." `--color-muted`.
   - Live games as row cards (like landing game cards): Blackjack (icon `cards`, desc "Beat the dealer with football stats"), Roulette (new line icon: circle with 8 spokes and a ball, desc "Find players to match the wheel"). Hue 0 and 15. Chevron right.
   - Section label "Coming soon" (10/700 uppercase `--color-muted`), then Poker and Craps as disabled row cards: no hover, 50% opacity, tag "Soon".
   - Remove the ♠ ♥ ♦ ♣ line and the amber hover.
   - Desktop: same 420 column centred, 64px top padding.
2. **Blackjack entry** (`components/Blackjack.tsx:500-506`): `ScreenHeader` eyebrow "Casino" (back to `/blackjack`), title "Blackjack". Replace the rules list's emoji with 18px line icons in `--color-muted`, or keep emoji but at 15px in `--color-muted` tint; text 14px `--color-ink-2`. Primary button lime.
3. **Remove the custom "TB" SVG logo** (`TbBadge`, `components/Blackjack.tsx:57-71`). Replace its body with an `<img>` of the official mark at the same `size`: `brand/top-bins-kit-v2/logo/svg/top-bins-small-white.svg` when `dark`, `top-bins-small-black.svg` otherwise (copy both to `public/brand/`). Callers keep their props.
4. **Roulette header** (`components/Roulette.tsx:597-600`): eyebrow "Casino", title "Roulette" 22/800 `--color-ink` (no amber word). Round and winnings stay where they are; winnings number in the warm gold above, `tabular-nums`.
5. Do not change the wheel, table, betting logic or the Roulette leaderboard.

States: live card hover/focus/active per design-system; disabled cards inert and not focusable; Blackjack name entry uses `NameGate` if proposal 004 is built, otherwise only the header changes.

## Acceptance check
- `grep -rn "Topbins" app components` returns nothing (brand is always the `Wordmark` or "TopBins").
- `/blackjack`, Blackjack entry and `/blackjack/roulette` at 390x844 and 1440x900 match the spec; screenshots next to the before ones.
- Blackjack and Roulette play exactly as on `main` (deal one hand, spin once; do not submit a leaderboard entry).

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build after 001 and 004 (NameGate for Blackjack entry).
