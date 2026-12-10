# Script: Daily Hole #5, first One Shot (Rare dare), Chelsea assists 155 at Augusta 12
status: rejected
severity: P3
type: video
area: golf-solo
source: social-video task 007 · 2026-12-03
change: First One Shot video (15-18s), ending 1 "Rare dare". Script and answers for Ben to approve before the build.

## The question
- **Hole:** Augusta 12, par 3, blue tee, **155 yds**. Rae's Creek (water) 107-136 yds, bunker 140-146 yds (`components/FootballGolf.tsx:655`, hazards in `AUGUSTA_HAZARDS`). Not used before (`log/history.md`).
- **Category:** "PL Assists for Chelsea", a real game category: 155 yds is an iron shot, assists are in `BASE_LONG`, and Chelsea's top 3 (90 + 55 + 54 = 199) clears the iron threshold of 150 (`lib/golf-logic.ts:19`).
- **Answer count (live local data, `log/output/social-video-2026-12-03/work/pdata.live.json`, pulled 2026-12-03):** exactly **12** sets of up to 3 Chelsea players make exactly 155. Nobody alone or in a pair gets there (best pair 145), so every answer is 3 players. **All 12 include Frank Lampard (90).** Full list: `log/output/social-video-2026-12-03/work/answers-chelsea-assists-155.txt`. Script: `work/count.py`.
- **Club rotation:** Chelsea is new (previous: Liverpool, Spurs, Man Utd).
- **Ending:** 1, Rare dare. The voice doesn't play; it gives the count and the Lampard twist, and hands it over.

## Beat table (about 16.5s)

| Time | On screen | Voice (voice B) |
|---|---|---|
| 0.0-3.5 HOOK | Ball already rolling onto the Augusta 12 tee, camera pushing toward the green. Big words animate in by 1s: "3 CHELSEA PLAYERS · 155 PL ASSISTS · EXACTLY". Small chip: "Daily Hole #5 · Augusta 12" | "Three Chelsea players, exactly a hundred and fifty-five Premier League assists between them... go." |
| 3.5-4.3 GOLF LINE | One small line: "155 yds · exact = hole in one · within 5 = gimme". Rae's Creek highlighted | "Over the water, mind." |
| 4.3-9.3 THINK | Three empty pick slots, countdown ring 5 to 0, soft tick. Question stays up | (quiet) |
| 9.3-13.3 REVEAL | "ONLY 12 ANSWERS WORK" stamps in, then a chip under it: "Every one needs Lampard" | "Only twelve work... and every single one's got Lampard in it. So who are your other two?" |
| 13.3-16.5 SITE LINE | Question stays up, smaller. Card: "Play today's hole · H2H · topbinsfooty.com" + app icon (inside x <= 940, y 250-1536) | "Today's hole's live on top bins footy dot com, or take your mates on in head to head." |

Loop: the end frame still shows the question, so the replay lands straight on "Three Chelsea players...".

## Hooks (5 written, 1 picked)
| # | Archetype | Line | Verdict |
|---|---|---|---|
| 1 | Direct challenge | "Can you name three Chelsea players with exactly a hundred and fifty-five Premier League assists?" | Clear, but #3 v2 and #4 both used it |
| 2 | **Number dare** | "Three Chelsea players, exactly a hundred and fifty-five Premier League assists between them... go." | **Picked.** Number lands in the first second, rotates the archetype, saves the count for the reveal |
| 3 | Rare gap up front | "Only twelve sets of Chelsea players hit exactly a hundred and fifty-five assists. Find one." | Spends the reveal in the hook, nothing left for the ending |
| 4 | Golf stake | "Hole in one at Augusta's twelfth... three Chelsea players, a hundred and fifty-five assists." | Leads with a place, the old weakness |
| 5 | Ego dare | "Proper Chelsea fans get this in five seconds..." | Can't back the claim |

## Pinned comment (`pinned.txt`)
"12 work, and every one has Lampard (90). Lampard + Drogba 55 + Essien 10. Lampard + Hazard 54 + Vialli 11. Lampard + Zola 42 + Cole Palmer 23."

## Captions (draft, finalised at build)
- **TikTok:** "3 Chelsea players, exactly 155 PL assists. Only 12 combos work. Today's hole is in the bio. #chelsea #cfc #premierleague #footballquiz"
- **Reels:** "Three Chelsea players. Exactly 155 Premier League assists between them. Only 12 combinations work, and they all have one thing in common. Today's hole is in the bio. #chelsea #footballquiz"

## Build notes (next run, once approved)
- Copy the base comp from `log/output/social-video-2026-12-01/work/` into `log/output/social-video-<build date>/work/`. New pieces: One Shot layout (no played shots), countdown ring with tick, "ONLY 12" stamp + Lampard chip. Augusta 12 geometry from `AUGUSTA_POSITIONS`.
- Generate the 5 voice lines with the voice B clone, one wav per beat, voice from frame 0, music ducked about 10 dB. STT-check the lines (no tricky names except Lampard).
- **Re-count on the build day.** Cole Palmer (23), Nicolas Jackson (10) and Malo Gusto (10) are current players, so a new assist can change the 12. If the count changes, update the voice line, the stamp and the pinned comment, and say so in the video proposal. If Lampard stops being in every answer, drop the chip and the "every single one" line.
- Frame checks at 1080x1920: safe area y 250-1536, nothing in the right 140px below y 960.

## Acceptance check
Ben sets `status: approved` (or edits lines). Next run builds the MP4, cover, captions, pinned.txt and notes.md, and sends it back as a normal video proposal.

## Updates
### 2026-12-03 (Ben)
Rejected in chat. No reason given yet; Ben asked whether One Shot is backed by research before going further.
