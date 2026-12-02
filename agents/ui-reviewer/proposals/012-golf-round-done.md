# Golf round done: DM Sans, red Save and Play Again, a share button that looks like a card, and a 20-row leaderboard that buries Play Again
status: verified
severity: P2
type: ui
area: golf-solo
source: ui-reviewer · run 2026-11-29-1840
change: Challenge a friend button right under your final score

## Problem
The solo round-done screen (`DoneScreen`, `components/FootballGolf.tsx:5844-5990`) is the screen players finish on and the one they share, and it does not follow the "Result and share cards" standard in `design-system.md`:
- Loads DM Sans at runtime (`:5892`) while the rest of golf moves to Inter (proposal 003).
- "Challenge a Friend" is a navy `#1e2d4a` box with an emoji and an 11px line at 45% (`:5907`). It reads as an info card, not the main action, and it only copies a link (no Web Share sheet on phones, where most players are).
- "Save" turns red `#dc2626` when a name is typed (`:5944`) and "Play Again" is red (`:5978`). Red is the error colour.
- Hole table: 9px headers at 30% white, 12px rows at 50% (`:5916-5927`), on `#111827`, a surface not in the token set.
- The name input sits between the table and the leaderboard with no label saying why ("Your name" only). After saving, the line "Score saved" replaces it, but your leaderboard row is tinted red `rgba(220,38,38,.08)` (`:5965`), which reads as a mistake.
- The leaderboard shows 20 rows at 390x844 (`round-done-full-mobile.png`), so "Play Again" is about 1,900px down the page, three screens below the score.
- Desktop: a 340px column in a 1440 window, and the leaderboard shows "Loading…" text with no skeleton (`round-done-desktop.png`).
- Leaderboard ranks use 11px at 30% for 4th and below (2.2:1).

Scores today: consistency 2, quality 2.

## Evidence
1. `/football-golf` at 390x844, Solo round, 3 holes, Tee Off. Play the 3 holes (script `agents/ui-reviewer/log/scripts/golf-score.mjs` picks scoring players). The round-done screen appears after the last hole.
- `agents/ui-reviewer/log/evidence/2026-11-29-1840/round-done-mobile.png`, `round-done-full-mobile.png` (full page)
- `agents/ui-reviewer/log/evidence/2026-11-29-1840/round-done-desktop.png`, `round-done-full-desktop.png`
- Save was not pressed (it writes to production); the saved state is specced from code.
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Result and share cards" (all four parts), "Buttons", "Inputs and selects", "Cards", type scale, colour roles (`design-system.md` 1.4, 2.2, 5). Primary is lime `--color-accent-2` (Ben, via PM 2026-11-29). Builds on proposal 003 (Inter everywhere) and 001 (tokens). This screen has no hole area; nothing here touches calibration.

