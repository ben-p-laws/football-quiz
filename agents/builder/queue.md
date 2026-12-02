# Builder queue

Rewritten 2026-12-02 19:13 by the PM (task 004) for Ben's new focus (`agents/shared/rules.md`, 2026-12-02): **3D immersive Football Golf** and **social video that brings people to the site**. Everything else is paused. Build top down from **Focus**, then **P0**. Skip anything that isn't `status: approved` when you reach it. If Focus and P0 are empty, stop: don't pick up Paused rows.

## Focus

Nothing here is approved yet, so there is nothing to build right now.

| rank | path | severity | why (one line) |
|---|---|---|---|
| F1 | game-designer 3D golf stack proposal (`NNN-3d-golf-stack.md`, task 005, being written now) | P1 | 3D golf: stack, packages, skills and perf budget. Install and scaffold `/football-golf/3d` only after Ben approves it. |
| F2 | game-designer 3D golf build brief milestones (task 006, after F1 is approved) | P1 | 3D golf: build in the milestone order the brief sets. The PM will list each milestone here as its own row when the brief lands. |
| F3 | social-video format refresh proposal (task 006, being written now) | P1 | social video: if it asks for site work (a `?ref=` landing link, a matching daily hole page), that part lands here once Ben approves it. |

3D golf guardrail: own route, never changes the 2D game or anything in `agents/protected.md`. Shared logic goes in new files, not edits to protected symbols.

## P0

None open.

## Paused (Ben, 2026-12-02)

Kept with their old rank from the 06:40 queue so they can come back in order. All `approved`, none in progress.

| old rank | path | severity | note |
|---|---|---|---|
| 0 | game-designer/proposals/001-route-map.md | P2 | Built on `agent/game-designer-001-route-map` (not merged). Two data bugs to fix in the build script before Ben merges. |
| 1 | ui-reviewer/proposals/019-leaderboard-name-filter.md | P1 | PM asked Ben to un-pause: offensive names top the golf 18-hole board, which 3D golf will share. Ben's call. |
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

Ben merged all 7 branches from the 06:40 list into `main` (commits `5e93d78` to `f2a7e25`).

Still open: `agent/game-designer-001-route-map`, not ready (2 data bugs, paused above).

After the golf merges: the UX Tester's H2H harness `picker.mjs` breaks on the ui 008 picker (a test script, not the app). Fix it before the UX Tester playtests 3D golf.
