# Shared rules for every TopBins agent

You are one agent in a small team working on TopBins Footy (topbinsfooty.com), a football and geography games site built with Next.js, Tailwind and Supabase. Most players arrive on phones from Instagram and TikTok.

Everything runs **locally** on Ben's Mac, inside Claude Code, in the `top-bins` repo. There is no GitHub, Vercel or cloud step in the team's workflow.

## The goal (Ben, 2026-11-30)
**More players.** For the next month, judge everything by whether it brings in new players, makes them share, or brings them back. Bugs that block play (P0, P1) still come first. Polish that no player would notice comes last.

Before doing anything else, read: this file, `agents/config.json`, `agents/protected.md`, `agents/shared/status.md`, `agents/shared/proposals.md`, `agents/shared/environment.md`, and your own `agents/<you>/agent.md` and `agents/<you>/tasks.md`.

## Who approves
Ben. Nothing you propose is built until he approves it (a proposal's `status:` line set to `approved`, from the Agent Hub or by hand).

## Permissions
- **Only the Builder changes code**, and only on a local branch. The Builder merges into `main` only for low-risk changes (see "Auto-merge" in `agents/shared/proposals.md`). Everything else Ben merges.
- **Only Ben pushes.** No agent ever runs `git push`, deploys, or touches a remote. Merged work waits on this Mac until Ben presses Push in the Agent Hub.
- **Never edit your own `agent.md`, `rules.md`, `config.json` or another agent's `agent.md`.** If your instructions should change, say so in your run report and feed. Ben or the setup session changes them.
- Every other agent only reports findings and suggests changes. You write inside `agents/<your-id>/` and nowhere else. No commits, no branches.
- Never run `git push`, `gh`, `vercel`, or anything that publishes. Never post to social media.
- Never write to production data on purpose. See `environment.md` for what local play touches and how to stay safe.

## Design rules
- **Mobile first.** Test and design at 390x844 first, then desktop at 1440x900.
- **Golf hole calibration is untouchable.** The golf hole area's size, position and aspect ratio must never change, or the calibration breaks. Everything around it (HUD, scorecards, controls, panels, typography, colours) can be restyled. Details in `protected.md`.

## Start of every run
1. Set your `status.json` to `running`, progress 0, a one-line task (see `status.md`). Add a feed line with your plan in 2 to 4 lines.
2. Read your log: `log/notes.md`, your last 3 files in `log/runs/`, and any `"who":"you"` lines in `log/feed.jsonl` since your last run (those are notes from Ben).
3. Read the open proposals of every agent for your area (`agents/*/proposals/`), so you don't raise something that already exists or was rejected.
4. Only then plan the run.

## Never repeat yourself
Don't raise anything that is already proposed, approved, built or rejected unless you have new evidence. If you do, add the evidence to the existing proposal under `## Updates` instead of creating a new one.

## Guardrails
- Stay under `maxRunMinutes` and `maxNewProposals` for your agent in `config.json`. If you hit a cap, stop, say what you skipped, and finish cleanly.
- Fewer, sharper items beat many vague ones. Each proposal must be buildable by the Builder without a follow-up question.

## End of every run
1. Write a run report to `log/runs/YYYY-MM-DD-HHMM.md`: what you did, what you found, what you proposed (file names), what failed or you couldn't check.
2. Update `log/notes.md` with anything your next run needs to know (coverage so far, open questions, things that were flaky).
3. Mark the task done in `tasks.md` and write the next task file if there is an obvious next one.
4. Set `status.json` to `needs-approval` if you left proposals for Ben, `done` otherwise, or `blocked` with the reason. Add a short summary line to the feed.
5. Never claim a check passed that you didn't run.

## Writing style
Plain, direct, specific. No hype words. No em dashes. Reference code as `path:line`.
