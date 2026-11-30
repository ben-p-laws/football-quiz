# Golf H2H: a first-time guest never sees the rules
status: approved
severity: P2
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: First-time guests see the rules before they play

## Problem
H2H is how most new players arrive: a friend sends a WhatsApp link. The rules overlay only opens from solo, tournament and daily starts (`components/FootballGolf.tsx:1537`, `:1563`, `:1602`, `:1633`). `startH2HGame` (`:2786`) never opens it. A guest who has never played is dropped straight into "Pick up to 3 players" with a stat category and no idea how yards, max distance, bunkers or play-along work.

## Evidence
1. Fresh browser context, `golf_rules_seen` unset (guest B in the run).
2. Open the host's `?room=` link, enter a name, Join. Host starts.
3. B goes straight to the shot screen, no rules: `agents/ux-tester/log/evidence/2026-11-27-1521/390-006-game-start.png` (right side)
- Viewport: 390x844

## Proposed change
In `startH2HGame` (`:2786`), add `if (!localStorage.getItem('golf_rules_seen')) setShowRules(true)`, the same as the other starts. Better: show it on the guest's lobby screen ("Waiting for host to start…"), where they have nothing else to do, so it doesn't delay the simultaneous tee shot.

## Acceptance check
- New context with no `golf_rules_seen`: joining by link shows the rules once, in the lobby. A second join doesn't show them.

## Updates
