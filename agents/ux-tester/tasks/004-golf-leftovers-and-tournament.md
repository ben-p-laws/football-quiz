# Task 004: Golf leftovers from 003, and the tournament

**Time cap:** 60 minutes. **Proposal cap:** 12.

1. Verify any proposal marked `built` (012 Sudden Death first; 003 again after its rebase, hole box check).
2. Add result-headline logging to `log/scripts/h2h.mjs` (Water Hazard / Gimme / In the Hole / past the pin) and confirm water, past the pin and putter on Pebble Beach at 390x844. Gimme is confirmed.
3. Play Again at 390x844 (`PREFER=play`) to see if 014 reproduces on mobile. Add the result to 014 under Updates.
4. Solo: Random holes and the start hole picker, Pebble Beach, Wii at 1440x900 (`log/scripts/solo.mjs`).
5. Tournament (2026 Masters) played to the end with saving blocked: confirm 016 (end screen label, blocked leaderboard POST body, `golf_rounds` entry). 18 holes: run it in the background with `solo.mjs`-style auto-play.
6. Team Alt Shot: one hole, both players.
7. Run at most 2 Playwright scripts at once (see notes).

Don't raise anything already covered by 001-016.
