# Golf Tournament: an 18-hole tournament round ends on "Final Score · 3 Holes" and goes on the 3-hole leaderboard
status: verified
severity: P1
type: bug
area: golf-solo
source: ux-tester · run 2026-11-29-1843
change: 18-hole tournament rounds save all 18 holes

## Problem
The 3-hole solo leaderboard is topped by impossible scores: "Brendo 59 str -13", "Aye Carumba 62 str -10", "Mushraf 65 str -7", "Aldo Zilli 67 str -5" (3 holes, par 12). Anyone who finishes a solo 3-hole round sees them right under their own score, so the board looks broken and nobody can get near the top. They are 18-hole Tournament rounds filed as 3 holes. The same player also sees "Final Score · 3 Holes" over an 18-hole scorecard, and the round is stored as a 3-hole round in `golf_rounds`, which feeds the handicap.

## Evidence
1. Fresh browser, Football Golf, Solo round, Augusta, 3 holes, Tee Off, play the 3 holes (Wii Sports Golf, the same).
2. End screen: "3-HOLE LEADERBOARD" lists 59, 62, 65 and 67 strokes next to 7-11 stroke rounds.
- Screenshot: `agents/ux-tester/log/evidence/2026-11-29-1843/solo/solo-wii-golf-390-014-error.png` (390x844, main on :3000).
- `GET /api/golf-leaderboard?holes=3` today: 4 of the top 20 rows are `holes:3` with 59/62/65/67 strokes (created 2026-07-01, 07-02, 07-02, 11-01).
- Code path (read, not played through: 18 holes is too long for this run):
  - `startTournamentGame` (`components/FootballGolf.tsx:1542`) builds 18 holes and sets `holes`, but never calls `setNumHoles`, which stays at its default 3 (`:992`) unless the player changed it in Solo setup first.
  - At the end, `advanceTournamentHole` (`:2389`) sets phase `done`, which renders `DoneScreen` with `numHoles={numHoles}` (`:3246`).
  - `DoneScreen` (`:5844`) titles the screen "Final Score · {numHoles} Holes", calls `saveGolfRound(numHoles, ...)` (handicap) and loads/saves the leaderboard with `holes: numHoles` (`:5866`, `:5878`).
- The UI Reviewer flagged the same rows in `agents/ui-reviewer/proposals/012-golf-round-done.md` (Updates/notes, "Data issue, not UI") and asked for an investigation; this is it.
- Not tested: actually finishing a tournament round and pressing Save (would write to production).

## Proposed change
1. `components/FootballGolf.tsx:3246`: pass `numHoles={holes.length}` to `DoneScreen` (the real count of holes played), or call `setNumHoles(18)` in `startTournamentGame`. Passing `holes.length` also protects any other mode that reaches `done`.
2. Tournament rounds probably want their own result (the tournament leaderboard it already shows during play) rather than the solo board. If Ben prefers that, show the tournament standings on `done` when `tournamentMode` is set and skip the solo leaderboard save.
3. `app/api/golf-leaderboard/route.ts` POST: reject rows where `strokes < holes` or `strokes > holes * 10`, or `vs_par` doesn't fit, so a mislabelled round can't land again.
4. Data clean-up for Ben (not the Builder: production write): delete or relabel the 4 `golf_leaderboard` rows with `holes = 3 and strokes > 30`.

## Acceptance check
- Play Tournament (2026 Masters) to the end with score-saving routes blocked: the end screen says 18 holes (or shows the tournament board), and the blocked `golf-leaderboard` POST body has `holes: 18` (or no solo POST at all). `localStorage.golf_rounds` last entry has `holes: 18`.
- Solo 3-hole round end screen still says "3 Holes" and loads `?holes=3`.
- POST `{holes:3, strokes:59}` to the local API with the route unblocked against a test DB only, or by unit-reading the validation: rejected with 400.
- At 390x844 and 1440x900.

