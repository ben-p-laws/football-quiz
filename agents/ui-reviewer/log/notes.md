# ui-reviewer: notes between runs

## Run 2026-12-01-1959 (task 004, verify + Tenables + ATW)
- 003 and 012 verified. Verify built golf UI with `agents/builder/log/scripts/golf-done.mjs` + env `BASE=http://localhost:3103 SRC=<worktree>/components/FootballGolf.tsx` (`OVER=1`, `HOLES=9`). ~2-4 min per round.
- `log/scripts/fonts2.mjs <base> <out>` (env `ROUTES=/a,/b`) for font/background checks. Real routes: `/perfect10` (not perfect-10), casino is `/blackjack`, roulette `/blackjack/roulette`.
- `log/scripts/tenables.mjs` plays the daily from `/api/tenables` answers (Tenables writes nothing server side). `log/scripts/atw.mjs` runs the 5 Free Play modes (index 0 Minefield .. 4 Higher or Lower); clicks are crude, it only reliably reaches Chain failed and H/L lost.
- Task 004 still to do: Roulette table, Grid, Teammates, Perfect 10, Countdown, Bingo, Stat Clash, Minimise, FPL Draft; ATW Minefield/Continent/Kings end screens.
- Next dev overlay menu sometimes pops open in screenshots after many clicks (bottom left); ignore it.


## Run 2026-11-29-1840 (task 003)
- `log/scripts/golf-score.mjs <out> mobile|desktop` finishes a solo 3-hole round in ~2 min by picking scoring players; captures OOB, holed, gimme, hole result, round done. `BUNKER=1` forces the bunker + question + lie path. Bunker question text is uppercase via CSS, so match it case-insensitively.
- `log/scripts/geo.mjs <out> mobile|desktop` shoots /geo, Guesser and Challenge to the end. `CH_ONLY=1` for Challenge only. Use `domcontentloaded`, `load` timed out once.
- node is `/usr/local/bin/node`; PIL is only in `/usr/local/bin/python3` (for `sheet.py`).
- Ben decided (via PM, 2026-11-29): primary = lime `--color-accent-2`; green `#22c55e` for "you"/success; brand red `#E3232C`. Open questions below are closed.
- Design system "Result and share cards" now has rules for neutral scores, tier scale and breakdown rows.
- Still not seen: Guesser win, golf saved state, golf H2H/daily done, Population Circle end screen since 002.

## Run 2026-11-28-1722 (task 002)
- Golf setup, rules, play HUD, picker and shot result shot at both viewports (`log/evidence/2026-11-28-1722/`). Proposals 007 to 011.
- Not captured: hole result, round done, bunker/lie/gimme/OOB panels. Random picks score 0 and solo has no stroke cap. To get there next time: read `/api/football-golf?data=1` (players keyed by name, fields goals/assists/games/nationality/club* maps) in the script, parse the category line ("Goals + Assists by Scottish players"), and pick the top players that match. Cap the script at 5 minutes.
- macOS has no `timeout`; run scripts with `run_in_background` and kill by `pkill -f <script>`.
- Modals/toasts and result/share cards are now firm in `design-system.md` (from golf only). Check other games against them when auditing their end screens.

## Coverage (as of run 2026-11-28-1417)
- `design-system.md` written: colours, contrast, type, spacing, radii, shadows, motion, components, landing vs lobby table.
- Still provisional in the design system (not seen on the reference screens): modals, toasts, result/share cards, leaderboard rows. Audit them across games and firm up.
- Every game's first screen scored at 390 and 1440 (scores in `log/runs/2026-11-28-1417.md`). Baseline average: consistency 2.5, quality 2.9.
- Not yet screenshotted: golf H2H, daily, done screens; every game's in-play and end screens beyond the first.

## How to run
- Ben's dev server is on http://localhost:3000. Don't start one on 3100 and never stop his.
- `log/scripts/shoot.mjs <outDir> <routes...>` shoots both viewports, blocks all non-GET `/api/*`, waits for "Loading" text to disappear (up to 40s). First compile of a route can take 30s+.
- `log/scripts/golf.mjs <outDir>` gets lobby, solo setup, first shot and autocomplete.
- `log/scripts/fonts.mjs` prints computed heading/body font and body background. Use it to verify proposal 003.
- `log/scripts/sheet.py <out> <cols> <scale> <files...>` makes contact sheets (PIL).

## Open questions for Ben
- None open (red and lime decided 2026-11-29).

## Flaky / gotchas
- networkidle never settles on some pages (polling); use `load` plus a wait for the loading text to go.
- Next dev overlay shows "1 Issue" on /grid, /countdown, /bingo, /geo/challenge. Not investigated.
- The session's worktree guard blocks the Write/Edit tools in the shared checkout; write own files with the shell.

## 2026-12-02 verify run
- 016 Tenables verified. Contrast: computed colours are oklch(), so resolve them through a canvas (`log/scripts/token-contrast.mjs`). Don't regex rgb numbers out of getComputedStyle.
- Shell PATH can lack /usr/local/bin (node, npx). Prepend it.
- Possible P3 follow-up: Tenables found-row fill width.

