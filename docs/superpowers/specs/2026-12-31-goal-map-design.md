# Goal Map: guess the club from its world map (design)

Status: draft for Ben's approval, 2026-12-31. Name: "Goal Map" (Ben, even though maps also use appearances, assists and yellow cards).

## Intent

A football and geography mix. One Premier League club season becomes a world map: each country is
shaded by how much that club's players from that country did in one stat (goals, appearances, assists
or yellow cards). The season and stat are shown; the club is hidden. The player guesses the club.
Arsenal 2023/24 goals lights up England, Brazil, Germany, Belgium and Norway; that picture is the puzzle.

Why: a new game idea of Ben's that uses data the site already has, and is built from the start as a
daily, so it fits the roadmap (golf-style dailies, then a daily speed run).

## What Ben decided

- **Seasons:** 2005/06 onwards only (early seasons are almost all England and too samey).
- **Stats:** each map uses one of goals, appearances, assists, yellow cards, so days are less repetitive.
- **Two guesses per map.** After a wrong first guess, a clue: each lit country shows its total and how
  many players made it (e.g. "Brazil · 14 assists · 3 players").
- **Scoring per map:** right with no clue = 3, right after the clue = 1, wrong twice = 0.
- **Daily:** 5 maps, the same for everyone that day, one go a day, a daily leaderboard. A perfect day is 15.
- **Plus practice:** unlimited practice maps after (or instead of) the daily. They don't count.
- **Build approach:** a prebuilt data file, checked on the server (below).

## Approaches considered

1. **Prebuilt data file, checked on the server (chosen).** A script turns `player_seasons` into one
   JSON file of every club-season's per-country totals for the 4 stats. API routes pick maps, send the
   browser the shading only, check guesses and score. Fast, testable, and the daily board can't be
   gamed by reading the page. Cost: rerun the script if old seasons' data is corrected.
2. **Live from Supabase per request.** No generated file, always current, but slower, more load and
   more moving parts for numbers that never change.
3. **Everything in the browser.** Simplest, but today's answers are readable in the page, which breaks
   a daily leaderboard.

## Goals

- A map you can read at a glance on a phone: hot countries obvious, a light map means a quiet stat.
- Guessing feels fair: you choose from the 20 clubs in that season, shown as crests.
- The clue makes a wrong guess useful, not just a loss of points.
- Daily is shareable and comparable: the same 5 maps for everyone, one board per day.

## Non-goals

- No cup, European or non-Premier League data. League figures only, as `player_seasons` holds them.
- No 2026/27 (in progress; totals change). Seasons 2005/06 to 2025/26.
- No near-impossible maps: **Ben: every map, daily and practice, lights at least 6 countries.**
  Checked: about 1,600 of the 1,680 club-season-stat maps qualify (goals 392/420, appearances 420,
  assists 374, yellows 418), so the pool stays large.
- No accounts. Same name and device approach as the golf dailies.
- No share-image or share text in v1 (can follow).

## Anti-goals

- Answers reachable from the browser before guessing (daily maps and practice maps alike).
- A map where nothing is lit (a club-season-stat with no players having that stat must never be dealt).
- Two players getting different daily maps because of their time zone.

## Data

Source: Supabase `player_seasons` (columns used: `name_display`, `year_id` like "2023-2024", `games`,
`goals`, `assists`, `cards_yellow`, `nationality` like "eng ENG", `teams_played_for`).

