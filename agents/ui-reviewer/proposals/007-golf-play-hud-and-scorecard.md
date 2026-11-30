# Golf play: HUD and mini scorecard use 9 to 10px labels at 25 to 40% white and four different number styles
status: approved
severity: P2
type: ui
area: golf-solo
source: ui-reviewer · run 2026-11-28-1722
change: Golf HUD and scorecard text is bigger and easier

## Problem
The strip above and beside the hole is the part of the game a player reads on every shot, and it is the hardest to read:
- Labels are 9 to 10px at `rgb(255 255 255 / .25)` to `/ .4)`: "HOLE 1 · PAR 4" (`components/FootballGolf.tsx:3543`, 2.2:1 contrast), "PICK UP TO 3 PLAYERS" (`:3714`, 2.2:1), scorecard "HOLE / PAR / SCORE" (`:4306-4308`, 3.6:1), "OVERALL" (`:3762`, 3.2:1). All fail AA.
- Numbers use four styles: "Shot 1 · 455 yds" 22/900, "E" 28/900, scorecard 11/600, in-flight counter 40/900. Only the in-flight counter uses `tabular-nums`, so "455 yds" jitters as it counts down.
- Status colours are raw values: amber `#f59e0b` ("Max 300 yds", "In bunker"), `#ef4444` and `#22c55e` for over/under par, `#94a3b8` for even in tournament mode and `white` for even elsewhere.
- The `?` rules button is 22x22px (`:3774`), at 30% white. Under the 44px touch minimum and easy to miss.
- The current-hole marker in the scorecard is a 2px 50% white line on top of the column, barely visible (`play-empty-mobile.png`).
- Desktop: the whole play area is a 560px column (`:3400`) with nothing in the other 880px. Acceptable for now (the hole needs the height), but the HUD should not look smaller on desktop than on mobile, and today it is the same 10px.

Scores today (gameplay outside the hole): consistency 3, quality 3.

## Evidence
1. Open `/football-golf` at 390x844 with `golf_rules_seen` unset, Solo round, Augusta, 3 holes, Tee Off, Got it.
- `agents/ui-reviewer/log/evidence/2026-11-28-1722/play-empty-mobile.png`, `play-picks-mobile.png`, `shot-result-mobile.png`
- Desktop: `agents/ui-reviewer/log/evidence/2026-11-28-1722/play-empty-desktop.png`, `play-picks-desktop.png`
- Contact sheet: `agents/ui-reviewer/log/evidence/2026-11-28-1722/sheet-play-mobile.png`
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Score panel / HUD", "Pills, tags, badges", type scale rows "Eyebrow / pill" and "Big number", colour roles (`design-system.md` sections 1.4, 2.2, 5). Use the `components/ui` kit and Tailwind tokens from proposal 001 if built; otherwise the same values inline.

**Protected:** `CourseView`, its wrapper `<div style={{flex:1,minHeight:0,position:'relative'}}>` (`:3781`), the two-column row and the `flex:13` / `flex:7` split (`:3538`, `:3757`) keep their size and position. The right-panel header keeps `height:72` (`:3759`) and the `Scorecard` keeps its total height (3 rows of 20px plus 6px padding). Every change below is colour, font weight, letter spacing or a value that keeps the same box. The calibration check (`agents/builder/proposals/001-golf-calibration-check.md`) must pass at both viewports, and the hole box must match `main` within 1px.

1. **Labels** (`:3543`, `:3714`, `:3762`, scorecard label column `:4306-4308`): 10/700 uppercase, letter-spacing 0.08em, colour `--color-muted` (5.9:1). Same font size as today, so no height change.
2. **Numbers:** add `font-variant-numeric: tabular-nums` to "Shot N · X yds" (`:3553`), the overall score (`:3767-3771`), scorecard cells and `ScoreCell` (`:4217`). Weight 800 everywhere (900 today), tracking -0.03em on the 22px and 28px numbers.
3. **Status colours:** add `--color-warning: #f59e0b` to `app/tokens.css`. "Max 300 yds" and "In bunker" use it. Over par `--color-error`, under par `--color-success`, even `--color-ink` in every mode (drop `#94a3b8` in tournament mode; the tournament name above it stays gold `#c9a84c`).
4. **Current hole in the scorecard:** the current column's number cell gets a `rgb(255 255 255 / .08)` fill, radius 4 (`--radius-2xs`), `ink` 800, and the 2px top line becomes `--color-accent-2` at full opacity. Width stays `COL_W` 28.
5. **Rules button** (`:3774`): keep the 22px visible circle, add an invisible hit area to 44x44 (`::before` with `inset:-11px`, or padding with negative margin) so the box size in layout is unchanged. Colour `--color-muted`, border `rgb(255 255 255 / .16)`, `aria-label="How to play"`.
6. **Hairlines:** every `rgb(255 255 255 / .05)` and `/ .07)` divider in the left panel uses `--color-rule`.
7. **Desktop (1440x900):** no layout change in this proposal. Label and number sizes are the same as mobile.

States:
- Solo: as above.
- Tournament: overall label and name gold `#c9a84c`, score colours as point 3.
- H2H and team modes: the centre "AS / 1 UP" block and the player lines are being redesigned by UX Tester 002 (built), 003 (in progress) and 004 (approved). This proposal does not change them. When those land they should use the same label style (point 1) and number style (point 2); 002's "YOU" pill already matches the pill spec. If UX 003's 44px turn banner goes in, it sits above the two-column row; that vertical shift is UX 003's to check against calibration, not this proposal's.
- Loading players: "Loading players…" (`:3715`) to `--color-muted` 12px. Unchanged position.

## Acceptance check
- At 390x844 and 1440x900, every text label in the HUD, scorecard and left panel computes to a colour with at least 4.5:1 contrast on `#0a0f1e` (check with `getComputedStyle`).
- "Shot N · X yds", overall score and scorecard numbers compute `font-variant-numeric: tabular-nums`.
- The `?` button's hit area is at least 44x44 (`elementFromPoint` 10px outside the visible circle still hits it).
- Calibration check passes on both viewports; hole box bounding rect equals `main`'s within 1px on Augusta 1, Pebble 1 and Wii 1.
- Before/after screenshots of `play-empty` and `shot-result` at both viewports in the branch notes.

## Updates

### 2026-11-29 (PM run 2026-11-29-1833)
Not a duplicate. Build after the H2H HUD set (ux-tester 004/005/006) lands, since all edit `FootballGolf.tsx:3402-3780`. Adds `--color-warning` that 010 needs, so 007 before 010. Note: ux-tester 003 was built with a 29px banner replacing the picks row, not 44px, so the vertical-shift caveat in States no longer applies if Ben OKs that.
