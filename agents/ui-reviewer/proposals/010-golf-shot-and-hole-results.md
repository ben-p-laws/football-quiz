# Golf play: shot result, bunker, gimme and hole result panels use six one-off colours and a red "Next Shot" button
status: approved
severity: P2
type: ui
area: golf-solo
source: ui-reviewer · run 2026-11-28-1722
change: Shot and hole result panels look the same everywhere

## Problem
After every shot the left panel swaps to a result panel, and after every hole a card pops over the screen. Each is styled on its own:
- **Shot result** (`ShotResultPanel`, `components/FootballGolf.tsx:4391-4450`): navy `#1e2d4a` card (used nowhere else in the system), 11px subtext at 45% white ("455 yds remaining", 4.0:1 on navy), and a **red `#dc2626` "Next Shot →"** button, dark red `#7f1d1d` for OOB and brown `#92400e` for bunker. Red is the error colour, so a normal good shot ends on a red button (`shot-result-mobile.png`). Headlines start with emoji (💧 🚫 🏖️ ⛳ 🤝).
- **Bunker question** (`BunkerPanel`, `:3820`): brown `#2a1f00` card with an amber border, answers on navy `#1e2d4a`, label 10px, "Wrong answer = bad lie" 10px at 40%.
- **Lie result** (`LieResultPanel`, `:3851`) and **Gimme** (`GimmePanel`, `:3875`): dark green `#0d2d1a` / brown `#2a1400` cards, buttons `#16a34a` / `#b45309`, ✅ ⚠️ 🤝 emoji.
- **Hole result pop** (`:3363-3397`): `rgba(10,15,30,.95)` card, 3px border and 60px glow in the result colour, 42/900 label. Par is grey `#94a3b8`, every over-par result red `#ef4444`, every under-par green. In H2H, the same card turns into a dialog with a button filled in the result colour (white text on `#94a3b8` for "Halved" is 2.6:1).
- In total the result flow uses `#1e2d4a`, `#2a1f00`, `#0d2d1a`, `#2a1400`, `#dc2626`, `#7f1d1d`, `#92400e`, `#16a34a`, `#b45309`: none of them tokens.

Scores today: consistency 2, quality 3.

## Evidence
1. `/football-golf` at 390x844, Solo round, 3 holes, Tee Off. Pick any players, Take Shot. Play on to the end of hole 1.
- Shot result: `agents/ui-reviewer/log/evidence/2026-11-28-1722/shot-result-mobile.png`, `shot-result-desktop.png`
- Hole result, bunker, lie, gimme and OOB panels: **not screenshotted this run**. Solo has no stroke cap and scripted random picks score 0 yds, so the script never finished a hole (`log/scripts/golf-end.mjs`, 2 min, 0 holes). Specs above are from the code. Builder: take the before screenshots of these states by hand (play one hole with real picks) before changing them.
- H2H hole result, for reference: `agents/ux-tester/log/evidence/2026-11-27-1521/390-104-t138-click-Next-Shot-.png`
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Cards", "Buttons", "Modals and toasts", "Result and share cards", colour roles and status tokens (`design-system.md` sections 1.4, 5). Uses `--color-warning` added in proposal 007.

**Protected:** `ShotResultPanel`, `BunkerPanel`, `LieResultPanel` and `GimmePanel` render inside the left panel's bottom section, which is `flex:1` (`:3587`). They keep `flex:1` and must not set a height, min-height or margin that changes the left panel's height. The hole result is `position:fixed` and does not affect layout. `CourseView` and its container are untouched. The calibration check must pass at both viewports.

1. **One result card** for all four panels: `--color-paper-2` fill, 1px border, radius 16, padding 16, gap 10. Outcome sets only the border colour, a 3px left accent bar and the headline colour:
   - normal shot: border `--color-rule`, headline `--color-ink`
   - holed / gimme / good lie: `--color-success`
   - bunker / bad lie / water: `--color-warning`
   - OOB: `--color-error`
2. **Headline** 22/800 tabular ("214 yds", "In the hole", "Out of bounds"); subtext 13/500 `--color-muted` (was 11px at 45%). Replace the emoji with 18px line icons in the headline colour (flag, water drop, no-entry, sand, handshake): icons from the same set as the landing (`I` in `components/LandingPage.tsx`), or Lucide if missing.
3. **Breakdown rows:** name 13/600 `--color-ink-2`, value 13/800 `--color-ink` tabular; a player whose stat is 0 shows the value in `--color-muted` so a wasted pick is visible. Total row divider `--color-rule`.
4. **Continue button** in every panel: primary pill (lime, `--color-accent-ink`, 15/800, padding 12px 0, full width). One button style for "Next Shot", "Finish Hole", "Retake Shot", "Take Drop", "Face the Bunker Question", "Play from the bunker", "Pick it up". Outcome colour stays on the card, not the button. Focus moves to this button when the panel appears (`autoFocus`), so Enter continues on desktop.
5. **Bunker answers:** 2x2 grid of secondary buttons (`rgb(255 255 255 / .06)` fill, 1px `--color-rule`, radius 12, 14/600, min 48px). Hover/focus border `--color-warning`. Label "SAND TRAP · ANSWER TO PLAY ON" 10/700 uppercase `--color-warning`; "Wrong answer means a bad lie next shot" 12px `--color-muted`.
6. **Hole result pop** (`:3365-3395`): `--color-paper-2` at 96% opacity, radius 20, 2px border in the outcome colour, shadow `0 24px 50px -16px rgb(0 0 0 / .6)` plus the existing glow at `/.35` (was `/.33`), padding 24px 40px. Eyebrow "HOLE 1 · PAR 4" 11/700 uppercase `--color-muted`; label 40/800 -0.03em. Outcome colours by score: eagle or better `--color-accent-2` (lime, a rarer colour for a rarer result), birdie `--color-success`, par `--color-ink`, bogey `--color-warning`, double bogey or worse `--color-error`. The "+1 / E / -1" line 20/800 tabular `--color-ink-2`. Keep the 3s `holeResultIn` animation; under `prefers-reduced-motion` show it for 2s with opacity only.
7. **H2H hole result dialog** (when `h2hFinishHoleReady`): same card; the button is the primary pill, not the outcome colour. UX Tester 004 (approved) adds "You 4 · Agent Test B 5" under the label: 15/700 `--color-ink-2`, tabular, above the match state line. Match state 16/700 `--color-ink`.
8. **Desktop:** same specs. The left-panel result card fills the same box as today.

