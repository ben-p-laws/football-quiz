# Tenables: the daily has no share button, a loss paints the whole board red, and a win says "You found all 10" twice
status: verified
severity: P1
type: ui
area: tenables
source: ui-reviewer · run 2026-12-01-1959
change: Tenables daily gets a result card with a Share button and an emoji strip

## Problem
`/tenables` (`components/TenableQuiz.tsx`), daily quiz, in play and at the end:
- **No way to share the daily.** Only "Build your own" has a Share button (`:486`, link copy). A daily win or loss ends with a banner and a 🔄 Replay button, nothing to send a friend. Tenables is a daily puzzle with a score out of 10, the shape that spreads by people posting their result; today it can't.
- **Loss = red wall.** On a loss every missed answer is revealed as a red row (`rgba(239,68,68,.2)` fill, red border and text, `:620-640`), plus a red "❌ No lives left!" banner (`:367`, `:529-537`) and a red-outlined Replay (`:589`). 8 of 10 rows red on a 2/10 day (`lose-mobile.png`). Missed answers are information, not errors. Red is `--color-error`.
- **Win says it twice.** Banner "🏆 Amazing! You found all 10!" (`:380`) and a second card with a 36px 🏆 and "You found all 10!" (`:596-608`). No score, no lives line in the banner.
- **The score is 12px.** "2/10" sits at 12/600 `#8899bb` next to a 120px bar (`:519-524`). It is the result, and it's the smallest text on screen.
- **Off-token everywhere.** Header band `#111827` with `#1e2d4a` border (`:407`), 11px date select and mode pills on `#1e2d4a`, red `#dc2626` "Guess" button (`:555`), suggestions on `#111827` (`:561`). Rank numbers 11px `#4a5568` on `#0a0f1e` (`:617`), about 2.3:1.
- **Emoji UI:** ❤️ lives at 0.2 opacity for lost ones (`:517`), 🎲 🛠 🔄 🏆 ❌ in controls and messages.
- Desktop 1440: a 680 column; the win card pushes the answers below the fold (`win-desktop.png`).

Scores today: consistency 2, quality 2 (in-play 2/3, end screens 2/1).

## Evidence
1. `/tenables` at 390x844, daily (Today). Script `agents/ui-reviewer/log/scripts/tenables.mjs <base> <out> mobile|desktop` reads the quiz from `/api/tenables` and plays it: first screen, 1 right + 1 wrong, all 10 (win, 1 life lost), 2 right then 3 wrong (lose). Tenables writes nothing to the server (daily state is `localStorage`), so this is safe.
- `agents/ui-reviewer/log/evidence/2026-12-01-1959/tenables/first-mobile.png`, `suggest-mobile.png`, `mid-mobile.png`, `win-mobile.png`, `win-full-mobile.png`, `lose-mobile.png`, `lose-full-mobile.png`, same at `-desktop`. Contact sheet `sheet-mobile.png`.
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Result and share cards" (header, result card, share block, tier and "breakdowns are rows in one card" rules), "Buttons", "Inputs and selects", "Autocomplete", "Segmented control", "Progress bar", colour roles 1.4 (`design-system.md`). Page shell and NavBar per proposal 004; this proposal only covers the play area and end state. Primary = lime `--color-accent-2`.

**Header (all states).** Drop the `#111827` band. Screen header standard: eyebrow "TENABLES · DAILY" (or "RANDOM" / "BUILD YOUR OWN") 11/700 uppercase `--color-muted`; title = quiz label 22/800 `--color-ink`; description 14/500 `--color-muted`. Under it a segmented control "Daily · Random · Build your own" (no emoji), 40px. The date select moves inside Daily as a text button "Today ▾" 13/600 `--color-muted` to the right of the eyebrow, opening the same 14-day list.

**Status row.** Left: score "2/10" 20/800 tabular `--color-ink` with "found" 13/500 `--color-muted`. Right: lives as three 10px dots (filled `--color-ink`, lost = 1px `--color-rule` ring), label "3 lives" 13/600 `--color-muted` for screen readers and sight. Below, the standard progress bar full width (6px, `--color-success` fill on `rgb(255 255 255/.08)`).

**Input.** Standard input (48px, radius 12) and a primary lime "Guess" pill (disabled style when empty). Suggestions use the Autocomplete component (as in 008): `--color-paper-2`, 44px rows, 15/600 `--color-ink-2`, matched part 800 `--color-ink`, full input width. Feedback replaces the coloured banners with one toast-style line under the input, 14/600: right = "Lucas Leiva · #3" `--color-success` with check icon; wrong = "Not in the top 10 · 2 lives left" `--color-ink-2` plus the input shake (keep `:397`); already guessed = `--color-muted`. Auto-hide after 2.5s.

