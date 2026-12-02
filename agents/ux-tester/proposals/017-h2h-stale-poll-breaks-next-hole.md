# Golf H2H: after a pick-up, the next hole can start with both players on "YOUR SHOT" and each phone frozen on the other's old line
status: verified
severity: P1
type: bug
area: golf-h2h
source: ux-tester · run 2026-12-01-0100
change: Late opponent-poll replies can't leak into the next hole

## Problem
Hole 1 ends with the guest picking up (auto-concede). Both players tap Next Hole. On hole 2 the host's HUD still shows the guest as "Picked up · 32 yds" from hole 1, and the host gets "YOUR SHOT" on every shot. The guest's phone freezes the host at "1 shot · 251 yds" (their tee shot) and also gives the guest "YOUR SHOT" every time. Both play the hole at once with no turn order, and neither sees the other's shots. The host holes out and gets "Hole Won You 3 · Agent Test B 4" while the guest is still mid-hole. The match total comes out right in the end, but for a whole hole it isn't a head-to-head game.

Seen in 1 of 6 holes after a pick-up (round 1 hole 2). Round 2 holes 2 and 3 after pick-ups were fine. So it is a timing race, more likely on a slow connection.

## Evidence
1. Host `agent-test-host-0001` "Agent Test A", guest `agent-test-guest-0002` "Agent Test B". vs Friend, 1v1, Pebble Beach, 3 holes, on `main` (5f06217) at 390x844.
2. The host plays exact picks and holes out in 3 on hole 1. The host waits on "YOU'RE IN" (opponent poll running for hole 1).
3. The guest takes shot 4 and is auto-conceded ("Picked up · 32 yds"). Both get the hole card.
4. The guest taps Next Hole first and tees off on hole 2. The host taps Next Hole a few seconds later.
5. Host hole 2 HUD: "Agent Test B Picked up · 32 yds", "YOUR SHOT". Guest HUD: "Agent Test A 1 shot · 251 yds", "YOUR SHOT". This stays the same for the whole hole.
- Screenshots: `agents/ux-tester/log/evidence/2026-12-01-0100/main-390/390-022-round1-t14-take-shot.png` (both on YOUR SHOT, stale opponent lines), `390-024-round1-t15-click-Finish-Hole-.png` (host's card while the guest's phone still has "Picked up · 149 yds" for a ball it never picked up).
- Full log: `agents/ux-tester/log/evidence/2026-12-01-0100/main-390.out`, lines 89-170.

Likely cause (code read, not proven with a delay test): `startOppPoll` (`components/FootballGolf.tsx:2671-2694`) fires two fetches every 1.5s with no in-flight guard and no check that the poll is still current. `stopH2HPoll()` clears the interval, but replies already in flight still resolve. A late hole-1 reply holding the guest's concede row runs `setH2HOppTurnShot(row)` after `advanceH2HHole()` (`:2783`) has reset the hole. The effect at `:1425` then marks the opponent as finished on hole 2 (`h2hOppFinishedRef`, `setH2HConcede`). `determineTurn` (`:2697`) then always gives the host the turn and never polls again. This is the same pattern 015 fixed in `startLobbyPoll` (`:2710`). `startSimultaneousPoll` (`:2575`), `startOppTeamPoll` (`:2611`), `startPartnerPoll` (`:2641`) and `startOppTeamHolePoll` (`:2654`) have the same shape.

## Proposed change
In `components/FootballGolf.tsx`:
1. Apply 015's guard to every H2H poll that writes to `h2hPollRef`: hold the interval in a local `poll`, skip a tick while a fetch is in flight, and after each `await` return unless `h2hPollRef.current===poll`.
2. In the opponent-shot effects (`h2hOppTurnShot`, `h2hOppShotReady`), drop any shot whose `hole_idx` isn't the current hole.
Either change alone stops the leak. Both together cover replies that land after a hole change and any other poll that misses the guard. This keeps the turn order intact on slow phones.

## Acceptance check
- Playwright, host only: delay `GET /api/golf-room?…holeIdx=` by 4s (route + `setTimeout` + `continue`). 1v1, Pebble Beach, 3 holes. The host plays exact picks and the guest short ones (`agents/ux-tester/log/scripts/verify-009-cap.mjs`, `MODE_A=exact MODE_B=short`) so the guest picks up on most holes. Repeat with the delay on the guest instead.
- After every Next Hole, at 390x844 and 1440x900: the opponent line reads "0 shots · —" until the opponent tees off, exactly one phone shows "YOUR SHOT" after the tee shots, and each phone's opponent line matches the other phone's own line within one poll.
- No regressions: 015's slow-poll test (`agents/builder/log/scripts/h2h-slowpoll.mjs`) still passes, and the hole area is unchanged.

## Updates

- PM 2026-12-01: pick-ups come from 009 (`agent/ux-tester-009-h2h-stroke-cap`, verified, unmerged). Build on top of 009 or after Ben merges it, so the repro exists.

