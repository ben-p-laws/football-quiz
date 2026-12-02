# Around the World in play: five modes, five different HUDs that overflow at 390, a small map, and end screens with an emoji, red buttons and no share
status: verified
severity: P2
type: ui
area: around-the-world
source: ui-reviewer · run 2026-12-01-1959
change: Around the World modes share one HUD, a bigger map and one result screen with Share

## Problem
`/around-the-world` (`components/AroundTheWorld.tsx`, 2,786 lines) after you press Free Play and Start Game, for all five modes (Minefield, Continent Challenge, Complete the Chain, Kings of the Continent, Higher or Lower):
- **Five HUD designs.** Each mode builds its own row of stat tiles with different labels, colours and tile counts (yellow/blue/green/red tinted boxes). At 390 the Continent and Chain rows run off the right edge: "SCORE" and "STEP 1/5" are cut (`m1-play-mobile.png`, `m2-play-mobile.png`).
- **Top controls differ by mode:** "Change Mode" + red-outlined "Restart" (`:1986`, `:2660`), or "← Lobby" + "Restart". Restart in `#dc2626` reads as destructive.
- **Small map.** At 390 the map is about 130 to 230px tall with empty space under it (`m0-play-mobile.png`). At 1440 everything sits in a 560 column (`WRAP`, `:283`) and the map is about 400x160 inside a 1440x900 window (`m1-play-desktop.png`). The map is the game.
- **End screens are an emoji and red text.** Chain/Continent failed: 48px ❌, "Game Over", red reason line, red "Try Again" (`:1922-1960`). Higher or Lower: 💀/👍/⚡/🔥 at 40px and "Streak: 2" (`:2490-2491`), red "Play Again". Minefield: emoji label set at `:1734`. No score card, no breakdown card, and **no share button in any mode** (no `navigator.share` or clipboard in the file). The daily versions end in `DailyEndPanel` (`:444`) with a name input and leaderboard, also with no share.
- Off-token colours throughout: `#dc2626`, `#2a3d5e`, `#111827`, `#8899bb`, `#4a5568` (`:1694-1701`, `:2450`, `:2518`).

Scores today: consistency 2, quality 2 (play 2/2, end 1/2).

## Evidence
1. `/around-the-world` at 390x844, press each Free Play button in turn, Start Game, then a few guesses. Script `agents/ui-reviewer/log/scripts/atw.mjs <base> <out> mobile|desktop` (all non-GET /api blocked; free play only).
- `agents/ui-reviewer/log/evidence/2026-12-01-1959/atw/m{0..4}-setup-*.png`, `m{0..4}-play-*.png`, `m{0..4}-after-*.png` (+`-full`), 0 Minefield, 1 Continent Challenge, 2 Complete the Chain, 3 Kings of the Continent, 4 Higher or Lower. Contact sheets `sheet-mobile.png`, `sheet-desktop.png`.
- Seen end screens: Chain failed (`m2-after-*`), Higher or Lower lost (`m4-after-*`). Not reached this run: Minefield won/failed, Continent won/failed, Kings result, daily end panels (daily submit writes to production). Their code paths share the same pattern (emoji + h2 + red button).
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Score panel / HUD", "Buttons", "Result and share cards" (header, result card, share block, "scores with no win or lose", "breakdowns are rows in one card"), "Segmented control", colour roles 1.4. Shell and name gate per 004; hub per 005. Primary = lime `--color-accent-2`. One shared component for all five modes, so the Builder writes it once.

