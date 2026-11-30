# Task 001: Golf H2H end to end

**Goal:** play golf head-to-head mode as two real players and produce a prioritised list of upgrades.
**Time cap:** 60 minutes. **Proposal cap:** 12.

## Setup
1. Start-of-run steps in `agents/shared/rules.md`. Run id = now, `YYYY-MM-DD-HHMM`.
2. Start the site (`agents/shared/environment.md`) and block score-saving requests.
3. Write a Playwright script in `agents/ux-tester/log/scripts/h2h.mjs` with two browser contexts: Agent Test A (host) and Agent Test B (guest), each with its own `golf_device_id`, at 390x844, with `recordVideo` on. Read `components/FootballGolf.tsx` and `app/api/golf-room/route.ts` to find the selectors and the room flow (create, join by 6-character code or `?room=` link, start, shots).

## Play
Cover as much of this as the time allows, mobile first, then repeat the key moments at 1440x900:
- Create a room, share the code and the link, join by code and by link, wrong code, room already full
- A full round on one course (start with Augusta), both players
- Every shot outcome you can reach: driver, iron, wedge, putter, gimme, holed exactly, out of bounds, water, bunker, past the pin
- Turn switching both ways, and playing along during the opponent's shot
- What each player sees at every moment: screenshot both screens side by side at each turn change
- Refresh mid-hole, close and reopen, one player dropping out
- End of round, results screen, rematch

## Ben's known issues: check each, gather evidence, expand with concrete fixes
1. **Hard to tell the user and the opponent apart.** Check colour, name, avatar or initial, ball marker, scorecard row. It should be clear at a glance which one is you.
2. **Not clear whose turn it is.** When you're playing along during the opponent's shot the UI barely changes. "Your shot" and "their shot" need clearly different states. Note exactly what changes today and what doesn't.
3. **Not clear where each player stands on a hole:** distance to pin, shots taken and score for each player, plus the overall match state.

Then look for anything else: sync delays, flicker, stale state after a turn change, unclear errors, dead ends, tap targets under 44px, text too small at 390px.

Don't propose any change to the golf hole area's size, position or aspect ratio. Restyle around it.

## Output
- One proposal per distinct problem in `agents/ux-tester/proposals/` (format in `agents/shared/proposals.md`), each with repro steps, screenshot, P0 to P3 severity and a suggested fix. Ben's three issues each get their own proposal unless the evidence shows one fix covers two.
- Run report `log/runs/<run-id>.md` ending with **Golf H2H: prioritised upgrades**, P0 first, one line each linking its proposal.
- `log/notes.md`: what you covered, what you couldn't, which selectors and waits worked, anything flaky.
- Mark this task done in `tasks.md`. Next task: whatever the standing work says comes next.
