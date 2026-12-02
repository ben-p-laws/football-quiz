# Geography hub: three red CTAs, previews that do not match the games, and a different look from every other hub
status: rejected
severity: P3
type: ui
area: geo
source: ui-reviewer · run 2026-11-29-1840
change: Geography hub: daily game first, one clear button each

## Problem
`/geo` (`app/geo/page.tsx`) lists Population Guesser, Population Challenge and Population Circle as tall cards, each with a fake preview and a full-width red `#dc2626` "Play … →" bar (`geo-hub-mobile.png`).
- The **Population Guesser** card says "Find the city with the closest population to the target" and previews "Target city: Madrid" with ranked guesses (`:30-75`). That is the Challenge mechanic. The Guesser hides the city and you guess it from clues (`pop-start-mobile.png`). A player who taps in expecting the preview gets a different game.
- Three red CTAs on one screen, no primary. Preview tiers use the same red/amber/green fills as the games.
- Cards are `#111827` with `#1e2d4a` borders, sub text `#4a5568` (2.3:1). The landing and the Around the World hub (proposal 005) use hue-tinted list cards with icon tiles; this hub looks like a separate site.
- At 390x844 only the first card and half of the second fit; Population Circle (the daily) is below the fold.
- Desktop: 560 column, previews stretched.

Scores today: consistency 2, quality 3 (unchanged from 2026-11-28).

## Evidence
1. `/geo` at 390x844 and 1440x900.
- `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/geo-hub-mobile.png`, `geo-hub-full-mobile.png`, `geo-hub-desktop.png`, `geo-hub-full-desktop.png`
- Mismatch: compare `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/pop-start-mobile.png` (Guesser) and `agents/ui-reviewer/log/evidence/2026-11-29-1840/geo/ch-start-mobile.png` (Challenge) with the Guesser preview.

## Proposed change
Design system: "Cards" (hue-tinted list cards 1.2), "Icon tiles", "Pills, tags, badges", "Buttons", landing vs lobby table (desktop width row: "Landing for hubs"). Same pattern as proposal 005 (Around the World hub); reuse its hub card component if 005 is built first. Header from 004 (`ScreenHeader`, eyebrow "Geography", title "Geography Games", sub "Three ways to play with city populations").

1. **Order:** Population Circle first (it is the daily), then Population Challenge, then Population Guesser.
2. **Hub card** per game, landing list-card style: `--color-paper-2` with the hue wash (`--h` 190 / 235 / 175), radius 14, 1px `--color-rule`, hover border per 1.2, padding 16, min 88px. Left: 48px icon tile in the game hue with a line icon (circle-on-map, target, magnifier). Middle: title 17/800 `--color-ink`; one line 14/500 `--color-muted` that matches the game: Circle "Draw a circle that holds the target population. New puzzle daily."; Challenge "10 cities. Name one with the closest population each round."; Guesser "Find the hidden city from population ranks and three clues." Right: chevron in `--color-muted`. The whole card is the link (no separate CTA bar).
3. **Tags:** Circle gets the "Daily" pill (`accent-2` text on `accent-2/.12`, 11/800 uppercase), plus "Played today" in `--color-success` when local state shows today's puzzle done.
4. **Previews:** remove the three mock previews. If Ben wants one visual, show a single 120px hero on the Circle card only (static map thumbnail from `lib/geo/og-map-paths.json`).
5. **Desktop:** 960 container, cards in a 2-column grid (Circle spans both columns), per the hub row of the landing vs lobby table.

States: default, hover/focus (focus ring `--color-focus`), Circle played today.

## Acceptance check
- All three games visible without scrolling at 390x844.
- Card copy matches each game's actual mechanic.
- No red buttons on `/geo`; no `#111827`, `#1e2d4a`, `#4a5568` in `app/geo/page.tsx`.
- Before/after at both viewports.

- 2026-12-02: Ben removed the /geo lobby (now redirects to the landing page); every geo game is listed on the landing page. This proposal no longer applies.
