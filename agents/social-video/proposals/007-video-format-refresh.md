# Video format refresh: "One Shot" daily, full hole on Sundays
status: approved
severity: P1
type: video
area: golf-daily
source: social-video task 006 · 2026-12-02
change: Replace the 30s full-hole Daily Hole with a 15-18s single-shot challenge built around a rare, backed answer count, a 5s ticking timer and a "mate has a go first" beat. Keep the full hole as a weekly special. Make the site line a reason to visit, and track visits with a tagged bio link.

## Why
Research: `log/quiz-video-research.md` (18 examples, patterns, our gaps). In short:
- The biggest football quiz videos are **one idea understood in under 2 seconds** (who is this, which club, name this player). Ours hooks on a clear question, then spends about 15s teaching football golf (yards, clubs, hazards, two played shots) before coming back to it.
- **Struggle beats a clean quiz:** Agüero naming players 15M views, "Guess The Player FAILURE" 2.9M. Our voice never misses.
- **Our questions are too easy to be proud of:** about 8,200 valid answers for #5's Man Utd 12. Nobody brags or argues about that. Some targets have very few answers (Spurs exactly 200 PL goals: 16, and none use Kane), which gives a dare we can back with a real number.
- **"Play it at the link" posts flop** (daily football games' promo posts get a few hundred likes and about 3 comments). A 4.5s H2H slogan is that pattern.
- Nobody else does a "players that add up to a number" video. Novel, so it must be simple.

No retention or view data exists yet (`log/results.md` is empty), so this is a test, not a proven fix. See "How to measure".

## Rules to change in agent.md (ready to paste)

Replace the **Structure** bullet in "Content rules" with:
```
- **Format, Monday to Saturday: One Shot (15-18s).** One question, one shot at the pin, no played shots before it. 0-1.5s: the challenge (spoken and big on screen, ball already rolling to the tee). 1.5-2.5s: one small line of golf, "Exact = hole in one · within 5 = gimme". Then a 5s thinking hold with a visible countdown ring and a ticking sound, three empty pick slots. Then one of the three endings below. Then the site line. Loops back to the hook.
- **One Shot endings (rotate, log which):**
  1. *Rare dare:* the voice doesn't play. It says how many answers exist ("only sixteen work") and hands it over.
  2. *Beat my score:* the mate plays it first with 3 real picks, names popping in with their stats and running total, ball flies, lands within 5 (gimme) or short. "Two past, I'll take the gimme... can you hole it?"
  3. *Mate's miss:* the mate's 3 real picks overshoot or find the hazard on the way, honest reaction, then "go on, do better".
- **Format, Sunday: Sunday Round (25-30s).** The current full-hole format (played shots, then the open last shot), for people who already know the game. Par 3s preferred: one played shot then the open one.
```
Add to "Content rules":
```
- **Pick hard, backed targets.** Choose a category and exact number with between 5 and 60 valid answers (up to 3 players) on live data, and say the count in the voice or on screen ("only 16 answers work"). Count it with the run's data script and log it in notes.md. Never say a count you didn't compute. A twist naming a big player who doesn't fit ("Kane's no good to you") is good when true.
- **Tribal first:** one club per question where possible (rotate clubs; log them). Nationality categories on Sunday Rounds.
```
Replace the **H2H call to action** bullet in "Voiceover script" with:
```
- **Site line, every video (about 3s):** the last voice line gives a reason to visit, in one breath, varied a little each time: "Today's hole's live on top bins footy dot com, or take on your mates in head to head." On screen: the open question stays up, with a small card "Play today's hole · H2H · topbinsfooty.com" and the app icon. Captions say "link in bio". Never "click the link", never longer than one line.
```
Change the **Format** bullet: `9:16, 1080x1920, 15-18s (Sunday Round 25-30s), burned-in text, generated or no music.`
Change the **Pacing** bullet: `the thinking hold is 5s with a visible countdown ring and a soft tick (One Shot), or 2.5-3s per played shot (Sunday Round). Always 3 names per played shot, each with its stat, then the result.`
Add to **Comment-driving format**:
```
- **Pinned comment** gives the answer count and 3 answers, and asks nothing ("16 work. Son, Bale, Barmby is one. Sheringham, Keane, Crouch another.").
- **Tomorrow's video can open on yesterday's comments** only with real numbers Ben has logged.
```
Everything else in agent.md stands (voice B, write for the ear, "up to 3", never "one name", script approval before build, brand and safe area).

## Example scripts (stats from live local data, `log/output/social-video-2026-12-02/work/pdata.live.json`; re-check at build)

### A. One Shot, rare dare: Spurs PL goals, exactly 200 (about 16s)
16 valid answers, none include Harry Kane (213).

| Time | On screen | Voice |
|---|---|---|
| 0.0-2.0 | Ball rolls onto the tee. Big words animate in: "3 SPURS PLAYERS · 200 PL GOALS · EXACTLY". Small chip "Daily Hole #6" | "Three Spurs players, exactly two hundred Premier League goals... and Harry Kane's no good to you." |
| 2.0-3.0 | Line: "200 yds · exact = hole in one · within 5 = gimme" | (quiet) |
| 3.0-8.0 | Three empty pick slots, countdown ring 5 to 0, tick sound | (quiet) |
| 8.0-12.5 | "Only 16 answers work" stamps in | "Only sixteen answers work. I've found two... who've you got?" |
| 12.5-16.0 | Question stays up small; card "Play today's hole · H2H · topbinsfooty.com" + icon | "Today's hole's live on top bins footy dot com, or take on your mates in head to head." |

Pinned: "16 work, Kane's in none of them. Son 127 + Bale 53 + Barmby 20. Sheringham 97 + Keane 91 + Crouch 12. Keane 91 + Defoe 91 + Poyet 18." Loop: "...who've you got?" into "Three Spurs players...".

### B. One Shot, beat my score: Man City PL assists, exactly 77 (about 18s)
429 valid answers (too many for a "rare" line, so the mate's gimme is the hook instead).

| Time | On screen | Voice |
|---|---|---|
| 0.0-2.0 | "3 MAN CITY PLAYERS · 77 PL ASSISTS · EXACTLY", ball on the tee | "Three City players, exactly seventy-seven Premier League assists. I've had a go, you can't do worse." |
| 2.0-7.0 | Empty slots, countdown ring, tick | (quiet) |
| 7.0-11.0 | Sterling **43**, Mahrez **34**, Shaun Goater **2** pop in, total 43, 77... 79. Ball flies, lands 2 past. Card "79 · 2 past · gimme" | "Sterling, Mahrez... and the Goat. Two past. I'll take the gimme." |
| 11.0-14.5 | Empty slots again, "Hole it?" | "Exactly seventy-seven though... can you hole it?" |
| 14.5-18.0 | Site card | "Today's hole's live on top bins footy dot com, or take on your mates in head to head." |

Drama: the third pick (Goater, a cult name) tips it over by two. Pinned: "Bernardo 50 + Sané 27. Agüero 48 + Jesus 29. Sterling 43 + Mahrez 34, I needed to stop at two."

### C. Sunday Round, par 3 (about 26s)
Played shot: Liverpool PL assists, Robertson **56** + Coutinho **36** + Suárez **23** = 115, leaves 40. Open shot: Spanish PL goals, exactly 40 (957 answers; Sundays don't need a rare line). Hole picked at random at build; the played shot is chosen to fit its yardage and hazards.

| Time | On screen | Voice |
|---|---|---|
| 0.0-2.0 | Ball 40 yds out. "3 SPANISH PLAYERS · 40 PL GOALS · EXACTLY". Chip "Sunday Round · Augusta 12" | "Three Spanish players, exactly forty Premier League goals... and Torres is way too many." |
| 2.0-3.2 | Rewind to the tee | "Right, from the tee." |
| 3.2-6.2 | "155 yds · Liverpool PL assists · up to 3", water shown | "A hundred and fifty-five over the water, and it's Liverpool assists." |
| 6.2-8.5 | Robertson 56, Coutinho 36, Suárez 23, total 115 | "Robertson... Coutinho... Suárez." |
| 8.5-11.0 | Ball carries the water, lands. "115 · 40 left" | "Over the water... just. Forty left." |
| 11.0-16.0 | Open shot card, empty slots, countdown ring | "So, Spanish goals for a birdie, and I'm stuck on my third..." |
| 16.0-22.0 | Slots stay empty, "Your answer?" | "Go on, who've you got?" |
| 22.0-26.0 | Site card | site line |

(Water carry is the one bit of drama. Hole yardage and water range must be checked against the real Augusta 12 data at build.)

## Helping views become visits
1. **Bio link with a tag** (Ben, once per platform): TikTok and Instagram bio link `https://topbinsfooty.com/football-golf?utm_source=tiktok&utm_medium=bio` (and `utm_source=instagram`). The site already has `@vercel/analytics`; check whether Vercel Web Analytics shows the UTM source on your plan. If it doesn't, the referrer panel still shows tiktok.com / instagram.com.
2. **Captions** end with "Today's hole is in the bio." (TikTok captions can't link.)
3. **Later, not in this proposal:** a matching "today's video hole" on the site (a link that opens the exact question from the video) would make the line literally true and turn viewers into players. That is Builder work and outside the current focus, so I'm only noting it for Ben.

## How to measure (Ben, in `log/results.md`, about 48h after posting)
Add these columns: **Format** (One Shot A/B/C or Sunday), **Views**, **Avg watch time**, **% watched full** (TikTok "watched full video", Reels "skip rate" inverse), **Comments**, **Shares**, **Profile visits**, **Bio link taps** (TikTok business analytics / Instagram "external link taps"), and site visits from the tag that day (Vercel Analytics).
Test: 6 One Shots (2 of each ending) and 1 Sunday Round over the next week, then compare against #1-#4. Keep the ending with the best comments per 1,000 views; drop the format if One Shots don't beat the old average watch-through.

## Effect on open work
- Proposal 006 (Daily Hole #5, old format) is still waiting. If you approve this one, I'd rework #5 as a One Shot rather than build 006 (its Man Utd 12 question has about 8,200 answers, too easy for the new rules). If you'd rather post 006 first as a last old-format comparison, approve both and I'll build 006 next run.
- No code change needed. The comp needs a countdown ring and a one-shot layout, which I build in my own output folder.

## Acceptance check
Ben sets status to approved (or edits the rules). The setup session pastes the rule changes into agent.md; my next run writes the first One Shot script for approval, as now.
- 2026-12-03: Ben approved in chat. The setup session folded the rules into agent.md.