- **Script** (`scripts/build-goal-map-data.mjs` or similar, run by hand, output committed):
  for each season 2005-2006..2025-2026, each club in that season, each stat, the per-nationality total
  and the number of players contributing (players with a non-zero value). Nationality is the 3-letter
  FIFA code (the part after the space, as Around the World's `fmtNat` reads it).
- **Players at two clubs in one season:** checked on real data. 2005/06 to 2024/25 have one row per
  club (Torres 2010/11: a Liverpool row and a Chelsea row), so each row counts for its own club.
  2025/26 instead has 16 combined rows with `teams_played_for = "2 Teams"` (Semenyo, Eze, Guehi...),
  which cannot be split by club. **Ben: keep 2025/26 and split those 16 by hand.** The builder sources each
  player's per-club league figures (games, goals, assists, yellows) from a reliable source, writes them to a
  committed override file with a source per row, and the script uses it in place of the "2 Teams" rows.
  A test checks every "2 Teams" row is covered and each split adds up to the combined row. "2 Teams" is never a club.
- Rows with 0 games or no nationality (about 1,400 unused squad players, 11 with no nationality) are skipped.
- Club names are spelled the same in every season (e.g. "Manchester Utd", "West Brom"); 20 per season.
- **Club names** are as `player_seasons` writes them; the file also stores the 20 clubs per season
  (for the guess grid) and a club id used for crests.
- Output: `lib/goal-map/data.json`, roughly 21 seasons x 20 clubs x 4 stats. Server-only import.

## The map

- Reuse Around the World's world map: world-atlas countries outlines, d3-geo, and its FIFA-to-ISO
  country matching (`ISO_TO_FIFA`, `CENTROIDS`).
- Shading: a single-hue scale (light to dark) by the country's share of the map's highest total.
  Countries with nothing stay the base map colour. Builder picks the scale; it must make 1 vs 3 vs 30
  distinguishable (a square-root or banded scale, not linear).
- **Home nations (my call):** the world outlines merge England, Scotland, Wales and Northern Ireland
  into one UK shape. Draw the four home nations separately (add a small outline file for them),
  because England is usually the hottest country and Welsh or Scottish players are real tells
  (Swansea, Cardiff). Fallback if that proves fiddly: one UK shape shaded by the combined total, with
  the clue listing the nations separately.
- **Framing (my call):** the map frames the lit countries (Around the World's `computeProjection`
  does this), so a mostly European map is not a speck on a world view. Every lit country must be in view.
- **Tiny countries (my call):** some of the 122 nationality codes (e.g. GIB, MSR, BER) have no shape
  on the 50m map. They still count, and appear in the clue list; a small dot at the country's
  location marks them on the map if there is no shape.
- Before the clue the map has no numbers. After the clue each lit country gets a label or a list
  beside the map: country, total, players. Builder's call which reads better on a phone; a list
  sorted by total is the safe default (small countries are hard to label).

## A round

1. Header: season and stat, e.g. "2023/24 · Assists", and map n of 5 (daily) or "Practice".
2. Map, shaded.
3. Guess grid: that season's 20 clubs as crests with short names. Tap one to guess.
4. Wrong first guess: that crest is crossed out, the clue appears, guess again.
5. Second guess or right first guess: reveal the club, the points (3, 1 or 0), and the scorers
   behind the map (top players by the stat, with their country).
6. Next map.

## Daily

- The 5 daily maps come from a seed of the London date (as the golf dailies use), so everyone gets
  the same set. Rules for the 5: 5 different clubs (Ben: no club twice in a day, even across seasons), at least 3
  different stats, every map at least 6 countries lit. A map may come up again on a later day.
- The server picks the maps and never sends the club until the map is finished.
- One go a day per device (golf's pattern), and **guesses lock on the server (my call):** each guess is
  saved before the answer is returned, so playing, reloading and replaying cannot change a score, and
  a reload mid-way resumes where the player left off. The day's points are worked out from the saved
  guesses. (Device ids can still be reset, as with golf; that is accepted.)
- End screen: day score out of 15, the 5 maps' results, the daily board.
- Table: a new Supabase table `goal_map_daily_entries` (date, device_id, player_name, guesses jsonb,
  points, finished, created_at, unique on date + device_id); the row is created at the first guess. Ben creates it; the spec's plan gives the SQL.
- Names go through `lib/name-filter` like the other boards.

## Practice

- Endless: one random map at a time from the qualifying maps (6+ countries), same rules and scoring display, no board.
- Same server checking (practice answers also stay off the browser until guessed).

## Server routes (shape left to the builder)

- Get a map: returns season, stat, the shading per country, and the 20 clubs to guess from, plus an
  opaque map token. Never the club.
- Guess: takes the token and the club; returns right or wrong, and on a wrong first guess the clue
  (per-country total and player count); on the final guess, the answer and its top players.
- Daily: returns today's 5 tokens and shading; a finish call records the day's points, which the
  server works out itself from that device's guesses (it does not trust a client total).
  The server knows the guesses because each daily guess is written to that device's row first.
- Daily board: GET by date.

## Crests

- Reuse `public/minimise-crests` where the club is already there. Add the missing Premier League
  clubs from 2005/06 on (Wigan, Bolton, Blackburn, Stoke, Swansea, Cardiff and so on, about 25) the
  same way: Wikipedia infobox crest, 96px PNG, checked on a contact sheet. Shared folder, so rename
  to `public/crests` only if it stays simple; otherwise keep the existing path.

## Site placement

- Home page Football section order (Ben): Minimise, then Goal Map, then Perfect 10. A new row in that
  section, with the popout lobby (`sheet: true`) like
  Perfect 10 and Minimise: the lobby offers "Today's 5" (or your score if played) and "Practice".
- Its own route (`/goal-map`).

## Left to the builder

The colour scale, the exact layout of the clue list, the token design, the script language, and the
copy. Follow the site's existing look (Minimise and the golf dailies) and Next 16 conventions
(read `node_modules/next/dist/docs/` first, per AGENTS.md).

## Tests that matter

- Data: every map dealt lights at least 6 countries; seasons are exactly 2005/06 to 2025/26; every "2 Teams"
  row is replaced by its hand split, and the splits add up.
- Daily: the same date gives the same 5 maps; 5 different clubs; at least 3 stats.
- Scoring: 3 / 1 / 0, day total recomputed on the server, a second entry for the same device and date
  is refused.
- The map and guess responses never contain the club before the map is finished.
