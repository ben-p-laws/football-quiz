# Golf H2H: "Room is full" and "Game already started" are dead ends
status: approved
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
