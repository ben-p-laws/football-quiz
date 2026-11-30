# Golf play: player autocomplete shows nothing on no match, highlights in red, and its rows are 35px tall
status: approved
severity: P2
type: ui
area: golf-solo
source: ui-reviewer · run 2026-11-28-1722
change: Player search says when nothing matches, no red highlight

## Problem
Picking players is the main action in golf, done 3 times a shot. The picker (`PlayerInputRow`, `components/FootballGolf.tsx:4355-4395`) is off the design system and has gaps:
- **No empty state.** Typing a name that matches nobody ("Zzqx") shows nothing at all, so the player can't tell a typo from a slow load (`ac-nomatch-mobile.png`).
- **Hover highlight is red** (`rgba(220,38,38,0.2)`, `:4378`), the colour the rest of the site uses for errors. On touch the last-hovered row stays red after you lift your finger (`ac-open-mobile.png`, "Abdul Fatawu Issahaku").
- **Rows are 35px tall** (`padding 9px 12px`, 13px text), under the 44px touch minimum, inside a list of 8 similar names.
- **No match highlight.** "Sa" matches "Aaron Wan-Bis**sa**ka" with nothing showing why.
- **Dropdown is navy `#1e2d4a`**, radius 8, no border: a one-off colour (also used by the shot result panel).
- **Pick rows:** empty rows are 1.5px `/ .12` outlines with grey placeholders; picked rows are green fills. Inactive rows (Player 3 before Player 2 is picked) look the same as active ones apart from a class. The `×` clear button is 16px text with ~24px hit area at 30% white.
- **"Take Shot"** is green `#22c55e` (`:3735-3747`), a fifth primary colour on the golf screens (lobby green, daily blue, result red, rules green). Disabled state is a hairline outline at 30% white that reads like a separate empty row (`play-empty-mobile.png`).
- **Error text** "`inputError`" is `#dc2626` 12px on navy (`:3732`), 3.9:1.

Scores today: consistency 2, quality 3.

## Evidence
1. `/football-golf` at 390x844, Solo round, Tee Off, Got it. Type "Sa" in Player 1, then "Zzqx".
- `agents/ui-reviewer/log/evidence/2026-11-28-1722/play-empty-mobile.png` (empty rows, disabled Take Shot)
- `agents/ui-reviewer/log/evidence/2026-11-28-1722/ac-open-mobile.png` (dropdown, red row)
- `agents/ui-reviewer/log/evidence/2026-11-28-1722/ac-nomatch-mobile.png` (no feedback)
- `agents/ui-reviewer/log/evidence/2026-11-28-1722/play-picks-mobile.png` (3 picked, Take Shot enabled)
- Desktop: `agents/ui-reviewer/log/evidence/2026-11-28-1722/ac-open-desktop.png`, `ac-nomatch-desktop.png`, `play-picks-desktop.png`
- Viewports: 390x844, 1440x900

## Proposed change
Design system: "Autocomplete", "Pick rows", "Inputs and selects", "Buttons" (`design-system.md` section 5). Use `components/ui` from proposal 001 if built (`Input`, `Button variant=primary`); otherwise the same values inline.

**Protected:** the left panel keeps `flex:13` and its bottom section keeps `flex:1` (`:3587`), so its height does not depend on content. Nothing here may change the two-column row, the right panel or `CourseView`. The dropdown is `position:absolute` and overlays content, so its size does not affect layout. Pick-row height must stay what it is today (38px: 16px text + 9px padding + 1.5px border) so the left panel content does not grow; the 44px target in point 3 comes from the row gap, not a taller box. The calibration check must pass at both viewports.

