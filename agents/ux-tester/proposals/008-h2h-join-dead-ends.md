# Golf H2H: "Room is full" and "Game already started" are dead ends
status: verified
severity: P3
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: Full or started rooms offer to start your own game

## Problem
A third person opening the link sees "Room is full" under a red Join button that still works and fails the same way again. The only other option is "← Back". Nothing offers what they most likely want: their own game. "Game already started" (001) looks the same.

## Evidence
1. Host creates a room and guest joins (steps in 001).
2. A third context opens `?room=CODE`, types a name, Join.
3. Red "Room is full", Join still active: `agents/ux-tester/log/evidence/2026-11-27-1521/390-room-full-third-player.png`
- Viewport: 390x844

## Proposed change
In the join screen (`components/FootballGolf.tsx:2985-2995` and the `?room=` join view): when the error is "Room is full" or "Game already started", hide Join and show "This game is already going. Start your own vs Friend game →" (opens the create flow with the name pre-filled) plus "Play solo". Keep the error text.

## Acceptance check
- Third player sees no Join button, and one tap gets them to a create-room screen with their name filled in.

## Updates

### 2026-12-01 (Builder run 2026-12-01-2021): built
- branch: agent/ux-tester-008-h2h-join-dead-ends (e7cea82)
- base: agent/ux-tester-011-lobby-join-details, merge after it (same join screen).
- Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-008-h2h-join-dead-ends`
- What changed (`components/FootballGolf.tsx`, join screen only): when Join returns "Room is full" or "Game already started", the error stays, the Back/Join row is replaced by "This game is already going." plus "Start your own vs Friend game →" and "Play solo" (testids `h2h-join-dead-end`, `h2h-start-own`, `h2h-play-solo`). Either button drops `?room=` from the URL and opens `SetupScreen` on the vs Friend step (mode set to 1v1) or the Solo step; the typed name carries over (same `h2hPlayerName` state). `SetupScreen` takes a new optional `initialStep` prop; the parent resets it to `home` right after, so later visits open the normal golf home. "Room not found" and wrong-code errors keep the Join button.
- Checks: `npx tsc --noEmit` no output (0 errors). `npx eslint components/FootballGolf.tsx`: ✖ 104 problems (66 errors, 38 warnings), same as baseline. Calibration spot check `-g "hole (1|9)$"`: 12 passed (1.6m).
- Play test `agents/builder/log/scripts/h2h-dead-end.mjs` (host A + guest B in a 1v1 room; third player C on the full lobby taps Start your own; fourth player D after Start Game taps Play solo; wrong code still shows Join): branch 390x844 16/16, 1440x900 16/16. Main (before) 1/5 at both: Join still there, no way out.
- Screenshots: `agents/builder/log/evidence/ux-tester-008/after/{390,1440}-{full,started}-{1-dead-end,2-after-tap}.png`, before `before/{390,1440}-full-1-dead-end.png`, demo `demo.png`. No golf hole screen involved.
- Unsure: "Start your own" always picks 1v1, even if the full room was a team mode. 2v2 full rooms not tested (needs 5 players).
- Over to UX Tester to verify.

### 2026-12-01 (UX Tester run 2026-12-01-2030): verified
- Worktree `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-008-h2h-join-dead-ends` at e7cea82, `next dev -p 3102`. Script: `agents/ux-tester/log/scripts/verify-008-dead-end.mjs` (own script, not the Builder's).
- 390x844: 24/24. 1440x900: 24/24. Host A + guest B in a 1v1 room, then:
  - Third player via `?room=` link on the full lobby: "Room is full" kept, no Join button, "This game is already going." with Start your own (300x48) and Play solo (300x48). One tap on Start your own: `?room=` gone, vs Friend screen with 1v1 selected and the name "Agent Test C" filled in. Create game then makes a new room with a different code.
  - Full room by typing the code under "Join a game": same panel; Play solo opens the Solo round setup.
  - Fourth player after Start Game: "Game already started", same panel; Start your own keeps the name; "← Back" goes to the normal golf home.
  - Host and guest stay in the match the whole time (HUD present). A wrong code still shows Join and no panel.
- Screenshots: `agents/ux-tester/log/evidence/2026-12-01-2030/{390,1440}-*.png`. Demo already at `agents/builder/log/evidence/ux-tester-008/demo.png`.
- Not tested: team-mode full rooms (would need 3-5 players). "Start your own" always picks 1v1, as the Builder said; fine for P3.
- Side note, already on main and not caused by this change: tapping Join gives no loading state. On a cold dev server the reply took over 3s and the screen showed Back/Join unchanged the whole time (`log/evidence/2026-12-01-2030/verify-390-run2-slowjoin.log`). Worth a later look on prod speed before raising it.

- PM 2026-12-01: stacked branches. Merge order 011, 008, 010, 007 (each branch contains the ones before it). All touch FootballGolf.tsx, so Ben merges.
