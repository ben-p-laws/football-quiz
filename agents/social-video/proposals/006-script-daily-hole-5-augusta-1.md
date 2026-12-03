# Script: Daily Hole #5, Augusta 1 (needs Ben's OK before building)
status: rejected
severity: P3
type: video
area: golf-solo
source: social-video overnight run · 2026-12-02
change: Beat table and answers for Daily Hole #5. First par 4 in the new format: two played shots, then the open birdie putt.

## Plan: Daily Hole #5 (about 29.5s)
Augusta 1 (Tea Olive), blue tee, 455 yds, par 4. Bunker at 215-258 yds. Course and hole picked at random, not used before. All stats checked on live local data (`/api/football-golf?data=1`) on 2026-12-02.

Shot plan under the game's rules: driver 299 (max 300, clears the bunker) leaves 156; iron 144 leaves 12; the open putt is 12 yds, so exactly 12 = birdie (3), within 5 = par (gimme adds a stroke).

| Time | On screen | Voice |
|---|---|---|
| 0.0-4.3 HOOK | Ball rolls up to 12 yds short of the pin. Big text animates in word by word: "3 MAN UTD PLAYERS · 12 PL GOALS · EXACTLY". Small chip: "Daily Hole #5 · Augusta 1" | "Three Man United players, exactly twelve Premier League goals between them... and Rooney's no use to you here." |
| 4.3-5.9 REWIND | Quick rewind whoosh back to the tee | "Right, let's play it from the tee." |
| 5.9-8.9 SHOT 1 QUESTION (card holds alone) | "Par 4 · 455 yds · Driver · French PL goals · up to 3", bunker shown at 215-258 | "Augusta's first, a long par four, and it's French goals off the tee." |
| 8.9-10.9 PICKS | Henry **175**, Cantona **70**, Lacazette **54** pop in one by one, running total 175, 245, 299 | "On-ree... Cantona... Lacazette." (spelled so the voice says Henry the French way) |
| 10.9-13.4 RESULT (the drama) | Ball flies 299, the 300 max line flashes, lands past the bunker. Card: "299 yds · 1 under the driver max · 156 left" | "Two hundred and ninety-nine... one yard to spare. Lovely." |
| 13.4-16.2 SHOT 2 QUESTION | "156 yds · Iron · Chelsea PL assists · up to 3" | "A hundred and fifty-six in, and now it's Chelsea assists." |
| 16.2-18.0 PICKS | Lampard **90**, Zola **42**, Terry **12**, running total 90, 132, 144 | "Lampard... Zola... and John Terry." |
| 18.0-19.8 RESULT | Ball lands on the green. Card: "144 yds · on the green · 12 left for birdie" | "Twelve yards for birdie." |
| 19.8-24.8 OPEN SHOT | Back to the hook card: "Man Utd PL goals · up to 3 · exactly 12 = birdie · within 5 = par". Three empty pick slots and "Your answer?" | "So it's United goals for the birdie, and I've got mine already... go on, who've you got?" |
| 24.8-29.3 H2H END CARD | Open question stays visible (smaller) above the card "Challenge your mates · H2H mode · topbinsfooty.com" with the app icon | Reuse `voice-options-2026-12-01/voice-b-script-v2/6_h2h_000.wav`: "Or challenge your mates in head to head mode at top bins footy dot com." |

The loop: "...who've you got?" runs back into "Three Man United players, exactly twelve...".

Football register used: "Lovely", "go on". Drama: the 299 drive, one yard inside the driver max. The second shot is kept plain so there is only one bit of drama.

## Hooks considered (picked #3)
1. Direct challenge: "Can you name three Man United players with exactly twelve Premier League goals between them?" (same form as #4, so not rotated)
2. Number dare: "Three Man United players, twelve Premier League goals, exactly. Go on then."
3. **Number dare with a twist (curiosity):** "Three Man United players, exactly twelve Premier League goals between them... and Rooney's no use to you here." Picked: leads with the challenge and the number, the voice adds a tease the screen doesn't, and the twist is true (Rooney has 183).
4. Ego: "Proper United fans get this in ten seconds..." Dropped: claim we can't back up.
5. Contrarian: "Forget the strikers. You need three United players with twelve goals between them." Close second; less specific in the first words.

## Answers for pinned.txt (Man Utd PL goals, live data)
Up to 3 players, so two-player answers count too.
- Gary Neville 5 + Phil Neville 5 + Owen Hargreaves 2 = 12
- Michael Owen 5 + Radamel Falcao 4 + Ángel Di María 3 = 12
- Harry Maguire 8 + Lisandro Martínez 3 + Jaap Stam 1 = 12
- Rio Ferdinand 7 + Mason Mount 5 = 12 (two is fine)
- Fellaini, Cavani, Herrera, Smalling and Šeško have 12 each, so any of them plus nothing else is also exactly 12 (one player also counts under "up to 3").
About 8,200 three-player combos make exactly 12.

Played shots (live data): Henry 175, Cantona 70, Lacazette 54 (French PL goals, 299); Lampard 90, Zola 42, Terry 12 (Chelsea PL assists, 144).

## Voice
Voice B, cloned from `log/output/voice-options-2026-12-01/qwen_design_london_000.wav` with its `sample.txt` words. New lines: hook, rewind, shot 1 set-up, shot 1 picks, shot 1 result, shot 2 set-up, shot 2 picks, shot 2 result, open shot. H2H line reused. Every line goes through the Whisper STT check (watch "On-ree" for Henry and "Lacazette").

## Build notes
Base comp: `log/output/social-video-2026-12-01/work/` (`patch4.py`). New for this one: a second played shot, Augusta 1 geometry (AUGUSTA_POSITIONS 1 has two waypoints, so cubic path; AUGUSTA_HAZARDS bunker 215-258), and a short "max 300" line flash on the drive. Question holds are 3.0s and 2.8s, the minimum Ben asked for; if the voice runs long, trim gaps, not the holds.

## Acceptance check
Ben sets status to approved (or edits lines). The next run builds the video and sends it back as a normal video proposal.
- 2026-12-03: Ben rejected: replaced by the One Shot format (007). Rework #5 as a One Shot.
