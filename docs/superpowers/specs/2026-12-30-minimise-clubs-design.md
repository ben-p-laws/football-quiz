# Minimise with clubs — design

Date: 2026-12-30 · Status: draft for Ben's review

## Intent
Minimise is inspired by GeoHunter: every country is ranked in a category, you're dealt countries one at a time and put each where it ranks best. With Premier League players it falls down:
- the dealt pool fills with players nobody knows (101 of the 169 one-category players are only there for youngest scorer, oldest player or red cards);
- whole-year ages and small counts mean dozens of players share a rank (youngest scorer has 4 distinct ranks across 50 players).

Ben tried a season-based player pool too and decided players don't work. Clubs do: a fixed list of 100 clubs everyone knows, ranked in every category, so every placement gets a real rank.

## Goals
- Replace the player version of Minimise with clubs, on the same page (`/minimise`), same name.
- 100 recognisable clubs, 8 categories, every club ranked 1–100 in every category.
- Data that is easy to source and check; Ben signs off the data before it goes live.

## Non-goals
- No live data feeds or scraping at runtime. Figures are a snapshot, refreshed by editing a file.
- No club filter (the current "Club" picker goes).
- No change to the look of the game screens beyond what clubs need.

## Anti-goals
- Clubs nobody has heard of in the list.
- Wrong figures going live unchecked.
- Breaking other games or the home page.

## The clubs (100)
- Every club in the 2026-27 top 5 leagues (Premier League, LaLiga, Serie A, Bundesliga, Ligue 1), minus the 20 least known, mostly from the Bundesliga, Serie A and Ligue 1. **Sunderland stays in.**
- Plus about 24 giants from elsewhere: Ajax, PSV, Feyenoord, Benfica, Porto, Sporting CP, Celtic, Rangers, Galatasaray, Fenerbahçe, Beşiktaş, Boca Juniors, River Plate, Flamengo, Palmeiras, Corinthians, Club América, Al-Hilal, Al-Nassr, Inter Miami, LA Galaxy and a few more of that stature.
- The exact 100 is drafted by the builder (current top-5 league members checked against a live source, since the season's line-up is past my knowledge) and **Ben approves the list** before figures are gathered.

## The 8 categories
All ranked so #1 is the "most" (or oldest/highest). Ties share the rank of the first in the group (as Minimise does today).

| # | Category | Definition | #1 is |
|---|---|---|---|
| 1 | Domestic trophies | Top-flight league titles + the main national cup (FA Cup, Copa del Rey, Coppa Italia, DFB-Pokal, Coupe de France, and each other country's main cup). Not league cups or super cups. | most |
| 2 | Year founded | Founding year as the club states it | oldest |
| 3 | Stadium capacity | Current home ground's official capacity | biggest |
| 4 | Attendance % of city | Average home league attendance in the last completed league season ÷ population of the city proper the club plays in, as a % | highest |
| 5 | Record fee paid | Club's biggest ever signing fee, € millions | biggest |
| 6 | Record fee received | Club's biggest ever sale fee, € millions | biggest |
| 7 | Instagram followers | Club's main account, dated snapshot (e.g. "as of Jan 2027") | most |
| 8 | Stadium altitude | Home ground's elevation above sea level, metres | highest |

Ben accepted that trophies will have ties. European trophies were dropped (too many zeros); squad market value was dropped (moves with the fee categories); stadium opened was dropped (overlaps year founded).

## Gameplay
Unchanged from today's Minimise apart from the subject:
- 8 clubs dealt one at a time, at random from the 100 (no repeats in a round).
- Place each in one of the 8 categories; each category takes one club.
- Score = sum of ranks; lowest wins; perfect game is 8, worst is 800.
- The "outside the top 50 scores 100" rule goes: every club has a real rank.
- Game over and review show each club's rank and, as now, its best possible category.
- Rank colour bands rescale to 100 (builder's call on the cut points; today's are 1–10, 11–20, 21–35, 36+).
- Copy (how to play, loading animation, labels, icons) changes from players and PL stats to clubs and the 8 categories.

## Approach
Picked: **club data as a file in the code** (e.g. `lib/minimise-clubs.ts`). Ranking happens in the browser.
- Considered: club data in a Supabase table, editable without a deploy. Rejected: a new table and API route for figures that change a couple of times a year.

### Leaderboard
- Keep the existing `minimise_scores` table and `/api/minimise` POST.
- Boards (weekly and all time) only count scores from launch day on, so the old player scores stay stored but are hidden. The launch date is a constant in the code.
- `/api/minimise` GET no longer reads `player_seasons`; it only returns the boards.

## Data gathering and sign-off
- The builder gathers each figure from a public source (Wikipedia first; club sites, Transfermarkt or similar where Wikipedia lacks it), recording a source URL per figure.
- Output for Ben: a review sheet (one row per club, 8 figures + sources) to check before launch. Corrections go into the data file.
- Each dated figure (attendance season, Instagram date) is stored with its date.

## Data rules
- **Attendance % of city (Ben's call):** use the population of the city the club is named after or identifies with, not the town the ground sits in (LA Galaxy → Los Angeles, not Carson). Clubs sharing a city share its population. Small-city clubs ranking high is intended.
- *My call:* attendance is the average home league crowd in the most recent completed season that has a published figure; the season used is recorded per club. A club with no published figure at all is flagged on the review sheet for Ben rather than estimated.
- *My call:* trophies use the club's honours as listed on its English Wikipedia page. "League title" means national top-flight champion as Wikipedia counts it (MLS Cup for MLS clubs; Brazil's unified Série A titles; amateur and pre-war titles count where Wikipedia counts them). "Main cup" is the country's main national cup (Copa do Brasil, Copa Argentina, King's Cup, US Open Cup, Scottish Cup, KNVB Cup, Taça de Portugal, Turkish Cup, Copa MX…).
- *My call:* stadium capacity and altitude use the ground the club plays in on the snapshot date (a club building a new ground keeps its current one).
- *My call:* Instagram followers are one snapshot taken when the figures are gathered, labelled with that month.
- *My call:* the approved club list gates figure gathering: no figures until Ben approves the 100.
- *My call:* the leaderboard launch date is set to the deploy date; the `player_slots` column keeps its name and stores clubs.

## Left to the builder
- The rank band cut points for 100.
- Category icons and short labels, in the existing icon style.
- How to break the sheet into batches for research.

## Added 2026-12-30 (Ben)
- Game over shows the best possible score for the dealt clubs (the lowest total over every placement) next to the player's score.
- The deal stays fully random: no weighting of clubs or rounds.
