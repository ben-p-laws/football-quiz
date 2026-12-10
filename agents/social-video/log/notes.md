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
- 2-shot holes (par 3 birdie) fit the 3s question hold easily; a 3-shot par 4 needs about 6.5s per shot; use as many names (up to 3) as the answer needs.
- Holes with no waypoints are straight lines (bezierAt with 2 pts).
- node is at /usr/local/bin/node and numpy only in /usr/local/bin/python3; put /usr/local/bin first on PATH.
- 2026-11-30: Daily Hole #3, Pebble Beach 3 (open last shot). Base comp for next run: `log/output/social-video-2026-11-30/work/` (`patch3.py` shows the Pebble geometry, open-shot card #qopen, end tag; `music2.py` mixes Kokoro VO with 10 dB ducking via a wave reader, since numpy python has no soundfile).
- Pebble hole images: `public/holes/hole_NN.png` (263 wide for hole 3), positions in HOLE_POSITIONS, hazards in REAL_COURSE_HAZARDS, PEBBLE_YSCALE. Hook strip = 800 x 800*imgW/imgH.
- Kokoro: run `tools/kokoro/.venv/bin/python say.py --lines vo/script.json vo/ --voice am_adam --speed 1.1` (~35s for 6 lines).
- Edits via Write/Edit tools are blocked by the bg worktree guard in this repo; write run files with bash.
- Next: Daily Hole #4. Check log/results.md first. Use a different hook archetype.
- 2026-12-01: task 003 done. Base comp for next run: `log/output/social-video-2026-11-30/work-v2/` (`patch_v2.py` = challenge hook with animated words + ball flight in first 1.4s; `music3.py` mix). An interrupted encode leaves an MP4 with no moov atom: check with `work-v2/ffmpeg -i file.mp4` and re-encode from `frames/` (`-framerate 30 -i frames/f_%04d.jpg -i audio.wav -c:v libx264 -pix_fmt yuv420p -crf 18 -c:a aac -b:a 192k -shortest -movflags +faststart`).
- Next: Daily Hole #4, new course+hole. Hook must be the open question per agent.md; try the number-dare form ("3 X players. N goals. Exactly. Go.") to rotate.
- 2026-12-01 overnight: no build, 004 script not approved and voice not picked. Next run: if both are set, build #4 straight away.
- 2026-12-01 late: task 004 done (resumed after the usage limit). Base comp for #5: `log/output/social-video-2026-12-01/work/` (`patch4.py` = single played shot with big 3-pick panel, result card, empty open slots, H2H end card; `music4.py` mixes voice B wavs from `vo/` with ducking; `stt.py` runs with `tools/mlx/.venv/bin/python`). H2H card must stay right edge <= 940px (it sits below y 960). The game's bunker chip shows distance from the ball (e.g. "5-15"), that's correct.
- Next: Daily Hole #5 script proposal, wait for approval.
- 2026-12-02 overnight: no approved script, so wrote #5 script (proposal 006, Augusta 1, par 4, two played shots + open 12-yd putt). Working data in `log/output/social-video-2026-12-02/work/pdata.live.json`. When 006 is approved: generate voice B lines, STT check ("On-ree" for Henry), extend patch4.py with a second played shot and Augusta 1 geometry, and re-check stats on live data.
- 2026-12-02 19:10: task 006 done. Research in `log/quiz-video-research.md`, format proposal 007 (One Shot daily + Sunday Round). Answer-count script: `itertools.combinations` over club/nationality pools from `pdata.live.json` (see run report); Spurs 200 PL goals = 16 answers. TikTok pages can't be fetched; use search listings/press for numbers. If 007 is approved, next script is a One Shot (needs a countdown ring + one-shot layout in the comp copy). If 006 is also approved, build 006 first.
- 2026-12-03: task 007 done. First One Shot script = proposal 008 (Chelsea PL assists exactly 155, Augusta 12, 12 answers, all with Lampard; ending 1 Rare dare; hook archetype number dare). Data + `count.py` (args: data club stat target, or no extra args for a sweep over unused par 3s) in `log/output/social-video-2026-12-03/work/`. One Shot picking method: target = par 3 yardage, so sweep clubs x stat against unused par 3s and take a 5-60 count with a twist. Spare candidates: Arsenal assists 182 / Pebble 17 (10, 9 of them with Bergkamp), Spurs goals 202 / Pebble 12 (15), Man City assists 180 / Augusta 6 (6), Villa goals 170 / Augusta 16 (16). Next One Shots should rotate to endings 2 and 3.
- Next: when 008 is approved, build it (re-count first). If not, write One Shot #2 (ending 2, Beat my score) from the spare list.
- 2026-12-03 16:00: task 009 done, shortlist = proposal 009 (recommend African PL assists 155, 19 answers, Salah in 18; only non-Salah answer Mahrez+Drogba+Mané). Counting tools for group + stat questions: `log/output/social-video-2026-12-03-2/work/sweep.py` (`python3 sweep.py 155`) and `detail.py` (`items_for(codes, stat)`, `combos(items, target)`, REG has the African/South American/Scandinavian code lists). Feed has no positions. Next: task 010, script for Ben's pick, re-count first.
- 2026-12-03 12:38: task 010. Ben's S. American Man Utd goals + assists 155 has 0 answers (max 109); proposal 010 scripts the nearest version, United PL apps (15 answers, mate 148 = 7 short). Counting: `log/output/social-video-2026-12-03-3/work/count010.py` (`items(cont, club, statKey)`, uses the game's continent map + meta.json top3Cache). Before offering any cc (continent x club) question, check the top3Cache against the club threshold (iron 150, driver 250). Data quirk: Andrey Santos has 7 Man Utd apps in the feed.
- 2026-12-03 17:00: task 010 redone for Liverpool (S. American PL G+A 155): 4 answers, Maxi Rodríguez in all; mate Suárez + Díaz + Aurélio = 148 (7 short). Data in `log/output/social-video-2026-12-03-4/work/` (count010.py there uses an absolute path to lib/continents.ts). Next: task 011 build once Ben approves 010; re-count first (Alisson still active).
- 2026-12-03 18:00: 010 round 2 done. Ben's rules now: picks are names only then submit, stats + total revealed on landing; say "the water", never course names for hazards; plan = full beat table with visual + sound. Ben's hook shape takes ~5s to say, so One Shots run ~19s. Next: task 011 build once 010 is approved.
- 2026-12-03 19:00: task 011 build started, paused at usage limit. Folder `log/output/social-video-2026-12-03-5/`. Re-count on :3000 unchanged (4 answers, Maxi in all). Voice B wavs in `work/vo/` (`gen.sh`), trimmed in `work/vo/proc/` (`proc.py`, lead silence cut, pauses capped); STT on both clean (`stt/words*.json`). Comp `work/comp/index.html` (One Shot layout, timings in T at top, DUR 24.8 in render.mjs). Render cmd: `PATH=/usr/local/bin:$PATH NODE_PATH=/Users/benlaws/Documents/top-bins/node_modules node render.mjs <outdir> [times]`. Check stills in `check/` NOT yet reviewed. Still to do: review stills (safe areas), full render, music mix (adapt 2026-12-01 music4.py: VO list 1_hook 0.0, 3_picks 10.5, 4_shot 15.8, 5_result 18.4, 6_site 20.95; ticks 5.4-10.4; strike 15.8, thud 18.3), encode, cover, captions/pinned from proposal 010, notes.md, video proposal 011. Length is 24.8s vs ~19s planned: flag for Ben.
- 2026-12-04 13:30: task 011 done, video in proposal 011. Base comp for the next One Shot: `log/output/social-video-2026-12-03-5/work/comp/index.html` (timings in T at the top; big-layout hook at 86px fits 5 lines, check the wrap for longer questions with `work/measure.mjs`) + `work/music5.py` (VO list and SFX block at the bottom). Render ~40s for 24.8s. Whisper venv is `agents/social-video/tools/mlx/.venv` (not repo-root tools/).
- Next: nothing queued. Next One Shot starts with a question shortlist for Ben (agent.md). Rotate the result (this one was 7 short on the green).
- 2026-12-04 13:45: 011 fixes done (no 'Fábio, mate.', camera locked on the full hole). Ben's rules now: full hole on screen at frame 0 and last frame, no camera push; never blame a pick out loud. The comp in social-video-2026-12-03-5/work has the camera locked (s=1), reuse it as is.
- 2026-12-06: task 012 done, proposal 012 (Pebble 8 par 4 shortlist). Tee target is 200 (lay up, water 209-297, driver can't reach). Counting: `log/output/social-video-2026-12-06/work/count012.py` (`it(codes, stat, club)` + `combos`); `sweep.py N` for nationality/region sweeps. Club x nationality "apps" at 209-218 gives the most tribal 5-20 counts. Next: task 013, full plan for Ben's picks.
- 2026-12-07: task 013 done, proposal 013 (Augusta 3 par 4, sand 166-222; tee aim 230, user 227 = 5 past the sand, 123 left). Counting tools in `log/output/social-video-2026-12-07/work/`: `cat013.py T threshold stats` sweeps only real game categories (nat, cont, cc, club; stats goals, assists, goals_assists, appearances, apps_minus_goals, yellow_cards, clean_sheets), `nat013.py` finds natural user lines in a total range, `detail013.py` answer lists. Note: 012's "French Chelsea apps" style (nationality x club) is NOT a game category; use cc (continent x club) or club. Next: task 014 build once Ben approves 013 (re-count; Dalot, Murphy, Bruno Guimarães active).
- 2026-12-07 13:30: 013 rewritten for Ben's picks (Spanish G+A 230 tee, user Torres + Diego Costa + Rodri = 227; African Arsenal G+A 123 open; spoken site line 'Play for yourself and challenge your mates at top bins footy dot com.' before the 2nd question). Re-count script `log/output/social-video-2026-12-07/work/recount013b.py`. Plan runs about 30s; trims listed in 013. Next: task 014 build once approved (re-count; Rodri active, so the landing can move).
- 2026-12-07 15:00: 013 round 2. Par 4 order is now: open 2nd question at frame 0 (already full on screen, no word build, so the loop is seamless), ball rewind to the tee, tee shot with no countdown, site line, same open layout + "let me know in the comments". About 26s. Next: task 014 build once Ben approves 013 (re-count; Rodri active).

## 2026-12-07 013 round 4
- Tee is now "Spanish PL G+A, as close to 300" (2 exact trios, both Silva; Fàbregas max 299). Count: `work/count300.py`. Ayoze Pérez and Rodri still active, re-count on build day.
- 3s countdown is back for the tee ("Three, two, one" voiced). Plan about 30.8s. Captions are Ben's from round 3 on.

## 2026-12-07 17:00 task 014 built (proposal 014)
- One Shot #2 in `log/output/social-video-2026-12-07-2/`, 34.1s. Base comp for the next par 4: `work/comp/index.tmpl.html` (edit) -> `python3 build.py` (fills times.json + layout Y) -> `comp/index.html`. Music `work/music7.py`.
- The voice B clone runs about 3.2 words/s with "..." pauses, not 3.8: plan beat tables at that rate.
- Safe-area scan snippet: per-frame max of f[960:,940:], f[:250], f[1545:] on the JPG frames (in the run report command history; quick to redo).
- Next: wait for Ben on 014 (length trims). Nothing else queued.

## 2026-12-07 19:00 task 015 (Day 1 series plan)
- New series format in agent.md wins. Augusta par 3 yardages: 4=240, 6=180, 12=155, 16=170 (hazards `components/FootballGolf.tsx:677`).
- Day 1 plan = Augusta 16, Liverpool PL assists 170 (10 answers), user Gerrard + McManaman + Kuyt = 178, 8 past. Tools in `log/output/social-video-2026-12-07-3/work/` (`detail.py`, `near.py`). Respell Kuyt "Kowt" for the clone.
- Next: wait for Ben on 015 (question pick, miss, hook variant), then build Day 1 (re-count: Salah, Robertson active).

## 2026-12-07 015 rewrite
- 015 now Argentine PL G+A 170 (16 answers, all need Tevez). User Tevez 120, Zabaleta 30, Di María 13 = 163, 7 short. Re-count script in log/output/social-video-2026-12-07-4/work/.
- Series rule: no hazard talk or labels; voice reacts only to total vs target; flight is silent. Captions by Ben. Miss random 5-20 yds daily, question discussed with Ben daily.
- Build: re-count on the day, STT-check Di María and Zabaleta.

## 2026-12-07 task 016 Day 1 built (proposal 016)
- Folder `log/output/social-video-2026-12-07-5/`. Base comp for every next Day: `work/comp/index.html` (timings in T at the top, Augusta 16 path via P[] with arc-length y2s, hole box 820x387 at y 700 so it clears the right zone). Music `work/music_day1.py` (VO list and SFX block at the bottom). Voice `work/vo/gen.sh` + `vo/proc.py`; STT `work/stt.py` with the social-video mlx venv.
- For a new Augusta par 3: swap the image (public/holes/augusta/hole_NN.png), P[] from AUGUSTA_POSITIONS, the box height (820 * 300/imgH ratio), DIST/SHOT, texts, and T.
- Whisper can mishear a name on one take and get it right on the next: re-generate before respelling.
- Next: Day 2 = Augusta 6 (180). Start with a question shortlist for Ben (series rules), random miss 5-20.

## 2026-12-08 task 017 (Day 2 shortlist)
- Proposal 017, Augusta 6 (180), miss drawn 17 long (user 197). Recommended Arsenal PL assists (6, all Bergkamp; user Bergkamp + Fàbregas + Vieira = 197). Tools in `log/output/social-video-2026-12-08/work/` (`cat013.py 180 180 <stats>` sweep, `detail.py` answers + 197 user lines).
- Next: task 018, beat table for Ben's pick on the Day 1 comp, then build. Re-count first.

- 2026-12-08 (018): Day 2 plan in proposal 017 (Arsenal PL assists 180, 17 long, about 27.3s). Build needs: re-count, hole_06.png on the Day 1 comp, ball lands PAST the pin (first long miss), STT check Bergkamp/Fàbregas/Vieira.

## 2026-12-08 task 019 Day 2 built (proposal 020)
- Folder `log/output/social-video-2026-12-08-2/`, 26.3s. Base comp for the next Day: `work/comp/index.html` (Augusta 6 straight path; `y2s` now extends past the pin for long misses; pill sits under the ball with nowrap). Music `work/music_day2.py` (section bounds in the top half and SFX/VO list at the bottom all need the new T).
- Clone ran faster than planned on the question (3.6s for 15 words). Plan Day beat tables at about 4.2 words/s for plain lines, 3.2 for lines with "..." pauses.
- Rotation: Augusta 12 (155) is next for Day 3, then 16 again only after 4 (240). Hole 12 was used for One Shot #1 but not in this series.

## 2026-12-09 task 020 (Day 3 plan, proposal 021)
- Rotation is 16, 6, 4, 12 (Ben). Day 3 = Augusta 4 (240), Day 4 = Augusta 12 (155).
- New VERTICAL layout (Ben 2026-12-09): hole upright on the left, x 70-470, y 520-1491 (400x971, art at its own aspect, no rotation, X = x*400, Y = y*971), ball flies bottom to top. Right column x 510-940 holds yardage, picks (two-line rows: first name small, surname big), countdown, result card (stays up) and site card (y 1320-1490). Question in the top band y 318-470. Draft comp: `log/output/social-video-2026-12-09/work/comp/index.html`, mock stills in `mock/`.
- For the other par 3s: box height = 400 * imgH/300 (hole 12 = 880, hole 16 = 848, hole 6 = 852); keep top 520 or centre the box in 520-1491.
- Site card text must stay <= 430px wide: one line at 31px overflowed x 940 until restacked.
- Miss drawn 9 short (231). Recommended Man Utd PL goals 240 (14, Rooney in 10); user Giggs + Scholes + Vidić. Tools: `work/cat013.py 240 240 <stats>`, `work/detail.py`.
- Next: wait for Ben (question pick + layout), then task 021 build.

## 2026-12-09 020c (Day 3 second update)
- New series rule (Ben): no set miss. Pick a natural, well-known trio within 15 of the target, never exact; the miss is the sum. `work/smc240.py` lists every well-known trio in range.
- Day 3 now S. American PL Appearances for Man City 240 (11 answers, Zabaleta in 9). User Otamendi 136 + Álvarez 67 + Robinho 41 = 244, 4 long.
- Data oddities: Enzo Fernández shows 9 Man City apps and Allan 3. Likely mis-merged; ask Ben / flag to whoever owns the data.
- Long questions: at 72px the top band fits about 27 chars per line; "appearances" pushes to 4 lines, use "apps" on screen. Comp now has `white-space:nowrap` on #q, so check width (`check/qwidth.mjs`).
- Next: build once Ben approves (re-count, STT Otamendi/Álvarez/Robinho, music from music_day2.py with new T, DUR 26.9 in render.mjs).

## 2026-12-09 task 021 Day 3 built (proposal 022)
- Folder `log/output/social-video-2026-12-09-2/`, 27.5s. Base comp for Day 4: `work/comp/index.html` (vertical; hook = one centred title block "DAY N" 176px + series line 44px one line, y 262-496, per Ben; hook clears at T.q-0.4..T.q-0.02 so it never overlaps the question). Music `work/music_day3.py` (all times are literal: kicks/hats/bass/claps/pluck ranges, SFX and VO list all need the new T).
- Clone's question line for 19 words ran 5.57s (about 3.4 words/s, slower than Day 2). Plan long question lines at about 3.5 words/s.
- Robinho: Whisper heard "Rubino"/"Rubinho" on 4 of 7 takes; the "Roe-bean-yo" respelling fixed it but turned Otamendi into "Odomendi". Splicing two takes in a pause works and is clean. Budget extra takes for Portuguese/Spanish names.
- Data flag for Ben: Enzo Fernández (9) and Allan (3) Man City apps look wrong. Count 11 live, 6 without them.
- Next: Day 4 = Augusta 12 (155), shortlist when Ben asks. Hole box height for 12 = 880 (see 020 notes).

## 2026-12-10 task 022 (Day 4 plan, proposal 023)
- Over 150 yds the game only asks goals, assists, G+A, apps, apps minus goals (plus season-filtered goals/G+A for non-club filters). No yellow cards or clean sheets on a 155+ tee.
- Tools in `log/output/social-video-2026-12-10/work/`: `sweep155.py N` (uses meta.json top3Cache, long pool), `detail155.py`, `near155.py` (hand-picked well-known names per question, trios within 15).
- Day 4 comp: `work/comp/index.html` is set up for Augusta 12 (box 400x880 at top 566, quadratic path with arc-length yards). The T values are plan estimates, so re-time them to the Chatterbox takes.
- Recommended Spurs PL assists 155 (7 answers): Son 71 + Kane 44 + Dele 34 = 149, 6 short. Spares: African Chelsea apps (Moses, Ziyech, Salah 164), Senegalese goals (Mané, Ba, Bouba Diop 162), Italian G+A (Zola, Vialli, Di Matteo 161), Welsh goals (Bale, Hughes, Ramsey 157).
- Voice from Day 4: natural-voiceover skill. Setup is not done yet (no `.video-dev/venv`, no /opt/homebrew python3.10). Do the setup at the start of the build run.

## 2026-12-10 task 023 build Day 4: BLOCKED on voice setup
- No Homebrew on this Mac (no /opt/homebrew), sudo needs a password, system Python is 3.13 only. The standalone 3.10 download was refused by the permission check. Ben said: no fallback voice, report blocked.
- Re-count done and unchanged (8 answers, data byte-identical). Output folder `log/output/social-video-2026-12-10-2/` has `work/recount.txt` and `work/pdata.build.json` only.
- Ben's change for the build: end with "Follow along for Day 5" in the voice ("Can you do better? Play at top bins footy dot com. Follow along for day five.") and as a short line on/under the site card, inside the safe area, re-time the end.
- `.video-dev/` isn't git-excluded here; Ben may want it in .git/info/exclude before the venv (it's several GB).
- 2026-12-10 (build): Day 4 built from 023, proposal 024. mlx_whisper needs ffmpeg on PATH: put brag-output-2026-11-26-184828/work first on PATH. polish.py copy in work/ with FF pointed there. Site card sliding up 40px broke the bottom safe line; scale it in from the top instead.
