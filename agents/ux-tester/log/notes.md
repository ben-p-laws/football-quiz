# ux-tester: notes between runs

## Coverage
| Game | Mode | Viewports | Last tested | Notes |
|---|---|---|---|---|
| Golf | H2H 1v1, Augusta | 390x844 (deep), 1440x900 (key moments) | 2026-11-27 | Hole 1 in full, hole 2 tee |
| Golf | H2H 1v1, Pebble Beach | 390x844, 1440x900 | 2026-12-01 (main, verify 004-014 + 009 branch) | Match Result, Sudden Death (crash), Play Again (desync), tab close |
| Golf | H2H Team Scramble, Augusta | 390x844 | 2026-11-28 | lobby + first tee only |
| Golf | lobby (home, solo setup, vs Friend setup) | 390x844, 1440x900 | 2026-11-28 | |
| Golf | solo, Augusta + Wii (3 holes) | 390x844 (both), 1440x900 (Augusta) | 2026-11-29 | end screen + share link; not Random holes / start hole / Pebble |
| Golf | daily Pin Hunt, 3-Hole Round | 390x844 | 2026-11-29 | up to Finish Challenge; 3-Hole Round auto-POSTs at the end (blocked) |
| Golf | tournament (2026 Masters, 18) | 390x844, 1440x900 | 2026-12-02 | verify 016 |
| Landing | | none | never | |

## Setup that works
- A `next dev` for this repo often already runs on :3000. Next won't start a second one in the same folder, so run scripts with `BASE=http://localhost:3000`.
- Scripts: `log/scripts/common.mjs` (makePlayer with BLOCK routes and device ids), `h2h.mjs` (full auto-play, side-by-side pair screenshots), `h2h-quick.mjs` (key moments plus refresh/rejoin).
- innerText returns CSS-uppercased labels ("PICK UP TO 3 PLAYERS"), so always match with `/i`.
- Picking a player: type into `input[placeholder^="Player 1"]`, wait 400-600ms, then `dispatchEvent('mousedown')` on `div[style*="position: absolute"] > div` under the input's grandparent.
- Room code: regex `Room code:\s*([A-Z0-9]{6})` on the host's body text.
- Tee shots are simultaneous. After that, whoever is furthest from the pin plays (ties go to the host). The waiting player gets "Play along".

## Scripts (2026-11-28)
- `picker.mjs`: category-aware picks from `/api/football-golf?data=1`. Close, not exact: some stats (since/before seasons, play-along) come out shorter in game. Good enough to finish rounds.
- `h2h.mjs` env: `BASE`, `COURSE`, `MODE` (under = exact, both players halve every hole -> Sudden Death), `SKIPREFRESH=1`, `PREFER=play`, `MAXT`. A 3-hole round takes about 10 min on the dev server.
- `tabclose.mjs <out> A|B`: closes one tab mid-hole and watches the other for 2 min.
- Two h2h.mjs runs in parallel with the same test device ids worked fine (different rooms).

## Flaky / open
- Refreshing mid-match ends the match (proposal 001). Don't refresh before the end-of-round checks.
- 001-003 verified 2026-11-29; 004-011, 013, 014 approved; 012 in progress; 015, 016 proposed.
- Shot outcomes still unconfirmed: water, gimme, past the pin, putter. Log the result headline in h2h.mjs next time.
- Sudden Death crashes (012), so don't use MODE=under expecting a playable SD until 012 is built.

## 2026-11-29 (run 2026-11-29-1843)
- `node` is at /usr/local/bin (not on PATH in background shells): `export PATH=/usr/local/bin:$PATH`.
- Verify a Builder branch: `cd ../top-bins-worktrees/agent/<branch> && npx next dev -p 311N` (each worktree has node_modules and .env.local). :3101 is the Builder's own server; don't reuse or kill it. Kill yours at the end.
- `verify.mjs` (rejoin|hud), `solo.mjs`, `daily.mjs` are new. `act()` must not wait for Take Shot to be enabled: it's disabled until a player is picked.
- Running 4 browsers against 3-4 dev servers makes polls slow enough to trigger 015. Run at most 2 scripts at once unless testing slow-network behaviour.
- 001-003 verified. 003 must be rebased after 001/002 merge: re-check the hole box once that branch is rebuilt.
- The 3-Hole Round POSTs the score as soon as hole 3 ends. Keep the BLOCK route on.
- 3-hole leaderboard top rows (59-67 strokes) are tournament rounds; see 016.

