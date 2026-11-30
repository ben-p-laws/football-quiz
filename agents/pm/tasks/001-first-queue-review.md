# Task 001: First queue review

**Goal:** turn the first wave of findings into one ordered list Ben can approve from.
**Time cap:** 20 minutes.

## Before starting
Check `agents/ux-tester/tasks.md` and `agents/ui-reviewer/tasks.md`. If either 001 task isn't done yet, set status `waiting` with task "Waiting on UX Tester 001 and UI Reviewer 001" and stop.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`.
2. Read every proposal under `agents/*/proposals/` and the latest run report of each agent.
3. Dedupe. In particular, the UX Tester's golf H2H proposals (who's who, whose turn, where each player stands) and any UI Reviewer proposals on the same screens: where they overlap, say which one should be built and fold the other's points into it under `## Updates`.
4. Suggest one build order across all agents. Builder 001 (calibration check) comes before anything that touches `components/FootballGolf.tsx`.
5. Flag severities you'd change, with one line why.

## Output
- `agents/pm/log/updates/<date>.md`: the ordered approval list (file path, one line each, severity), conflicts, anything blocked
- A feed line: "N proposals waiting, top 3: ..."
- Mark this task done in `tasks.md`