**1. `AtwHud` (one component, every mode).** Top bar, 48px: left text button "← Modes" (`--color-muted`, 13/600; replaces "Change Mode" and "← Lobby"), right text button "Restart" (`--color-muted`, not red). Under it the objective line, 17/700 `--color-ink`, key values in `--color-ink` 800 (no blue/yellow words). Then a single HUD strip: 3 cells max, equal width, `--color-paper-2`, radius 12, 56px, label 11/700 uppercase `--color-muted`, value 18/800 tabular `--color-ink`. Per mode:
   - Minefield: Found 3/10 · Category · Lives (3 dots, as Tenables 016)
   - Continent: Used 4/12 · Score 980/1743 · Lives
   - Chain: Step 2/5 · Target 585 · Score 120
   - Kings: Picked 3/10 · Stat · Continent
   - Higher or Lower: Streak · Stat · Continent
   Anything beyond 3 cells goes into the objective line. Never wider than the column; no horizontal overflow at 360.
**2. Map.** Mobile: map full column width, height `min(52vh, 440px)`, radius 16, 1px `--color-rule`. Zoom +/- buttons 40px secondary circles. Input or answer controls sit directly under it. Desktop 1440: 1120 container, map left (1fr, height `calc(100vh - 200px)`, max 680), right column 360 with HUD, input, last-guess feedback and guess list. Country fills keep their current meaning; replace the yellow selection fill with `--color-accent-2` at `/.35` and lime stroke, correct = `--color-success` `/.35`, wrong = `--color-error` `/.35` (fills on countries only, never whole cards).
**3. Higher or Lower cards.** Two cards stay; `--color-paper-2`, flag, country 15/700, value 32/800 tabular `--color-ink` (no green), unknown "?" `--color-muted`. Buttons "Higher" / "Lower" both secondary pills with arrow icons, 52px; tapped one shows success/error border for 600ms.
**4. `AtwResult` (one end screen for all modes, free play and daily).** One column 420, top to bottom:
   - Eyebrow "COMPLETE THE CHAIN · FREE PLAY" 11/700 uppercase `--color-muted`.
   - Big number 64/800 tabular: Chain "2/5 steps", Continent "980/1743", Minefield "8/10", Kings score, Higher or Lower "Streak 2". Colour `--color-success` only on a full clear, else `--color-ink` (no red; these are scores, not wins/losses, per the standard).
   - Sub line 14/500 `--color-muted`: the reason in plain words ("Wayne Rooney is English. You needed a Brazilian."), no red text.
   - Primary lime "Share result" pill (Web Share on touch, clipboard + "Copied" on desktop, same logic as golf 012). Text: "Around the World · Complete the Chain\n🟩🟩🟥⬛⬛ 2/5\ntopbinsfooty.com/around-the-world". Emoji strip preview under it (one square per step/pick: 🟩 right, 🟥 the miss, ⬛ not reached).
   - Result card (`--color-paper-2`, radius 16, 1px border in the ATW hue at `/.3`): the route or picks as 48px rows (country flag + name 14/600 `--color-ink-2`, player or value 14/800 tabular right). For Higher or Lower the last pair. No ❌ / 💀 emoji.
   - Secondary pills "Play again" and "Change mode" side by side (50/50).
   - Daily only: then the save + leaderboard block exactly as 012 (top 5 + your row + Show all), replacing `DailyEndPanel` styles.
   Desktop: same, 960 container, result and share left, card and leaderboard right.

States: each of the 5 modes in play (fresh, mid, 1 life left), wrong-guess feedback, map zoomed, result for full clear / partial / zero, free play vs daily (saving, saved, error per 012), share supported / copy fallback / copied.

## Acceptance check
- No horizontal overflow at 360 and 390 in any mode (`document.documentElement.scrollWidth === innerWidth`).
- Same top bar and HUD strip look in all five modes.
- Map at least 50% of viewport height at 390x844 (or 440px), and at least 600px wide at 1440x900.
- Every end screen, free play and daily, has "Share result" with the emoji strip; no ❌/💀/👍 emoji and no red buttons; Play again is secondary.
- No `#dc2626`, `#2a3d5e`, `#4a5568` left in `AroundTheWorld.tsx`.
- Before/after at 390x844 and 1440x900 for every mode in play and at least Chain, Higher or Lower and one daily end.

