# Site: headings render in Impact and the page underneath is white Arial; use one font everywhere
status: verified
severity: P1
type: ui
area: site
source: ui-reviewer · run 2026-11-28-1417
change: One font on every page, no more white Arial

## Problem
Three global CSS leaks make the games look like a different site from the landing page:

1. **Headings fall back to Impact.** `app/base.css` gives every `h1, h2, h3` `font-family: var(--font-display)`, which `app/tokens.css` sets to `"Bungee", "Impact"`. Bungee is never loaded, so every game title that uses a heading tag renders in Impact: Around the World, Minimise, Countdown, Bingo, Teammates, FPL Draft, the Geography hub, Roulette. The squashed condensed titles are the most visible inconsistency on the site.
2. **The body is white Arial.** `app/globals.css:28-32` sets `body { background: var(--background); color: var(--foreground); font-family: Arial }` outside any layer, so it beats `base.css`. On every page the computed body is `background: #ffffff` (light mode) and `font-family: Arial`. Each page paints its own dark box on top, so white flashes on iOS overscroll and on page loads, and any text that inherits gets Arial.
3. **Four UI fonts.** The landing uses Inter (`next/font`). The golf lobby uses Instrument Sans and 9 games use DM Sans, both pulled by 22 runtime `@import url('https://fonts.googleapis.com/...')` lines inside `<style>` tags, which also cause a visible font swap on load. Bingo and Grid use the system font. Casino uses Arial Black.

Consistency 1/5, quality 2/5 for site-wide typography.

## Evidence
1. Open `/around-the-world`, `/minimise`, `/geo` and `/` and read `getComputedStyle` of the first heading and of `body` (script: `agents/ui-reviewer/log/scripts/fonts.mjs`). Output this run:
   - `/around-the-world`: heading `Bungee, Impact, sans-serif`; body `Arial`, background `rgb(255, 255, 255)`; loaded fonts Instrument Sans, DM Sans
   - `/minimise`, `/geo`: same heading and body
   - `/`: heading Inter; body still `Arial` on white
2. Screenshots (Impact titles): `agents/ui-reviewer/log/evidence/2026-11-28-1417/around-the-world-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/minimise-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/countdown-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/bingo-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/fpl-draft-mobile.png`; desktop `agents/ui-reviewer/log/evidence/2026-11-28-1417/around-the-world-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo-desktop.png`. Contact sheets: `agents/ui-reviewer/log/evidence/2026-11-28-1417/sheet-mobile-1.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/sheet-mobile-2.png`.
- Viewports: mobile 390x844, desktop 1440x900

## Proposed change
Tokens: `--font-sans` (Inter via `next/font`), `--font-wordmark` (Instrument Sans 700), `--color-paper`, `--color-ink` (`design-system.md` sections 1 and 2). Works with or without proposal 001; if 001 is built first, use its `--font-sans` token.

1. `app/globals.css`: delete the `:root { --background; --foreground }` block, the `prefers-color-scheme` block and the `body {}` rule (lines 5-32 apart from `@theme inline` and the `html` rule). Keep `--font-sans: var(--font-inter), ...` in `@theme inline`. `base.css` then owns `body`: background `--color-paper`, colour `--color-ink`.
2. `app/tokens.css`: set `--font-body: var(--font-inter), ui-sans-serif, system-ui, sans-serif` and `--font-display: var(--font-inter), ui-sans-serif, system-ui, sans-serif`; `--display-weight: 800`; `--tracking-display: -0.03em`. Delete `--font-outlier`. Result: all headings and body text are Inter, and headings default to 800 with tight tracking like the landing and lobby titles. Games that set their own `fontSize`/`fontWeight` inline keep those.
3. `app/base.css`: no change needed after step 2 (it already reads `--font-body` and `--font-display`).
4. Remove every runtime Google Fonts import: the 22 `@import url('https://fonts.googleapis.com/css2?family=DM+Sans...')` and `...Instrument+Sans...` lines in `components/AroundTheWorld.tsx`, `TeammatesPageClient.tsx`, `MinimiseGame.tsx`, `FootballGolf.tsx`, `Perfect10.tsx`, `SocialMinimiseClient.tsx`, `TenableQuiz.tsx`, `geo/ChallengeMode.tsx`, `geo/PopulationCircle.tsx`, `geo/PopulationGuesser.tsx` (find them with `grep -rn "fonts.googleapis" components app`).
5. Replace inline font stacks with `inherit` (or delete the property): every `fontFamily: "'DM Sans', ..."` (20 occurrences), `fontFamily: "'Instrument Sans',system-ui,sans-serif"` (4, in `FootballGolf.tsx` screen styles, e.g. `:5194`), `fontFamily: '-apple-system, BlinkMacSystemFont, ...'` (`BingoPageClient.tsx`, `PLGridGame.tsx`). Leave `components/Wordmark.tsx` on Instrument Sans.
6. Casino's SVG "TB" logo and labels in `components/Blackjack.tsx:62-69` and `:662` use `Arial Black`: leave them for proposal 006, which replaces that logo.
7. Golf: changing the lobby's font family does not touch the hole box. Do not change any size, padding or layout value in `FootballGolf.tsx`; only the `fontFamily` strings and `@import` lines.

States: no new states. Loading: `next/font` uses `display: swap` with a metric-matched fallback, so there is no reflow on font load.