## 2026-12-01 (run 2026-12-01-0100)
- Everything except 009 is merged into main, so verify merged items on main (:3000) in one run of `verify-009-cap.mjs` (MODE_A=exact MODE_B=short ROUNDS=2). It covers 004/005/006/013/014.
- A worktree dev server left running from an earlier run can hang. Restart it, then warm `curl /api/football-golf?data=1` (64s cold) before scripts, or Create game sits on "Loading...".
- Don't wait with `pgrep -f <script>` in a shell whose own command line contains that name: it matches itself.
- Still to verify: 015 at 1440 + 5s delay, 012 SD (MODE=under), 016 tournament (`agents/builder/log/scripts/tournament.mjs` TOUR=1 UNAME UKEY=golf_username), 011 (built tonight).

## 2026-12-01 (verify run 2026-12-01-1959)
- 011 verified with `verify-011-lobby.mjs` (copy of the Builder's h2h-lobby-cfg.mjs). Each mode/viewport takes about 1 min. Bash here is zsh: split "a b c" with ${=c}, not plain $c.
- Still to verify from the nightly run: 015 at 1440, 012 SD, 016 tournament.

## 2026-12-01-2030 (verify 008)
- 008 verified on its branch. Script `log/scripts/verify-008-dead-end.mjs` (BASE env, outDir, w, h) covers full/started room dead ends with 3-6 contexts.
- Selector trap: `getByRole('button', {name:/Back/})` also matches the NavBar "Back to TopBins home". Use name '← Back' exact.
- zsh doesn't word-split `$v` in `for v in "390 844"`; pass width/height literally.
- Join has no loading state; on a cold dev server the reply can take >3s. Not raised yet.

- 2026-12-01-2040: 010 verified. Run node/npx with PATH=/usr/local/bin (not on the default bg shell PATH). In zsh, don't loop over "390 844" strings as args, they don't split. Small leftovers not yet raised: site nav "← TopBins" 36px tall, solo Holes buttons 38px.
- 2026-12-01-2105: 007 verified (7/7 both viewports). Script: log/scripts/verify-007-guest-rules.mjs. Untested gap: first-time H2H host still gets no rules.
- 2026-12-01-2200: 009 verified on rebased branch. If the Builder's :3101 server runs from the same worktree, :3102 refuses to start (Next allows one dev server per dir); wait for it or it may die mid-run and reload the pages. `verify-009-rules.mjs` is stale since the solo setup screen changed (Real course / Random holes); fix before reuse. Node is at /usr/local/bin/node (not on PATH in agent shells).
- 2026-12-01-2210: 017 verified. Run two-player scripts one at a time: in parallel, page.goto timed out (Supabase names=1 took 16s). Warm /api/football-golf?names=1 with curl first. Builder scripts run fine from agents/builder/log/scripts with BASE=http://localhost:3102.
- 2026-12-02-0044: game-designer 003 Halfway verified (38/38 both viewports). Script log/scripts/verify-gd003-halfway.mjs, run with node --experimental-strip-types and LIB/DATA envs. Halfway is localStorage only, no server writes. Small leftovers not raised: UTC day flip (10:30 Adelaide), trap-reveal far guess dots clipped at 390. Coverage: Halfway daily+free at both viewports 2026-12-02.
- 2026-12-02-0154: game-designer 007 First Light verified (31/31 both viewports). Script log/scripts/verify-gd007-first-light.mjs; needs lib copies with .ts import suffixes (first-light.ts imports './halfway' and './sun'). Mobile touch drag tested with CDP Input.dispatchTouchEvent. Coverage: First Light daily+free both viewports 2026-12-02.
- 2026-12-02-0410: game-designer 001 Route Map back to approved (dup Buffon/Pepe ids, Roberto Carlos from=1). Script log/scripts/verify-gd001-route-map.mjs: copy it into agents/builder/log/scripts to run (playwright resolves there), LIB/DATA envs. The Builder's route-map.mjs covers the core. Home cards are role=button divs, not links. Check careers.json for unique ids and years 1950-2027 on re-verify.
- 2026-12-02-0600: 012, 015, 016 verified on main (:3000). Solo Pebble + Wii 3 holes at 1440 reached the end screen. Open lead: a shot taken right after "Finish Hole" counted on the old hole and the next hole finished after 1 stroke (Pebble h2). Try by hand: tap Take Shot fast as Finish Hole is pressed. tournament.mjs can fail with "element was detached" after the end screen; ignore it if the end text is logged. Leaderboards have profane names (no filter); told Ben in the feed.
- 2026-12-02-1915: P0 018 filed. If every shot scores 0 yds, curl `/api/football-golf?names=1`: `{"playerNames":[]}` means the poisoned cache entry (`.next/dev/cache/fetch-cache/a87f1d1a...`, 134 bytes). `curl -H "Cache-Control: no-cache"` bypasses it in dev. Ben's :3000 had it at 19:13; I left it for him. picker.mjs reads ?data=1, so it fails too while poisoned. Suggestions are now `[role=option]` (race-finish-hole.mjs updated; solo.mjs/h2h.mjs still use the old selector). Finish Hole race lead is code-confirmed (overlay pointerEvents none for 3s, no guard in submitShot, `:2570` timeout doesn't clear shotResult) but not browser-reproduced. Script: log/scripts/race-finish-hole.mjs. Solo has no stroke cap (bot reached shot 24 on a par 4); not raised.
- 2026-12-02-2122: 018 verified (all 4 acceptance checks + Retry recovery, full 3-hole solo at both viewports). Scripts: log/scripts/verify-018-solo.mjs (race-finish-hole.mjs with the race off, bunker button "Answer the bunker question", end = "Play again"), verify-018-retry.mjs (fails ?data=1 in-browser then Retry). A launcher may pre-start a 3102 server in the worktree; Supabase-down repro needs a restart anyway. `timeout` isn't installed on this Mac. Pre-existing: ?seasons=1 returns only 5 seasons (no paging); raise when non-paused work resumes.
- 2026-12-03-1044: 006 done, filed 019 (P2). `?seasons=1` is used only by Roulette, not golf (golf bad-lie uses hard-coded BAD_LIE_SEASONS). Ben's :3000 next dev runs from the main folder, so another `next dev` there (e.g. :3104) exits with "Another next dev server is already running"; use :3000 read-only or a worktree. Roulette spin needs ~8s per reload; season categories come up about 1 in 25 spins.
- 2026-12-03-1130: ui-reviewer 019 verified (name filter). Script log/scripts/verify-019-name-filter.mjs (LIB env, args base outDir) sends blocked-name POSTs to the branch for real (400 before DB) and fulfils allowed ones locally. Playwright resolves from agents/ux-tester/log/scripts via the repo node_modules, no copy needed. P3 filter false positives listed in 019 Updates.

