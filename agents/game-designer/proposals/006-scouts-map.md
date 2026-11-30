# New game: Scout's Map, guess the club from where its players were born
status: approved
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-29-1841
change: New game: guess the club from players' birthplaces

## Pitch
A daily football and geography puzzle. A world map shows one dot for the birthplace of every player who made 30+ Premier League appearances for a mystery club. No names, no labels. Arsenal lights up France and West Africa, Everton and Bolton have dense North-West England clusters, Brighton's dots spread over places no one expects. You guess the club. Wrong guesses narrow it down with clues. It turns a club's recruitment history into a picture, and the map is a ready-made video hook ("Whose scouts are these?").

## How a round plays
1. Open `/scouts-map`. World map with 40 to 150 dots; dot size grows with the number of players born in that city.
2. Type a club (autocomplete over the ~50 PL clubs).
3. Wrong guess: the guessed club's dots flash on in grey for 2 seconds so you can compare shapes, then a clue appears.
4. Clues in order: number of PL seasons the club has had; the decade filter (dots of one decade only, the club's busiest); the top 3 birth countries; the club's stadium as a red star.
5. 5 guesses. Share: emoji per guess (an OG image of the dot map is a later add-on).
6. Free play: random clubs, plus an "era" toggle (1992-2005, 2006-2026).

## Data
- Clubs and appearances: `player_seasons` (`name_display`, `teams_played_for`, `games`), already in Supabase.
- Birthplaces: Wikidata (CC0, free). Place of birth (P19), its coordinates (P625). The same one-off script pattern as Route Map (`001-route-map.md`, build brief): query Wikidata for humans whose P54 includes each PL club, take P19 coords, match to `player_seasons` names by club plus normalised name. Write `data/scouts-map/birthplaces.json` (`{ name, club, lat, lng, birthCountry }`).
- Expected match rate is high for players with 30+ apps (they nearly all have Wikidata entries). The script prints unmatched names so the Builder can add a small overrides file.
- Cost to keep fresh: re-run the script each summer for new signings. Zero cash cost.

## Build effort
M. The map and the Wikidata script pattern come from Route Map; the new work is the name matching and the dot clustering. Cheaper if Route Map is built first.

## Inspiration and what's different
Inspired by Worldle-style shape guessing and by club recruitment heat maps shared on football Twitter. Different because the shape is made of people, and the answer is a club, not a country. It is the second game joining the football and geography sections, and it reuses Route Map's pipeline.

## Scores
- Originality: 5
- Data availability: 4
- Replayability: 3
- Shareability: 5
- Fit with the site: 5

## Updates
- 2026-11-29: Ben approved on the review page. No change requested.
- 2026-11-30: Build brief (game-designer, run 2026-11-30-1834). Build after Route Map (`001-route-map.md`): it reuses that brief's map component and Wikidata script pattern. Builder queue rank 30 (PM, 2026-11-30).

### Build brief: Scout's Map

**Data check done this run:** Wikidata query for people with P54 (member of sports team) = Everton (Q5794), born after 1960, with a birthplace (P19) that has coordinates (P625): 457 people. Spot check: Tim Cahill -> Sydney, Mikel Arteta -> San Sebastian, Leighton Baines -> Kirkby, all with coords. Seamus Coleman did not match on the plain English label "Seamus Coleman" (Wikidata label has an accent: "Séamus"), so name matching must strip accents. Only one club tested.

**One-off build script, data checked into the repo (no runtime calls to Wikidata):**
1. `scripts/build-scouts-map.ts`. Input: from Supabase `player_seasons`, sum `games` per (`name_display`, club) across seasons, splitting `teams_played_for` the same way `app/api/grid/route.ts:122` does. Keep pairs with 30+ games. This is the target list.
2. `data/scouts-map/clubs.json` (hand-written, about 50 rows): `{ club: "Everton", qid: "Q5794", stadium: { lat, lng } }`. Club name must match the spelling in `teams_played_for`.
3. For each club, one SPARQL query to `https://query.wikidata.org/sparql` (generic User-Agent, 1 request per second): people with `wdt:P54 wd:<qid>`, `wdt:P19 ?place`, `?place wdt:P625 ?coord`, plus `?place wdt:P17 ?country` and English labels for person, place, country. Also fetch `skos:altLabel` for the person, to match nicknames ("Juninho").
4. Match: normalise both names (NFD, strip diacritics, lower case, drop dots and hyphens). Match on club + normalised full name, then on club + surname if exactly one candidate. Write unmatched names to stdout; manual fixes go in `data/scouts-map/overrides.json` (`{ "name|club": { place, lat, lng, country } }`).
5. Output `data/scouts-map/birthplaces.json`: `[{ name, club, games, place, country, lat, lng, firstSeason }]`. Expect about 50 clubs x 60 players, under 300 KB.
6. Print match rate per club. Clubs under 85% matched after overrides are left out of the daily pool (still in the autocomplete) and listed in the branch notes.

**Screens (mobile 390x844 first):**
1. `/scouts-map` (`app/scouts-map/page.tsx` + `components/ScoutsMap.tsx`, client component). Title, Daily / Free play toggle, map, guess input, clue list. Link from the home page games list next to Route Map.
2. Map: the same `react-simple-maps` setup as `components/AroundTheWorld.tsx:13` (`world-atlas@2/countries-50m.json`), projection `geoEqualEarth`. Start view: whole world. A "Zoom to UK and Ireland" toggle button, because most clubs have a dense cluster there that the world view squashes into one blob.
3. Dots: group players by place (round lat/lng to 2 decimals). Radius 3px for 1 player, +1.5px per extra player, max 12px. One colour (brand primary) at 70% opacity so overlaps read as darker. No labels, no tooltips before the end.
4. Guess input: autocomplete over the club list, accent-insensitive.
5. Wrong guess: the guessed club's dots fade in grey over the map for 2 s, then fade out; a red row is added; the next clue appears.
6. Clues, one per wrong guess: (1) number of PL seasons the club has played (from `pl_season_tables`, count of rows per team); (2) the top 3 birth countries with counts; (3) the decade filter: only dots of players whose first season for the club is in the club's busiest decade; (4) the stadium shown as a red star.
7. End (win or 5 guesses): club name and badge if the site has one, then tap any dot to see the players born there. Share text: `Scout's Map #N 🟥🟥🟩 3/5 topbinsfooty.com/scouts-map`.

**Daily pick:** seed from `new Date().toISOString().slice(0, 10)` like `app/api/around-the-world/daily/route.ts:35`. Pool: clubs with 5+ PL seasons and 40+ matched players (so the map has a shape). No repeat within 30 days: shuffle the pool once with a fixed seed and step through it by day number.

**API routes:** none for MVP. `birthplaces.json` is loaded with dynamic `import()` on this page only. The 30+ games filter is applied in the build script, so no Supabase call at runtime. Clue (1) counts are written into `clubs.json` by the script.

**State:** `localStorage` `scouts_map_daily_YYYY-MM-DD` (guesses, result) and `scouts_map_streak`.

**MVP scope (build this):** daily + free play, all clubs that pass the match-rate rule, the UK zoom toggle, 4 clues, grey compare dots, end screen with tap-a-dot names, share text, local streak. Not in MVP: era toggle, OG image of the map, leaderboard.

**Acceptance checks:**
- Build script prints match rate per club; daily pool clubs are all at 85% or above.
- At 390x844 the whole map, the input and the first clue are visible without scrolling. Dots are tappable at the end (min 24px hit area, even when the dot is drawn smaller).
- Typing "everton", "Everton" and "EVERTON" all find the club; typing "Seamus Coleman"-style accented names is not needed (club guess only), but the matcher must have handled them.
- Refresh mid-game keeps guesses. A finished daily can't be replayed for a different score.
- No network request to wikidata.org at runtime (check the Network tab).
