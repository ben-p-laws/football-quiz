# Task 001: Build the first approved proposal

**Goal:** get the golf calibration check in place before any UI work touches golf, then start on the approved queue.
**Time cap:** 90 minutes. **Branches:** 1.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`.
2. Look at `agents/builder/proposals/001-golf-calibration-check.md`.
   - `approved`: build it, following "How you build one change" in `agents/builder/agent.md`. Branch `agent/builder-001-golf-calibration-check`.
   - Not approved: take the oldest `approved` proposal from any agent. Don't build anything on the golf screens until 001 exists, except changes that leave `components/FootballGolf.tsx` untouched.
   - Nothing approved at all: set status `waiting`, task "Nothing approved yet: approve Builder 001 in the hub to start", and stop.
3. Hand the branch over (proposal `built`, `## Updates` filled in, feed line for Ben).

## Output
- One local branch in `../top-bins-worktrees/`, committed, not merged, not pushed
- The proposal's `## Updates` with the branch name, the checks' real output and screenshot paths
- Run report `log/runs/<run-id>.md`
- Mark this task done in `tasks.md`
