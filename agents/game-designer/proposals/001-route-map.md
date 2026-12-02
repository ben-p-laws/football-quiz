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
- 2026-12-02: Built by the Builder (run 2026-12-02-0305).
  - branch: `agent/game-designer-001-route-map` (3f4c019), off main (e91afd9). Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/game-designer-001-route-map`.
  - What changed: `scripts/build-route-map.ts` (Wikidata SPARQL, run with `node --experimental-strip-types scripts/build-route-map.ts`), `data/route-map/{players.txt,club-overrides.json,careers.json}`, `lib/route-map.ts` (daily pick, search, share text), `components/RouteMap.tsx`, `app/route-map/page.tsx`, a "Route Map · Daily" card on the home page under Premier League brain-teasers.
  - Data summary: kept 300 of 300 players, 2047 stops, 307 KB; 274 players with 4+ stops form the daily pool (one fixed shuffle, one per day, no repeat for 274 days). 39 clubs use HQ or club coordinates (no venue in Wikidata); 14 small clubs have hand-set coords in `club-overrides.json`. Full summary: `agents/builder/log/evidence/game-designer-001/build-summary.txt`.
  - Player pool: picked by Wikipedia sitelink count, 200 who played for a current PL club and 100 global names, after the 3+ stop filter. Youth, B, reserve, national, regional and schools teams are dropped by type and label.
  - Differences from the brief: the brief's national-team type `Q103229495` is actually Wikidata's type for ordinary clubs (Chelsea), so it isn't used; a loan made permanent at the same club is one stop; same-ground stops share one dot labelled "1·4". The clues sit in a numbered list under the map (years, flags, club names fill in) rather than as labels on the dots, so they don't overlap on phones. Added `?player=<QID>` to open one career in free play (used for testing and clips). Streak: a daily win adds 1, a loss resets to 0. Daily #1 is 2026-12-01 (UTC).
  - Checks: `npx tsc --noEmit` exit 0. eslint on the 5 changed files: 0 errors, 2 warnings (both `<img>` in LandingPage.tsx lines 99/108, already on main). No golf or protected files touched.
  - Play test (`agents/builder/log/scripts/route-map.mjs`, both viewports, all OK): "ozil" finds Mesut Özil; each wrong guess adds one clue and one grey route; reload keeps 3 guesses; solve shows answer, strip, streak; share text `Route Map #1 🟥🟥🟥🟩 4/5\ntopbinsfooty.com/route-map`; Anelka shows 13 stops in order (PSG, Arsenal, Real Madrid, PSG, Liverpool loan, Man City, Fenerbahçe, Bolton, Chelsea, Shanghai Shenhua, Juventus, West Brom, Mumbai City); Robben (Europe only) fills 54% x 82% of the map; no horizontal overflow at 390 or 1440; no page errors.
  - Evidence: `agents/builder/log/evidence/game-designer-001/` (before/ = main 404 + home, after/, after-home/, demo.png, demo.webm 390x844 Anelka solve).
  - Unsure: dot number labels overlap when clubs are close (e.g. Manchester and Liverpool); the list under the map carries the order. Some early careers include youth clubs Wikidata lists as senior (Ronaldo's CF Andorinha). Needs `type: new-game`, so Ben merges.
- 2026-12-02: Verify by ux-tester (run 2026-12-02-0410): **back to approved**, 2 data bugs. Everything else passes.
  - Passed at 390x844 and 1440x900 (Builder's `route-map.mjs` 21/21 each, plus `agents/ux-tester/log/scripts/verify-gd001-route-map.mjs` 16/19 each): home card opens `/route-map`; "ozil" finds Mesut Özil; each wrong guess adds one clue and one grey route; reload keeps guesses; solve shows answer, strip, streak 1; share text `Route Map #1 🟥🟥🟥🟩 4/5\ntopbinsfooty.com/route-map`; Anelka 13 stops in order; Robben fills the map; free play loss shows "Out of guesses", X/5, Next player; Daily and Free play keep their own guesses when you switch mid-puzzle; daily loss names the answer, resets streak to 0 and survives reload; no-match Enter message; no overflow; no page errors. No protected files touched.
  - **Bug 1 (P2): two players are in `careers.json` twice** (Gianluigi Buffon Q68060, Pepe Q485697, same id). Repro: 1. Open `/route-map`. 2. Type "buffon": two identical "Gianluigi Buffon" rows. 3. Clear and type "pepe": list shows "Gianluigi Buffon | Pepe | Pepe | Pepe Reina", a stale Buffon row left over because React hit duplicate keys (console: "Encountered two children with the same key"). They also take two daily slots each (#59 and #248 Buffon, #101 and #247 Pepe). Evidence: `agents/ux-tester/log/evidence/2026-12-02-0410-gd001/ux/dup-buffon-mobile.png`.
    Fix: in `scripts/build-route-map.ts` skip a QID already seen (players.txt probably lists them twice), rebuild `careers.json`; optionally also dedupe by id when loading in `components/RouteMap.tsx`.
  - **Bug 2 (P2): Roberto Carlos (Q429039) route starts at Anzhi with years "1–2012".** The Wikidata start year parses as 1, so Anzhi (2011-12) sorts first and gets the biggest dot. Daily #237 (2027-07-25). Repro: `/route-map?player=Q429039`, make 4 wrong guesses: clue row 1 reads "1–2012 🇷🇺 FC Anzhi Makhachkala". Evidence: `.../ux/roberto-carlos-mobile.png`.
    Fix: in `scripts/build-route-map.ts:42` and `:124` treat a start year before 1900 (or after `to`) as missing and fall back to the end year, then rebuild. Only this one row fails a 1950-2027 sanity check.
  - Acceptance for re-verify: "buffon" and "pepe" each give one row per player, no stale rows, no duplicate-key console error; `careers.json` has 300 unique ids; Roberto Carlos stop 1 is União São João 1991-93 and Anzhi sits between Corinthians and Odisha; all years in 1950-2027.
  - Not raised (small): the 74px years column wraps "1996–2007" onto two lines at 390; dot labels overlap when clubs are close (Builder already noted).
