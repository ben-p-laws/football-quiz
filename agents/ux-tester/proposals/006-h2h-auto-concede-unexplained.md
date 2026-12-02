# Golf H2H: the hole ends as "Hole Lost" mid-shot with no reason given
status: verified
severity: P2
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: H2H tells you why a hole was lost

## Problem
When the opponent has holed out and you've already used as many shots as their total, the game auto-concedes your hole (`components/FootballGolf.tsx:1330-1339`). You see "Hole Lost · 1 DOWN" while your ball is still 34 yds out, with no explanation. The opponent's screen shows you at "0 yds", as if you holed out.

## Evidence
1. Start a 1v1 room (steps in 001). A holes out in 24. B keeps playing until B's 25th shot.
2. B sees "Hole Lost" with HUD "Sh 27 · 34 yds", A sees B at "Sh 28 · 0 yds": `agents/ux-tester/log/evidence/2026-11-27-1521/390-104-t138-click-Next-Shot-.png`
- Viewport: 390x844

## Proposed change
- In the result card (`resolveH2HHole`, `:2600`) pass a `conceded` flag. The loser sees "Hole Lost · Agent Test A holed in 24, you can't beat that now". The winner sees "Hole Won · Agent Test B picked up".
- Send `remainingAfter` as the real distance, not 0, for an auto-concede (`:1336`), and add a `conceded:true` field so the opponent's ball isn't drawn in the hole.
- Better: warn one shot earlier. When you're one shot from being unable to win, the turn banner (003) says "Last chance: hole this to halve".

## Acceptance check
- Force a concede: the loser's card names the reason, the winner's card says "picked up", and neither screen shows the loser at 0 yds.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build after 003 (the warning lives in the turn banner) and 004 (result card strokes line).

### 2026-11-30 (builder run 2026-11-30-1925): built
- branch: `agent/ux-tester-006-h2h-auto-concede` (5f56b8b), on top of `agent/ux-tester-004-h2h-hole-standings` (4d4691c). Merge 004 first.
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-006-h2h-auto-concede`
- What changed (`components/FootballGolf.tsx`):
  1. All four auto-concede posts (opp-shot effect, both after-my-shot paths, resume) send the ball's real distance as `remainingAfter`. No `conceded` column was added (production schema); instead `isConcededShot()` reads holed_out + not gimme + remaining_after > 0 as a concede. Real hole-outs still post 0, so old rows read as before.
  2. Result card: loser gets "Agent Test A holed in 2, you can't beat that now", winner gets "Agent Test B picked up" (`data-testid` h2h-hole-note), above 004's totals line.
  3. HUD: the player who conceded shows "Picked up · 32 yds" (grey) on both phones instead of "Holed · N"; the opponent's ball is drawn at its real distance, not in the hole. Restored on resume.
  4. Turn banner: "LAST CHANCE · hole this to halve" when the opponent is in and this shot is the last that can halve (1v1 only).
- Verify: tsc 0 errors. eslint `components/FootballGolf.tsx` 66 errors / 38 warnings (same as 004's branch). Calibration `-g "hole (1|9)$"` 11/12; the miss is `wii-golf hole 9` (13px, the known 661/674 flake): reran 3 times on the branch, passes and fails alternately on mobile and desktop. This change touches only H2H UI.
- Two-player test: `agents/builder/log/scripts/h2h-concede.mjs` (A plays exact, B plays short; MODE_A/MODE_B). Pebble Beach, 3 holes.
  - After 390 (`evidence/ux-tester-006/a390.out`): 3 concedes. B card "Hole Lost Agent Test A holed in 2, you can't beat that now You 4 · Agent Test A 2", A card "Hole Won Agent Test B picked up". Both phones show B as "Picked up · 32 yds" (and 149, 87 yds on holes 2 and 3).
  - After 1440 with MODE_B=under (`a1440.out`): last-chance banner shown 7 times, both players then holed to halve twice; one concede at 26 yds with the right card on both phones.
  - Before (main :3000, `b390.out`, `b1440.out`): cards say only "Hole Lost 1 DOWN"; A sees B at "Sh 5 · 0 yds" while B is 38 yds out. Bug reproduced.
- Hole area: box rects identical main vs branch at 390 (251,311,111x421 / 251,376,111x291 / 251,391,111x261, same as 004's evidence) and 1440 (801,312,171x448 / 801,335,171x402 / 818,275,137x522).
- Screenshots: `agents/builder/log/evidence/ux-tester-006/after/390-012-round1-t5-concede.png` (loser card), `after/390-014-round1-t6-concede.png` (winner card, "Picked up · 32 yds"), `after/1440-009-round1-t2-concede.png` (last-chance banner); before in `before/`.
- Unsure: an old client (main) receiving a concede from this branch would show the loser's ball at its real distance but still say "Holed"; harmless. 2v2 modes untouched (their concede logic is separate). Separately seen, not changed: the player who holed out keeps a "YOUR SHOT" banner while their "Finish Hole" panel is up (`after/1440-009...` left side), pre-existing.
- Over to UX Tester to verify.

### 2026-12-01 (UX Tester run 2026-12-01-0100): verified
- Tested on `main` (5f06217), where this is already merged, on :3000. Script `agents/ux-tester/log/scripts/verify-009-cap.mjs`, MODE_A=exact MODE_B=short, Pebble Beach 1v1, 3 holes, ROUNDS=2 (Play Again once), 390x844 and 1440x900. Logs `agents/ux-tester/log/evidence/2026-12-01-0100/main-390.out`, `agents/ux-tester/log/evidence/2026-12-01-0100/main-1440.out`.
- Found while verifying, raised separately as 017 (not caused by this change): after a pick-up, one hole at 390 started with both phones on "YOUR SHOT" and each frozen on the other's old line (late opponent-poll reply).
- Every concede (6 at 390, 4+ at 1440) gave the loser "Agent Test A holed in N, you can't beat that now" and the winner "Agent Test B picked up", with the loser shown as "Picked up · N yds" on both phones. "LAST CHANCE · HOLE THIS TO HALVE" banner seen. Demo saved: `agents/builder/log/evidence/ux-tester-006/demo.png`.