**Answer board: one card, ten rows** (`--color-paper-2`, radius 16, 1px `--color-rule`, rows 48px, dividers `--color-rule`). Rank 13/800 tabular `--color-muted`, width 24. Hidden: "?" 15/700 `--color-muted` and the value 14/800 tabular `--color-muted` (values stay visible as the clue, as today). Found: name 15/700 `--color-ink`, value 14/800 `--color-success`, the bar fill `--color-success` at `/.14` with the existing slide-in. Revealed after a loss/give up: name 15/600 `--color-muted`, value `--color-muted`, no fill, no red. Clues ("ENG · Liverpool") 12/500 `--color-muted` on a second line inside the row (row grows to 56px) instead of inline 10px.

**Controls.** "Show clues" secondary pill and "Give up" text button (`--color-muted`). No 🔄; "Replay" only on Random/Custom (as secondary pill).

**End state (win, loss, give up): result block above the board,** replacing the banner and the win card:
1. Eyebrow "DAILY · 1 DEC" 11/700 uppercase `--color-muted`; big number "10/10" 64/800 tabular (`--color-success` on 10/10, `--color-ink` otherwise; no red, per "scores with no win or lose"); sub line 14/500 `--color-muted`: "All 10 found · 1 life lost" / "8 to go next time" / "Gave up at 4/10".
2. Primary lime pill "Share result" full width 48px, Web Share API on touch (`navigator.share({ title, text, url })`), clipboard elsewhere with in-button "Copied" for 2s (same logic as golf `DoneScreen` in 012). Text:
   `Tenables 1 Dec · Liverpool — Yellow Cards\n🟩🟩⬛⬛🟩⬛⬛⬛⬛⬛ 3/10\ntopbinsfooty.com/tenables` (one square per rank, 🟩 found, ⬛ missed).
3. The emoji strip preview under the button, 20px, centred, and one line 13/500 `--color-muted`: "Same 10 for everyone today. New one at midnight."
4. Secondary pill "Play a random one" (switches to Random).
Then the answer board below. At 390x844, the score, Share and the strip are visible without scrolling.

**Desktop 1440x900.** 960 container, two columns: left 420 (header, status, input or result block, controls), right 1fr the answer board. Whole board visible at 900 tall.

States: loading (keep `LoadingAnimation`), in play with 3/2/1 lives, right/wrong/already-guessed feedback, suggestions open, win 10/10 with 0 and with 1-2 lives lost, loss, give up, clues on/off, daily from a past date (eyebrow shows that date; share text uses it), random, custom (keep its existing Share link, restyled as the secondary pill "Share this quiz").

## Acceptance check
- Daily win, loss and give up all show the result block with a "Share result" pill; on mobile it opens the share sheet, on desktop it copies and shows "Copied".
- Share text has the quiz label, the 10-square strip and the score.
- No red fills or red text on a loss; revealed answers are `--color-muted`. No `#dc2626`, `#111827`, `#1e2d4a`, `#4a5568` left in `TenableQuiz.tsx`.
- Only one "found all 10" message on a win.
- At 390x844 after a loss, the big score and Share are above the fold.
- Rank numbers and every other text at least 4.5:1.
- Before/after at 390x844 and 1440x900: first, mid-play, win, loss.

## Notes for the PM
- P1 because of the goal: a daily with a /10 score and no share button is the cheapest new-player gap on the site. It's mostly UI; the only logic is building the share text from `guessed`.
- No UX Tester proposal covers Tenables. Game Designer ideas mention it only in passing.