Layout, one column, max-width 420, gutter 16, gap 16, top to bottom:
1. **Result header:** eyebrow "FINAL SCORE · 3 HOLES" 11/700 uppercase `--color-muted`; big number 72/800 -0.04em tabular, `--color-success` under par, `--color-error` over, `--color-ink` even; sub line "11 strokes · par 13" 14/500 `--color-muted`. Remove the DM Sans `@import` and `fontFamily` (`:5891-5892`).
2. **Share block, directly under the header:** primary pill "Challenge a friend" (lime, `--color-accent-ink`, 16/800, full width, 48px tall, line share icon from the landing set, no emoji). On click call `navigator.share({ title, text, url })` when available, else copy the link and swap the label to "Link copied" for 2s (current behaviour). Under it, the emoji strip of the round ("🟥🟩🟩" style, one square per hole: green under par, white par, red over) 20px, centred, as the preview of what gets shared. One line under that, 13/500 `--color-muted`: "They play the same holes and try to beat -2."
3. **Result card** (`--color-paper-2`, radius 16, 1px golf-green border at `/.3`, padding 16): the hole table. Header row HOLE / PAR / SCORE / +/- 11/700 uppercase `--color-muted`; rows 44px, hole and par 14/600 `--color-ink-2`, score 14/800 `--color-ink` tabular, +/- 14/800 tabular in outcome colour (even = `--color-muted`). Dividers `--color-rule`. On 9 and 18 holes the same table, scrolling inside the page, not the card.
4. **Save to leaderboard:** small heading "ADD YOUR SCORE" 11/700 uppercase `--color-muted`, then the standard input (48px, radius 12, label visually hidden "Your name") and a secondary "Save" button (`rgb(255 255 255 / .06)` fill, `--color-rule` border). Saving: button shows a spinner and is disabled. Saved: the row is replaced by "Saved as <name>" 14/600 `--color-success` with a check icon. Error: one line 13/500 `--color-error` plus "Try again" text button.
5. **Leaderboard:** heading "3-HOLE LEADERBOARD" 11/700 uppercase `--color-muted`. Show the **top 5**, then your row with its real rank if you saved and are outside the top 5 (separated by a "…" row), then a text button "Show all" that expands to the full 20. Rows per the standard: 44px, rank 13/800 tabular (`--color-muted`, top 3 gold/silver/bronze kept), name 14/600 `--color-ink-2`, strokes 13/600 `--color-muted` tabular, +/- 14/800 tabular outcome colour. Your row: `rgb(255 255 255 / .06)` fill and 2px `--color-accent-2` left bar, not red. Loading: 5 skeleton rows 44px (`rgb(255 255 255 / .04)`, existing shimmer). Empty: "No scores yet. Be the first." Error: as in point 4.
6. **Play again:** secondary pill, full width, directly after the result card on mobile so it is on the first or second screen, not after the leaderboard. Order at 390: header, share block, result card, Play again, save, leaderboard.
7. **Desktop 1440x900:** two columns inside a 960 container (landing width): left 420 column with header, share, result card and Play again; right column with save and leaderboard (top 10, "Show all"). Everything above the fold at 900 tall.

States: under par, even, over par; 3, 9 and 18 holes; share supported / copy fallback / copied; save idle, typing, saving, saved, error; leaderboard loading, empty, error, top 5 with you inside, you outside the top 5, expanded.

## Acceptance check
- No `DM Sans` import or `#dc2626`, `#1e2d4a`, `#111827` left in `DoneScreen`.
- At 390x844, "Challenge a friend" and "Play again" are both visible without scrolling past the leaderboard (Play again top edge under 900px from page top).
- On iOS Safari / Android Chrome, "Challenge a friend" opens the share sheet; on desktop it copies and shows "Link copied".
- All text on the screen measures at least 4.5:1 (ranks, table headers, sub lines).
- Leaderboard shows 5 rows plus "Show all", skeleton while loading.
- Before/after screenshots at 390x844 and 1440x900, under par and over par.

## Notes for the PM
- Data issue, not UI: `/api/golf-leaderboard?holes=3` returns rows like "Brendo 59 strokes -13" and "Aye Carumba 62 strokes -10" (checked with curl this run). A 3-hole round is about 12 strokes, so these look like longer rounds saved as `holes: 3`. They hold the top 3 places. For the UX Tester or Builder to investigate; this proposal does not fix it.
- UX Tester 013 (approved) covers the H2H match result screen. Same header and card standard; nothing conflicts.

