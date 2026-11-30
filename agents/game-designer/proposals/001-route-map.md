# New game: Route Map, guess the player from his career drawn on a map
status: approved
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-27-1412
change: New game: guess the player from his career map

## Pitch
A daily puzzle that mixes football and geography. A player's Premier League career is drawn as a line over a map of England and Wales: one dot per club stadium, joined in the order he played for them, with no club names. You guess the player. Each wrong guess reveals one more clue (seasons per stop, then position, then nationality, then club names). Fewer guesses, better score. The reveal animates the line being drawn, which makes a natural 10 second video clip.

## How a round plays
1. Open `/route-map`. The map shows 3 to 6 dots joined by a line, numbered in order. Line thickness per stop shows how many seasons he spent there.
2. Type a player name (same search box as Teammates and Stat Clash).
3. Wrong guess: the guessed player's own route is drawn faintly in grey so you can compare shapes, and the next clue appears.
4. Clue order: seasons per stop (e.g. "2001-2004"), position, nationality, club names.
5. Solve within 5 guesses or lose. Share text: one emoji per guess, plus an OG image of the route line.
6. Free play mode: random player from the same pool, unlimited.

## Data
- Careers: `player_seasons` (`name_display`, `year_id`, `teams_played_for`), already in Supabase. Group consecutive seasons per club, like the season grouping in `components/TeammatesPageClient.tsx:163`.
- Stadium coordinates: about 50 clubs have played in the PL since 1992. One static file `data/pl-stadiums.ts` with `{ team, lat, lng }`, written once by hand from Wikipedia. Clubs that moved ground (Arsenal, Man City, Spurs, West Ham): use the current ground, close enough on a country map.
- Map: `react-simple-maps` (already installed) with a UK TopoJSON, England and Wales only so it fits 390px wide.
- Daily pick: seeded from the date like the other dailies, filtered to players with 3+ PL clubs and 100+ PL games so answers are guessable.
- Cost to keep fresh: zero. Newly promoted clubs need one row each summer.

## Build effort
M. Data and map library exist, but it needs a new page, the route drawing animation, the clue ladder and a daily score table.

## Inspiration and what's different
Inspired by career-path guessers (club badges in a row) and Travle-style map routes. Different because the clue is the shape of the career on a real map, not a list of badges. Players learn to read "north-west, then London, then the south coast". It is the first game on the site that joins the football and geography sections.

## Scores
- Originality: 4
- Data availability: 5
- Replayability: 4
- Shareability: 5
- Fit with the site: 5

## Updates
- 2026-11-28: Ben approved on the review page. Reason: increase the scope to be global rather than just england and wales
- 2026-11-29: Build brief (game-designer, run 2026-11-29-1841). Scope is global, per Ben's note: full senior club careers anywhere in the world, drawn on a world map. This replaces the England and Wales map and the PL-only data in the pitch above.

### Build brief: Route Map (global)

**Data source: Wikidata (CC0, free, no key).** `player_seasons` is PL only, so it can't draw a global career. Wikidata has each player's clubs with start and end dates (property P54 with P580/P582 qualifiers) and each club's stadium coordinates (P115 home venue, then P625). Tested on 2026-11-29 for Nicolas Anelka: all 12 senior clubs came back in order (PSG, Arsenal, Real Madrid, PSG, Liverpool, Man City, Fenerbahce, Bolton, Chelsea, Shanghai Shenhua, Juventus, West Brom, Mumbai City), each with stadium lat/lng. The brother's Big 5 + CL scrape is Europe only, so Wikidata is the better source for "global" even after that lands.

**One-off build script, data checked into the repo (no runtime calls to Wikidata):**
1. `scripts/build-route-map.ts`: reads a hand-picked list `data/route-map/players.txt` (one Wikidata QID per line plus display name; start with 300 players: 200 well-known PL players with 3+ senior clubs, 100 global names). Queries `https://query.wikidata.org/sparql` once per 50 players, with a generic User-Agent.
2. Clean-up rules in the script: drop youth, reserve, B teams and national teams (club `P31` is `Q103229495` national team, or label contains "under-", " B", "II", "Reserves"); merge duplicate rows for the same club stint; keep loans as their own stop; sort by start date; drop players with fewer than 3 stops after cleaning.
3. Stadium coordinates: club `P115 -> P625`. If missing, fall back to club `P159 -> P625` (city). If both missing, print the club and skip the player. Write any manual fixes in `data/route-map/club-overrides.json` (`{ "Q-id": { "lat": .., "lng": .. } }`).
4. Output `data/route-map/careers.json`: `[{ id, name, nationality, position, stops: [{ club, clubQid, country, lat, lng, from: 2002, to: 2005, loan: false }] }]`. Expect about 300 x 6 stops, under 150 KB.
5. Print a summary: players kept, players dropped and why, clubs with fallback coords. The Builder pastes it into the branch notes.

**Screens (mobile 390x844 first):**
1. `/route-map` (new `app/route-map/page.tsx` + `components/RouteMap.tsx`, client component): title, Daily / Free play toggle, the map, guess box under it, clue ladder under that.
2. Map: `react-simple-maps` (already used by `components/AroundTheWorld.tsx:13`, same `world-atlas@2/countries-50m.json`). Projection `geoEqualEarth`. Auto-fit: compute the bounding box of the stops and zoom to it with padding (`ZoomableGroup` center/zoom), so a career that never left Europe fills the screen and one that went to China zooms out. Dots numbered 1..n, joined by `Line` (great-circle arcs, which d3-geo draws by default). Dot radius scales with seasons at that stop (1 season 4px, 5+ seasons 9px). No club or city labels.
3. Guess box: player autocomplete over `careers.json` names, client-side, accent-insensitive (normalise with `NFD` and strip diacritics, because Population Challenge doesn't: typing "Osaka" finds nothing there since the data says "Ōsaka").
4. Wrong guess: draw the guessed player's route in grey at 40% opacity (only if he is in `careers.json`), add a red row to the guess list, reveal the next clue.
5. Clue ladder (one per wrong guess): years per stop on the dots, then country flag per stop, then position and nationality, then club names. 5 guesses total.
6. End: animate the line drawing stop by stop (1.5 s total), name the player, show score and share button. Share text: `Route Map #N 🟥🟥🟩 3/5 topbinsfooty.com/route-map`.

**Daily pick:** seed from `new Date().toISOString().slice(0, 10)` like `app/api/around-the-world/daily/route.ts:35`, index into a shuffled copy of `careers.json` filtered to players with 4+ stops. Free play: random from all.

**API routes:** none needed for MVP; everything is static JSON in the bundle (dynamic `import()` of `careers.json` so it doesn't load on other pages).

**State:** `localStorage` key `route_map_daily_YYYY-MM-DD` stores guesses and result so a refresh keeps progress; `route_map_streak` for streak.

**MVP scope (build this):** daily + free play, 300 players, world map with auto-fit, clue ladder, grey compare route, share text, local streak. Link from the home page games list.
**Not in MVP:** leaderboard or Supabase table, OG image, the video export, the stadium-to-stadium Halfway variant.

**Acceptance:** `careers.json` built by the script with the summary printed; Anelka's route shows 12+ stops in the right order; a Europe-only career zooms to Europe; typing "ozil" finds Mesut Özil; refresh mid-puzzle keeps guesses; no layout overflow at 390 px; desktop 1440x900 map is centred with the guess box under it.

**Attribution:** footer line "Career data: Wikidata (CC0)". Map: Natural Earth via world-atlas, public domain.