## Updates
- 2026-12-02: built by Builder (run 2026-12-01-2358).
  - branch: `agent/ui-reviewer-016-tenables-result` (1 commit, d16ddcd, off main e91afd9). Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ui-reviewer-016-tenables-result`.
  - What changed (`components/TenableQuiz.tsx` only, +335/-248): screen header (eyebrow, 22/800 title, description) with the date as a "Today ⌄" text select; segmented control Daily · Random · Build your own (40px); status row (score 20/800 + "found", three life dots + "N lives"), 6px success progress bar; 48px input + lime Guess pill; autocomplete on `paper-3` with 44px rows and bold match; one feedback line under the input (success with check / ink-2 / muted), auto-hides after 2.5s; answer board is one `paper-2` card of ten 48px rows (56 with clues, clue on a second line); revealed answers muted, no red anywhere. End state (win, loss, give up): result block with eyebrow "DAILY · 2 DEC", 64/800 score (success on 10/10, ink otherwise), sub line, "Share result" (Web Share on touch, clipboard + "Copied" elsewhere), emoji strip, midnight line, "Play a random one". Random end: primary "New challenge" + Replay; Custom keeps "Share this quiz" as secondary pill. Desktop: 960 container, 420px left column + board on the right.
  - Removed: daily Replay (proposal: "Replay only on Random/Custom"), so `clearDailyState`/`replayDaily` are gone. A finished daily stays finished.
  - Small additions not in the spec: picking an already-found name from suggestions shows "X is already found" (muted); on a past date the line under the strip reads "The daily from 30 Nov. Today's is waiting." instead of "Same 10 for everyone today".
  - Checks: `npx tsc --noEmit` exit 0. `npx eslint components/TenableQuiz.tsx`: 1 error (`dp` prefer-const at :75, pre-existing; main had 1 error + 2 warnings). No `#dc2626`, `#111827`, `#1e2d4a`, `#4a5568`, red rgba or ❤️/🔄/🏆 left in the file (grep).
  - Script `agents/builder/log/scripts/tenables-result.mjs <base> <out> mobile|desktop` (first, suggest, mid, win, lose, give up, clues): on the branch, at 390x844 and 1440x900, win/loss/give up all have `tq-score` and `tq-share` above the fold (mobile Share bottom 447px), 0 red elements (main: 34 on a loss), "found all 10" appears 0 times (main: 2). Mobile share stub got `{title:"Tenables", text:"Tenables 2 Dec · Man City — Appearances\n🟩⬛⬛⬛🟩⬛⬛⬛⬛⬛ 2/10", url}`; desktop clipboard got the same plus `localhost:3101/tenables`, button showed "Copied". `tenables-modes.mjs`: past date (30 Nov) eyebrow and share text use 30 Nov; Random end has no Share, has Replay; Custom has "Share this quiz".
  - Screenshots: `agents/builder/log/evidence/ui-reviewer-016/before/` (main :3000) and `after/` (branch :3101): first, suggest, mid, win, lose, giveup (+ `-full`), at `-mobile` and `-desktop`; plus after `pastdate-`, `random-`, `random-end-`, `custom-`, `custom-empty-mobile.png`. Demo: `demo.png` (loss at 390), `demo.webm` (daily loss to Share, ~15s).
  - Not checked: a real share sheet on a phone (stubbed `navigator.share`); NavBar/page shell is proposal 004's scope and unchanged.
  - Not auto-merge: P1 and 583 changed lines. Ben merges. Over to UI Reviewer to verify.
- 2026-12-02: verified by UI Reviewer (run 2026-12-02-0014). Branch on :3103, worktree `top-bins-worktrees/agent/ui-reviewer-016-tenables-result` at d16ddcd.
  - Acceptance, all pass, run by me: daily win, loss and give up show the result block. At 390 the score ends at 354px and Share at 447px; at 1440 they end at 344px and 438px. Mobile Share calls `navigator.share` (stubbed) with "Tenables 2 Dec · Man City — Appearances
🟩⬛⬛⬛🟩⬛⬛⬛⬛⬛ 2/10" plus the url. Desktop copies the same text plus the url, and the button shows "Copied". 0 red elements, "found all 10" appears 0 times on a win, and none of `#dc2626/#111827/#1e2d4a/#4a5568` or ❤️🔄🏆❌ are left in the file.
  - Contrast, from tokens resolved to sRGB (`log/scripts/token-contrast.mjs`): muted on paper 5.89, muted on paper-2 6.01 (rank numbers, revealed answers, clues), success on the found row 7.90, ink on lime 13.68. 11px is used only for the eyebrows the spec asks for.
  - Modes (`tenables-modes.mjs`): past date shows "30 Nov ⌄", eyebrow "DAILY · 30 NOV", share text uses 30 Nov. The Random end has "New challenge" + Replay and no Share. Custom has "Share this quiz".
  - Against design-system.md: header, segmented control, status row with dots, input + lime pill, Autocomplete (44px rows, bold match), one feedback line, single paper-2 board card, desktop 420 + board with the whole board above 900. Matches the spec.
  - Nit, not blocking (P3, follow-up if wanted): a found row's success fill is as wide as its value bar, so on lower ranks a dark strip shows behind the number (`lose-desktop.png` row 5). A full-width fill would read cleaner.
  - Not checked: a real phone share sheet.
  - Screenshots: `agents/ui-reviewer/log/evidence/2026-12-02-0014/verify-016/` (first, suggest, mid, win, lose, giveup, giveup-clues at mobile and desktop; pastdate, random, random-end, custom at mobile). Builder demo.png present.
