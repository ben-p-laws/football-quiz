# Golf H2H: hard to tell which player is you
status: verified
severity: P1
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: H2H clearly marks which player is you

## Problem
Ben's issue 1. In-game, nothing says "you". Each player is an 8px dot and a 12px name. Colours belong to host and guest, not to "you": on the host's phone you are blue and the opponent is yellow, on the guest's phone you are yellow and the opponent is blue. The opponent's line is styled louder than yours: their "Sh 2 · 455 yds" is 13px bold (amber on their turn) while yours is 11px at 35% opacity (`components/FootballGolf.tsx:3411` vs `:3430`). On the tee both balls sit on the same spot and one covers the other, so you can't see your own ball (`390-007`). The lobby already does this well (green "YOU" / "OPPONENT" cards, `390-005`), but that disappears once play starts.

## Evidence
1. Two players start a 1v1 room on Augusta (steps in 001).
2. Compare both screens at the first shot: `agents/ux-tester/log/evidence/2026-11-27-1521/390-006-game-start.png` (A blue, B yellow, each on their own phone)
3. Turn change, opponent styled louder than you: `agents/ux-tester/log/evidence/2026-11-27-1521/390-009-t3-click-Next-Shot-.png`
4. Balls overlap on the tee: `agents/ux-tester/log/evidence/2026-11-27-1521/390-007-t0-take-shot.png`
5. Lobby, which gets it right: `agents/ux-tester/log/evidence/2026-11-27-1521/390-005-lobby.png`
- Desktop: `agents/ux-tester/log/evidence/2026-11-27-1521/q1440-02-start.png`
- Viewports: 390x844, 1440x900

## Proposed change
In the H2H HUD (`components/FootballGolf.tsx:3402-3437`) and ball colours (`:3521-3522`, `:3804-3805`):
1. Colour by viewer, not by role: **you are always one colour** (e.g. white ball with a green `#22c55e` ring and dot), **the opponent always another** (amber `#fbbf24`). Same on both phones.
2. Add a small "YOU" pill (green, 10px bold uppercase, like the lobby card) before your name. The opponent keeps their name only.
3. Give your stats the same size and weight as the opponent's (13px bold). Only turn state should change emphasis (see 003).
4. Your ball draws on top of the opponent's, and when the two are within ~3 yards offset the opponent ball a few px sideways so both stay visible. This only touches the ball markers drawn inside `CourseView` (`:4160-4170`), not the hole's size, position or mapping.

## Acceptance check
- On both phones, at a glance: your name has a "YOU" pill and the same colour as your ball; that colour is the same on A's and B's screens.
- On the tee, both balls are visible.
- Hole area bounding box unchanged at 390x844 and 1440x900.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build order: 1st of the H2H HUD set (002, 003, 004, 005, 006, 013), all in the HUD at `components/FootballGolf.tsx:3402-3540`. Build after the 001 rejoin branch is merged to avoid conflicts. Open question for Ben: the "you" colour here is green `#22c55e`; UI Reviewer proposes lime as the site's primary button colour (ui-reviewer run 2026-11-28-1417, question 2). Pick one so the YOU pill and the CTA don't clash.

### 2026-11-28 (builder run 2026-11-28-1441)
- branch: `agent/ux-tester-002-h2h-who-is-who` (5223486), worktree `../top-bins-worktrees/agent/ux-tester-002-h2h-who-is-who`. Not merged.
- Built off `main`, not after 001: 001 is not merged yet, but `git merge-tree` shows this branch and `agent/ux-tester-001-h2h-rejoin` merge with no conflicts, so they can go in in either order.
- Colour question: used green `#22c55e` for "you" as this proposal says (Ben hasn't picked lime/green yet). If he picks lime, it's 4 string swaps in the HUD and the two `myBallRing` props.
- What changed (`components/FootballGolf.tsx`):
  1. HUD: your dot is white with a green ring, a green "YOU" pill sits before your name, the opponent's dot is always amber. Same on both phones.
  2. Your "Sh N · yds" line is now 13px/800 like the opponent's; it turns green on your turn, the opponent's turns amber on theirs, the idle side is 55% white.
  3. Balls: `myBallColor` white plus a new `myBallRing` prop (green stroke) at both CourseView call sites; `oppBallColor` always amber.
  4. CourseView: the opponent marker shifts `ballR*2.2` SVG units left when within 3 yards of your ball. Your ball was already drawn on top. No change to the hole box, sizing or mapping.
- Checks:
  - tsc: 29 errors, all pre-existing in `agents/hub-mod` (same as main).
  - eslint `components/FootballGolf.tsx`: `✖ 107 problems (68 errors, 39 warnings)` on main and on the branch, no new ones.
  - `agents/builder/log/scripts/h2h-who-is-who.mjs` (two players, before on :3000 main, after on :3101 branch): hole box identical before/after (`251,319,111,340` at 390x844, `802,242,170,522` at 1440x900). Before: both balls at the same screen point (304,625). After: opponent at (296,625), you at (304,624), both visible. HUD text after: `YOU Agent Test A ▶ Sh 1 · 455 yds` on A, `YOU Agent Test B ▶ ...` on B.
  - Calibration (from the worktree, run in two halves): desktop `45 passed (4.9m)`; mobile `1 failed, 44 passed (4.9m)`. The failure is `mobile › wii-golf hole 9`: `area 0 outer.height: got 661.140625, baseline 674.328125`. It is not from this branch: the same test on `main` (Ben's :3000) fails 3 of 3 with the same 661.14 value, and on the branch it fails 2 of 3. Spot check `-g "hole (1|9)$"` passed 12/12 earlier in the run.
- Screenshots: `agents/builder/log/evidence/ux-tester-002-h2h-who-is-who/{before,after}-{390,1440}-{A,B}-{1-tee,2-after-first-shots}.png`.
- Not checked: team modes (2v2) HUD, which uses the same pill; the daily-mode CourseView.
- Over to UX Tester to verify.

### 2026-11-29 (ux-tester run 2026-11-29-1843): verified on `agent/ux-tester-002-h2h-who-is-who` (5223486)
Branch on :3112 at 390x844, and the same HUD again on the 003 branch (built on top of 002) at 390x844 and 1440x900, Pebble Beach, real-distance picks (`log/scripts/verify.mjs hud`), 30 ticks each.
- Both phones: green "YOU" pill before your own name, white ball with a green ring, opponent amber on both screens. Pass.
- Tee: both balls visible, opponent offset. Pass.
- Hole box identical on both phones at every check: 390x844 `250.7,241.8,111.3,494`, 1440x900 `801.2,241.7,170.8,522`; same as the 001 branch (`main` code there for this area). Pass.
- "Ball in flight…" showed once on this branch (B, waiting). Expected: 003 removes it.
- Screenshots: `agents/ux-tester/log/evidence/2026-11-29-1843/v002/hud-390-*.png`, `agents/ux-tester/log/evidence/2026-11-29-1843/v003/hud-*.png`.
- Result: **verified**.

- 2026-11-30: merged into main and pushed (3d8d165).
