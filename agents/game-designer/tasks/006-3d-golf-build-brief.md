# Task 006: 3D golf build brief and milestones

**Time cap:** 60 minutes. **Proposal cap:** 3.

Run once Ben has approved the stack proposal from task 005. If it's still `proposed`, answer any notes he left under `## Updates`, then stop.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`. Read Ben's notes on the stack proposal.
2. Split the build into milestones the Builder can ship one branch at a time, each a proposal (`type: new-game`, `severity: P1`, `area: golf-solo`) with a build brief: files, components, data model, what it reuses from the 2D game, acceptance check, and a `demo.webm` the Builder must record. Suggested split:
   - **M1: playable random hole.** `/football-golf/3d` route, full-screen canvas, generated hole (tee, fairway, green, one bunker, one water), tee camera, existing question flow in a floating panel, ball flies the distance the picks add up to, hole out, score. Not linked from the site yet.
   - **M2: HUD.** Floating scorecard and 2D map view of the generated hole, spec from the UI Reviewer (they'll write it from this brief).
   - **M3: feel and polish.** Flight-follow camera, landing and hazard moments, sound, loading screen, mobile perf pass, then a link from the golf lobby for Ben to approve.
3. Hand the HUD part to the UI Reviewer: add a line to your feed and run report naming the M2 proposal.
4. Next task: keep answering the Builder's questions on the 3D proposals each run; pitching stays paused until Ben says otherwise.

**Update 2026-12-02 (after task 007):** the look is now photoreal, not low-poly. Base M1 on `log/prototypes/3d-hole-real/` and the tiers in proposal 013. Put the "gap to a photo" list from 013 in M2.
