# Task 001: Document the design language, then audit the other games

**Goal:** write down the design language of the landing page and golf lobby, then measure every other game against it and list what needs uplifting.
**Time cap:** 60 minutes. **Proposal cap:** 10.

## Part 1: `agents/ui-reviewer/design-system.md`
1. Start-of-run steps in `agents/shared/rules.md`. Start the site (`agents/shared/environment.md`).
2. Sources: `components/LandingPage.tsx`, `components/LandingPage.module.css`, `components/Wordmark.tsx`, `app/tokens.css`, `app/globals.css`, `app/base.css`, the golf lobby in `components/FootballGolf.tsx` (the `phase === 'setup'` screen), plus `brand/` and `brand-kit/`.
3. Document, with the actual values from the code:
   - **Colours:** every token, what it's used for, contrast pairs that pass
   - **Type:** fonts, sizes, weights, line heights, letter spacing, per role (display, heading, body, label, number)
   - **Spacing and layout:** spacing scale, gutters, max widths, grid, breakpoints
   - **Radii, borders, shadows, motion** (durations, easing)
   - **Components** with their states: buttons, cards, headers and nav, modals, inputs, autocomplete, tabs or segmented controls, badges, toasts, score panels, game HUD, result and share cards
4. Screenshot each component from the running site, mobile then desktop, into `log/evidence/<run-id>/`, and link them.
5. Note where the landing page and lobby already disagree with each other, and which one should win.
6. Add one `type: tech` proposal: move the tokens into the Tailwind theme and the shared components into `components/ui/`, so later work reuses them.

## Part 2: audit the other games
For every game in `app/` (Around the World, PL Grid, Stat Clash, Minimise, Social Minimise, Perfect 10, Tenables, Teammates, Footy Countdown, Bingo, Blackjack, Roulette, FPL Draft, Population Circle, Population Guesser, Geo Challenge), and golf gameplay outside the hole area:
- Screenshot at 390x844 and 1440x900.
- Score consistency and quality, 1 to 5 each.
- List what needs uplifting against `design-system.md`, most important first.

**Population Circle's map** (`components/geo/CircleMapView.tsx`, Leaflet today) must be flagged as needing a modern, sleek map view. Write it up as its own proposal: MapLibre GL JS with free tiles (OpenFreeMap, or self-hosted Protomaps), smooth pan and zoom, good touch handling on mobile, styled to the design system. No paid providers or billed API keys. Scoring must stay identical (`agents/protected.md`): the proposal must leave the scoring files untouched and include a by-hand before/after score check in its acceptance check.

## Output
- `agents/ui-reviewer/design-system.md`
- Proposals for the biggest gaps (the map, the tech extraction, and the worst-scoring games first), within the cap
- Run report `log/runs/<run-id>.md`: the score table for every page, and an uplift list in priority order, each line pointing at a proposal or marked "not yet proposed"
- `log/notes.md`: what's documented, what's still missing from the design system
- Mark this task done in `tasks.md`