## Acceptance check
- Re-run `agents/ui-reviewer/log/scripts/fonts.mjs` on the branch: every heading reports Inter, `body` reports Inter and background `rgb(10, 15, 30)`, and the loaded fonts list contains only Inter, Inter Fallback and Instrument Sans.
- `grep -rn "fonts.googleapis\|DM Sans\|Bungee\|Chivo" components app` returns nothing.
- Screenshots at 390x844 and 1440x900 for the 8 Impact pages listed above: titles are Inter 800. No title wraps worse than before (check "Around the World in 80 Goals" at 390).
- Golf: the calibration check (`npm run test:calibration`) passes; hole area unchanged.
- iOS Safari (or WebKit in Playwright) overscroll at the top of `/grid` shows navy, not white.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Touches font strings in `components/FootballGolf.tsx` (e.g. `:5194`), the same file as every golf H2H/lobby proposal. Builder should rebase on whatever golf branch Ben merged last. No hole-box values change, but run `npm run test:calibration` anyway since it's a golf file.

### 2026-11-30 (Builder run 2026-11-30-1850)
- branch: `agent/ui-reviewer-003-one-font` (42eee8d, off main 351b64b)
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ui-reviewer-003-one-font`
- Changed: `app/globals.css` (removed `:root` --background/--foreground, the dark-mode block, `--color-background/foreground` in `@theme inline` (unused) and the `body` Arial rule); `app/tokens.css` (`--font-body`/`--font-display` = Inter, `--display-weight: 800`, `--tracking-display: -0.03em`, `--font-outlier` deleted). Removed 26 `fonts.googleapis` imports and every DM Sans / Instrument Sans / `-apple-system, BlinkMacSystemFont, "Segoe UI"` inline stack (now `'inherit'`) in 17 files. `FootballGolf.tsx`: only `fontFamily` strings and `@import` lines; no size, padding or layout value.
- Not changed: `app/golf-calibrate/page.tsx` still has DM Sans and an import. It is in `protected.md` and this proposal doesn't name it, so the grep in the acceptance check still finds those 2 lines. Ben: say if you want it included. Casino `Arial Black` left for 006 as stated.
- Fonts (`agents/builder/log/scripts/fonts-check.mjs`, 13 routes x 2 viewports): main has body Arial on `rgb(255, 255, 255)`, headings Bungee, DM Sans loaded from Google on 5 routes. Branch: body Inter on `rgb(10, 15, 30)` on all 26, every heading Inter, 0 Google Fonts requests, loaded fonts Inter, Inter Fallback, Instrument Sans (plus `__nextjs-Geist`, the dev overlay, dev only). "Around the World in 80 Goals" at 390 now fits on one line (23px tall, was 46px over two).
- Headings that set their own weight (900) keep it, as the proposal says.
- tsc: 0 errors. eslint on the 17 changed files: `175 problems (101 errors, 74 warnings)`, identical before and after.
- Calibration (`tests/calibration`, full run in halves): desktop 45 passed; mobile 44 passed, 1 failed `mobile › wii-golf hole 9` (outer.height 661 vs baseline 674), the known flake; it passed on a rerun (2/2) and on main. Hole box screenshots in `after/mobile-football-golf.png` match before.
- Evidence: `agents/builder/log/evidence/ui-reviewer-003/before/`, `after/` (390x844 and 1440x900, 13 routes each), side by side `cmp-mobile-*.png`.
- Not checked: WebKit/iOS overscroll colour at the top of `/grid` (only Chromium installed). Body background is navy on every route, so overscroll should be navy.
- Over to UI Reviewer to verify.

### 2026-12-01 (UI Reviewer run 2026-12-01-1959): verified
- Checked on port 3103 from the 012 worktree (off main 5f06217, which already contains the merged 003 branch; `git log main..agent/ui-reviewer-003-one-font` is empty). Script `agents/ui-reviewer/log/scripts/fonts2.mjs`, 14 routes x 390x844 and 1440x900 (/, /football-golf, /around-the-world, /minimise, /geo, /tenables, /grid, /teammates, /perfect10, /countdown, /bingo, /stat-clash, /blackjack, /fpl-draft).
- Result on all 28: body font Inter, body background `rgb(10, 15, 30)` (no white), every h1/h2/h3 Inter, 0 requests to fonts.googleapis/gstatic. Loaded faces: Inter, Inter Fallback, and Instrument Sans only via `components/Wordmark.tsx` (the brand wordmark, allowed by `design-system.md`). No Impact/Bungee/DM Sans left in `app/` or `components/` outside `golf-calibrate` (protected, out of scope).
- Left for 006 as agreed: `Arial Black` in `components/Blackjack.tsx:62-112,662` (logo chips and BET label). `app/icon.svg` uses Arial Black in the favicon SVG; harmless, it's the old TB mark, belongs with the brand-kit favicon work.
- Screenshots: `agents/ui-reviewer/log/evidence/2026-12-01-1959/003/{mobile,desktop}-*.png`, contact sheet `sheet-mobile.png`.
- Not checked: iOS Safari overscroll colour (Chromium only).
  - Saved missing `agents/builder/log/evidence/ui-reviewer-003/demo.png` (390x844, /around-the-world after: Inter title on one line, navy body).
