# Golf H2H: no stroke counts anywhere, so you can't tell who is winning the hole
status: verified
severity: P1
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: H2H shows both players' strokes on every hole

## Problem
Ben's issue 3. During and after a hole, neither player can see how many shots each has taken:
- The HUD shows "Sh N", which is the **next** shot number, not shots taken. After holing out in 24, A's HUD and header read "Sh 25 · 0 yds" and "Shot 25 · 0 yds · Max 300 yds", which looks like A still has to play (`390-066`).
- The scorecard has a single SCORE row with only W/L/H (`components/FootballGolf.tsx:4314-4330`), no strokes and no opponent row.
- The hole result card says "Hole Won · 1 UP" with no totals (`390-104`).
- Match state ("AS", "1 UP") is shown twice (HUD centre and OVERALL), but strokes are never shown.

## Evidence
1. Start a 1v1 Augusta room (steps in 001) and play hole 1 until one player holes out.
2. A has holed out, B is still playing: `agents/ux-tester/log/evidence/2026-11-27-1521/390-066-t81-click-Next-Shot-.png`
3. Hole result: `agents/ux-tester/log/evidence/2026-11-27-1521/390-104-t138-click-Next-Shot-.png`
4. Next hole, scorecard shows only "W": `agents/ux-tester/log/evidence/2026-11-27-1521/390-108-stuck.png`
- Viewports: 390x844 (desktop same component, `q1440-02`)

## Proposed change
1. **HUD per player** (`:3411`, `:3430`): "3 shots · 120 yds" (shots taken plus distance to pin). Once holed: "Holed · 4" in green.
2. **Holed-out state** for the player who has finished: replace the "Shot N · X yds / Max" header with "You holed out in 4. Agent Test B is on 3 shots, 47 yds out", and hide "Max 300 yds".
3. **Scorecard rows** (`:4310-4330`): YOU and the opponent's initials, each showing strokes per hole, with the hole winner's number circled in their colour (W/L moves into that colour). Keep the column width.
4. **Hole result card** (`resolveH2HHole`, `:2600`): add "You 4 · Agent Test B 5" under "Hole Won", then the match state.

## Acceptance check
- At any moment both phones show, for each player, shots taken and yards to pin, and they agree.
- A player who has holed out sees "Holed · N", not "Shot N+1".
- The scorecard shows both players' strokes for every finished hole.
- The result card shows both totals.
- Hole area unchanged.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build order: 3rd, with 005 on the same branch (005 only makes sense once the HUD shows shots taken). 013 reuses this per-hole strokes data, so build 013 after this.

### 2026-11-30 (builder run 2026-11-30-1910): built, with 005
- branch: `agent/ux-tester-004-h2h-hole-standings` (4d4691c, off main 351b64b)
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-004-h2h-hole-standings`
- Verify: tsc 0 errors. eslint `components/FootballGolf.tsx` 66 errors / 38 warnings (baseline 66 / 39). Calibration `-g "hole (1|9)$"` 12 passed (1.5m).
- Two-player test: `agents/builder/log/scripts/h2h-standings.mjs` (3-hole Pebble Beach 1v1, logs both HUDs every tick and probes each shot at 200ms). Output: `agents/builder/log/evidence/ux-tester-004/a390.out`, `a1440.out` (branch), `b390.out`, `b1440.out` (main).
- Hole area: rects of the hole box logged every tick on main and branch (`agents/builder/log/evidence/ux-tester-004/boxa.out`, `boxb.out`): same three boxes per hole (251,311,111x421 / 251,376,111x291 / 251,391,111x261), including while the holed-out header shows. Scorecard keeps its 60px height (4 rows of 15px in H2H).
- Screenshots: `agents/builder/log/evidence/ux-tester-004/before/` (main, :3000) and `agents/builder/log/evidence/ux-tester-004/after/` (branch, :3101), 390x844 and 1440x900, A and B side by side. Good ones: `after/390-009-round1-t2-standings.png` (holed header, HUD), `after/390-023-round1-t11-standings.png` (result card totals, scorecard rows), `after/1440-032-round1-t19-standings.png`.
- What changed (`components/FootballGolf.tsx`):
  1. HUD per player: "3 shots · 120 yds", "Holed · 4" in green once in (`data-testid` h2h-hud-me / h2h-hud-opp).
  2. Holed-out header in the left panel: "You holed out in 4" plus "<opp> is on 3 shots, 47 yds out"; Max yds hidden.
  3. Scorecard in H2H: rows HOLE, PAR, YOU, opponent initials (e.g. ATB) with strokes per hole; the winner's number is circled in their colour (green you, amber opponent); halves plain.
  4. Hole result card: "You 4 · Agent Test B 5" under the result, then the match state. Per-hole strokes kept in new state `h2hHoleStrokes` (rebuilt on resume) for 013 to use.
- Result: both phones show the same line for each player after every shot: 12/14 probes at 390, 13/15 at 1440. The misses are tee shots before the other player had teed off (opp tee shot stays hidden until both are in, by design).
- Unsure: an out-of-bounds penalty stroke reaches the other phone one shot late (the shot row has no OOB flag; shot_idx of the next shot and hole_strokes include it). Fixing it needs a new column on `golf_h2h_shots` (production schema), so I left it.
- Unsure: 2v2 modes also get the new rows and HUD text; only 1v1 was played.
- Over to UX Tester to verify.

### 2026-12-01 (UX Tester run 2026-12-01-0100): verified
- Tested on `main` (5f06217), where this is already merged, on :3000. Script `agents/ux-tester/log/scripts/verify-009-cap.mjs`, MODE_A=exact MODE_B=short, Pebble Beach 1v1, 3 holes, ROUNDS=2 (Play Again once), 390x844 and 1440x900. Logs `agents/ux-tester/log/evidence/2026-12-01-0100/main-390.out`, `agents/ux-tester/log/evidence/2026-12-01-0100/main-1440.out`.
- Found while verifying, raised separately as 017 (not caused by this change): after a pick-up, one hole at 390 started with both phones on "YOUR SHOT" and each frozen on the other's old line (late opponent-poll reply).
- HUD lines ("N shots · X yds", "Holed · N", "Picked up · N yds"), hole card totals ("You 3 · Agent Test B 6") and scorecard rows shown on both phones every hole. Shot probes agree: 32/39 at 390, 25/30 at 1440; the misses are hidden tee shots and the one 017 hole. Demo saved: `agents/builder/log/evidence/ux-tester-004/demo.png`.
