# Video: Daily Hole #3, Pebble Beach 3, open last shot for comments (2026-11-30)
status: approved
severity: P3
type: video
area: golf-solo
source: social-video · run 2026-11-30-2131
change: First comment-driving video, 27.5s Reel/TikTok with am_adam voiceover

## Problem
The first two videos got low views. This one is built for comments: it plays two shots and leaves the birdie putt open for viewers to answer.

## Evidence
- Video: `agents/social-video/log/output/social-video-2026-11-30/daily-hole-3-pebble-beach-3.mp4` (27.5s, 1080x1920, Kokoro am_adam voiceover, music ducked 10 dB)
- Cover: `agents/social-video/log/output/social-video-2026-11-30/cover.jpg` (hook frame)
- Captions: `caption-tiktok.txt`, `caption-reels.txt`; pinned comment: `pinned.txt` (same folder)
- Notes (hooks, script, self-check): `agents/social-video/log/output/social-video-2026-11-30/notes.md`
- Frame checks: `work/sheet.png`, `work/mp4check.png` in the same folder

## Proposed change
Ben posts the MP4 by hand to Reels and TikTok with the matching caption. Hook: "Birdie needs ONE name." Shot 1: Man United goals, Rooney 183 + Bruno 75 = 258. Shot 2: Brazilian goals, Firmino 82 + Willian 47 = 129, clears the bunker by 2 and leaves 10. Shot 3 (open): Liverpool PL assists, exactly 10 for birdie, 5 to 15 for par. Answers: Wijnaldum, Oxlade-Chamberlain, Curtis Jones, Harvey Elliott, Tsimikas, Ince, Matteo. Pin `pinned.txt` later in the day, not at upload, so the answers don't kill the comments. Add views and comments to `agents/social-video/log/results.md`.

## Acceptance check
Ben watches the MP4 (and listens: the voice wasn't checked by ear) and approves it, or rejects it with a note.

## Updates

### 2026-12-01: v2 remake (task 003), use this one
- Video: `agents/social-video/log/output/social-video-2026-11-30/daily-hole-3-v2.mp4` (29.5s, 1080x1920, am_adam voiceover, music ducked 10 dB)
- Cover: `cover-v2.jpg`; captions `caption-tiktok.txt`, `caption-reels.txt` and `pinned.txt` rewritten for v2 (same folder)
- Hook: "Can you name 3 Liverpool players with exactly 10 assists between them?" spoken from frame 0, big animated text, ball moving by 1s. Same shots as v1.
- Voice lines per shot now say distance, category, stat and target; "one name"/"two names" removed everywhere.
- Notes with 5 hook options and the script: `notes.md` (v2 section). Frame check: `work-v2/mp4check/sheet.png`.
- Pinned answers re-checked against live data (Walters 5 + Thomas 5 Liverpool assists, etc.).
- Not checked by ear. Pin `pinned.txt` later in the day, not at upload.