1. **Dropdown** (`:4374`): fill `--color-paper-3`, 1px `--color-rule` border, radius 12, floating shadow `0 24px 50px -16px rgb(0 0 0 / .6)`, `max-height: 5.5 rows` with scroll, top offset 4px.
2. **Rows:** min-height 44px, padding 0 14px, 14/600 `--color-ink-2`; matched substring `--color-ink` 800. Divider `--color-rule`. Highlighted row (hover, keyboard focus, or the first row by default): `rgb(255 255 255 / .06)` fill plus a 2px `--color-accent-2` bar on the left. No red anywhere.
3. **Pick rows** (`:4367`): radius 12 (`sm`), keep the 9px 12px padding and 16px text (stops iOS zoom).
   - Empty and active: `--color-paper-3` fill, 1px `rgb(255 255 255 / .12)` border, placeholder `--color-muted`.
   - Empty and inactive (previous row not picked): dashed 1px `rgb(255 255 255 / .12)` border, transparent fill, placeholder `rgb(255 255 255 / .35)`, `aria-disabled`.
   - Focused: border `--color-accent-2` plus 3px `oklch(88% .195 115 / .2)` ring.
   - Picked: fill `rgb(255 255 255 / .05)`, 1px `rgb(255 255 255 / .08)` border, name `--color-ink` 700 (the `.pvPick` row from the landing preview). Keep a small `--color-success` check before the name so "picked" still reads at a glance.
   - Clear `×`: 44x44 hit area via negative margin, glyph 18px `--color-muted`, hover `--color-ink`, `aria-label="Clear player N"`.
4. **Keyboard:** ArrowUp/ArrowDown move the highlight, Enter picks, Escape closes. `role="combobox"` on the input, `role="listbox"`/`option` on the list, `aria-activedescendant` on the highlighted row.
5. **Empty state:** when the input has 2+ characters and there are no suggestions (and names have loaded), show one non-interactive row in the dropdown: "No players match "Zzqx"" in `--color-muted` 13/500, 44px.
6. **Loading state:** while `namesLoading`, the dropdown shows 3 skeleton rows (`rgb(255 255 255 / .06)` bars, 44px) in place of the current centred text line.
7. **Take Shot** (`:3735-3747`): primary button (lime `--color-accent-2`, `--color-accent-ink` text, pill, 15/800, keep `padding 12px 0` so the height is unchanged). Disabled: `rgb(255 255 255 / .08)` fill, no border, `rgb(255 255 255 / .35)` text. "In flight…" keeps the disabled look. Drop the `⛳` emoji from the label (UI icon rule). If Ben picks green over lime for the primary (open question from run 2026-11-28-1417), it is the `primary` token only.
8. **Error** (`:3732`): `--color-error` 12/600.
9. **Play-along inputs** (H2H waiting, `:3638-3710`): same component and states. UX Tester 003 (in progress) adds a dashed border and a "PRACTICE" tag to these; use the dashed inactive style from point 3 for that, so the two specs agree.

Desktop: identical, rows are 44px with mouse too. The dropdown width follows the input.

## Acceptance check
- Typing "Zzqx" shows "No players match "Zzqx"".
- No red appears in the picker at any state; hovering or arrowing shows the lime bar.
- Each suggestion row is at least 44px tall (`getBoundingClientRect`).
- Arrow keys plus Enter pick a player without a mouse.
- Left panel height and hole box bounding rect unchanged vs `main` at 390x844 and 1440x900; calibration check passes.
- Before/after screenshots of `ac-open`, `ac-nomatch`, `play-empty`, `play-picks` at both viewports in the branch notes.

## Updates

### 2026-11-29 (PM run 2026-11-29-1833)
Not a duplicate. Point 9 agrees with ux-tester 003 as built (dashed border, PRACTICE tag). Take Shot colour (point 7) waits on Ben's lime/green decision. Build after 007 (same panel, same tokens).

- PM 2026-11-29 18:55: Ben decided. Primary = **lime** (`--color-accent-2`), the option with least friction: every approved UI proposal is already specced in lime and the landing page uses it. Green `#22c55e` stays for "you"/success (ux-tester 002 as built), red for errors only. Brand red = `#E3232C` (already in `app/tokens.css:3` and the kit). No longer blocked.
