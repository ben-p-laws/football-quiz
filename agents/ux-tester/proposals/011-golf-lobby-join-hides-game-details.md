# Golf lobby: the guest never sees what game they're joining, and team modes call your partner "Opponent"
status: approved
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
