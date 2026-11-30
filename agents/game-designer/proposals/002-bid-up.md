# New game: Bid Up, a head-to-head bidding war over how many players you can name
status: rejected
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-27-1412

## Pitch
A two-player H2H game built on bluffing and knowledge. Both players see a category, for example "Brazilians who played for Chelsea" or "Players with 10+ PL goals in a season for Everton". They take turns raising a bid: "I can name 4", "I can name 6". When one player passes, the other must name that many valid players within 45 seconds. Hit the bid and you win the point; fall short and your opponent wins it. First to 5 points. It rewards knowing your own depth, and it works on video because the tension is in the bid, not the typing.

## How a round plays
1. Host creates a room and shares a link, same flow as Golf H2H.
2. A category is revealed to both players. The number of valid answers stays hidden.
3. Player A opens with a bid of 1 or more. Player B raises or passes. 10 seconds per bid.
4. On a pass, the last bidder gets 45 seconds to type names. Each valid name ticks a counter on both screens. Wrong or duplicate names cost only time.
5. Hit the bid: +1 to the bidder. Miss: +1 to the opponent. After the round both see the full answer list and the true count.
6. Next category. First to 5 wins. The loser of a round bids first in the next.
7. Solo practice: bid against a bot that bids the true count times a random factor (0.3 to 0.7).

## Data
- Categories built from `player_seasons` (`nationality`, `teams_played_for`, `goals`, `assists`, `games`, `pos`, `gk_clean_sheets`, `cards_yellow`) and `pl_season_tables` (titles, relegations). The Grid criteria in `app/api/grid/route.ts` and `app/api/grid-custom/route.ts` already produce most of these intersections, so reuse those builders.
- Only use categories with 8 to 40 valid answers, so bids stay interesting.
- Rooms: copy the shape of `golf_h2h_rooms` (polling via an API route, room id, device id) into a new `bid_rooms` table. No accounts.
- Cost to keep fresh: zero. Updates with the existing season data.

## Build effort
L. Category generation is mostly reuse, but the turn-based bidding state, a timed answer phase that both players watch live, and the bot are new.

## Inspiration and what's different
Inspired by TV quiz and pub formats where you bet on how many you can name. Different because the bidding is the game: you judge your own depth and read your opponent. Nothing on the site has a bluffing layer, and the football H2H games found online are speed races.

## Scores
- Originality: 4
- Data availability: 5
- Replayability: 5
- Shareability: 4
- Fit with the site: 4

## Updates
- 2026-11-28: Ben declined on the review page.
