# Task 001: First video from the v2 template

**Goal:** one finished 30-second hole video, ready for Ben to approve.
**Time cap:** 60 minutes.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`.
2. Copy the template (`brag-output-2026-11-26-184828/`) to `agents/social-video/log/output/social-video-<YYYY-MM-DD>/work/` (today's date). Every file from this run goes in that `social-video-<YYYY-MM-DD>/` folder, including frame checks. Read its `brag-plan.md` to see how the approved video was made.
3. Start the site locally and pull `/api/football-golf?data=1` and `?names=1`.
4. Pick the course and hole at random (any, since `log/history.md` is empty), and the outcome (birdie or par).
5. Script the shots and questions under the content rules in `agent.md`, swap them into the copied composition, render, and generate the soundtrack.
6. Check the result: 30s, 1080x1920, readable text inside the safe area, the outcome lands as scripted. Look at frames at 2s, 10s, 20s and 28s.

## Output
- `log/output/social-video-<YYYY-MM-DD>/`: MP4, cover frame, `caption.txt`, `notes.md`
- `log/history.md` started (course, hole, outcome, hook)
- A proposal for Ben pointing at the MP4
- Mark this task done in `tasks.md`
