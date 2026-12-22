# Football Golf: lobby boxes expand into setup; Closest to the pin becomes 5 shots

## Why
The Weekly and Handicap boxes now open in place instead of going to a new screen, and that removed a step the user liked losing. Every other lobby option should work the same way: tap a box, it grows to fill most of the screen with that mode's setup, and the button in it starts the game. There is no separate setup screen between the lobby and play.

Closest to the pin is one shot today. Five shots, with the best three counting, makes the daily a proper little round that rewards consistency over one lucky swing.

## Part 1: Every lobby box expands into its setup

- **Boxes:** Solo, Head to head, Tournament, Closest to the pin and 3-hole shootout each open in the same expanding sheet the Weekly and Handicap boxes use (`BoardSheet`). It grows out of the tapped box, closes with ×, Esc or a tap outside, and returns to the lobby.
- **What each sheet holds:**
  - **Solo:** everything the Solo setup screen has today (course, start hole, holes, leagues), then Tee off. The user chose this.
  - **Head to head:** everything as today (mode, course, holes, name, leagues), then Create game, with Join a game below. My call, to match Solo.
  - **Tournament:** major, the final standings to beat, leagues, then Start round. My call.
  - **Closest to the pin and 3-hole shootout:** today's date and leagues, the name field (pre-filled once saved), then Tee off. If you've already played today, the sheet shows View leaderboard instead.
- **Start button:** it goes straight into play, as the setup screens' buttons do now.
- **Old setup steps:** `solo`, `vs-friend` and `tournament`, plus the `daily-setup` and `daily-round-setup` phases, stop being separate screens. Their contents move into the sheet's body.
- **Unchanged:**
  - Back from a game still returns to the lobby.
  - The join-by-link flow is unchanged.
  - Results screens are unchanged.
- **Fit:** the sheet keeps the current size rules (top 68px on phone, 84px on desktop; max width 520px). If its contents are taller than the sheet, the settings scroll inside the sheet and the lobby stays put.
- **Start button always visible:** the start button (Tee off, Create game, Start round, View leaderboard) is pinned to the bottom of the sheet. Only the settings above it scroll. The user asked for this.

## Part 2: Closest to the pin, 5 shots, best 3 count

- **Holes:** five different par 3 island greens, the same for everyone that day.
  - Each has its own distance (120–170 yds) and its own question, both seeded from the date.
  - The server already seeds one distance and one category per day. It will seed five.
- **Shots:** one tee shot per hole. After each shot, the next hole loads.
- **Scoring:**
  - A shot out of bounds or in the water counts as **100 yds**. The user chose this.
  - No shot counts more than 100 yds, so stopping well short of a 160 yd green is never worse than finding the water. My call, made during the build.
  - The final score is the **total yards of your best 3 of the 5**, and the lowest total wins.
  - Holing out counts as 0.
  - Because of the 100 yd penalty, everyone who finishes gets a score, so there is no longer a separate out-of-bounds list for new entries.
- **Board:**
  - The existing `golf_daily_entries` table stores the total in `distance_from_pin`, with `is_oob` false, so the database needs no change.
  - The board label reads "best 3 of 5".
  - The lobby row shows today's total ("✓ 23 yds").
- **Results screen:**
  - all five shots, with the three that counted marked;
  - the total;
  - your rank;
  - the board.
- **Share text:** uses the total.
- **Changeover day:** entries already on today's board are single-shot distances, which would sit next to 3-shot totals. To avoid that, the new format starts on the day after it ships. Until then the daily stays one shot.

## Approaches considered
- **Part 1:**
  - **Chosen:** reuse `BoardSheet` and move each setup screen's contents into its body. This is the least new code, and the motion matches what the user already likes.
  - **Rejected:** a new full-screen route per mode. That is the extra step the user wants gone.
- **Part 2 storage:**
  - **Chosen:** store the total in the existing column. No database change is needed, and the board keeps working.
  - **Rejected:** a new table for per-shot rows. That is more than this needs.

## Left to the builder
- How the five holes' questions are picked. Reuse today's per-day category picker, seeded by date plus hole number.
- How the results screen lays out the five shots.

## Constraints
- Never post test scores to real boards: Playwright routes every POST.
- The whole lobby still fits without page scroll at 375x667 and larger.
- The change stays inside the golf files: `components/FootballGolf.tsx`, `app/api/golf-daily`, and `lib/golf` plus its tests.
