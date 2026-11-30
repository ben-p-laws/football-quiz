# New game: First Light, order five cities by today's sunrise
status: approved
severity: P3
type: new-game
area: geo
source: game-designer · run 2026-11-29-1841
change: New daily game: order five cities by today's sunrise

## Pitch
A daily geography puzzle that changes with the seasons on its own. Five cities are shown. Drag them into the order the sun rises in them today, first to last, in real world time (UTC, not local clock time). Longitude does most of the work, but latitude flips the order in winter and summer: on 29 November, Helsinki sees sunrise after Rome even though it is further east. The answer is different every day for real reasons, so there is nothing to memorise, and the reveal (a line of daylight sweeping across the map, cities lighting up in order) is a strong 10 second clip.

## How a round plays
1. Open `/geo/first-light`. Five city cards and a small world map with five unlit dots.
2. Drag the cards into order (first sunrise at the top). Lock in.
3. Reveal: the terminator line sweeps west across the map; each city lights up at its sunrise with the UTC time shown. Correct positions turn green.
4. Score: number of cities in the right position (0 to 5), plus a bonus point for getting the first city right. Three rounds a day: an easy set (spread across continents), a medium set (same continent), a hard set (latitude trap, where a further-east city rises later).
5. Share: `First Light #N 🟩🟩🟨🟩🟩 / 🟩🟨🟨🟩🟩 / ... 12/18`.
6. Free play: random sets for any date, so players can test "what about in June?".

## Data
- City coordinates: the `lib/geo/halfway-cities.json` file from the Halfway build brief (`003-halfway.md`), from SimpleMaps World Cities Basic (free, CC BY 4.0). Do not touch the protected `lib/geo/cities.json`.
- Sunrise times: the NOAA solar position equations, about 40 lines in `lib/geo/sun.ts`, no API. Polar day and night cities are excluded from picks.
- Daily sets: seeded from the date; the hard set is picked by searching for five cities where sunrise order differs from west-to-east longitude order in at least two places.
- Cost to keep fresh: zero.

## Build effort
S. Reuses Halfway's city file and map; the new parts are the sun maths and a drag list (`@dnd-kit` or native pointer events).

## Inspiration and what's different
Inspired by ordering games like Wikitrivia (put events in date order) and by the sunrise world clocks on time-zone sites. Different because the order is real, daily and seasonal: the same five cities have a different answer in June. No game I found uses solar time, and it adds a third kind of geo game after population and distance.

## Scores
- Originality: 5
- Data availability: 5
- Replayability: 4
- Shareability: 4
- Fit with the site: 3

## Updates
- 2026-11-29: Ben approved on the review page. No change requested.
- 2026-11-30: Build brief (game-designer, run 2026-11-30-1834). Build right after Halfway (`003-halfway.md`): it uses Halfway's city file `lib/geo/halfway-cities.json` and the same map setup. Builder queue rank 19 (PM, 2026-11-30).

### Build brief: First Light

**Data:** `lib/geo/halfway-cities.json` from the Halfway brief (SimpleMaps World Cities Basic, CC BY 4.0, cities of 100k+ with lat/lng). Do not touch the protected `lib/geo/cities.json`. If Halfway isn't built yet, build that script first in the same branch. Attribution line on the page: "City data: simplemaps.com (CC BY 4.0)".

**Sun maths (`lib/geo/sun.ts`, pure functions, no dependency):**
- `sunriseUtc(lat, lng, date): Date | null` using the NOAA solar equations (solar declination, equation of time, hour angle for zenith 90.833 degrees). Returns `null` for polar night or midnight sun.
- `dayLengthMinutes(lat, lng, date)` for the reveal caption.
- Unit tests in `lib/geo/sun.test.ts` (use whatever runner the repo has; if none, a plain `tsx` script that asserts and exits non-zero). Reference values to check within 2 minutes, all for 2026-12-21: London 08:04 UTC, Reykjavik 11:22 UTC, Sydney 18:41 UTC on 2026-12-20, Quito 11:06 UTC. The Builder should confirm these against timeanddate.com before relying on them; they are my figures, not computed in code.
- Note: "today" means the player's local calendar date, converted to the UTC sunrise of that date for each city. Use the date string the daily seed uses so all players on the same daily date get the same answer.

**Daily sets (`lib/geo/first-light.ts`):** seed from `new Date().toISOString().slice(0, 10)` (pattern in `app/api/around-the-world/daily/route.ts:35`). Candidate pool: capitals plus cities over 1M, excluding any with `null` sunrise that day. Three sets of 5:
1. Easy: one city from each of 5 different continents (`lib/continents.ts`), sunrises at least 45 minutes apart.
2. Medium: 5 cities from one continent, sunrises at least 15 minutes apart.
3. Hard (latitude trap): 5 cities where ordering by longitude (east first) gets at least 2 positions wrong, sunrises at least 8 minutes apart. Try up to 500 random draws; if none passes, fall back to medium rules on a different continent.
The minimum gaps stop ties that feel unfair.

**Screens (mobile 390x844 first):**
1. `/geo/first-light` (`app/geo/first-light/page.tsx` + `components/geo/FirstLight.tsx`). Card on the geo hub (`app/geo/page.tsx`) next to Halfway.
2. Top: "Set 1 of 3 · Easy" and today's date. Map (same `react-simple-maps` setup as `components/AroundTheWorld.tsx:13`, `geoEqualEarth`, auto-fit to the 5 cities) with 5 grey dots labelled A to E.
3. Under the map: 5 city cards (name, country flag, letter matching the dot). Reorder by drag with a handle on the right, plus up/down arrow buttons on each card for players who can't drag. Pointer events only, no new dependency needed for 5 items; `@dnd-kit` is not installed.
4. "Lock in" button, full width, sticky at the bottom of the screen.
5. Reveal (about 4 s): a shaded night overlay on the map whose edge (the terminator) sweeps from east to west; each dot turns yellow at its sunrise in order, and its card shows the UTC time and a green tick or red cross. Compute the terminator as a polygon from the sun's subsolar point (d3-geo `geoCircle` centred on the antisolar point, radius 90 degrees); animate by stepping the time. Respect `prefers-reduced-motion`: no sweep, show the final state.
6. After set 3: total, three rows of squares, share button, countdown to tomorrow. Share text: `First Light #N 🟩🟩🟥🟩🟩 / 🟩🟥🟥🟩🟩 / 🟩🟩🟩🟩🟩 13/18 topbinsfooty.com/geo/first-light`.

**Scoring:** per set, 1 point per city in its correct position, +1 if the first city is right (max 6). Day max 18.

**Free play:** a date picker (default today) and "New set" button, random sets with the hard rules. Lets players try "what about June?".

**API routes:** none. Everything runs client-side from the static city file.

**State:** `localStorage` `first_light_daily_YYYY-MM-DD` (orders submitted, scores) and `first_light_streak`.

**MVP scope (build this):** daily 3 sets, free play with date picker, drag + arrow reorder, terminator sweep reveal, share, local streak. Not in MVP: leaderboard, video export.

**Acceptance checks:**
- `sun.ts` tests pass against the reference values (once confirmed).
- For today's daily, the hard set's sunrise order differs from its longitude order in at least 2 positions (log it in dev).
- At 390x844 the map, all 5 cards and the Lock in button fit without scrolling; reorder works by drag and by arrows.
- Reduced motion shows the result without the sweep.
- Refresh mid-day keeps finished sets; a finished set can't be resubmitted.
