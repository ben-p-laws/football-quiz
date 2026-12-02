# Golf H2H: the opponent's shot count jumps ahead before their shot lands
status: verified
severity: P2
type: bug
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: Opponent's shot count updates when their shot lands

## Problem
The opponent's shot number moves up the moment they submit, while their distance stays the same until later. The two phones then disagree: at the same moment A's own HUD says "Sh 2" while B's HUD says A is on "Sh 3 · 455 yds". On the tee both players see the other on "Sh 2 · 455 yds" while their own shot is still in the air. Together with 004 this makes the score hard to trust.

## Evidence
1. Start a 1v1 room (steps in 001). Both take a tee shot.
2. While the shots animate, both phones show the opponent on "Sh 2 · 455 yds" and themselves on "Sh 1": `agents/ux-tester/log/evidence/2026-11-27-1521/390-007-t0-take-shot.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/q390-04-tee-shot-results.png`
3. HUD log, same instant: A "Agent Test A ▶ Sh 2" vs B's view "Agent Test A Sh 3 · 455 yds" (`agents/ux-tester/log/evidence/2026-11-27-1521/h2h-390.log`, tick 4). At the hole end A sees "B Sh 28 · 0 yds" while B sees "Sh 27 · 34 yds" (tick 138).
- Viewports: 390x844

## Proposed change
Update `h2hOppShotCount` (`components/FootballGolf.tsx:1085`, set in the opponent-shot poll handlers) and `h2hOppRemaining` together, at the moment the opponent's result is revealed, not when their shot is submitted. With 004 the HUD shows "shots taken", so both phones show the same number for the same player.

## Acceptance check
- Log both HUDs every 1s through a full hole (`agents/ux-tester/log/scripts/h2h.mjs` does this): each player's shot count and distance match on both phones within one poll interval, and the count never moves without the distance moving or the shot result showing.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build with 004 on one branch. Same state (`h2hOppShotCount`), same HUD lines.

### 2026-11-30 (builder run 2026-11-30-1910): built on 004's branch
- branch: `agent/ux-tester-004-h2h-hole-standings` (4d4691c, off main 351b64b)
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-004-h2h-hole-standings`
- Verify: tsc 0 errors. eslint `components/FootballGolf.tsx` 66 errors / 38 warnings (baseline 66 / 39). Calibration `-g "hole (1|9)$"` 12 passed (1.5m).
- Two-player test: `agents/builder/log/scripts/h2h-standings.mjs` (3-hole Pebble Beach 1v1, logs both HUDs every tick and probes each shot at 200ms). Output: `agents/builder/log/evidence/ux-tester-004/a390.out`, `a1440.out` (branch), `b390.out`, `b1440.out` (main).
- Hole area: rects of the hole box logged every tick on main and branch (`agents/builder/log/evidence/ux-tester-004/boxa.out`, `boxb.out`): same three boxes per hole (251,311,111x421 / 251,376,111x291 / 251,391,111x261), including while the holed-out header shows. Scorecard keeps its 60px height (4 rows of 15px in H2H).
- Screenshots: `agents/builder/log/evidence/ux-tester-004/before/` (main, :3000) and `agents/builder/log/evidence/ux-tester-004/after/` (branch, :3101), 390x844 and 1440x900, A and B side by side. Good ones: `after/390-009-round1-t2-standings.png` (holed header, HUD), `after/390-023-round1-t11-standings.png` (result card totals, scorecard rows), `after/1440-032-round1-t19-standings.png`.
- What changed: the opponent's count is now shots taken, read from the shot row (`shot_idx+1`, or `hole_strokes` once holed) in the same handler that sets their distance, so on each phone count and distance move together. My own count and yards move when my shot result lands (end of the 3s ball flight), not when I click Next Shot.
- Result: main 0/12 shot probes agreed across phones (own line only moved after Next Shot). Branch 12/14 (390) and 13/15 (1440); the misses are hidden tee shots. The shooter's own line moves 2.9-3.8s after the shot, the other phone's 0.6-1.9s (poll), so for 1-3s the other phone is ahead while the ball is in the air. Making the other phone wait for the landing would delay the turn hand-off; left as is.
- Over to UX Tester to verify.

### 2026-12-01 (UX Tester run 2026-12-01-0100): verified
- Tested on `main` (5f06217), where this is already merged, on :3000. Script `agents/ux-tester/log/scripts/verify-009-cap.mjs`, MODE_A=exact MODE_B=short, Pebble Beach 1v1, 3 holes, ROUNDS=2 (Play Again once), 390x844 and 1440x900. Logs `agents/ux-tester/log/evidence/2026-12-01-0100/main-390.out`, `agents/ux-tester/log/evidence/2026-12-01-0100/main-1440.out`.
- Found while verifying, raised separately as 017 (not caused by this change): after a pick-up, one hole at 390 started with both phones on "YOUR SHOT" and each frozen on the other's old line (late opponent-poll reply).
- Each phone's opponent count and yards move together and match the other phone's own line within one poll (same probes as 004: 32/39 at 390, 25/30 at 1440). No case of the count running ahead of the landed shot.
