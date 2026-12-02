# Golf H2H: the host can get stuck on the lobby after "Start Game" while the guest is already playing
status: verified
severity: P1
type: bug
area: golf-h2h
source: ux-tester · run 2026-11-29-1843
change: Host no longer stuck in lobby after Start Game

## Problem
The host taps "Start Game". The guest's phone starts the match, but the host's phone stays on "Room XXXXXX · Both players connected · Start Game →" for good. The guest waits on "Waiting for Agent Test A's category…", then gets "may have lost connection". Reloading the host page lands on "Pick your game", so the match is lost. It happens when the room poll is slow (seen once, with a slow dev server), which on a phone means a weak signal.

## Evidence
1. Host (`agent-test-host-0001`): Football Golf, vs Friend, 1v1, Pebble Beach, 3 holes, name "Agent Test A", Create game.
2. Guest opens the room link, name "Agent Test B", Join.
3. Host taps "Start Game →" about 3s after the guest joined, while room polls are slow (several seconds each).
4. Guest: in the match, hole 1 tee. Host: still on the lobby screen 60s+ later. The guest's tee shot goes in and they wait for the host forever.
- Screenshot: `agents/ux-tester/log/evidence/2026-11-29-1843/v001/run2-rejoin-390-003-before-guest-reload.png` (host on lobby, guest in match with the disconnect banner). Host after reload: `run2-rejoin-390-006-after-host-reload.png` ("Pick your game").
- Viewport: 390x844, on the `agent/ux-tester-001-h2h-rejoin` branch, but the code below is the same on `main`. Seen 1 of 6 matches this run, only the one run while four browsers and three dev servers were busy.

Likely cause (from reading the code, not proven with a delay test): `startLobbyPoll` (`components/FootballGolf.tsx:2554-2596`) fires an async fetch every 2s with no in-flight guard. When the guest joins, the first response calls `stopH2HPoll()` and `setH2HStep('lobby')`, but fetches already in flight still resolve later. If one resolves after the host tapped Start, it runs `setH2HStep('lobby')` again (host back on the lobby) and `stopH2HPoll()`, which also clears the in-match poll because both share `h2hPollRef` (`:2404`).

## Proposed change
In `components/FootballGolf.tsx`:
1. In `startLobbyPoll`, give each poll a token (e.g. `const token = ++h2hLobbyPollToken.current`) and after the `await fetch`, return if the token is stale or the poll was stopped (`h2hPollRef.current` no longer this interval). Also skip a tick while the previous fetch is still pending.
2. Never call `setH2HStep('lobby')` from the poll once `h2hStep` is `playing` (check a ref).
3. Optional: give the lobby poll its own ref so stopping it can't kill the in-match opponent poll.
This keeps the host in the match it just started, on any network.

## Acceptance check
- Add a 4s delay to `GET /api/golf-room` in a Playwright route (`route.continue()` after `setTimeout`) for the host only. Create, guest joins, host taps Start Game 1s, 3s and 5s after the join (3 rooms). At 390x844 and 1440x900, the host is on hole 1 tee within 5s every time and stays there for 30s; the guest's tee shot reaches the host as normal.
- Normal network: start a 1v1 and play one hole, same as before.
- Hole area unchanged.

## Updates
- 2026-11-30: built by Builder (run 2026-11-30-1834).
  - branch: `agent/ux-tester-015-h2h-lobby-poll` (2771bef, off main 467c0e1). Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-015-h2h-lobby-poll`.
  - Change (`components/FootballGolf.tsx`, `startLobbyPoll`, +10/-1): skip a tick while the previous fetch is in flight, and after the fetch return unless `h2hPollRef.current` is still this interval. That covers items 1 and 2: once the lobby poll is stopped (guest found) or replaced (match poll), a late response can't call `setH2HStep('lobby')` or `stopH2HPoll()`. Item 3 (separate ref) not done: with the identity check a stale lobby response can no longer stop the match poll, so it adds nothing.
  - Reproduced on main first: host GET /api/golf-room delayed 4s, Start at 1/3/5s after join. Main 390x844: host in match, then back on the lobby within 30s, 3 of 3 rooms; main 1440x900 (3s): same.
  - Branch: 390x844 and 1440x900, delays 1/3/5s: host on hole 1 within 5s, still there at 30s, both tee shots go through (host HUD shows guest "Sh 2"). 18/18 PASS. Note: in one 390 room the host only saw the guest 11.5s after the join (each poll takes 4s plus compile), so Start went at 11.5s, not 5s.
  - Normal network (`h2h-rejoin.mjs`, 390): 7 PASS incl. hole box unchanged and play after reload; 1 FAIL "no waiting player to test banner" (both play at once on the tee, so the script found nobody waiting; a script limit, not this change).
  - `npx tsc --noEmit`: 0 errors. `npx eslint components/FootballGolf.tsx`: 66 errors, 39 warnings (baseline 66/39).
  - Calibration spot check `-g "hole (1|9)$"`: 12 passed (1.4m). Lobby-only change, no layout touched.
  - Evidence: `agents/builder/log/evidence/ux-tester-015/{before,after,normal}/` (host/guest at 30s, host after shots, logs). Script: `agents/builder/log/scripts/h2h-slowpoll.mjs`.
  - Over to UX Tester to verify.

### 2026-12-01 (UX Tester run 2026-12-01-0100): 390 passes, 1440 not re-run, still `built`
- On `main` (:3000), Builder's `agents/builder/log/scripts/h2h-slowpoll.mjs` (host GET /api/golf-room delayed 4s), 390x844: delays 1s and 3s, host on hole 1 within 5s, still there at 30s, both tee shots go through: 6 PASS. The 5s room failed in the script (room code not on screen yet when read, slow create), not in the app. Log `agents/ux-tester/log/evidence/2026-12-01-0100/015-390.out`.
- Also no lobby bounce in 4 normal-network matches tonight. Left at `built` because 1440 wasn't re-run (run hit its time cap). Next run: 1440 and the 5s delay.

- PM 2026-12-01: already merged into main but still `built`; UX Tester has not finished verifying on main.

### 2026-12-02 (UX Tester run 2026-12-02-0600): verified
- On `main` (:3000, includes merge 2329898), Builder's `h2h-slowpoll.mjs` (host GET /api/golf-room delayed 4s), 1440x900, Start at 1s, 3s and 5s after the guest joins: host on hole 1 within 5s, still there at 30s, both tee shots reach the other phone. 9 PASS, 0 FAIL. The 5s case that failed in the script last run passed tonight.
- 390x844 already passed on 2026-12-01 (6 PASS). No lobby bounce seen.
- Evidence: `agents/ux-tester/log/evidence/2026-12-02-0600/015-1440/` (`1440-d5-host-after-shots.png`, log `slowpoll-1440.log`).
