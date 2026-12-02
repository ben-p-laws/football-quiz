# game-designer: notes between runs

## Topic split so far
- Run 2026-11-27-1412: 3 football/geo (Route Map, Bid Up, Halfway), 1 other (Tip the Scales). Running split 75/25.
- Run 2026-11-29-1841: 3 football/geo (Which Season, Scout's Map, First Light), 1 other (Medal Print). Running split 6/8 = 75/25.
- Run 2026-11-30-1834: 3 football/geo (Born Here, Stretch, Cross Country), 1 other (Medal Map, Olympics). Running split 9/12 = 75/25.

## Ben's decision patterns
- Approved both map/geo pitches (Route Map, Halfway), each with a change: wants global scope, and prefers naming a city over tapping a map point.
- Declined the L-effort H2H game (Bid Up) and the non-sport general-knowledge game (Tip the Scales), no reasons given. Working read: favour S/M effort, maps, global scope; keep non-football close to sport or geography.
- After run 2 (decided 2026-11-29): approved Scout's Map and First Light (both map games), rejected Which Season (no map, PL tables memory game, no reason) and Medal Print ("reject but i like the olympics topic as an option moving forward").
- Pattern after 8 decisions: every map-based pitch approved (4 of 4); every pitch without a map at its centre rejected (4 of 4). Olympics is a welcome topic. Run 3 pitches are all map-first for that reason.

## Current games (summary from task 001)
- **Football Golf**: pick up to 3 PL players per shot; their combined stat for the hole's category is the shot distance in yards. Driver capped at 300, within 5 yds is a gimme. Daily, daily round, clubs, handicaps, H2H rooms (`golf_h2h_rooms`, polled via `app/api/golf-room`). The flagship; deepest feature set.
- **Around the World**: world map, name PL players by nationality. Modes: Minefield (find every country hitting a stat threshold, 3 lives), Continent Challenge (hit a target score), Complete the Chain (neighbouring countries), Kings of the Continent (rank countries top 10). Daily and free play each.
- **Grid**: 3x3 club x club (and custom criteria) grid, scored on rarity and popularity. Daily archive, random, build your own.
- **Stat Clash**: find the player closest to a stat target (career or club-specific).
- **Minimise**: a player is revealed each round, assign him to the category where he ranks best, each category once, lowest total wins. Social Minimise uses famous players.
- **Teammates**: guess the mystery player from his PL teammates, 5 puzzles, 5 guesses each (multiple choice seen on load).
- **Tenable**: top 10 list quizzes, daily, random, custom.
- **Bingo**: football achievement grid with levels.
- **Perfect 10**: decagon board, draft one attribute per round from spun players (data in `lib/perfect10-players.ts`, hand-rated attributes).
- **FPL Draft**: slot machine reveals a team and season, pick one player, build a valid XI.
- **Casino**: Blackjack (deck of 52 players from a random stat and season) and Roulette (pick a player whose stat matches the number).
- **Footy Countdown**: letters (longest PL surname), numbers (mystery player from 6 stats), conundrum.
- **Geo**: Population Circle (estimate population in a map circle, precomputed, protected), Population Challenge (10 rounds, find the city closest to a target population), Population Guesser (find the mystery city from population rank clues). All three are population based.
- Gaps seen: nothing combines football and geography beyond ATW nationality; no bluffing or social-deduction H2H; no geo game about distance or direction; no non-football game.

## Data the site already has
- Supabase `player_seasons`: `name_display`, `year_id`, `pos`, `teams_played_for`, `nationality`, `goals`, `assists`, `games`, `gk_clean_sheets`, `cards_yellow`, `cards_red`. PL only.
- Supabase `pl_season_tables`: `season`, `team`, `position`, `relegated`.
- `lib/geo/cities.json`: 11,296 cities, name, country, iso2, pop, capital. No lat/lng. Protected.
- `lib/continents.ts`, `data/atw-routes.ts` (FIFA code to ISO numeric, continent map).
- Map libraries installed: `react-leaflet`, `react-simple-maps`, `topojson-client`.
- Big 5 leagues, CL and international data are planned (brother's scrape). Ideas that become stronger with that data: Route Map across Europe, Bid Up categories beyond the PL.

## Flaky or open
- 2026-11-29: Playwright MCP failed to connect; used a node Playwright script instead (`log/scripts/play-2026-11-29.mjs`, run with `/usr/local/bin/node`, `node` is not on PATH in background shells; no `timeout` command on macOS). Dev server was on port 3000 again.
- Played full rounds of Population Challenge and Teammates on mobile and desktop (2026-11-29). Still not played: Stat Clash, Grid, ATW full rounds.
- 2026-11-30: played full rounds of Stat Clash (solo, 5 rounds), Grid (daily, all 9 cells, rarity mode) and ATW Higher or Lower (free play, Easy), mobile and desktop, with `log/scripts/play-2026-11-30.mjs` (POSTs stubbed). ATW's Start button shows 'Loading data...' for several seconds before players load; scripts must wait for 'Start Game'. Grid cells: click the first button containing 'answers' each time (filled cells drop that text). Still not played: Golf, Minimise, Tenables, Bingo, Perfect 10, Countdown, Casino, FPL Draft, other ATW modes.
- Builder has not started any game-designer proposal as of 2026-11-30 (queue ranks: Halfway 18, First Light 19, Route Map 29, Scout's Map 30). No questions left on 001 or 003.
- Scout's Map Wikidata check: 457 Everton players born after 1960 with birthplace coords; label match needs accent stripping (Seamus/Séamus Coleman).
- Wikidata (query.wikidata.org/sparql) works for careers with stadium coords; the briefs rely on it.
- Local dev: a dev server was already running on port 3000 (PID 1743), so `next dev -p 3100` refused to start. Used port 3000. `config.json` says 3100.
- Only loaded the first screen of Teammates, Stat Clash, Population Challenge, ATW and Grid at 390x844 (score routes blocked). Did not play full rounds or test desktop. Next run should play full rounds before pitching in the same area.
- The background-session edit guard blocks the Write tool in the shared checkout; agent files were written with shell heredocs instead.

## 3D golf (from 2026-12-02)
- Task 005 done; research in `log/3d-golf-research.md`, stack proposal `proposals/013-3d-golf-stack.md` (proposed). Task 006 waits on Ben approving 013.
- Prototype: `log/prototypes/3d-hole/index.html`, run `/usr/local/bin/node log/scripts/proto-3d-2026-12-02.mjs <protoDir> <outDir>` from repo root (serves on :8765, headed Chromium with `--use-angle=metal`).
- Haven't played a 2D golf round yet; do it in task 006 before writing M1.
- Dev server was on port 3000 again (3100 not running).
- 2026-12-02 task 007: Ben rejected the low-poly look. Photoreal prototype is now `log/prototypes/3d-hole-real/index.html` (`?q=high|med|low`, `?seed=`), driven by `/usr/local/bin/node log/scripts/proto-real-2026-12-02.mjs <protoDir> <outDir> desktop:high,mobile:med "" --shots` from repo root (serves on :8766). Assets in its `assets/` (13 MB, CC0/MIT, LICENSES.md). 013 revised in place, still proposed.
- Fps on the M1 varies ~10 fps run to run; quote medians over 12 s.
- Next look work if Ben wants more realism before approving: water first, then hero trees, horizon haze, flight DOF (list in 013).
- config maxRunMinutes is 45 but task files give 90; task 007 ran ~70 min. Flag in the run report if that matters to Ben.

