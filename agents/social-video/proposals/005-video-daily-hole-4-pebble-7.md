# Video: Daily Hole #4, Pebble Beach 7, open birdie putt + H2H end card (2026-12-01)
status: rejected
severity: P3
type: video
area: golf-solo
source: social-video · run 2026-12-01-2132 (resumed after the usage limit)
change: Daily Hole #4 built from approved script 004 with voice B, 29.0s Reel/TikTok

## Problem
Ben approved script 004 (fan-voice format, voice B) and needs the finished video to post.

## The video
- MP4: `log/output/social-video-2026-12-01/daily-hole-4-pebble-beach-7.mp4` (1080x1920, 30 fps, 29.0s, AAC stereo)
- Cover: `log/output/social-video-2026-12-01/cover.jpg` (the hook at 1.5s)
- Captions: `caption-tiktok.txt`, `caption-reels.txt`; pinned comment: `pinned.txt` (pin later in the day, not at upload)
- Notes: `notes.md`; frame-check sheet: `check/sheet.png`

## What's in it (follows the approved beat table)
| Time | On screen | Voice |
|---|---|---|
| 0.0-4.25 | "3 Spurs players. 11 PL assists. Combined." Ball lands 11 yds short by 1.4s | Hook line |
| 4.25-5.9 | Rewind, ball runs back to the tee | "Let's play the full hole." |
| 5.9-12.6 | Shot 1 card alone: Par 3 · 107 yds · PL Goals by Arsenal players · bunker 83-93 | Set-up line |
| 12.6-15.2 | Ødegaard 38, Özil 33, Cazorla 25 pop in on each spoken name, total 38, 71, 96 | "Odegaard... Ozil... Cazorla." |
| 15.2-19.5 | Ball flies 96, result card "96 yds · Clears the bunker · 11 left for birdie" | "Ninety-six, clears the bunker..." |
| 19.5-23.6 | Open shot: PL Assists by Spurs players, 3 empty slots, "Your answer?", exactly 11 = birdie, within 5 = par | "Eleven yards for birdie. Let me know..." |
| 23.6-29.0 | Question shrinks up, red H2H card with app icon: "Challenge your mates · H2H mode · topbinsfooty.com" | `6_h2h_000.wav` as recorded |

## Evidence
- Stats re-checked on the local site: Ødegaard 38, Özil 33, Cazorla 25 PL goals; all 4 Spurs answers make 11.
- Voice: the 7 approved wavs from `voice-b-script-v2/`, unchanged, gaps tightened to 0.35-0.5s. Whisper large-v3-turbo transcribes the final MP4's audio as the approved script, names included (`stt/final.json`).
- Music ducked about 11 dB under the voice (VO -15.7 dB RMS, music under VO -26.9 dB).
- Frames checked at 11 points (`check/`): text inside y 250-1536, nothing in the right 140px below y 960, H2H card on one line per row.
- Not checked: listening by ear.

## Acceptance check
Ben watches the MP4, sets this to `approved`, and posts it with the captions. Pins `pinned.txt` later in the day.

## Updates
### 2026-12-03 (Ben)
Shelved, not posted. Old Daily Hole format, replaced by One Shot.
