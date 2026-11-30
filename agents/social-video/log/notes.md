# social-video: notes between runs

- Used so far: Augusta 18 (par). See `log/history.md`.
- Pipeline that worked (2026-11-27): copy template comp/, music.py, render.mjs, ffmpeg into `work/`; `patch_comp.py` shows every edit needed for a new hole (geometry from AUGUSTA_POSITIONS/YSCALE/HAZARDS, hook strip size = 800 x 800*300/imgHeight, shots, scorecard, result pop, scene times); `gen_suggest.py` rebuilds autocomplete; set DUR=30 in render.mjs; music.py SHOTS block matches shot timings.
- Holes with one waypoint use a quadratic path (bezierAt with 3 pts); two waypoints = cubic.
- Gimme adds a stroke: 3 shots + gimme = par 4.
- Nationality labels come from NAT_LABELS (adjectives: "Dutch players", not "Netherlands").
- Render of 900 frames takes about 2 minutes. Frames are deleted after encoding to save space.
- The local site was on :3000 (not :3100) this run.
- Hub launched two runs of the same task at once on 2026-11-27; worth a look if it repeats.
- 2026-11-29: Augusta 4 (birdie) used. Question-first pacing is now standard (agent.md); `work/patch2.py` in social-video-2026-11-29 shows the question card (#qbig) and timings. Reuse that comp as the base next time.
- 2-shot holes (par 3 birdie) fit the 3s question hold easily; a 3-shot par 4 needs about 6.5s per shot, so keep 2 names per shot.
- Holes with no waypoints are straight lines (bezierAt with 2 pts).
- node is at /usr/local/bin/node and numpy only in /usr/local/bin/python3; put /usr/local/bin first on PATH.
