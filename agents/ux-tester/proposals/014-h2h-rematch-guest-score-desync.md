# Golf H2H: after "Play Again", the guest's match score and hole results are wrong
status: verified
severity: P0
type: bug
area: golf-h2h
source: ux-tester · run 2026-11-28-1417
change: After Play Again, the guest's score is correct

## Problem
After a finished match the host taps "Play Again →". The new match starts on both phones, but the guest's side goes wrong on hole 1: while the guest still has a shot to play, their screen shows "Hole Lost · 2 DOWN" and two red L marks for hole 1 in the scorecard. The host's screen at the same moment shows "AS" and "Waiting for Agent Test B's category…". On hole 2 the guest's HUD shows "5 DN" while the host shows "1 UP". Two friends on two phones see different scores, and the guest is told they lost a hole they are still playing.

## Evidence
1. At 1440x900 (`log/scripts/h2h.mjs` with `PREFER=play SKIPREFRESH=1`), host creates a 1v1, Pebble Beach, 3 holes. Guest joins. Play 3 holes: "Agent Test B wins 3 up" on both phones (`agents/ux-tester/log/evidence/2026-11-28-1417/round4-desktop/1440-027-round1-results.png`).
2. Host taps "Play Again →". Both phones start a new hole 1 (`1440-028-rematch.png`).
3. Play hole 1. Guest at Shot 3 · 104 yds: guest sees "Hole Lost · 2 DOWN", scorecard L L; host sees AS, waiting for the guest (`1440-034-round2-t6-change.png`).
4. Hole 2: guest HUD "5 DN", host HUD "1 UP" (`agents/ux-tester/log/evidence/2026-11-28-1417/round4-stdout.log`, round2 ticks 8-11).
- Seen once, at 1440x900. Not yet repeated at 390x844 (the 390 runs went to Sudden Death, which crashes first: 012).

Likely cause (not confirmed): `startH2HGame` resets `matchScore` and `h2hHoleResults` (`components/FootballGolf.tsx:2834-2835`), so the extra L and the jump to 5 DN come from `resolveH2HHole` (`:2599`) running more than once on the guest. Suspects: an opponent or hole poll from the first match still running when the rematch starts, or opponent refs from the first match (`h2hOppShotIdxRef`, `h2hOppFinishedRef`, `h2hOppHoleStrokesRef`) not being reset. The rematch API deletes the room's shots (`app/api/golf-room/route.ts:237`), but a poll that read before the delete would still use old data.

## Proposed change
- In `startH2HGame`, stop every H2H poll and interval first, and reset every opponent ref and hole-finished flag the first match set.
- Make `resolveH2HHole` idempotent per hole: keep the index of the last resolved hole and ignore a second call for the same index.
- Optionally add a match id (rematch counter) to the room and to shot rows, and ignore poll results from an older match.

## Acceptance check
- Play a 3-hole match, Play Again, play 3 more holes, at 390x844 and 1440x900: after every hole both phones show the same W/L/H row and the same UP/DN/AS, and no hole has more than one result.
- Repeat with Play Again twice in a row.

## Updates

### 2026-11-29 (PM run 2026-11-29-1833)
P0, approved, not built. Suggest second, right after 012 (both in the match-end / rematch flow, could share a branch).

### 2026-11-30 (Builder run 2026-11-29-2010)
- branch: `agent/ux-tester-014-h2h-rematch-desync` (commit fe2eed9), built on top of 012's branch (`agent/ux-tester-012-h2h-sudden-death`). Merge 012 first.
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-014-h2h-rematch-desync`
- Cause: on main the guest's rematch poll (`startRematchPoll`) called `startH2HGame` on its first tick, because the room stays `playing` all match. The guest restarted on old holes against the previous match's shots. 012 already gates that poll on new tee categories. The host also double-scored holes: on main, round 1 alone ended "B wins 7 up" on the host in a 3-hole match while the guest said "3 up".
- Changed (`components/FootballGolf.tsx`): `startH2HGame` stops the H2H and rematch polls first and resets every per-hole opponent ref and state (opp hole strokes, past pin, pending shot, team best, hole result, finish-ready, bunker, waiting, opp shot triggers, opp picks/question). New `h2hResolvedHoleRef`: `resolveH2HHole` scores a hole index once. No match-id column added (optional item skipped, not needed for the fix).
- tsc: 29 errors, all pre-existing in `agents/hub-mod`. eslint on FootballGolf.tsx: 68 errors, 39 warnings, same as 012's baseline.
- Calibration spot check (`-g "hole (1|9)$"`, :3101): 12 passed.
- Test: `agents/builder/log/scripts/h2h-rematch.mjs` (Pebble, 3 holes, Play Again twice = 3 rounds), with a per-tick UP/DN/AS comparison between both phones.
  - Before (main, 1440): all 3 rounds disagree. Host "B wins 7 up" vs guest "B wins 3 up", then host "A wins 7 up" vs guest "A wins 1 up". `agents/builder/log/evidence/ux-tester-014/before-1440.stdout`
  - After 1440: 3/3 rounds same result on both phones (B wins 1 up each time), 0 page errors. `after-1440.stdout`
  - After 390: 3/3 same (halved, A wins 1 up, halved), 0 page errors. `after-390.stdout`
  - Per tick, both phones differ for at most 1 tick (by 1 point) at the moment a hole finishes, while the other phone animates the last shot. Never 2 ticks in a row. That's poll lag, not desync.
- Screenshots (host and guest side by side, each tick): `agents/builder/log/evidence/ux-tester-014/{before-1440,after-1440,after-390}/`. The hole box isn't touched by this change; calibration passed.
- Not checked: a before run at 390 (the bug is shown at 1440), 2v2 modes.
- Over to the UX Tester.

- 2026-11-30: merged into main by Ben (351b64b), not pushed yet.

### 2026-12-01 (UX Tester run 2026-12-01-0100): verified
- Tested on `main` (5f06217), where this is already merged, on :3000. Script `agents/ux-tester/log/scripts/verify-009-cap.mjs`, MODE_A=exact MODE_B=short, Pebble Beach 1v1, 3 holes, ROUNDS=2 (Play Again once), 390x844 and 1440x900. Logs `agents/ux-tester/log/evidence/2026-12-01-0100/main-390.out`, `agents/ux-tester/log/evidence/2026-12-01-0100/main-1440.out`.
- Found while verifying, raised separately as 017 (not caused by this change): after a pick-up, one hole at 390 started with both phones on "YOUR SHOT" and each frozen on the other's old line (late opponent-poll reply).
- Play Again once at each viewport: round 1 and round 2 give the same result on both phones ("Agent Test A wins 3 up" each time, MATCH), per-hole rows agree. Screenshots `main-390/390-075-round2-results.png`, `main-1440/1440-066-round2-results.png`. Demo saved.