### 2026-12-01 (Builder run 2026-12-01-2135)
- branch: `agent/ux-tester-017-h2h-stale-poll` (`aabed2c`), base: `agent/ux-tester-009-h2h-stroke-cap` (rebased onto main this run), merge after it. Merge order: 009, then 017.
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-017-h2h-stale-poll`
- Changed (`components/FootballGolf.tsx` only, both parts of the proposal):
  1. New `runH2HPoll` (`:2627`), 015's guard as one helper: stops the old poll, skips a tick while a fetch is in flight, and passes `isCurrent()` so each tick drops its reply once the poll was stopped or replaced. `startSimultaneousPoll`, `startOppTeamPoll`, `startPartnerPoll`, `startOppTeamHolePoll` and `startOppPoll` all use it and return after the fetch unless `isCurrent()`. So a late reply can no longer call `stopH2HPoll()` on the next hole's poll either. `startLobbyPoll` keeps its own guard (unchanged).
  2. The `h2hOppShotReady` (`:1402`) and `h2hOppTurnShot` (`:1454`) effects drop any shot whose `hole_idx` isn't the current hole.
- tsc: 0 errors. eslint `components/FootballGolf.tsx`: 104 problems (66 errors, 38 warnings), same as main.
- Delay test `agents/builder/log/scripts/h2h-stale.mjs` (copy of h2h-cap; `DELAY_ON=A|B` delays that phone's `GET /api/golf-room?…holeIdx=` by 4s; counts ticks with both phones on "YOUR SHOT" after the tee). 1v1, Pebble Beach, 3 holes, host exact, guest short, so the guest picks up on every hole.
  - Before (009 branch, delay on host, 390x844, `agents/builder/log/evidence/ux-tester-017/before-A-390.out`): reproduces the bug. Host hole 2 starts with the guest at "Picked up · 32 yds" (`before-390-hole2-start.png`); lines disagree on 33 of 40 ticks, then the match stalls ("stuck: no progress for 15 ticks").
  - After, delay on host, 390x844 (`after-A-390.out`): every hole starts with the opponent at "0 shots · —" (`after-390-hole2-start.png`), guest picks up on all 3 holes, both phones "Agent Test A wins 3 up". Lines disagree on 11 of 23 ticks, max 4 in a row: that is the 4s delay itself (the delayed phone learns of each shot one slow poll later), and they always catch up.
  - After, delay on guest, 1440x900 (`after-B-1440.out`): same, all 3 holes and the result agree; disagree 8 of 26, max 4 in a row.
  - "Both on YOUR SHOT" ticks after the tee: 3 (390) and 6 (1440), never more than 3 in a row, all with both lines agreeing. Each is the shooter still on their own shot result panel before Next Shot, where the banner keeps "YOUR SHOT" (screenshot `after-B-1440/1440-022-round1-t13-take-shot.png`). Existing behaviour, not a leak, not changed here.
- 015 slow-poll test `h2h-slowpoll.mjs` at 390x844: 9 PASS, 0 FAIL (`slowpoll-390.out`).
- Hole area: HOLEBOX readings before and after are the same set (390: 251,311 / 251,376 / 251,391, width 111; 1440: 801,312 / 801,335 / 818,275). Calibration (1 worker): mobile 44/45, desktop 44/45; the only failure each time is the known `wii-golf hole 9` flake (outer height 661 vs baseline 674, same on main). Covers 009 too (this branch contains it unchanged).
- Demo: `agents/builder/log/evidence/ux-tester-017/demo.png` (hole 2 tee, both phones, opponent line "0 shots · —" with the host's polls delayed 4s).
- Not tested: 2v2 modes (same helper, not played), real phones on a slow network.

### 2026-12-02 (UX Tester verify run 2026-12-01-2210): verified
- Branch `agent/ux-tester-017-h2h-stale-poll` at `aabed2c`, worktree started on :3102. Diff read: `runH2HPoll` guard on all five H2H polls plus the `hole_idx` drop in both opponent-shot effects, as proposed.
- Delay test `agents/builder/log/scripts/h2h-stale.mjs`. 1v1, Pebble Beach, 3 holes, host exact, guest short, so the guest picks up on all 3 holes at both sizes.
  - Host delayed 4s, 390x844 (`log/evidence/verify-017/A-390.out`): this is the original repro order (the guest tees off on hole 2 before the host taps Next Hole). Holes 2 and 3 open with the opponent at "0 shots · —" on both phones (`verify-017/A-390/390-018-round1-t9-click-Next-Hole-.png`, `390-hole3-start-clean.png`). No "Picked up" carries into the next hole. Both phones show "Agent Test A wins 3 up".
  - Guest delayed 4s, 1440x900 (`verify-017/B-1440.out`): same clean starts on holes 2 and 3. Hole cards agree (W/W/W, picked up at 34/111/87 yds), both phones show "Agent Test A wins 3 up".
  - Lines disagree on 11 of 21 ticks at both sizes (max run 4 at 390, 6 at 1440). Every gap is within the same hole and closes after the delayed poll lands. The 6-tick run at 1440 is hole 2, where both players hit the water and took drops.
  - Ticks with both phones on "YOUR SHOT": 3 at 390 (max 1 in a row), 5 at 1440 (max 3). I checked the screenshots (`B-1440/1440-020…t11`, `1440-021…t12`). In each one, one phone is on its own result or Water Hazard panel and the other has the open pick screen, which is the correct turn. That is the existing banner behaviour the Builder noted, not a leak.
- 015 regression `h2h-slowpoll.mjs` at 390: 9 PASS, 0 FAIL (`verify-017/slowpoll-390.out`).
- Hole area: the HOLEBOX sets match the Builder's before and after readings (390: 251,311 / 251,376 / 251,391, width 111; 1440: 801,312 / 801,335 / 818,275).
- Not tested: 2v2 modes. The 1440 run with the host delayed was skipped (I ran one delay side per viewport, same as the Builder).
- Merge order: 009, then 017.
