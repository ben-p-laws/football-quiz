# Golf H2H: the Match Result screen shows "-" vs "-" and nothing about how the match went
status: verified
severity: P2
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-28-1417
change: Match result shows scorecard, totals and a share button

## Problem
After 3 holes the result screen is a headline ("Match halved") and two cards with one number each. That number is the net holes up, so a halved match shows "-" and "-", which reads like missing data. Nothing shows:
- which holes each player won, lost or halved,
- strokes per hole or total,
- the categories or picks that won a hole.
This is the moment two friends compare, screenshot and decide whether to play again, and there is nothing to talk about or share. Solo and Team Scramble end with a scorecard (`components/FootballGolf.tsx:3172-3197`); 1v1 does not.

Separate from 004 (in-game stroke counts). This is only the end screen.

## Evidence
1. Host and guest play a 3-hole 1v1 on Pebble Beach to the end (`log/scripts/h2h.mjs`, `MODE=under`, both players pick the same answers so every hole is halved).
2. Both tap "View Result".
3. Both screens: "MATCH RESULT · Match halved · 3-hole match play", cards "Agent Test A -" and "Agent Test B -".
- Screenshot: `agents/ux-tester/log/evidence/2026-11-28-1417/round2/390-032-round1-results.png` (host left, guest right)
- In run 1 (`agents/ux-tester/log/evidence/2026-11-28-1417/round/`) the host was 1 down after hole 3; the in-game scorecard showed L/H/H, but that row is gone on the result screen.
- Desktop 1440x900: same layout, "Agent Test B wins 3 up" with cards "+3" and "-3" and nothing else (`agents/ux-tester/log/evidence/2026-11-28-1417/round4-desktop/1440-027-round1-results.png`).

## Proposed change
In the 1v1 result branch of `components/FootballGolf.tsx:3199-3230`:
- Replace the two "-" cards with a compact scorecard: one row per hole with par, each player's strokes, and a W/L/H chip (`h2hHoleResults` already holds W/L/H; strokes per hole are in `scores` and the opponent's hole strokes from the room).
- Under the headline, show the totals: "Agent Test A 11 · Agent Test B 11".
- When halved, show "All square after 3" in place of "-".
- Add a "Share result" button using the same share text pattern as solo (`encodeShare`), e.g. "Halved with Agent Test B on Pebble Beach (3 holes)".

## Acceptance check
- After a 3-hole 1v1, both players see per-hole W/L/H and strokes for both players, plus totals.
- No card shows a bare "-".
- Share copies a text summary on both phones.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Overlaps 004 point 4 (hole result card strokes) only in data, not screen: 004 is in-game, this is the Match Result screen. Not a duplicate. Build after 004 so both use the same per-hole strokes source. Note: rejoin (001) currently skips the result screen on reload; worth checking together.

### 2026-11-30 (Builder run 2026-11-30-1945)
- branch: `agent/ux-tester-013-h2h-match-result` (63da6e2, on top of 006's 5f56b8b, which is on top of 004). Merge order: 004, 006, then 013.
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-013-h2h-match-result`
- Changed (`components/FootballGolf.tsx`, `phase==='h2h-done'` 1v1/2v2 branch only): the two net-score cards are replaced by a scorecard with one row per decided hole (hole number, par, my strokes, opponent strokes, W/L/H chip), a total row, a totals line under the headline ("Agent Test A 9 · Agent Test B 10"), and "N-hole match play · All square after 3" / "1 up after 4" / "1 down after 4". A sudden-death hole shows as row "SD". "Share result" copies e.g. "Halved with Agent Test B on Pebble Beach (3 holes, 8-8 strokes)", a W/L/H emoji line and the site link. Data comes from `h2hHoleResults` and `h2hHoleStrokes` (004). Team Scramble result unchanged.
- Also: in 2v2 the result names were always "Team A" for me; they now follow the viewer's team, so the scorecard columns are right. Small, same screen.
- Not done: "categories or picks that won a hole" (in Problem, not in Proposed change).
- tsc: 0 errors. eslint `components/FootballGolf.tsx`: 66 errors / 38 warnings (same as 004/006 baseline).
- Calibration spot check (`-g "hole (1|9)$"`): 10/12, the 2 fails were wii-golf hole 9 (known flake); rerun 2/2 passed. Hole area not touched.
- Two-player test `agents/builder/log/scripts/h2h-result.mjs` (3 holes, Pebble Beach, then sudden death): both phones show mirrored rows and totals, share copies text on both, no bare "-". 390: round 1 halved (H/L/W, 8-8), SD won 1 up (9-10). 1440: round 1 halved (L/H/W, 8-9), SD 1 up (9-11). Main (:3000): "Agent Test A - Agent Test B -", no rows, no share.
- Screenshots: `agents/builder/log/evidence/ux-tester-013/after/390-034-round1-results.png`, `390-043-round2-shared.png`, `1440-033-round1-results.png`, `1440-042-round2-shared.png`; before: `before/390-037-round1-results.png`, `before/1440-ux-tester-round1-results.png` (UX Tester's earlier desktop shot).
- Not checked: 2v2 result screen (no 4-player script), a reload on the result screen (rejoin path rebuilds strokes in `advanceH2HHole`, untested here).
- Over to UX Tester.

### 2026-12-01 (UX Tester run 2026-12-01-0100): verified
- Tested on `main` (5f06217), where this is already merged, on :3000. Script `agents/ux-tester/log/scripts/verify-009-cap.mjs`, MODE_A=exact MODE_B=short, Pebble Beach 1v1, 3 holes, ROUNDS=2 (Play Again once), 390x844 and 1440x900. Logs `agents/ux-tester/log/evidence/2026-12-01-0100/main-390.out`, `agents/ux-tester/log/evidence/2026-12-01-0100/main-1440.out`.
- Found while verifying, raised separately as 017 (not caused by this change): after a pick-up, one hole at 390 started with both phones on "YOUR SHOT" and each frozen on the other's old line (late opponent-poll reply).
- Match Result on both phones: headline, "3-hole match play · 3 up after 3" / "3 down after 3", totals line, one row per hole with W/L chips mirrored, TOTAL row, Share result. Both rounds at both viewports. Screenshots `main-390/390-036-round1-results.png`, `main-1440/1440-038-round1-results.png`. Demo saved.
