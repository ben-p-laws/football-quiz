# Script: Daily Hole #4, Pebble Beach 7, new fan-voice format (needs Ben's OK before building)
status: approved
severity: P3
type: video
area: golf-solo
source: main session · 2026-12-01 (Ben asked for a better plan and script, approved before building)
change: New script style (a fan talking, not reading the screen) and voice B (South London lad), for Ben to approve before the agent builds

## Problem
Ben, 2026-12-01: the scripts don't flow and don't sound like a football fan, and the voice (Kokoro am_adam) sounds like generic AI.

## What changes
1. **The screen carries the facts and the voice carries the feeling.** The voice reacts, teases and talks to you like a mate doing the quiz on the sofa. It never reads the card out word for word.
2. **Write for the ear:** full sentences, numbers as words, contractions, joining words ("so", "and", "then"), no dashes, "..." for a beat.
3. **Every shot uses all 3 picks and shows the result** (Ben, rev 2): each name pops in with its stat, a running total builds up, then the ball flies and the landing is shown (yards left, bunker cleared, etc.).
4. **The tension comes from the ball flight**, not from a wrong pick (Ben cut the "Not Bergkamp" line): "Ninety-six, clears the bunker, and a chance for birdie."
5. **The hook is still the open last shot**, and the video loops back to it.

## Plan: Daily Hole #4 (30s)
Pebble Beach 7, blue tee, 107 yds, par 3. Bunker at 83-93 yds. Real stats from the game data.

| Time | On screen | Voice (Ben's wording, 2026-12-01) |
|---|---|---|
| 0.0-4.4 HOOK | Ball rolls to 11 yds on the green. Big text animates in: "3 SPURS PLAYERS · 11 ASSISTS · COMBINED". Small chip: "Daily Hole #4 · Pebble Beach 7" | "Can you name three Spurs players with a combined eleven Premier League assists?" |
| 4.4-6.2 REWIND | Quick rewind whoosh back to the tee | "Let's play the full hole." |
| 6.2-13.8 SHOT 1 QUESTION (the card holds alone while the voice sets it up) | "Par 3 · 107 yds · Arsenal PL goals · 3 players", bunker highlighted at 83-93 | "The par three seventh at Pebble Beach. One hundred and seven yards, and we need goals by Arsenal players." |
| 13.8-17.6 THE 3 PICKS | Ødegaard **38**, Özil **33**, Cazorla **25** pop in one by one, in time with the voice, with the running total going 38, 71, 96 | "Odegaard... Ozil... Cazorla." (spelled that way so the voice says them right) |
| 17.6-21.4 RESULT | The ball flies 96 and lands just past the bunker. Result card: "96 yds · clears the bunker · 11 left for birdie" | "Ninety-six, clears the bunker, and a chance for birdie." |
| 21.4-25.4 OPEN SHOT | Back to the hook card: "Spurs PL assists · 3 players · exactly 11 = birdie · within 5 = par". Three empty pick slots and "Your answer?" | "Eleven yards for birdie. Let me know in the comments your three picks." |
| 25.4-30.0 H2H END CARD | The open question stays visible (smaller) with a card: "Challenge your mates · H2H mode · topbinsfooty.com", app icon. No countdown (no room) | "Or challenge your mates in head to head mode at top bins footy dot com." |

The loop: the last line ("...your three picks") runs straight back into the hook ("Can you name three Spurs players...").

**Answers for pinned.txt** (65 three-player combos from the game data; the agent re-checks these against live data):
- Vertonghen 4 + Alderweireld 4 + Winks 3 = 11
- Dembélé 7 + Sandro 2 + Scott Parker 2 = 11
- Dawson 5 + Van de Ven 3 + Kaboul 3 = 11
- Lo Celso 5 + Vertonghen 4 + Romero 2 = 11

## Voice
Voice B: a South London lad made with Qwen3-TTS VoiceDesign. The reference clip is `log/output/voice-options-2026-12-01/qwen_design_london_000.wav`, cloned for every video so the voice stays the same. Ben approved each line on 2026-12-01. The voiced lines (29.5s together with the gaps, including `6_h2h_000.wav`) are in `voice-b-script-v2/` in that folder: one wav per line plus `full-preview.wav`. Use these files as the voiceover. To fit 30s, tighten the gaps between lines (keep about 0.3s or more so it still breathes) rather than cutting words.

## Acceptance check
Ben approves the script. Then the agent builds Daily Hole #4 from this table and sends the MP4 back as a normal video proposal.
