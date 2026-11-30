# New game: Cross Country, name every country a straight line passes through
status: rejected
severity: P3
type: new-game
area: geo
source: game-designer · run 2026-11-30-1834

## Pitch
A daily geography game about borders, not population or distance. Two cities are named, for example Lisbon and Beijing, and the great-circle line between them (the route a plane flies) is drawn on a blank world map. Name every country the line passes through. Each correct country lights up along the line; each wrong one costs a life. The line from Lisbon to Beijing crosses far more countries than people expect, and goes further north than they expect, which is where the game lives. Three lines a day, short to long.

## How a round plays
1. Open `/geo/cross-country`. Blank world map (no labels), two endpoint pins with city names, the line between them. Under the map: "Line 1 of 3 · 7 countries", 3 lives, a country input.
2. Type a country (autocomplete over all countries, accent-insensitive, common aliases like "UK", "Czechia", "Ivory Coast").
3. Correct: that stretch of the line turns green and the country fills in. Wrong: a life is lost and the country flashes red where it actually is, so you learn which side of the line it sits.
4. A "show me" button after a wrong guess highlights one unnamed crossing for 2 seconds (costs a life).
5. The line ends when all countries are found or lives run out; missed countries are revealed in order along the line.
6. Score: countries found across the 3 lines. Share text: `Cross Country #N 7/7 ❤️❤️ · 11/12 ❤️ · 15/19 💀 33/38 topbinsfooty.com/geo/cross-country`.
7. Free play: random city pairs, plus "Pick your own" (two cities from the list).

## Data
- Countries and borders: `world-atlas@2/countries-50m.json`, already used by `components/AroundTheWorld.tsx:13`. Free.
- Endpoints: capitals and cities over 1M from `lib/geo/halfway-cities.json` (Halfway build brief, SimpleMaps, CC BY 4.0). Do not use the protected `lib/geo/cities.json`.
- Crossings: sample the great circle every 5 km with d3-geo `geoInterpolate`, run `geoContains` against each country, collapse consecutive runs into an ordered list. A crossing shorter than 10 km (clipping a corner) is dropped from the required list so lines are fair; the reveal still shows it as a bonus. Sea stretches are ignored. Precompute daily lines in the API route or client, both are fast enough.
- Difficulty: line 1 crosses 3 to 6 countries, line 2 7 to 11, line 3 12+.
- Cost to keep fresh: zero.

## Build effort
S to M. Map and city file come from Halfway; new work is the crossing calculation, the alias table for country names and the line highlighting. Build after Halfway.

## Inspiration and what's different
Inspired by Travle (name the land-border chain between two countries) and Sporcle's "Straight to the USA". Travle lets you choose any path; here the path is fixed and real, so it tests where borders actually are rather than which countries touch. I found no daily game using a fixed great-circle line. It also shows the same "the plane goes north" surprise Halfway is built on, from a different angle.

## Scores
- Originality: 4
- Data availability: 5
- Replayability: 4
- Shareability: 4
- Fit with the site: 4

## Updates
