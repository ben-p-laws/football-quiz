# Golf H2H: a first-time guest never sees the rules
status: verified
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
- 2026-12-01 (builder run 2026-12-01-2038): built.
  - branch: agent/ux-tester-007-h2h-guest-rules (538394c). base: agent/ux-tester-010-lobby-setup-controls, merge after it (merge order 011, 008, 010, 007). Same lobby screens.
  - worktree: /Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-007-h2h-guest-rules
  - What changed (`components/FootballGolf.tsx` only, +31/-22): the rules overlay JSX moved into a `rulesOverlay` element (same look, plus `data-testid="golf-rules"`) and is now also rendered on the guest lobby screens (`h2hStep` `lobby` and `waiting-guest`, which return early so never showed it). A new effect opens it when a guest (not host) reaches either screen without `golf_rules_seen`. "Got it" / scrim tap set `golf_rules_seen` as before, so it shows once. If the host starts before the guest closes it, it stays open over the first shot screen. Took the lobby option from the proposal, not `startH2HGame`, so it doesn't delay the tee shot. Restyle is ui-reviewer 011, not done here.
  - Not done: a first-time host still gets no rules (out of scope of this proposal; the `?` button still opens them).
  - Protected check: no change to CourseView or its container; the overlay is `position:fixed`.
  - tsc: 0 errors. eslint FootballGolf.tsx: 66 errors / 38 warnings (baseline 66/38).
  - Two-player test `agents/builder/log/scripts/h2h-guest-rules.mjs`: 7/7 at 390x844 and 1440x900 (fresh guest sees rules in lobby, host doesn't, Got it closes and sets the flag, none at tee off, second join to a new room shows none). On main: "first-time guest sees rules in lobby" FAIL at both viewports.
  - Calibration: desktop 45/45; mobile 44/45. The fail is `mobile › wii-golf hole 9` (outer height 661 vs baseline 674), which fails the same way on the 010 base branch: known flaky, not from this change. Guest hole box after start: 251,352,111,340 (390) and 802,275,170,522 (1440).
  - Screenshots: `agents/builder/log/evidence/ux-tester-007/before/` (main), `after/` (branch), `demo.png`, `demo.webm`.

- PM 2026-12-01: stacked branches. Merge order 011, 008, 010, 007 (each branch contains the ones before it). All touch FootballGolf.tsx, so Ben merges.
- 2026-12-01 (ux-tester run 2026-12-01-2105): verified.
  - Worktree branch at 538394c, `next dev -p 3102`. Two-browser test `agents/ux-tester/log/scripts/verify-007-guest-rules.mjs` (copy of the Builder's script), guest with `golf_rules_seen` unset.
  - 390x844: 7/7. 1440x900: 7/7. Fresh guest sees "How to play" right after Join, lobby underneath; host sees none; Got it closes it and sets `golf_rules_seen=1`; no rules at tee off; same guest joining a second room sees none.
  - Hole box after start unchanged from Builder's numbers: 251,352,111,340 (390) and 802,275,170,522 (1440).
  - Screenshots: `agents/ux-tester/log/evidence/2026-12-01-2105/` (`390-1-guest-lobby-rules.png`, `390-4-guest-play.png`, 1440 set), video in `video/`.
  - Note, not a blocker: the scrim is dark enough that the lobby behind is not visible, so the guest can't see "Waiting for host" until they tap Got it. Fine for now; ui-reviewer 011 restyle can lighten it.