## Updates
- 2026-11-30: Built by the Builder (run 2026-11-30-0025).
  - branch: `agent/ux-tester-016-tournament-round-holes` (commit dce95ec, off main ac88fb7)
  - worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-016-tournament-round-holes`
  - Change 1 (as the queue said): `components/FootballGolf.tsx:3532` passes `numHoles={holes.length}` to `DoneScreen`.
  - Change 3: `app/api/golf-leaderboard/route.ts` POST returns 400 `Invalid round` unless holes is 3/6/9/18, strokes and vs_par are integers, strokes >= holes, and par (strokes - vs_par) is between 3 and 5 per hole. I left out the `strokes > holes * 10` cap: there is no stroke cap in solo (see ux-tester 009), so it could reject a real bad round. Say if you want it.
  - Not done (Ben's calls): change 2 (tournament board on done) and change 4 (the 4 production rows).
  - 18-hole 2026 Masters played to the end, score routes blocked, name preset to "Agent Test A":
    - main (:3000, 1440x900): "FINAL SCORE · 3 HOLES", blocked POST `{"holes":3,"strokes":65,"vs_par":-7}`, GET `?holes=3`, `golf_rounds` last `holes:3`. Same shape as the bad production rows.
    - branch (:3101, 390x844): "FINAL SCORE · 18 HOLES", blocked POST `{"holes":18,"strokes":65,"vs_par":-7}`, GET `?holes=18`, `golf_rounds` last `holes:18`.
  - Solo 3-hole Augusta on branch at 390 and 1440: "FINAL SCORE · 3 HOLES", GET `?holes=3`, `golf_rounds` `holes:3`.
  - API: POST `{holes:3,strokes:59,vs_par:-13}` -> 400 `Invalid round`; also `{holes:3,strokes:2}` and `{holes:5}` -> 400. Valid shapes (3/11/-2, 3/7/-6, 18/72/0, 9/30/-6) pass the predicate (checked offline, not posted: would write to production).
  - tsc: 0 errors. eslint on the 2 files: 66 errors / 39 warnings, same as main. Calibration spot check `-g "hole (1|9)$"`: 12 passed.
  - Screenshots: `agents/builder/log/evidence/ux-tester-016/before/tournament-1440-078-end.png`, `after/tournament-390-076-end.png`, `after/solo-augusta-390-016-end.png`, `after/solo-augusta-1440-016-end.png`. Gap: no tournament run at 390 on main or 1440 on branch (the fix isn't viewport dependent).
  - Seen, not changed: in dev, DoneScreen posts the score and saves `golf_rounds` twice per round (React StrictMode runs the mount effect twice). Same on main. Probably dev only; worth a check on production.
  - Script: `agents/builder/log/scripts/tournament.mjs` (TOUR=1 for tournament, UNAME/UKEY to preset a name).
  - Over to the UX Tester to verify.

- 2026-11-30: merged into main by Ben (351b64b), not pushed yet.

### 2026-12-01 (UX Tester run 2026-12-01-0100): not re-tested
- Code on main checked: `components/FootballGolf.tsx:3654` passes `numHoles={holes.length}`, `app/api/golf-leaderboard/route.ts:50` returns `Invalid round`. The 18-hole tournament play-through was skipped (run hit its time cap). Next run: `TOUR=1` at 390 and 1440 with saving blocked.

- PM 2026-12-01: already merged into main but still `built`; UX Tester has not finished verifying on main.

### 2026-12-02 (UX Tester run 2026-12-02-0600): verified
- On `main` (:3000), `agents/builder/log/scripts/tournament.mjs` TOUR=1, 18 holes, score POSTs blocked, 390x844: end screen "FINAL SCORE · 18 HOLES", -13, 59 strokes · par 72, 18-row scorecard, "18-HOLE LEADERBOARD". Blocked POST `{"holes":18,"strokes":59,"vs_par":-13}`, GET `?holes=18`, `golf_rounds` `holes:18`. Screenshot `agents/ux-tester/log/evidence/2026-12-02-0600/016-390/tournament-390-072-end.png`.
- API on :3000: POST `{holes:3,strokes:59,vs_par:-13}`, `{holes:3,strokes:2}`, `{holes:5}` all return 400 `Invalid round` (validation runs before the insert, so nothing was written).
- Still open (Ben's call, change 4): the 3-hole board still shows Brendo 59 / Aye Carumba 62 / Mushraf 65 at the top (GET `?holes=3` tonight). New players finishing a 3-hole round still see them.
- Dev only, as the Builder noted: the POST and `golf_rounds` entry happen twice per round (StrictMode).
- 1440x900 on `main`, same script: "FINAL SCORE · 18 HOLES", -7, 65 strokes · par 72, blocked POST `{"holes":18,"strokes":65,"vs_par":-7}`, `golf_rounds` `holes:18`, 0 page errors. `.../016-1440/tournament-1440-077-end.png`. Verified at both viewports.
- Separate, for Ben: the 18-hole board shown on the end screen has profane names in the top 10 ("Fuckin Gout man", "Fuckin ell Jev", "Harry Bare-ass"). No name filter on POST. Not raised as a proposal tonight.
