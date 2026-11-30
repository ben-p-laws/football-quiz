# New game: Halfway, tap the midpoint between two places
status: approved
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
