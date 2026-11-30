# New game: Born Here, name the PL player born closest to a pin
status: approved
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-30-1834
change: New daily game: name the PL player born nearest

## Pitch
A daily football and geography game. A pin drops on the world map: a suburb of Lyon, a town in Ghana's Ashanti region, the outskirts of Glasgow. Name the Premier League player you think was born closest to it. Your score is the distance in km between his birthplace and the pin. Five pins a day, from easy (a city that produced a famous player) to hard (a rural spot where the nearest PL player is a surprise). The reveal draws a line from the pin to your player's birthplace, then to the true closest player's, with both names. It rewards the fan who knows that Mikel Arteta is from San Sebastian and Tim Cahill from Sydney, and it uses the birthplace file Scout's Map already needs.

## How a round plays
1. Open `/born-here`. Map zoomed to the pin's region (about 1,500 km across), pin in the centre, a small country label under the map ("Pin 1 of 5 · France").
2. Type a player (autocomplete over every player in the birthplace file, accent-insensitive).
3. Submit: a dot appears at your player's birthplace with the km to the pin. One guess per pin.
4. Reveal: the closest PL player in the file, his birthplace and km, plus the top 3 closest. If you named the closest, a target emoji.
5. After pin 5: total km (lower is better), share text `Born Here #N 🎯🟩🟨🟥🟩 412 km topbinsfooty.com/born-here` (🎯 closest player, 🟩 under 50 km, 🟨 under 250 km, 🟥 otherwise).
6. Free play: random pins, endless, running average km.

## Data
- `data/scouts-map/birthplaces.json` from the Scout's Map build brief (`006-scouts-map.md`): Wikidata (CC0) birthplaces with lat/lng for PL players with 30+ apps for a club. Born Here uses the same file deduplicated by player. Checked this run: Wikidata returns 457 Everton players born after 1960 with birthplace coordinates.
- Pins: the daily generator picks a random birthplace from the file and moves it 10 to 80 km in a random direction (so the answer is never "the dot itself"), then keeps the pin only if it is on land (d3-geo `geoContains` on the `world-atlas` countries the site already loads) and the closest player is under 300 km away. Difficulty by how many players are within 100 km of the pin (many = easy, one = hard).
- Cost to keep fresh: zero beyond Scout's Map's summer re-run.

## Build effort
S, after Scout's Map: same data file and map setup; new work is the pin generator and the distance scoring (haversine from Halfway's `lib/geo/halfway.ts`).

## Inspiration and what's different
Inspired by "Pin the Past" style birthplace pin games and by footballer birthplace maps. Those ask you to place a known person on the map; Born Here flips it: the place is given and you name the person, scored by distance, so a near miss with a lesser-known player still scores. No football game I found does this.

## Scores
- Originality: 5
- Data availability: 4
- Replayability: 4
- Shareability: 4
- Fit with the site: 5

## Updates
