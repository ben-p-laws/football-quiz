# Builder queue

Rewritten 2026-12-02 19:13 by the PM (task 004) for Ben's new focus (`agents/shared/rules.md`, 2026-12-02): **3D immersive Football Golf** and **social video that brings people to the site**. Everything else is paused. Build top down from **Focus**, then **P0**. Skip anything that isn't `status: approved` when you reach it. If Focus and P0 are empty, stop: don't pick up Paused rows.

## Focus

Re-ranked 2026-12-03 12:19 by the PM. F1-F4 of the earlier list are all built; 019 and 014 are verified and wait on Ben's merge (below). Build top down.

| rank | path | severity | why (one line) |
|---|---|---|---|

**3D golf paused (Ben, 2026-12-07):** 014, 015 and 016 merged to main and pushed; Ben's brother owns the 3D work now. Nothing 3D to build.

3D golf guardrail: own route, never changes the 2D game or anything in `agents/protected.md`. Shared logic goes in new files, not edits to protected symbols.

## P0

None open.

## Paused (Ben, 2026-12-02)

Kept with their old rank from the 06:40 queue so they can come back in order. All `approved`, none in progress.

| old rank | path | severity | note |
|---|---|---|---|
| new | ux-tester/proposals/019-golf-seasons-list-stops-at-1000-rows.md | P2 | Proposed 2026-12-03. Roulette seasons wrong (golf API reads 1000 rows). Roulette is paused; Ben decides. |
| 0 | game-designer/proposals/001-route-map.md | P2 | Built on `agent/game-designer-001-route-map` (not merged). Two data bugs to fix in the build script before Ben merges. |
| 2 | ui-reviewer/proposals/020-grid-play-and-result.md | P2 | Grid clipped at 390, no Share. |
| 3 | game-designer/proposals/006-scouts-map.md | P3 | After Route Map. |
| 4 | game-designer/proposals/009-born-here.md | P3 | After Scout's Map. |
| 5 | ui-reviewer/proposals/001-tokens-and-ui-kit.md | P2 | Groundwork for 004, 005, 006. |
| 6 | ui-reviewer/proposals/004-game-shell-and-name-gate.md | P2 | Needs 001. Keep 019's message if merged. |
| 7 | ui-reviewer/proposals/005-around-the-world-hub.md | P2 | After 001. |
| 8 | ui-reviewer/proposals/015-geography-hub.md | P3 | Reuses 005's card. |
| 9 | game-designer/proposals/012-medal-map.md | P3 | |
| 10 | ui-reviewer/proposals/013-population-guesser-play-and-result.md | P2 | Needs 004's header. |
| 11 | ui-reviewer/proposals/014-population-challenge-play-and-result.md | P2 | Next to 013. |
| 12 | ui-reviewer/proposals/018-roulette-play-and-result.md | P2 | Next to 006. |
| 13 | ui-reviewer/proposals/006-casino-lobby-and-headers.md | P2 | After 001 and 004. |
| 14 | ui-reviewer/proposals/002-population-circle-maplibre.md | P1 | PM rates P2. |

## Waiting for Ben's merge

Merge in this order. Both verified, both off `main`, neither touches `protected.md`.

1. `agent/ui-reviewer-019-leaderboard-name-filter` (dad02fc). Name filter on every leaderboard. Touches `app/api`, so Ben merges.
2. `agent/game-designer-014-3d-golf-m1` (fc1d0cf). 3D golf M1 on `/football-golf/3d`, not linked anywhere. Only `package.json`/lock changed outside new files.

Not yet: `agent/game-designer-015-3d-golf-m2` (back to approved, F1) and `agent/game-designer-016-3d-golf-m3` (F2, stacked on 015). `agent/game-designer-001-route-map` stays paused (2 data bugs).

Still open: the UX Tester's H2H harness `picker.mjs` broke on the ui 008 picker (test script only).
