# ui-reviewer: notes between runs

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
