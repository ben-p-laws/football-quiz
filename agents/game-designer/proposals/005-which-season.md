# New game: Which Season, name the PL season from a few final positions
status: rejected
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-29-1841

## Pitch
A daily football memory puzzle. You see one line of a Premier League final table, for example "Leicester: 1st". Guess the season (1992-93 to 2025-26). Each guess tells you how many years off you are and whether to go earlier or later, and reveals one more team's finishing position from the same season ("Chelsea: 10th", "Tottenham: 3rd"). The clues are picked so the first one fits several seasons and each new one narrows it. Six guesses. It tests the thing fans argue about in pubs ("was that the year Spurs finished above Arsenal?") and nothing on the site uses the season tables this way.

## How a round plays
1. Open `/which-season`. Clue 1 is shown: one team, its finishing position, and a small badge if it was relegated.
2. Pick a season from a scroll wheel (mobile) or dropdown (desktop) of all PL seasons.
3. Wrong guess: the row shows the season and "3 years too early" with an arrow; clue 2 appears.
4. Clue order is chosen by the daily generator: clue 1 is the least telling (a mid-table side), the last clue is the champion.
5. Solve within 6 guesses. Score = guesses used. Share: `Which Season #N ⬆️⬇️⬆️✅ 4/6` (arrows show the direction hints).
6. Free play: unlimited random seasons, with a streak counter.

## Data
- `pl_season_tables` (`season`, `team`, `position`, `relegated`), already in Supabase and used by `app/api/grid/route.ts` and `app/api/bingo/route.ts`. 34 seasons x 20 teams.
- Clue ordering: for each candidate clue, count how many seasons share that exact team+position (or team within 2 places). Start with clues true in 3+ seasons' neighbourhoods and end with the most unique ones. All computed in the API route from one cached query.
- Cost to keep fresh: zero. One new season of rows each summer, which already happens for Grid and Bingo.

## Build effort
S. One small API route (`app/api/which-season/route.ts`, daily seed from `new Date().toISOString().slice(0, 10)` like `app/api/around-the-world/daily/route.ts:35`), one page, no new data.

## Inspiration and what's different
Inspired by Wordle-style higher/lower number guessing and by "career path" football guessers that reveal one step per wrong guess. Different because the answer is a season, not a player, and the clues are league positions, which no game on the site or on the sites I found uses. Later, the brother's Big 5 scrape gives La Liga, Serie A, Bundesliga and Ligue 1 versions for free.

## Scores
- Originality: 4
- Data availability: 5
- Replayability: 4
- Shareability: 4
- Fit with the site: 5

## Updates
