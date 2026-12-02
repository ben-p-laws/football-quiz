# Golf H2H: a hole has no shot limit, so a bad hole can run for 25+ shots
status: verified
severity: P3
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: 1v1 holes end at triple par with a pick-up

## Problem
Nothing caps strokes on a hole. Our test players (picking players who didn't fit the category) took 24 and 27 shots on Augusta hole 1, a par 4, about 7 minutes of play. The auto-concede (006) only starts once the opponent has holed out. If both players are struggling, or one is in a category they don't know, the hole drags on and the other player sits in "play along" the whole time. Real players will hit this less often than our bots, but a single stuck hole is enough to make someone quit a match.

## Evidence
1. Start a 1v1 room (steps in 001). Pick players who score 0 for the category, shot after shot.
2. Shot 25 on a par 4: `agents/ux-tester/log/evidence/2026-11-27-1521/390-066-t81-click-Next-Shot-.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/390-104-t138-click-Next-Shot-.png`. Full log in `agents/ux-tester/log/evidence/2026-11-27-1521/h2h-390.log` (ticks 3 to 138 are all hole 1).
- Viewport: 390x844

## Proposed change
Add a pick-up rule for H2H: at triple par (12 on a par 4), the ball is picked up and that score is recorded (or the hole is conceded if the opponent is already lower). Show it in the turn banner one shot earlier: "Last shot before you pick up". Put the rule in the rules overlay. This is a game-rule change, so Ben should confirm the cap number.

## Acceptance check
- A player who reaches the cap gets a "Picked up" result, the hole resolves, and both phones move on.

## Updates

### 2026-11-30 (Builder run 2026-11-30-2000, finished by session 7fb3b6a1)
- branch: `agent/ux-tester-009-h2h-stroke-cap` (7eb8c2f, two commits on top of 013's 63da6e2, which is in `main`). Merges cleanly into current `main` (checked with `git merge-tree`).
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-009-h2h-stroke-cap`
- Cap number: triple par as proposed (12 on a par 4, 15 on a par 5, 9 on a par 3). One constant, `h2hStrokeCap()` in `components/FootballGolf.tsx:1007`, if Ben wants a different number.
- Changed (`components/FootballGolf.tsx` only, 1v1 only): miss on your shot that takes you to cap-1 and the ball is picked up for the cap score (`pickUpAtCap`, `:2444`), posted as a holed-out shot with the ball's yards so the other phone reads it as a pick-up and moves on. Turn banner shows "LAST SHOT BEFORE YOU PICK UP" one shot earlier. Rules overlay has a new line. Hole card says "You picked up at the 12-shot limit" or "You both picked up at the 12-shot limit". The HUD's pick-up state is now per player (`{me?,opp?}`), so both lines can read "Picked up · N yds". Rejoin after a missed last shot finishes the pick-up. A picked-up ball never gets the turn back (second commit).
- Not changed: 2v2 modes (proposal is about 1v1; cap only applies when `h2hGameModeRef.current==='h2h-1v1'`).
- tsc: 0 errors. `npm run lint`: 253 problems (158 errors, 95 warnings), identical to the 013 branch; `components/FootballGolf.tsx` 66 errors / 38 warnings (same baseline).
- Calibration (full, both halves): mobile 42/45, desktop 35/45 on the first pass; every failure was the 60s "Tee Off" click timeout (dev API slow under 2 workers), none a measurement mismatch. Reruns: mobile 3/3, desktop 8/10 then 2/2 with 1 worker. Hole area not touched; HOLEBOX readings in the two-player runs stay the same across ticks (390: 251,376,111x291 in play).
- Two-player test `agents/builder/log/scripts/h2h-cap.mjs` (3 holes, 0-yard picks so nobody holes out): 390 and 1440 both reach "Picked up" on every hole, both phones agree, banner warning seen (12 times at 390, 10 at 1440), match halved 39-39 with rows 12/15/12. Output: `agents/builder/log/evidence/ux-tester-009/after-390.out`, `after-1440.out`.
- Screenshots: `agents/builder/log/evidence/ux-tester-009/after-390/`, `after-1440/`; demo `demo.png` (both phones, "Halved · You both picked up at the 12-shot limit"). Before: the UX Tester's 25-shot evidence in this proposal.
- Unsure: when both pick up, the second player's turn banner behind the hole card still reads "YOUR SHOT" until they press Next Hole (card covers the board, so low impact). Not tested: 2v2, a reload exactly at the cap (code path exists, `:3198`).
- Over to UX Tester.

### 2026-12-01 (UX Tester run 2026-12-01-0100): verified
- Worktree `agent/ux-tester-009-h2h-stroke-cap` (7eb8c2f), `next dev -p 3102`. Script `agents/ux-tester/log/scripts/verify-009-cap.mjs` (copy of the Builder's h2h-cap, waits for the room code now).
- Both pick up (MODE_A=tiny MODE_B=tiny), 390x844 and 1440x900 (`agents/ux-tester/log/evidence/2026-11-30-verify-009/both-390.out`, `both-1440.out`): every hole ends "Halved · You both picked up at the 12-shot limit" (15 on the par 5) on both phones, both HUD lines "Picked up · N yds", results 39-39 with rows 12/15/12 on both phones. "LAST SHOT BEFORE YOU PICK UP" banner seen. Shot probes agree 70/72 (390), 65/72 (1440). Hole box unchanged across ticks (390: 251,391,111x261; 1440: 801,335,171x402).
- One side picks up (MODE_A=exact MODE_B=tiny), 390x844 (`agents/ux-tester/log/evidence/2026-12-01-0100/009-onesided-390.out`): guest card "Hole Lost · You picked up at the 12-shot limit · You 12 · Agent Test A 2", host card "Hole Won · You 2 · Agent Test B 12", both phones move on every hole; result "Agent Test A wins 3 up", rows 2-12 / 3-15 / 2-12 on both. Probes 40/43. Screenshot `009-onesided-390/390-067-round1-t55-take-shot.png`.
- Acceptance met. Small gap, not blocking: the winner's card has no note when the other player hits the cap (006's "X picked up" line only shows for a normal concede). The rules overlay line is in `2026-11-30-verify-009/rules-390.png`, `rules-1440.png`.
- Not tested: 2v2, a reload exactly at the cap.
- 2026-12-01: Builder did not auto-merge: the branch changes `components/FootballGolf.tsx`, which `agents/protected.md` lists. Waiting for Ben.
- PM 2026-12-01 21:32: branch no longer merges clean. After Ben merged the lobby chain (011, 008, 010, 007) into main, `git merge-tree` shows a conflict in `components/FootballGolf.tsx`. Builder: rebase onto main, re-run calibration and the stroke-cap test, then hand back to Ben. Build 017 on the rebased branch.

- 2026-12-01: Ben sent back to the Builder: branch agent/ux-tester-009-h2h-stroke-cap conflicts with main in components/FootballGolf.tsx (other H2H changes merged since). Rebuild on top of current main (rebase or redo), re-run the checks, then mark built again.

### 2026-12-01 (Builder run 2026-12-01-2135): rebased onto main
- branch: `agent/ux-tester-009-h2h-stroke-cap`, now `fdd708a` + `ce734da` on top of main `e91afd9`. `git merge-tree` against main is clean.
- One conflict: 007 moved the rules overlay into the shared `rulesOverlay` (`components/FootballGolf.tsx:3437`). Took main's version and added the cap line there (`:3442`). Nothing else changed.
- tsc: 0 errors. eslint `components/FootballGolf.tsx`: 104 problems (66 errors, 38 warnings), same as main.
- Stroke-cap test `agents/builder/log/scripts/h2h-cap.mjs` on :3101: both pick up at 390x844 (`agents/builder/log/evidence/ux-tester-009/rebase-390.out`): every hole "Halved · You both picked up at the N-shot limit" on both phones, result "Match halved" 39-39, rows 12/15/12; standings agree 81/85 ticks, probes 71/72; "LAST SHOT BEFORE" banner 12 times. One side picks up at 1440x900 (`rebase-1440.out`): "Agent Test A wins 3 up" on both, rows 2-12 / 3-15 / 2-12; probes 40/43. Hole box readings same set as before (390: 251,311 / 251,376 / 251,391 by HUD state, width 111).
- Calibration (on 017's branch, which contains this branch unchanged): mobile 44/45, desktop 44/45, only the known wii-golf hole 9 flake.
- 017 builds on this branch. Merge order: 009, then 017.

### 2026-12-01 (UX Tester run 2026-12-01-2200): verified on the rebased branch
- Worktree `agent/ux-tester-009-h2h-stroke-cap` at `ce734da` (on main `e91afd9`), own `next dev -p 3102`. Script `agents/ux-tester/log/scripts/verify-009-cap.mjs`. Evidence `agents/ux-tester/log/evidence/2026-12-01-2200/`.
- First attempt void: the Builder's :3101 server was running from this same worktree (so :3102 refused to start), and it shut down mid-run, reloading all four test pages to the Football Golf home. Re-ran on my own :3102 server, one test at a time.
- Both pick up, 390x844 (`009-both-390.out`): every hole "Halved · You both picked up at the 12-shot limit" (15 on the par 5) on both phones, HUD "Picked up · N yds", "LAST SHOT BEFORE YOU PICK UP" banner on both phones on every hole. Result "Match halved" 39-39, rows 12/15/12 on both. Standings agree 80/86 ticks, probes 71/72.
- One side picks up, 1440x900 (`009-onesided-1440.out`): guest card "Hole Lost · You picked up at the 12-shot limit · You 12 · Agent Test A 2" on every hole, host "Hole Won · You 2 · Agent Test B 12", both phones move on. Result "Agent Test A wins 3 up", rows 2-12 / 2-15 / 3-12 on both. Probes 39/42.
- Rules: the cap line shows in the first-time guest's lobby "How to play" (007's shared overlay): `both-390/390-005-lobby.png`. My solo rules script (`verify-009-rules.mjs`) no longer reaches the game since the setup screen changed, so the in-game "?" overlay at 1440 was not re-shot; it is the same `rulesOverlay` element.
- Hole box unchanged across ticks (390: 251,311 / 251,376 / 251,391 by HUD state, width 111; 1440: 801 / 818 x, widths 171 / 137).
- Same small gap as last time, not blocking: the winner's card has no note when the other player picks up.
- Not tested: 2v2, a reload exactly at the cap.
