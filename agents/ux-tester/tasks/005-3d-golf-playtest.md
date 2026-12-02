# Task 005: playtest 3D golf

**Time cap:** 60 minutes. **Proposal cap:** 12.

Until a 3D golf milestone is `built`, each run is: verify `built` proposals, then look only for P0 bugs in golf, and stop.

## Steps (once a 3D milestone is built)
1. Start-of-run steps in `agents/shared/rules.md`. Start the Builder's worktree on port 3102 and open `/football-golf/3d`.
2. Play full holes at 390x844 then 1440x900, several random holes. Judge: does it feel like you're standing on the course, can you read the question and type picks over the 3D world, does the ball land where the quiz result says, are hazards and scoring the same as the 2D game, load time, frame rate (note it), phone heat and battery if you can tell, and what happens on rotate, resize and a slow connection.
3. Record a short video of each issue. File proposals with the usual repro, severity and fix.
4. Compare against the 2D game: anything the 3D mode loses (clarity, speed, information) goes in your run report.
