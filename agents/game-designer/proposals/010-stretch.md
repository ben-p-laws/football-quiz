# New game: Stretch, name a club's players to cover the most of the world
status: rejected
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-30-1834

## Pitch
A daily football and geography game built only on data the site already has. Today's club is named, for example Blackburn. Name up to five players who played for them in the Premier League. Each one plants his country's flag on the world map, and the flags are joined into a shape. Your score is the area of that shape on the globe, in million km². Five Englishmen score zero; a Paraguayan, a South African, an American, a Norwegian and an Australian cover half the planet. It turns the club's squad history into a map you stretch, and the end screen (your shape against the best possible shape) is a ready clip.

## How a round plays
1. Open `/stretch`. Club name and badge, empty world map, five empty slots.
2. Type a player (autocomplete over all PL players, accent-insensitive). If he played for today's club, his flag drops at his country's centroid and the shape redraws with the new area. If not, the slot is burned with a red cross.
3. Players from a country already on the map count, but add no area (the hint says so).
4. After five slots: final area, the best possible shape for this club (the five countries with PL players for the club that give the biggest hull) drawn faintly behind yours, and the percentage of it you reached.
5. Share text: `Stretch #N Blackburn 🌍 61% (48.2m km²) topbinsfooty.com/stretch`.
6. Free play: any club from a dropdown.

## Data
- `player_seasons` (`name_display`, `nationality`, `teams_played_for`), already in Supabase and loaded by `app/api/around-the-world/route.ts:42`.
- Country positions: FIFA code to ISO numeric via `FIFA_TO_ISO` in `data/atw-routes.ts`, centroid from the `world-atlas@2/countries-50m.json` file Around the World uses (`components/AroundTheWorld.tsx:13`), with d3-geo `geoCentroid`. England, Scotland, Wales and Northern Ireland share ISO 826 in that map, so they get hand-set points (London, Edinburgh, Cardiff, Belfast) and add almost no area, which is the joke of the game.
- Area: spherical polygon area of the convex hull of the points (d3-geo `geoArea` on the hull polygon, times Earth's surface). Best possible shape: precompute per club in a build script into `data/stretch/best.json`. Brute force over all 5-country sets is too slow for big clubs (60 countries is about 5 million sets), so first keep the 15 countries that sit on the convex hull or are furthest from the club's centroid, then brute force those (3,003 sets).
- Cost to keep fresh: zero. New seasons arrive with the existing `player_seasons` updates; rerun the best-shape script each summer.

## Build effort
S. One page, one small API route (or reuse `/api/around-the-world` data), d3-geo is already a dependency of `react-simple-maps`. The best-shape script is about 60 lines.

## Inspiration and what's different
Inspired by Grid's rarity scoring (reward the obscure answer) and by area-claiming games. Different from Around the World, which counts players per country: here the geography of the answers is the score, so the best answer is the most far-flung player, not the most famous. Played Around the World Higher or Lower this run: with England in the pool, "higher" is nearly always right; Stretch makes England worth nothing.

## Scores
- Originality: 5
- Data availability: 5
- Replayability: 4
- Shareability: 4
- Fit with the site: 5

## Updates