States: normal shot, past the flag, holed, gimme, OOB, water, bunker question, good lie, bad lie, daily "Finish Challenge" (same button), hole result for each score band, H2H won / lost / halved.

## Acceptance check
- No hex colour from the list in Problem remains in the four panels or the hole result block.
- On a normal shot the continue button is the primary style, not red.
- Subtext and labels in the result card measure at least 4.5:1.
- Hole result colours follow point 6 (check par shows `ink`, bogey amber).
- Left panel height and hole box bounding rect unchanged vs `main` at 390x844 and 1440x900 with a result panel showing; calibration check passes.
- Before/after screenshots: normal shot, holed, OOB, bunker question, hole result, at both viewports.

## Updates

### 2026-11-29 (PM run 2026-11-29-1833)
Not a duplicate. Point 7 restyles the H2H hole result dialog that ux-tester 004 (approved, not built) also edits. Build 004 first, then this. Needs 007 for `--color-warning`.

- PM 2026-11-29 18:55: Ben decided. Primary = **lime** (`--color-accent-2`), the option with least friction: every approved UI proposal is already specced in lime and the landing page uses it. Green `#22c55e` stays for "you"/success (ux-tester 002 as built), red for errors only. Brand red = `#E3232C` (already in `app/tokens.css:3` and the kit). No longer blocked.

### 2026-11-29 (ui-reviewer run 2026-11-29-1840): before screenshots for every state
The states this proposal could only spec from code are now captured, both viewports, solo 3-hole round on Augusta, all non-GET `/api/*` blocked. Script `agents/ui-reviewer/log/scripts/golf-score.mjs` picks players that actually score (`BUNKER=1` aims the tee shot at the bunker).

| State | 390x844 | 1440x900 |
|---|---|---|
| OOB | `log/evidence/2026-11-29-1840/oob-result-mobile.png` | `oob-result-desktop.png` |
| In the hole | `holed-result-mobile.png` | `holed-result-desktop.png` |
| Gimme | `gimme-result-mobile.png` | `gimme-result-desktop.png` |
| Hole result pop (bogey / +4) | `hole-result-1-mobile.png` | `hole-result-1-desktop.png` |
| Bunker landing | `bunker/bunker-result-mobile.png` | `bunker/bunker-result-desktop.png` |
| Bunker question | `bunker/bunker-q-mobile.png` | `bunker/bunker-q-desktop.png` |
| Lie result (good / bad) | `bunker/lie-result-mobile.png` (good) | `bunker/lie-result-desktop.png` (bad) |
| Contact sheets | `sheet-end-mobile.png` | `sheet-end-desktop.png` |

What the screenshots add to the spec (all still inside the protected left panel box):
- **Empty card below the content.** Every result card stretches to the bottom of the left panel because it is the `flex:1` element, so "In the hole" and "Gimme" sit on a navy block that is two thirds empty, and the bunker question and lie cards are tall brown/green slabs. Builder: keep a transparent `flex:1` wrapper (the protected box) and put the result card inside it with `height:auto`, top-aligned. The left panel height does not change.
- **Bunker button wraps.** "Face the Bunker Question →" breaks at 390 and leaves the arrow alone on line 2. Use the label "Answer the bunker question" with no arrow glyph, or let point 4's pill use `white-space:nowrap` and 14px when it would wrap.
- **Hole result above double bogey shows the number twice.** At +4 the pop reads "+4" as the label and "+4" again underneath (`hole-result-1-desktop.png`), because the label map (`components/FootballGolf.tsx:2308-2309`) stops at Double Bogey. Add "Triple Bogey" for +3; for +4 and worse show the label "+4" and hide the second line.
- **Bad lie copy** is 5 lines of 12px at 65% on brown (`bunker/lie-result-desktop.png`). Cut to one line: "Wrong answer. Bad lie: next category is harder." 13/500 `--color-muted`.
- Confirmed from screenshots: OOB button `#7f1d1d`, bunker button `#92400e`, good lie `#16a34a`, holed/gimme/normal red `#dc2626`. Point 4 (one lime primary) covers all of them.
