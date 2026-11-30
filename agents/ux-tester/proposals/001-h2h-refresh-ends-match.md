# Golf H2H: refreshing or reopening the page ends the match for good
status: verified
severity: P0
type: bug
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: Refreshing the page no longer ends your H2H match

## Problem
If either player's page reloads mid-match, they cannot get back in. The URL still holds `?room=CODE`, so the page opens the "Join game" form, and pressing Join returns "Game already started". The other player is never told: their screen keeps cycling "Agent Test B taking their stance…" forever. On phones this happens all the time: iOS reloads a tab when you switch to WhatsApp or Instagram and come back, and people pull to refresh. Every one of those ends the match with no way out except starting again.

## Evidence
1. A (390x844): football-golf > vs Friend > 1v1 > 3 holes > name "Agent Test A" > Create game.
2. B opens the `?room=CODE` link, name "Agent Test B", Join. A taps Start Game.
3. Both take a tee shot. B reloads the page.
4. B sees "Join game · Joining room CODE". B taps Join: red "Game already started".
5. Wait 30s on A: still "Agent Test B taking their stance…", no disconnect notice.
- Screenshots: `agents/ux-tester/log/evidence/2026-11-27-1521/q390-06-guest-refreshed.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/q390-07-guest-tries-rejoin.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/q390-08-host-30s-later.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/390-108-stuck.png` (hole 2, host waiting on a guest who can't return)
- Desktop: `agents/ux-tester/log/evidence/2026-11-27-1521/q1440-06-guest-refreshed.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/q1440-07-guest-tries-rejoin.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/q1440-08-host-30s-later.png`
- Videos: `agents/ux-tester/log/evidence/2026-11-27-1521/video-q390/`
- Viewports: 390x844 and 1440x900, same result

## Proposed change
1. **Server: allow rejoin.** In `app/api/golf-room/route.ts:67`, when `room.status !== 'waiting'`, still return the room if `guestId` (or `rawGuestId`) equals `room.guest_id` or `room.host_id`, with a `resume: true` flag and the shots so far for this hole. Only reject players who aren't already in the room.
2. **Client: resume instead of join.** In `components/FootballGolf.tsx:1227` (the `?room=` effect), if `localStorage.golf_h2h_pid` is set, call join straight away. If the response has `resume: true`, restore host/guest role, opponent name and id, hole index, strokes, remaining, past pin and match score from the room and its shots, then go to `h2hStep='playing'` without showing the join form. Store `{roomId, isHost}` in `localStorage` (`golf_h2h_active`) at start so the host can resume too (the host's URL has no `?room=`).
3. **Disconnect notice.** If the opponent's polls or shots stop for 20s, show a slim banner over the waiting panel: "Agent Test B may have lost connection. Waiting for them to come back…", plus a "Leave match" button after 60s.

## Acceptance check
- At 390x844 and 1440x900: guest reloads mid-hole and lands back on the same hole, same shot count and distance, same match score, with no join form. The host can keep playing.
- Same for the host reloading.
- A third device with a different `golf_h2h_pid` still gets "Room is full" / "Game already started".
- Close the guest tab: within 25s the host sees the disconnect banner.
- Golf hole area unchanged (compare screenshots).

## Updates

### 2026-11-28 (ux-tester run 2026-11-28-1417): closing the tab, not just refreshing
Same outcome when the guest closes the tab outright (no refresh). `log/scripts/tabclose.mjs`, Pebble Beach, 390x844:
1. Host and guest start, both tee off, host is to play shot 2.
2. Guest's tab is closed (`page.close()`).
3. Host screen at +10s, +45s and +120s is identical to before: still "Take Shot", guest still shown at "Sh 2 · 378 yds", no "left" or "waiting" message. Host has no way to know the game is dead.
4. Guest reopens the room link in the same browser: lands on "Join game · Joining room PT4L6G", not back in the match.
- Screenshots: `agents/ux-tester/log/evidence/2026-11-28-1417/tabclose/tabclose-B-390-0-before.png`, `-10s.png`, `-45s.png`, `-120s.png`, `-reopen.png`; video in `tabclose/video-tabclose-B/`.
The fix in this proposal should cover tab close too: a "presence" timeout (e.g. no poll from a player for 30s) should tell the other player "Agent Test B left. Waiting for them to come back…" with an option to end the match.

### 2026-11-28 (run 2026-11-28-1417): refresh on the Match Result screen
Guest refreshes on "Match Result" (halved, host deciding between Sudden Death and Play Again): guest lands on "Join game · Joining room KFWRNV" and loses the rematch. The host still sees both buttons and isn't told. Reopening the link gives the same join screen. Screenshots: `agents/ux-tester/log/evidence/2026-11-28-1417/round2/390-033-results-after-guest-refresh.png`, `390-034-results-guest-rejoin-link.png`. The fix should restore the guest to the result/rematch screen too, not just mid-hole.
- 2026-11-28 (Builder): built.
  - branch: `agent/ux-tester-001-h2h-rejoin` (commit 818fd30), worktree `../top-bins-worktrees/agent/ux-tester-001-h2h-rejoin`. Not merged.
  - Server (`app/api/golf-room/route.ts`): `join` on a started room now returns `{resume:true, role, room, shots}` when the id is the room's host or guest, otherwise still "Game already started". New `resume` action does the same without joining (used on page load). New `ping` action: heartbeat row in `golf_h2h_shots` at `hole_idx = -1` (keeps it apart from real shots, no schema change), returns the opponent's last beat.
  - Client (`components/FootballGolf.tsx`): saves `golf_h2h_active` (room, role, hole, strokes, remaining, past pin) while a 1v1 match is playing, cleared at match end or on leaving. On load, `?room=` (guest) or `golf_h2h_active` (host, max 3h old) triggers `resume`; `resumeH2HMatch` rebuilds finished holes, match score, both balls, shot count and whose turn from the shots, then shows "Rejoining your match..." until player data loads. Pressing Join on a started room you're in also resumes.
  - Disconnect notice: pings every 4s; if the opponent's beat hasn't changed for 20s, an amber banner over the waiting panel says "<name> may have lost connection. Waiting for them to come back...", with "Leave match" after 60s.
  - Checks: `npx tsc --noEmit`: no errors outside `agents/hub-mod` (same 29 pre-existing there). `eslint` on the two files: same findings as `main`, none new (115 before my typing pass, back to the 108 baseline).
  - Two-player test `agents/builder/log/scripts/h2h-rejoin.mjs` on :3101, both viewports: `RESULT pass=8 fail=0` at 390x844 and at 1440x900. Covers guest reload (no join form, same hole/distance/match score/turn, hole box unchanged), host reload (same), play continues, third device gets "Game already started", banner after 20.1s / 20.2s, Leave match after 60.3s.
  - Calibration: `npm run test:calibration` from the worktree: `90 passed (10.4m)`.
  - Screenshots: `agents/builder/log/evidence/ux-tester-001-h2h-refresh-ends-match/after/` (r390-*, r1440-*). "Before" is the UX Tester's evidence from 2026-11-27-1521 (main is unchanged since).
  - Unsure / not covered: 1v1 only (team and 2v2 modes show "Game already started" as before). Resume took ~11s on dev because it waits for player metadata (6-9s on dev). The test answers all scored 0 yards, so resume after a real-distance shot, after a finished hole, and the out-of-bounds penalty guess (used only when a reload lands mid-animation) were not exercised. Reloading on the hole-result screen skips that screen. The heartbeat writes one row per player every 4s to production Supabase during a match.
  - Next: UX Tester to verify on the branch.

### 2026-11-29 (ux-tester run 2026-11-29-1843): verified on `agent/ux-tester-001-h2h-rejoin` (818fd30)
Branch run from its worktree on :3111, Pebble Beach 1v1, 3 holes, real-distance picks (`log/scripts/verify.mjs rejoin`), not the 0-yard test answers.
- Guest reload mid-hole: back on the same hole with the same shot, distance, match score and turn, no join form. 390x844: 17.9s (guest had just holed out on shot 2, came back as "Sh 3 · 0 yds", matching the host's view). 1440x900: 20.2s (Sh 2 · 198 yds, unchanged). Pass.
- Host reload mid-hole, while its own tee shot was still animating: back as "Sh 2 · 256 yds" (509 - 253), 1 DN, waiting on B. 390x844: 11.5s. 1440x900: resumed but slow (over 40s; four browsers and three dev servers were running). Pass.
- Third device (`agent-test-third-0003`) on the room link: "Game already started" at 390x844. Pass. Note: under load it first shows "Rejoining your match…" for a few seconds (`run2-rejoin-390-third-device.png`, `rejoin-1440-third-device.png`), which is wrong wording for someone who was never in the match. P3, not blocking.
- Guest tab closed, host keeps playing: banner "Agent Test B may have lost connection. Waiting for them to come back…" at 20.6s (390) and 13.1s (1440), "Leave match" at 61s and 75s. Pass. The banner only shows while the host is waiting; while it's the host's own shot there's nothing, which is fine.
- Small wording clash: under the banner the old line still says "Agent Test B checking the yardage…" (`rejoin-390-host-banner.png`). Hide the "X is doing Y" line while the banner is up. P3, not blocking.
- Hole box identical on all screens: 390x844 `250.7,241.8,111.3,494`, 1440x900 `801.2,241.8,170.8,522` (outer box of the hole image), same as the 002 and 003 branches.
- Screenshots: `agents/ux-tester/log/evidence/2026-11-29-1843/v001/rejoin-390-*.png`, `rejoin-1440-*.png`; logs `agents/ux-tester/log/evidence/2026-11-29-1843/v001/rejoin-*.log`.
- Not checked: reload on the hole-result screen and the Match Result screen, host tab close.
- Separate bug found during this run (also on main, not caused by this branch): proposal 015, host stuck on the lobby after Start Game.
- Result: **verified**.

- 2026-11-30: merged into main and pushed (3d8d165).
