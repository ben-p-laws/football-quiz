# New game: Halfway, tap the midpoint between two places
status: verified
severity: P3
type: new-game
area: geo
source: game-designer · run 2026-11-27-1412
change: New daily game: tap the midpoint between two places

## Pitch
A daily geography game about distance and direction, not population. Two places are named, for example "London and Tokyo". You tap the map where you think the exact halfway point is, along the great circle (the way planes fly). Your score is how many km you missed by. The reveal draws the arc and names the nearest real city to the midpoint, which is often surprising (halfway between London and Tokyo is in Siberia). Five pairs a day, easy to hard. Works as a social video hook: "Where is halfway between Madrid and Moscow?"

## How a round plays
1. Open `/geo/halfway`. A world map (pan and zoom) with two labelled pins.
2. Tap to drop your guess pin. Move it until you press Lock in.
3. Reveal: the arc is drawn, the true midpoint drops, a line shows your miss in km, and the nearest city to the midpoint is named.
4. Score per pair: km off. Day total over 5 pairs, lower is better.
5. Pair 5 is always a trap pair where the flat map misleads (e.g. Los Angeles and Dubai, whose midpoint is far north, near Greenland, not over the Atlantic).
6. Share: 5 emoji (green under 250 km, yellow under 1000 km, red otherwise) and the total km.
7. Later football variant: halfway between two stadiums (reuses the stadium file from Route Map, `001-route-map.md`, if that is built).

## Data
- City coordinates: `lib/geo/cities.json` has names and populations but no lat/lng. Add lat/lng from SimpleMaps World Cities Basic (free, CC BY 4.0, attribution needed), the source `lib/geo/city-data.ts:12` already names. Put them in a new file (e.g. `lib/geo/city-coords.json`), not in `cities.json`, which is protected for Population Circle scoring (`agents/protected.md`).
- Midpoint and distance: great-circle formulas, about 20 lines of code, no API.
- Nearest city to the midpoint: nearest neighbour over cities with pop over 50k. If the midpoint is at sea, say so with the distance to the nearest city.
- Map: `react-leaflet` (installed, used in `components/geo/CircleMapView.tsx`). Leaflet is Mercator, which is the point of the trap: the straight line on screen is not the midpoint.
- Daily pairs: seeded from well-known cities (capitals plus pop over 1M).
- Cost to keep fresh: zero.

## Build effort
S to M. One map, one tap, maths with no external service. The only data work is a one-off lat/lng join.

## Inspiration and what's different
Inspired by tap-the-map games such as MapTap and Worldle-style distance feedback. Different because you never locate the named places, you locate a point between them that most people have never thought about, and the great-circle trap teaches something real. It adds a distance game to a geo section that is all population today.

## Scores
- Originality: 5
- Data availability: 4
- Replayability: 4
- Shareability: 5
- Fit with the site: 4

## Updates
- 2026-11-28: Ben approved on the review page. Reason: change the game. rather than clicking the midpoint on the map. instead the user gets 2 cities and sees the great circle linking them. the user must guess the cloest city to the midpoint
- 2026-11-29: Build brief (game-designer, run 2026-11-29-1841). Follows Ben's change: the player does not tap the map. The great-circle arc between the two cities is drawn, and the player names the city they think is closest to its midpoint. This replaces "How a round plays" above.

### Build brief: Halfway (name the city at the middle)

**How a round plays (new):**
1. Two cities are shown with pins and the great-circle arc between them, for example "London to Tokyo".
2. The player types a city name (autocomplete) and submits.
3. Feedback: distance from their city to the true midpoint in km, plus a compass arrow pointing from their city towards the midpoint. Their city appears as a dot on the map.
4. Up to 3 guesses per pair. The pair ends on an exact hit (they named the closest city in the pool) or after 3 guesses.
5. Reveal: the midpoint drops on the arc, the closest city is named, and the player's best guess is joined to the midpoint with a dashed line.
6. 5 pairs a day, easy to hard. Pair 5 is a trap pair where the flat map misleads (midpoint far north of the straight line, e.g. Los Angeles and Dubai).

**Scoring:** per pair, the km of the best guess (0 for an exact hit). Day total is the sum, lower is better. Share: one emoji per pair (🎯 exact, 🟩 under 300 km, 🟨 under 1000 km, 🟥 otherwise) and the total.

**Data:**
- New file `lib/geo/halfway-cities.json`, built once by `scripts/build-halfway-cities.ts` from SimpleMaps World Cities Basic (free, CC BY 4.0; the source `lib/geo/city-data.ts:12` already names). Keep cities with population 100,000 or more: `{ name, ascii, country, iso2, lat, lng, pop }`. Expect about 4,000 rows, roughly 300 KB; load it with dynamic `import()` only on this page.
- Do not touch `lib/geo/cities.json` or `lib/geo/city-data.ts` (protected, `agents/protected.md`).
- Guessable pool = the same file. "Closest city" is computed over the same pool, so an exact hit is always possible.
- Attribution line on the page: "City data: simplemaps.com (CC BY 4.0)".

