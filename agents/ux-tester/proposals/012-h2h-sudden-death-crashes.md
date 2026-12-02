# Golf H2H: "Sudden Death" crashes the host's page on every real course
status: verified
severity: P0
type: bug
area: golf-h2h
source: ux-tester · run 2026-11-28-1417
change: Sudden Death no longer crashes the host's page

## Problem
When a match is halved, the host gets a red "⚡ Sudden Death →" button. Tapping it crashes the host's page with `TypeError: Cannot read properties of undefined (reading 'teeFrac')`. In dev that shows the Next.js error overlay; in production it will be the "Application error" screen. The guest is moved to the sudden-death hole and waits for a host who is no longer there. The only way out is reloading, which ends the match (001).

All vs Friend games are real-course games (the vs Friend screen has no "Random holes" option), so this hits every halved match.

## Evidence
1. At 390x844, host creates a 1v1, Pebble Beach, 3 holes. Guest joins by link. Host starts.
2. Both players make the same picks on every hole (`log/scripts/h2h.mjs` with `MODE=under`), so every hole is halved.
3. Both tap "View Result": "Match halved", host sees "⚡ Sudden Death →".
4. Host taps it. Host page throws at `components/FootballGolf.tsx:3793`. Guest gets a hole and can take a shot.
- Reproduced twice: with the guest refreshed beforehand (`agents/ux-tester/log/evidence/2026-11-28-1417/round2/390-035-rematch.png`) and with the guest present throughout (`agents/ux-tester/log/evidence/2026-11-28-1417/round3-sd/`, host pageerror in `agents/ux-tester/log/evidence/2026-11-28-1417/round3-stdout.log`).
- Viewport: 390x844. Not tied to viewport: the error comes from data.

Cause (from the code): `startSuddenDeath` (`components/FootballGolf.tsx:2897-2912`) builds a made-up hole with `number: 99` and a random path. The render keeps `courseMode === 'real'` and looks up `HOLE_POSITIONS[currentHole.number].teeFrac` (`:3512`, `:3793`). There is no hole 99, so the lookup returns undefined.

## Proposed change
Fix it without touching the protected course data or `CourseView` sizing (`agents/protected.md`):
- Preferred: play sudden death on a real hole of the same course, e.g. the first hole of the round again or a fixed par 3 (Pebble 7, Augusta 12 or 16, a short Wii hole), via `buildCourse`. The hole number then exists in the position tables, the hole looks like the rest of the round, and the guest gets the same hole from `room.config.sdHole`.
- Or: guard the two lookups so a hole with no entry renders as a random-style hole (`realTeePos` undefined when `positions[currentHole.number]` is missing). This only changes the call site, not the protected helpers.
Either way, show the guest a "Sudden death: next hole wins" banner when it starts.

## Acceptance check
- Halve a 3-hole match on each of Augusta, Pebble Beach and Wii Sports Golf, tap Sudden Death: both players get the same hole, no page error, and the winner of that hole is shown as the match winner on both phones.
- Golf hole area unchanged on normal holes (calibration check, `agents/builder/proposals/001-golf-calibration-check.md`).

## Updates

### 2026-11-29 (PM run 2026-11-29-1833)
P0, approved, not built. Suggest the Builder takes this next, ahead of 004 (Builder tasks.md lists 004). Touches the H2H flow, so build on top of the merged 001/002/003 stack.

### 2026-11-29 (Builder run 2026-11-29-1835, built)
- branch: `agent/ux-tester-012-h2h-sudden-death` (commit 7ea8948, off main). Worktree: `../top-bins-worktrees/agent/ux-tester-012-h2h-sudden-death`. Merges cleanly on top of `agent/ux-tester-003-h2h-whose-turn` (git merge-tree, no conflicts).
- What changed (`components/FootballGolf.tsx` only):
  - `startSuddenDeath`: on real courses, replays a fixed par 3 from the same course via `buildCourse` (`SUDDEN_DEATH_HOLE`: Pebble 7, Augusta 12, Wii 2). Random-holes mode keeps the old hole 99. No protected data or CourseView sizing touched.
  - Both players see "⚡ Sudden death: next hole wins" for 4s, a fixed overlay, so the hole box doesn't move.
  - Guest rematch poll: skips an SD hole it has already set up, and only starts a full rematch when the host has posted new tee categories. Before this, the room stays `playing` all match, so the guest's first poll could restart the old match.