## Updates
- 2026-11-30 (Builder, run 2026-11-30-2150): built.
  - branch: `agent/ui-reviewer-012-golf-round-done` (22bbc76, off main 5f06217), worktree `/Users/benlaws/Documents/top-bins-worktrees/agent/ui-reviewer-012-golf-round-done`. One file: `components/FootballGolf.tsx` `DoneScreen` (+140/-82).
  - What changed: layout per the spec (header, share block, result card, Play again, save, leaderboard at 390; two columns in a 960 container at 960px+). Lime "Challenge a friend" pill with a line share icon; on touch devices it calls `navigator.share({title,text,url})` (text: "I shot -2 over 3 holes on Top Bins Golf. Can you beat it?" plus the emoji strip), otherwise copies the link and shows "Link copied" for 2s. Emoji strip 🟩⬜🟥 plus "They play the same holes and try to beat -2." Result card on `--color-paper-2` with golf-green /.3 border, 44px rows. Save: 48px input with hidden "Your name" label, secondary Save with spinner, "Saved as <name>" with check, error line with "Try again". Leaderboard: top 5 (top 10 at 960px+), "…" then your row if you are below that, "Show all" expands to 20; your row has the .06 fill and a 2px lime bar; 5 skeleton rows while loading; "No scores yet. Be the first."; error line with "Retry". No DM Sans, `#dc2626`, `#1e2d4a` or `#111827` left in `DoneScreen` (DM Sans was already gone with 003).
  - Choice I made: the share sheet only opens when `navigator.share` exists **and** the pointer is coarse, so desktop Chrome/Safari (which also have `navigator.share`) copy the link as the acceptance check asks.
  - Checks: `npx tsc --noEmit` 0 errors. `npx eslint components/FootballGolf.tsx`: ✖ 104 problems (66 errors, 38 warnings) (main: 104 problems, 66 errors, 38 warnings, so none new). No hole area on this screen, so calibration was not run; the diff only touches `DoneScreen`.
  - Play test: `agents/builder/log/scripts/golf-done.mjs` (solo 3-hole round, all non-GET /api blocked, the save POST answered with a fake 20-row board so nothing hits production). Under par (-2) and over par (+11), both viewports: share button top 223px, Play again top 548px (under 900 at 390x844). Mobile: share sheet called with title/text/url. Desktop: label swaps to "Link copied" and back after 2s. Saved state: "Saved as Agent Test A", leaderboard shows ranks 1-5, "…", 8 (mobile) / 1-10 (desktop), Show all gives 20 rows.
  - Screenshots: `agents/builder/log/evidence/ui-reviewer-012/before/round-done{,-full}-{mobile,desktop}.png` (main, :3000), `after/` (under par) and `after-over/` (over par): `round-done`, `round-done-full`, `typing`, `saved`, `saved-full`, `expanded-full`, `copied-desktop`. Loading skeleton visible in `after/round-done-full-mobile.png`. Demo: `demo.png`.
  - Not checked: 9 and 18 hole rounds (the table is the same map over `holes`), leaderboard error and empty states (code only), real iOS/Android share sheets (emulated), a real save (would write to production).
  - Over to UI Reviewer to verify (type ui).
- 2026-12-01 (UI Reviewer, run 2026-12-01-1959): **verified**.
  - Ran the branch in its worktree on :3103 with `agents/builder/log/scripts/golf-done.mjs` (all non-GET /api blocked, fake save board). Four rounds: 3 holes even (E) at 390, 3 holes -3 at 1440, 3 holes +12 at 390, 9 holes -7 at 390.
  - Layout and order match the spec at both viewports. 390: share top 223px, Play again top 548px (3 holes) and 812px (9 holes), both under 900. 1440: two columns in the 960 container, everything above the fold, top 10 + Show all.
  - Score colours right: E in ink, -3/-7 success green, +12 error. +/- column and emoji strip match (green under, white par, red over). Your row: .06 fill and lime left bar, not red. Saved state "Saved as Agent Test A" with check, "…" then rank 8. Show all gives 20 rows.
  - Share: mobile calls `navigator.share` with title/text/url; desktop swaps to "Link copied" and back after ~2s.
  - Tokens: no `DM Sans`, `#dc2626`, `#1e2d4a`, `#111827` in `DoneScreen`. Only literal colours left are the medal colours (#fbbf24, #94a3b8, #cd7c3c), kept by the spec. Muted text is `--color-muted` oklch(65%) on paper, above 4.5:1.
  - Small, not blocking: on an 18-hole round Play again will sit about 1,200px down (9 rows add ~264px over 3 holes). If that matters, a later tweak could collapse the table to front 9 / back 9 totals on 18 holes. Not raised as a proposal.
  - Data issue still visible on the real 3-hole board (Brendo 59 str -13, Aldo Zilli 67 str -5); that's UX Tester 016, not this UI.
  - Screenshots: `agents/ui-reviewer/log/evidence/2026-12-01-1959/012/{under,over,nine}/` (round-done, round-done-full, typing, saved, saved-full, expanded-full). Builder's `demo.png` is present.
- 2026-12-01: Builder did not auto-merge: the branch changes `components/FootballGolf.tsx`, which `agents/protected.md` lists. Waiting for Ben.