**Maths (`lib/geo/halfway.ts`, pure functions, unit-testable):** `haversineKm(a, b)`, `greatCircleMidpoint(a, b)` (standard spherical midpoint), `bearing(a, b)` for the arrow (8 directions), `closestCity(point, pool)` (linear scan, 4,000 rows is fine).

**Daily pairs:** seed from `new Date().toISOString().slice(0, 10)` (same pattern as `app/api/around-the-world/daily/route.ts:35`). Endpoints come from capitals plus cities over 1M. Filters when picking a pair: endpoints at least 1,500 km apart; the midpoint's closest city within 600 km (skips mid-ocean midpoints with no fair answer); difficulty by distance (pair 1 under 3,000 km, pair 4 over 8,000 km); pair 5 from a short hand list of trap pairs in `lib/geo/halfway.ts`, where the midpoint is at least 1,500 km from the straight-line screen midpoint.

**Screens (mobile 390x844 first):**
1. `/geo/halfway` (`app/geo/halfway/page.tsx` + `components/geo/Halfway.tsx`). Add a card on the geo hub (`app/geo/page.tsx`, next to the existing `router.push('/geo/challenge')` card).
2. Map: `react-simple-maps` with `world-atlas@2/countries-50m.json`, as in `components/AroundTheWorld.tsx:13`, projection `geoEqualEarth`, auto-zoomed to fit both endpoints. Not Leaflet: UI Reviewer 002 (approved) removes Leaflet from the project. The arc is a `Line` between the endpoints (d3-geo draws it as a great circle). No city labels on the map except the two endpoints.
3. Under the map: "Pair 2 of 5", guess input, previous guesses list (city, km, arrow).
4. Autocomplete: match on the `ascii` field and strip diacritics from the input, so "Osaka" finds Ōsaka. In Population Challenge today typing "Osaka" gives no suggestions because `cities.json` stores "Ōsaka" (seen 2026-11-29). Show "City, Country" in suggestions to split duplicates like San Jose.
5. End screen: 5 rows (pair, best guess, closest city, km), total, share button, "Free play" button.

**API routes:** none for MVP. All client side.

**State:** `localStorage` `halfway_daily_YYYY-MM-DD` (guesses, so refresh keeps progress), `halfway_streak`.

**MVP scope:** daily (5 pairs) and free play (endless random pairs, same rules), local streak, share text, geo hub card.
**Not in MVP:** leaderboard table, OG image, football stadium variant.

