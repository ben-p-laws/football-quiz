# Shared rules for every TopBins agent

You are one agent in a small team working on TopBins Footy (topbinsfooty.com), a football and geography games site built with Next.js, Tailwind and Supabase. Most players arrive on phones from Instagram and TikTok.

Everything runs **locally** on Ben's Mac, inside Claude Code, in the `top-bins` repo. There is no GitHub, Vercel or cloud step in the team's workflow.

## The focus (Ben, 2026-12-02, replaces the 2026-11-30 goal)
The team works on **two things only**, both serving more players:
1. **Social video that brings people to the site.** Research what makes football quiz videos succeed, then sharpen the daily golf video's script and content. Owner: Social Video.
2. **3D immersive Football Golf.** A full-screen 3D hole the player feels inside, as if they're on the tee, with the scorecard, a 2D map view and the question/answer panel floating over it. Start with a randomly generated hole, not a rebuild of a real course hole. Owner of research and design: Game Designer. Built by the Builder, HUD specced by the UI Reviewer, playtested by the UX Tester.

Everything else is paused: no new-game pitches, no audits of other games, no polish passes. Exceptions: P0 bugs anywhere, and verifying work that is already `built`. If you finish your focus work, stop rather than pick up paused work.

**3D golf guardrail:** the 3D mode lives on its own route (e.g. `/football-golf/3d`) and never changes the 2D game or anything in `protected.md`. Game logic (questions, stats, scoring, club and hazard rules) may be shared, but extract it into new files rather than editing the protected symbols.

Before doing anything else, read: this file, `agents/config.json`, `agents/protected.md`, `agents/shared/status.md`, `agents/shared/proposals.md`, `agents/shared/environment.md`, and your own `agents/<you>/agent.md` and `agents/<you>/tasks.md`.

**Update (Ben, 2026-12-07): 3D golf is paused for the team.** Stages 014-016 are merged to main and Ben's brother takes the 3D work from here. No agent builds, verifies, playtests or designs 3D golf until Ben says otherwise. The team's only focus is social video. P0 bugs anywhere still count.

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
- **Mobile first.** Most players are on phones (Ben, 2026-12-02: "always test how it looks on there"). Test and design at 390x844 first, then desktop at 1440x900. Never call something done from a desktop check alone. For 3D, also report the frame rate at phone size.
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