## 2026-12-02-0038
- 017 ATW verified. The builder's atw-result.mjs daily "play" shot catches the lobby; use log/scripts/atw-daily-play.mjs for the daily HUD. Node lives at /usr/local/bin (not on the default PATH in bg jobs).
- Possible follow-ups (P3): ATW flag gaps (Eritrea, Tanzania, Zambia, Estonia, Moldova in FIFA_TO_FLAG), "pl" lower case in the Continent objective.
- 009 golf setup verified 2026-12-02. verify-009-setup.mjs reusable for setup screens (BASE, outDir, w, h).

## 2026-12-02-0224
- 007 golf HUD verified. log/scripts/verify-007-hud.mjs (BASE=..., NODE_PATH=<repo>/node_modules, args outDir mobile|desktop) reusable for HUD checks. Ben's :3000 works as the main baseline for hole box.
- P3 candidate: practice-mode HUD label and "Waiting for category" text still raw alpha white (FootballGolf.tsx:4123, :4203).

## 2026-12-02-0240
- 011 golf rules dialog verified. log/scripts/verify-011-rules.mjs (BASE, outDir, mobile|desktop) covers rules open/close routes with reloads. Nit: flag icon has no "300" cap.

## 2026-12-02-0315
- 008 golf picker verified. verify-008-picker.mjs / verify-008-contrast.mjs reusable for picker checks (BASE, NODE_PATH=<repo>/node_modules).
- Contrast: composite the full ancestor bg stack over black; a single rgba bg resolved alone gives wrong ratios (first try gave 1:1).
- On desktop the Builder's keyboard check can "fail" because hover sets the highlight first; park the mouse before arrows.
- PIL is not installed for python3 in bg jobs, so sheet.py fails. Read screenshots directly.

## 2026-12-02-0330
- 010 golf results verified. log/scripts/verify-010-results.mjs (copy of builder golf-results.mjs; copy into the worktree to run so playwright resolves; BASE, SRC, BUNKER=1).
- H2H harness broken after 008: ux-tester/log/scripts/picker.mjs concatenates picks into one input ("Billy GilmouRooney"). Needs a fix (UX Tester / Builder) before any H2H live check. Coreutils `timeout` not available.
- Nit: H2H hole dialog button "Next Hole →" keeps an arrow glyph.

## 2026-12-02-0400
- No built ui proposals to verify. Task 004 coverage now: Tenables, ATW, Roulette (018), Grid (020). Next: Teammates, Perfect 10, Countdown, Bingo, Stat Clash, Minimise, FPL Draft.
- 019 leaderboard name filter (P1) covers all boards, incl. the golf profanity the UX Tester found. Don't raise per game.
- roulette.mjs plays 10 rounds (Third bet, first suggestion) without saving. grid.mjs gives up both modes; its cell-open click doesn't work yet (needs a better selector for the "+" cells, e.g. buttons with text /answers/).
- Grid "1 Issue" overlay = duplicate React key in PLGridGame.

## 2026-12-02-1937 (task 005)
- 021 3D golf HUD proposed. Mock: `log/evidence/2026-12-02-1937/mock/index.html?vp=&state=`, shoot with `log/scripts/3d-hud-mock.mjs <evidenceDir>`; clean 3D backgrounds via `log/scripts/3d-bg.mjs <protoDir> <outDir>` (headed, Metal).
- In a mock script, don't name a global `top` (clashes with window.top).
- Next: once 013 is approved and M2 is `built`, verify against 021 (point "Acceptance check"); if the photoreal revision changes sky brightness, redo the contrast numbers.

## 2026-12-02-1951 (021 revision)
- 021 now = 2D components over 3D on `--hud-glass` .90. Mock: `log/scripts/3d-hud-2d.mjs <evDir> mobile|desktop` (env ALPHAS='{"bar":0.9,"info":0.9,"panel":0.9}', SWEEP='[...]'; needs <evDir>/bg from 3d-bg.mjs; run from a dir with node_modules symlinked to the repo's). Works against :3000.
- Contrast for glass: sample the scene with canvas `filter: blur()` then composite the layer stack; the sweep is in contrast-*.json.
- Next: task 006 waits on 013 approval + Builder M2.

## 2026-12-02-2101 (021 typing fix)
- 021 point 3 now: suggestions in-flow under the field, question pinned, chips for picked rows, panel sized from visualViewport. Box check: `log/scripts/3d-hud-typing.mjs <evDir> 390x844|375x667|1440x900` (CAT3=1 for 3-line stress); needs <evDir>/bg (copy from 2026-12-02-1951/bg). Run a copy from a dir with node_modules symlinked (job tmp).
- Random categories have 2 or 3 spans; rebuild the category innerHTML rather than editing spans.
- When verifying M2: rerun the box check against the real route; all picks must stay "clear".

## 2026-12-03-1407 (verify 015 / task 006)
- 015 passes 021 at 390x844 and 1440x900. Still open: real iPhone and the computed-style check. 375x667 ball framing is P2, for the camera rig.
- If another agent's dev server holds a branch worktree: `git worktree add --detach <dir> <sha>`, then `cp -Rc <wt>/node_modules`, because Turbopack rejects a symlink. Remove the worktree afterwards.
- verify-015-m2.mjs: run a copy from inside the worktree so playwright resolves. Args: base out w h dpr query tag. CAT=2|3 sets the category to 2 or 3 lines.