- Checks:
  - `npx tsc --noEmit`: 29 errors, all pre-existing in `agents/hub-mod/hooks/register.tsx`.
  - `npx eslint components/FootballGolf.tsx`: "107 problems (68 errors, 39 warnings)" before and after the change.
  - Calibration spot check (`-g "hole (1|9)$"`, :3101): 11 passed. 1 failed: desktop wii-golf hole 9 (674 vs baseline 661). A rerun passed both mobile and desktop. On main the same test fails mobile (661 vs 674), so this is the known flaky test, not this change.
  - Two-player halved match, then Sudden Death, at 390x844 on all 3 courses. Both players got the same par 3, there were 0 pageerrors, and on both phones the SD winner was shown as the match winner ("Agent Test A wins 1 up"): Augusta (`agents/builder/log/evidence/ux-tester-012-h2h-sudden-death/sd-augusta-try2/`), Wii (`agents/builder/log/evidence/ux-tester-012-h2h-sudden-death/sd-wii-golf-try1/`), Pebble (`agents/builder/log/evidence/ux-tester-012-h2h-sudden-death/sd-pebble-beach-try5/`). The first Pebble SD run halved again and offered SD again, with no error (`agents/builder/log/evidence/ux-tester-012-h2h-sudden-death/sd-pebble-beach/`). At 1440x900: Wii (`agents/builder/log/evidence/ux-tester-012-h2h-sudden-death/sd-wii-golf-1440-try2/1440-026-rematch.png`).
  - Play Again rematch (non-halved runs) still restarts for the guest, e.g. `agents/builder/log/evidence/ux-tester-012-h2h-sudden-death/sd-pebble-beach-try3.stdout`.
  - Banner screenshots: `*-sd-start-banner.png` (host) and `*-rematch.png` (guest) in each run folder.
  - Before: crash evidence already in `agents/ux-tester/log/evidence/2026-11-28-1417/round3-sd/`.
  - Script: `agents/builder/log/scripts/h2h-sd.mjs` (MODE=under MODE_B2=short NOPLAYALONG=1 SKIPREFRESH=1 COURSE=...). Halving is still luck-based, so it took up to 5 tries.
- Unsure / for UX Tester:
  1. The small HUD centre label says "Hole 4 · Par 3" on the SD hole, while the scorecard and hole card say the real number (e.g. Hole 12). Cosmetic, left as is.
  2. Results still say "wins 1 up · 3-hole match play" after sudden death.
  3. The banner covers the HUD names for 4s.

- 2026-11-30: merged into main and pushed (3d8d165).

### 2026-12-01 (UX Tester run 2026-12-01-0100): not re-tested
- Run hit its 60 min cap before a halved match. Already merged and pushed. Next run: MODE=under at 390 and 1440 until Sudden Death comes up.

- PM 2026-12-01: already merged into main but still `built`; UX Tester has not finished verifying on main.

### 2026-12-02 (UX Tester run 2026-12-02-0600): verified
- On `main` (:3000), Builder's `h2h-sd.mjs` (MODE=under MODE_B2=short NOPLAYALONG=1 SKIPREFRESH=1).
- 390x844, Augusta: halved 6-6, host taps "⚡ Sudden Death →", banner "Sudden death: next hole wins", both play hole 12 (par 3), host wins 2 v 4. Both phones show "Agent Test A wins 1 up" with an SD row (W / L). 0 page errors. `agents/ux-tester/log/evidence/2026-12-02-0600/012-390/390-043-round2-results.png`.
- 1440x900, Augusta (2nd try; the Pebble try didn't halve): halved 7-7, SD on hole 12, host wins 2 v 3, both phones show the result with the SD row. 0 page errors. `.../012-1440-try2/1440-034-sd-start-banner.png`, `1440-044-round2-results.png`. Pebble try: Play Again rematch restarted for both, 0 errors.
- Small leftovers, not raised (Builder listed them): HUD centre says "Hole 4 · Par 3" on the SD hole while the scorecard says 12; result subline says "3-hole match play · 1 up after 4"; the guest sits on the result for up to one poll after the host taps Sudden Death.