## 2026-12-03-1055 (verify only)
- ui-reviewer 019 name filter: verified. Scripts: `log/scripts/verify-019-name-filter.mjs` (lets blocked-name POSTs reach the branch server, which 400s before any DB call; fulfills allowed ones locally), `name-filter-extra-019.ts`, `bingo-console-019.mjs`.
- Open P3: "Sh!t" passes the filter (`!` not mapped). Not filed; noted in 019 Updates.
- Bingo has a Next dev "1 Issue" badge on main too; cause not looked at (paused area).
- 2026-12-03-1134: gd 014 3D golf M1 verified. Scripts log/scripts/verify-gd014-play.mjs (copy of Builder golf3d-play.mjs; PLAN=normal|past|hazards; args base outDir w h dpr query), verify-gd014-bad.mjs (PLAN=bad: driver over max then a 0-value pick), verify-gd014-extras.mjs (map, back link, tap targets). Needs `?debug=cam` for the __g3dQ hook. Running two 3D browsers at once halves fps; measure fps one at a time.
- 2026-12-03-1500: gd 015 3D golf M2 back to approved (375x667 ball + map under the panel; 390 shot 2 ball 13 px). Scripts log/scripts/verify-gd015-play.mjs (PLAN=normal|hazards) and verify-gd015-check.mjs (CAT=2, tag arg) are copies of the Builder's m2 scripts; queries `seed=7&q=med&debug=cam(&kb=sim)`, 375 uses seed=3. CAT=3 still measured as 2 lines at 375 (append text didn't force a 3rd line). Re-verify: check `panel.top - ball.by >= 36` on every shot and `map.bottom <= panel.top - 8` at 375x667.

## 2026-12-03-1640
- 015 (3D golf M2) verified on 0c40a38. Builder's `golf3d-m2-fix-play.mjs` measures ball/map gaps per shot; copy is `log/scripts/verify-gd015-fix-play.mjs`.
- fps read a flat 30 everywhere this run (Mac on battery 16%). Don't compare with 60 from on-mains runs; check `pmset -g batt` first.
- 016 still needs a rebase onto 015 before it can be verified.
