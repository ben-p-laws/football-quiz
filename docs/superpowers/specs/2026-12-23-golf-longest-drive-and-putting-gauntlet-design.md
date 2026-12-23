# Football Golf: Longest Drive and Putting Gauntlet

## Why
Three daily challenges, each with its own feel. Closest to the pin is about precision on one hole. Longest drive is the opposite: no ceiling, so go big. The putting gauntlet is a 10-putt test of control where the margin keeps shrinking.

## 1. Longest drive (replaces the 3-hole shootout)
- One shot a day. Everyone gets the same stat question, seeded by date.
- You pick 3 players. Their combined stat is the drive distance.
- There's no pin, no out of bounds and no upper limit. The highest total wins.
- Ties share a rank.
- It reuses the current game screen, the same way the pin daily does. The ball flies the full distance and there's no "past the pin".
- The question pool is the same one Closest to the pin uses.
- Lobby row: "Longest drive", with a ball-flight-arc icon (a tee, a long arc and a far ball) in the house duotone style.
- The setup sheet opens in place like the other boxes and has a pinned Tee Off button.
- Done screen: your distance, your 3 picks and the leaderboard.
- Data: a new table, `golf_daily_drive_entries` (date, player_name, device_id, distance), created by Ben. A route at `/api/golf-daily-drive` handles GET and POST. On POST it rejects anything that isn't a whole number from 0 up.
- The shootout route and table stay as they are, unused. Nothing is deleted.

## 2. Putting gauntlet (new third daily)
- Every day there are 10 putts, the same for everyone, seeded by date.
- Each putt has:
  - a new stat question;
  - a target, a whole number from 10 to 20;
  - a safe zone. Putt N has a zone of ±(11 − N), so putt 1 is ±10 and putt 10 is ±1.
- You pick one player per putt. Their stat is the putt. The distance is |stat − target|.
- A putt is made if the distance is within the zone. If not, the hole is failed and its distance counts as 10.
- Play always goes through all 10 putts. Players can be reused.
- Score: putts made out of 10. Tiebreak: the lowest total distance across all 10 putts.
- Screen: its own compact screen.
  - The question and the target sit at the top.
  - A top-down green shows the ball, the hole, and the safe zone as a ring around the hole that shrinks putt by putt.
  - One name box with suggestions sits below.
  - After each putt the ball rolls to its distance and the result shows Made or Missed.
  - A strip shows progress across the 10 putts.
- Questions: only categories where one player's value can realistically land from 10 to 20. **Builder's call:** a curated list of stat categories, checked against the data.
- Lobby row: "Putting gauntlet", with a stepped-target icon (concentric rings, getting smaller). It gets the same expanding setup sheet with a pinned button.
- Done screen: X/10, the total distance, 10 chips (made or missed, with each distance) and the leaderboard.
- Data: a new table, `golf_daily_putt_entries` (date, player_name, device_id, made int, total_distance int), created by Ben. A route at `/api/golf-daily-putt` handles GET and POST. On POST, `made` must be 0–10 and `total_distance` 0–100.
- localStorage key: `golf_daily_putt_${date}`, the same pattern as the other dailies.

## Shared rules
- One play per device per day for each daily, the same as today.
- Never post test scores to real boards. Playwright routes block non-GET calls.
- Both new games are worked out in `lib/golf/drive.ts` and `lib/golf/putt.ts`, with plain test scripts like `pin.test.ts`.

## Approaches considered
- **Chosen:** longest drive reuses the game screen, and the gauntlet gets its own screen. The game screen already handles 3 picks and the ball flight. A one-pick, ten-putt flow doesn't fit it.
- Both on new screens: more work, and it adds nothing to the drive.
- Both on the game screen: the gauntlet would have to fight the 3-box layout and the hole map.

## Not in scope
- Feeding either daily into the weekly or handicap boards.
- Share images for the new games. The text share buttons do come along.

## Before launch
- Ben creates the two tables in Supabase, then the code ships.

## Calls made while building
- The drive hole runs to the day's best possible drive: the top three's total, at least 250. No pick can go past it, so the result also shows how far short of the maximum you were. The flag is hidden, and so are the par and the score.
- The drive question is a driver-length category from today's leagues, seeded by date with its own stream.
- Putt questions use goals, assists, goals + assists or yellow cards. A question only counts if at least 3 players are within 1 of the target. Questions are never repeated within a day.
- Finished shootout holes used to count towards the weekly points. With the shootout gone, they no longer do. The drive doesn't count, because it has no par.
- None of the daily done screens had share buttons, so there were none to carry over.
- The lobby reads today's results after mount. That also fixes a first-paint mismatch on the pin row.

## Changes after the first review (2026-12-23)
- Putting gauntlet: the ball rolls for 2.2s. The result card waits until the ball stops; with reduced motion it shows straight away.
- Putting gauntlet: each question asks about one league only. 7 of the 10 putts are Premier League and the other 3 are each one of the other four leagues, seeded by date. All five leagues' players can be searched.
- Closest to the pin: the Masters scorecard and the overall score are replaced by a strip of the five holes' results so far.
