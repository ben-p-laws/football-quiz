# Golf lobby: the guest never sees what game they're joining, and team modes call your partner "Opponent"
status: verified
severity: P2
type: ux
area: golf-lobby
source: ux-tester · run 2026-11-28-1417
change: Guests see the course, mode and holes before joining

## Problem
A guest who taps the WhatsApp link sees "Join game · Joining room 35GC5M" and, after joining, "Both players connected · YOU / OPPONENT · Waiting for host to start…". Neither screen says the mode, course or number of holes. The host's waiting screen doesn't repeat them either.

It gets worse in the co-op modes. In Team Scramble (Team Alt Shot uses the same lobby code, `:3000-3150`; I only played Scramble this run) the two players are on the same team, but every lobby screen says "Send the link to your friend", "Waiting for opponent to join…" and labels the partner "OPPONENT". In game, the HUD is laid out exactly like 1v1 (you on the left, them on the right with their own shot line, the team score in the middle), so nothing tells either player they are playing together. Only the results screen switches to "Partner" (`components/FootballGolf.tsx:3164`).

(Not a duplicate of 002: that is about telling the two balls apart in a 1v1. This is about the mode and settings never being shown.)

## Evidence
1. At 390x844, host: vs Friend, pick Team Scramble, Create game.
2. Host waiting screen: "Waiting for opponent to join…" (`agents/ux-tester/log/evidence/2026-11-28-1417/lobby-scramble-waiting-390.png`).
3. Guest opens `?room=CODE`: "Join game · Joining room 35GC5M", no mode/course/holes (`agents/ux-tester/log/evidence/2026-11-28-1417/lobby-scramble-guest-join-390.png`).
4. Guest joins: "YOU Agent Test B · OPPONENT Agent Test A" (`agents/ux-tester/log/evidence/2026-11-28-1417/lobby-scramble-guest-lobby-390.png`, host `agents/ux-tester/log/evidence/2026-11-28-1417/lobby-scramble-host-lobby-390.png`).
5. Host starts: in-game HUD identical to 1v1 (`agents/ux-tester/log/evidence/2026-11-28-1417/scramble-start-host-390.png`, `agents/ux-tester/log/evidence/2026-11-28-1417/scramble-start-guest-390.png`).
- The 1v1 guest lobby also has no mode/course/holes: `agents/ux-tester/log/evidence/2026-11-28-1417/round/390-005-lobby.png`.

## Proposed change
`components/FootballGolf.tsx`:
- Join screen (`:2984`) and both lobby screens (`:3093`, `:3125-3150`): add one line "1v1 · Pebble Beach · 3 holes" (mode, course name, hole count from the room config). The guest receives the config on join (`cfg` at `:2749`), so it's available.
- When the mode is `team-scramble` or `team-alt`: label the other player "PARTNER", say "Waiting for your partner to join…", and on the join screen "Join Agent Test A's team". In the in-game HUD, label the middle score "Team" and title the right side "Partner" for those modes.

## Acceptance check
- Guest join screen and both lobbies show mode, course and hole count, for 1v1 and team modes.
- In Team Scramble and Team Alt Shot no lobby or in-game text says "opponent".

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build with 010 on one branch (same lobby screens).

### 2026-12-01 (Builder run 2026-12-01-1909)
- branch: `agent/ux-tester-011-lobby-join-details` (commit b9b9cfa, off main 5f06217)
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-011-lobby-join-details`
- Built on its own, not with 010: one change per branch. 010 is next in the queue after 008 and can build on top.
- What changed (`components/FootballGolf.tsx` only, +51/-16):
  - New `h2hRoomCfg` state, filled on create, on join, and on the join screen from a shared link (GET `/api/golf-room?roomId=`, no API change), so the guest sees the details before tapping Join.
  - One green line "Team Scramble · Pebble Beach · 3 holes" (mode · course · holes) on the guest join screen, host "Game ready" screen, 2v2 guest waiting screen and the 1v1/team lobby.
  - Team Scramble / Team Alt Shot: join title "Join <host>'s team", "Send the link to your partner", "Waiting for your partner to join…", lobby card "PARTNER", HUD middle score prefixed "TEAM", a yellow "PARTNER" chip next to the other player's name, and every in-game `|| 'Opponent'` fallback says Partner. Manual join hint now says "room code from your friend".
  - HUD changes are inline text only: no row height change. Hole box identical before/after (390: 251,376,111,291; 1440: 801,312,171,448).
- Checks: `npx tsc --noEmit` 0 errors. `npx eslint components/FootballGolf.tsx`: 66 errors / 38 warnings, same as the main baseline. Calibration spot check `-g "hole (1|9)$"`: 12 passed.
- Play test `agents/builder/log/scripts/h2h-lobby-cfg.mjs` (two players, Pebble Beach, 3 holes): scramble 390 17/17, scramble 1440 17/17, alt 390 17/17, 1v1 390 4/4, 1v1 1440 4/4. Same script on main (port 3000): 3/17 at both sizes, as expected.
- Evidence: `agents/builder/log/evidence/ux-tester-011/` (after), `.../before/` (main), `demo.png` = guest join screen at 390.
- Not checked: Team Alt Shot at 1440, and 2v2 (h2h-scramble / h2h-alt) lobbies with four players; the line is added there but I only saw it in code.
- Note: the guest took longer than 6s to leave the lobby after Start in 1v1/alt runs (lobby poll); the script now waits up to 40s. Not caused by this change.

### 2026-12-01 (UX Tester verify run 2026-12-01-1959): verified
- Worktree `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-011-lobby-join-details` (b9b9cfa), `next dev -p 3102`, two players (Agent Test A host, B guest), Pebble Beach, 3 holes. Script `agents/ux-tester/log/scripts/verify-011-lobby.mjs` (Builder's check, writes blocked).
- Team Scramble 390: 17/17. Team Scramble 1440: 17/17. Team Alt Shot 390: 17/17. Team Alt Shot 1440: 17/17 (the Builder hadn't run this one). 1v1 390: 4/4. 1v1 1440: 4/4.
- Covered: host waiting, guest join (before tapping Join), guest lobby and host lobby all show "<mode> · Pebble Beach · 3 holes". In both team modes no lobby or start-of-hole HUD text says "opponent"; join title "Join Agent Test A's team"; "Waiting for your partner to join…"; HUD shows TEAM and a PARTNER chip. 1v1 still says OPPONENT, as it should.
- Hole box unchanged: 390 251,376,111,291; 1440 801,312,171,448 (host and guest, every mode).
- Screenshots: `log/evidence/2026-12-01-1959-verify-011/` (e.g. `scramble-390-2-guest-join.png`, `alt-390-5-guest-play.png`, `1v1-1440-3-guest-lobby.png`). demo.png already present.
- Not tested: 2v2 lobbies (four players), and text later in a hole. Two `'Your opponent'` fallbacks remain (`components/FootballGolf.tsx:1486`, `:2782`), used only when the other player's name is empty, so a player won't normally see them.
- 2026-12-01: Builder did not auto-merge: the branch changes `components/FootballGolf.tsx`, which `agents/protected.md` lists. Waiting for Ben.

- PM 2026-12-01: stacked branches. Merge order 011, 008, 010, 007 (each branch contains the ones before it). All touch FootballGolf.tsx, so Ben merges.