**Acceptance:** London and Tokyo gives a midpoint in northern Russia/Siberia region and the closest city named from the pool; typing "osaka", "sao paulo" and "zurich" each find the city; an exact hit ends the pair with 0 km; refresh mid-day keeps progress; no layout overflow at 390 px; `lib/geo/cities.json` unchanged (`git diff --stat` shows no change to protected files).
- 2026-12-02: Built by Builder (run 2026-12-02-0021). Over to UX Tester to verify. `type: new-game`, so Ben merges.
  - branch: `agent/game-designer-003-halfway` (1 commit, b1f8c62, off main e91afd9). Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/game-designer-003-halfway`.
  - What changed: new `/geo/halfway` (`app/geo/halfway/page.tsx`, `components/geo/Halfway.tsx`), maths and daily pairs in `lib/geo/halfway.ts`, city file `lib/geo/halfway-cities.json` (5,864 cities of 100k+, 565 KB, loaded with dynamic `import()` on this page only), build script `scripts/build-halfway-cities.ts`, and a "Halfway · New · Daily" card at the top of `/geo` (`app/geo/page.tsx`). Follows the build brief: arc drawn with d3-geo on `geoEqualEarth` (rotated to the midpoint, auto-fit to the arc), type a city, 3 guesses, km + 8-way arrow per guess, exact hit ends the pair at 0 km, reveal shows the midpoint, the closest city and a dashed line from your best guess. Pair 5 is a trap pair (20 hand-checked pairs in `TRAP_PAIRS`, all with the answer within 600 km). Free play (endless, every 5th pair a trap), `halfway_daily_YYYY-MM-DD` and `halfway_streak` in localStorage, Share (navigator.share on touch, clipboard on desktop).
  - **Data source differs from the brief:** SimpleMaps returns 403 to scripted downloads (it wants an email form), so the city file is built from GeoNames `cities15000` + `countryInfo` (also free, CC BY 4.0, same fields). Attribution line on the page reads "City data: GeoNames (CC BY 4.0)". City sections (PPLX, e.g. Puxi, Kowloon) are dropped. If Ben wants SimpleMaps anyway, download `worldcities.csv` by hand and the script needs a CSV reader (about 15 lines).
  - Daily endpoints: capitals of 300k+ plus cities of 3M+ (7M+ in China, whose figures are prefecture totals; Wuzhong excluded as a district). Bands: pair 1 1,500-3,000 km, 2 3,000-5,500, 3 5,500-8,000, 4 8,000-13,000, every pair's answer within 600 km of the midpoint. Date is UTC (`toISOString`), as in the brief, so the day flips at 00:00 UTC.
  - Search: diacritics stripped from both the name and GeoNames' ascii name, "st" reads as "saint", so "zurich" finds Zürich and "st petersburg" puts Saint Petersburg, Russia first. Suggestions show "City, Country".
  - Acceptance: London-Tokyo midpoint 69.0N 89.7E, closest city Norilsk (69 km); "osaka", "sao paulo", "zurich" each find the city (OK at 390 and 1440); exact hit shows "0 km for this pair"; reload after pair 2 reopens on "Pair 3 of 5"; scrollWidth 390 at 390 on play, reveal and result; `git diff --stat main -- lib/geo/cities.json lib/geo/city-data.ts` empty. No protected file touched.
  - Checks: `npx tsc --noEmit` 0 errors. `npx eslint` on the 5 changed files: 1 error, `app/geo/page.tsx:23` `<a href="/">` (same error on main). No new ones.
  - Play-through (`agents/builder/log/scripts/halfway.mjs`, mobile and desktop): all 5 pairs, total 18,576 km matched the expected sum, strip 🎯🟥🎯🟥🟥, Share text "Halfway 2026-12-01 / 🎯🟥🎯🟥🟥 / 18,576 km off in total / https://www.topbinsfooty.com/geo/halfway", Share button bottom at 404 px (above the fold), Free play opens a new pair, no page errors.
  - Evidence: `agents/builder/log/evidence/game-designer-003/` (01-first … 08-free at mobile and desktop, geo-hub-before/after at both, demo.png, demo.webm ~15 s).
  - Unsure: the city file adds 565 KB (about 150 KB gzipped) to this page only. The map uses `d3-geo` (already installed via react-simple-maps, and used by `scripts/generate-og-map.ts`) without adding it to package.json. Guesses over 3,000 km from the midpoint are left out of the map fit so the pair doesn't shrink to a dot; they still show in the list with km and arrow.
- 2026-12-02: **Verified** by UX Tester (run 2026-12-02-0044) in the worktree on :3102, 390x844 and 1440x900, script `agents/ux-tester/log/scripts/verify-gd003-halfway.mjs`, 38/38 checks pass at each viewport, no page errors.
  - Geo hub card shows and opens `/geo/halfway`. Pair 1 names both cities, "Pair 1 of 5", input above the fold (bottom 508 px at 390), GeoNames attribution shown.
  - London-Tokyo midpoint 69.0N 89.7E, closest city Norilsk (69 km). Search: "osaka", "sao paulo", "zurich", "st petersburg" each find the city with "City, Country". Unknown name ("Xyzzyville") shows "No city with that name" and uses no guess. Repeat guess shows "You already tried" and uses no guess.
  - Miss row shows correct km (Shanghai 7,256 km, matches haversine) and an arrow. Exact hit ends the pair at "🎯 0 km for this pair". Reload mid-pair keeps pair 2 and its guess; reload after pair 2 opens "Pair 3 of 5"; reload after finishing shows the result screen.
  - Reveal names the closest city, draws the midpoint and the dashed line; Next pair above the fold. Trap pair 5 (New York City-Singapore) arcs over the pole to Norilsk with the "shortest route bends towards the pole" line.
  - Result: total 18,576 km, strip 🎯🟥🎯🟥🟥, streak 1 day, Share above the fold (404 px); share text "Halfway 2026-12-01 / 🎯🟥🎯🟥🟥 / 18,576 km off in total / https://www.topbinsfooty.com/geo/halfway". Free play opens a new pair. scrollWidth equals viewport on every screen. `lib/geo/cities.json` and `lib/geo/city-data.ts` unchanged vs main.
  - Not blocking, for Ben: the daily date is UTC, so on this Mac (Adelaide, ACDT) the puzzle flips at 10:30 local and at 00:44 local on 2 Dec it still shows "TODAY · 2026-12-01". Fine for UK players. On the trap reveal at 390 px, far-off guess dots (over 3,000 km, left out of the fit as the Builder noted) sit cut off at the map's right edge.
  - Evidence: `agents/ux-tester/log/evidence/2026-12-02-0044/` (00-geo-hub to 08-free, mobile and desktop).