## Notes for the PM
- Big file. Suggest building `AtwHud` + `AtwResult` first (the share button is the new-player win), then the map sizing as a second branch.
- Depends on 004 (shell) and 005 (hub); neither conflicts. Golf 012 is the reference for share and leaderboard code.

## Updates
- 2026-12-02: built by Builder (run 2026-12-02-0014).
  - branch: `agent/ui-reviewer-017-atw-result` (1 commit, 79e08a5, off main e91afd9). Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ui-reviewer-017-atw-result`.
  - What changed: new `components/AtwUi.tsx` (AtwHud, AtwMap, AtwPlayLayout, AtwResult, AtwDailyBoard, AtwRow, AtwCard); `components/AroundTheWorld.tsx` uses them for all five modes (+876/-1091 across the two files). All three parts in one branch (HUD, map, result), not split.
    - HUD: 48px top bar, "← Modes" (to the mode lobby; replaces Change Mode and ← Lobby) and muted "Restart" (hidden in daily, which also removes the old Minefield/Continent daily Restart that started a free game). Objective line 17/700, then a 3-cell strip per the spec. Chain and Continent show Target/Stat instead of Score in hard mode (score stays hidden there). Continent has no lives in the code, so its third cell is Stat.
    - Map: `AtwMap` measures its frame and gives react-simple-maps a matching viewBox, scaled between contain and cover, so the continent fills a tall phone frame. 390x844: 358x439. 1440x900: 704x680, map left, 360 column right. Zoom buttons 40px circles. Selection lime, correct success, wrong error fills (`SEL_*`, `OK_*`, `BAD_*` consts).
    - Higher or Lower: cards and buttons sit above the map on phones (so the buttons stay above the fold), paper-2 cards with a 32/800 value, two secondary 52px pills with arrow icons; the tapped one shows a success/error border and the hidden value for 600ms, then the game moves on.
    - Result (all modes, free and daily): eyebrow "MODE · FREE PLAY|DAILY", 64/800 score (success only on a full clear), plain sub line, lime "Share result" (Web Share on touch, clipboard + "Copied" on desktop), emoji strip, Play again + Change mode (daily: "More modes" only, since a daily can't be replayed), result card with 48px rows, then daily save + leaderboard (top 5 + your row + Show all, "Saving…" while the POST runs). Strips: Chain/Continent 🟩 per step, 🟥 the miss, ⬛ not reached; Minefield 🟩 found, 🟥 per wrong pick, ⬛ not found; Kings 🟩 right spot, 🟨 right country wrong spot, 🟥 wrong; Higher or Lower 🟩 per correct (max 20), 🟥 the miss.
    - Fail reasons rewritten without dashes: "X is from Y. You needed a player from Z.", "\"name\" isn't in the PL database."
    - Lobby/setup: only the hex swaps needed for the acceptance grep (Start Game is now a lime pill, selected difficulty has a lime border). The rest of the lobby is proposal 005.
  - Checks: `npx tsc --noEmit` exit 0. `npx eslint components/AroundTheWorld.tsx components/AtwUi.tsx`: 11 problems (8 errors, 3 warnings), all pre-existing `no-explicit-any` on map callbacks and unused vars; main has 25 (15 errors, 10 warnings). `grep "#dc2626\|#2a3d5e\|#4a5568"` in AroundTheWorld.tsx: 0.
  - Script `agents/builder/log/scripts/atw-result.mjs <base> <out> mobile|desktop [daily]` (env ONLY=minefield,continent,chain,ranking,higherLower) plays each mode to its end with every non-GET /api call answered locally. Branch, all 5 modes, 390x844 and 1440x900: overflow 0 (also 0 at 360), HUD on every play screen, map 358x439 (mobile) / 704x680 (desktop), every end screen has Share; red elements 0, ❌/💀/👍/🔥/⚡ 0. Mobile share stub got e.g. `{title:"Around the World", text:"Around the World · Kings of the Continent\n🟨🟨🟨🟨🟨🟨🟨🟥🟨🟥 40/100", url}`; desktop clipboard got the same plus `localhost:3101/around-the-world`, button read "Copied". Daily (Chain, Kings, Higher or Lower at 390): share text ends "· Daily", Save showed the leaderboard with 2 rows and "(you)". Main, same script: map 348x261 (mobile) / 518x389 (desktop), red elements 1 to 7 per screen, no Share on any end screen. Main also had 0 page overflow at 390; the cut-off in the review was inside the HUD tiles.
  - Screenshots: `agents/builder/log/evidence/ui-reviewer-017/before/` (main :3000) and `after/` (branch :3101): `<mode>-play|mid|end|end-full-mobile|desktop.png`, plus `after/daily-<mode>-*-mobile.png` and `daily-<mode>-saved-full-mobile.png`. Demo: `demo.png` (Kings result at 390), `demo.webm` (Higher or Lower free play to Share, ~15s).
  - Not checked: Continent and Minefield daily end screens (same component, untested), a full clear in any mode (scripts only reach losses; the success colour path is untested), a real phone share sheet.
  - Not auto-merge: diff is over 200 lines. Ben merges. Over to UI Reviewer to verify.
- 2026-12-02: verified by UI Reviewer (run 2026-12-02-verify-017). Branch `agent/ui-reviewer-017-atw-result` at 79e08a5, run on :3103.
  - Ran `agents/builder/log/scripts/atw-result.mjs` for all 5 modes: free play at 390x844 and 1440x900, daily at 390x844. Non-GET /api answered locally, so nothing was written. Also ran `agents/ui-reviewer/log/scripts/atw-daily-play.mjs`, which waits for the daily HUD, because the builder script screenshots daily "play" while the lobby is still showing.
  - Acceptance list, all pass:
    - Overflow is 0 at 390, 360 and 1440 in every mode, in play and on the end screen.
    - The same top bar ("← Modes", muted Restart) and 3-cell HUD strip show in all 5 modes, free and daily. Daily hides Restart.
    - Map is 358x439 at 390x844 (52% of the height) and 704x680 at 1440x900, with the side column at 360.
    - Every end screen (5 free at both sizes, 5 daily) has a lime "Share result" pill with the emoji strip. Mobile goes to Web Share (text checked), desktop copies to the clipboard and the button reads "Copied".
    - Red elements 0. No ❌/💀/👍/🔥/⚡ on play or end screens. Play again and Change mode are secondary pills, and daily shows only "More modes".
    - grep for `#dc2626|#2a3d5e|#4a5568` in AroundTheWorld.tsx finds 0.
    - The daily leaderboard renders with "(you)" after Save, matching 012.
  - Design system: HUD cells match "Score panel / HUD" (paper-2, label 11/700 muted, value 18/800). The result stack matches "Result and share cards": eyebrow, 64/800 score, plain sub line, share, strip, then the breakdown card with 48px rows. Ink stays neutral on partial scores. Desktop result splits into 2 columns.
  - Evidence: `agents/ui-reviewer/log/evidence/2026-12-02-verify-017/` (`<mode>-play|mid|end|end-full-mobile|desktop.png`, `daily-<mode>-end*`, `daily-<0..4>-play-real-mobile.png`). Builder demo.png present.
  - P3 nits, none blocking (later tasks, not this branch):
    1. Some countries have no flag in result rows (Eritrea, Tanzania, Zambia, Estonia, Moldova). The `FIFA_TO_FLAG` map is unchanged from main, so this is a data gap that already existed.
    2. The desktop Minefield HUD Category cell truncates long clubs ("Scored for Bournemo…"). The objective line above shows the full name, so it reads fine.
    3. The Continent objective says "1179 pl appearances" in lower case. It should be "PL".
  - Not checked: a full clear (the success colour path), a real phone share sheet, or the full-page screenshot with the sticky site header drawn mid-page (a screenshot artifact; the viewport shots are clean).
  - Ready for Ben to merge (over 200 lines, so no auto-merge).
