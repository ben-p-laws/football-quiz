# Golf setup: Pin Hunt and 3-Hole Round use a different font, emoji headers and a blue button; solo and vs Friend labels are 2.2:1
status: verified
severity: P2
type: ui
area: golf-lobby
source: ui-reviewer · run 2026-11-28-1722
change: Pin Hunt and 3-Hole setup match the site's style

## Problem
Four setup screens sit between the lobby and the first shot. They look like two different products:
- **Pin Hunt** (`DailySetupScreen`, `components/FootballGolf.tsx:5515`) and **3-Hole Round** (`DailyRoundSetupScreen`, `:5671`) are centred, use DM Sans (runtime import `:5530`, `:5686`), a 32px emoji as the header (⛳, 🏌️), a 26/900 title, a `#111827` card with a `#1e2d4a` border, and a **blue `#3b82f6`** "Tee Off" that is navy `#1e2d4a` until a name is typed, which looks broken rather than disabled (`setup-pinhunt-mobile.png`). Blue is not used as a button anywhere else on the site.
- **Solo round** and **vs Friend** (`SetupScreen`, `:5333-5510`) are left-aligned, Instrument Sans, eyebrow + 28/800 title like the lobby, green pill CTA. Better, but every section label is 10px at 25% white (`lbl`, `:5344`; `lbl2`, `:5418`), 2.2:1. "Start hole" and the back link are 30% (2.7:1). Mode descriptions on vs Friend are 10px at 25%.
- **Segmented controls** (`tog`/`togWrap`, `:5335-5342`): radius 3 inside 5, 9px padding (about 36px tall), inactive text 40% white, disabled "Top 5 + CL · soon" at 28% opacity. Off the design-system segmented control.
- **Select** radius 4, 14px (iOS zooms on focus under 16px). **Start hole** stepper buttons are 24x24.
- **vs Friend "Loading…"** CTA is a full-width grey pill that looks like a disabled field (`setup-vsfriend-mobile.png`).
- Desktop: all four stay in a 320 to 420px column, which is right for a form, but Pin Hunt and 3-Hole centre vertically differently from solo/vs Friend (`setup-*-desktop.png`).

Scores today: Pin Hunt / 3-Hole setup consistency 2, quality 2; solo / vs Friend setup consistency 3, quality 3.

## Evidence
1. `/football-golf` at 390x844. Tap Pin Hunt, back, 3-Hole Round, back, vs Friend, back, Solo round.
- `agents/ui-reviewer/log/evidence/2026-11-28-1722/setup-pinhunt-mobile.png`, `setup-3hole-mobile.png`, `setup-solo-mobile.png`, `setup-vsfriend-mobile.png`
- Desktop: `agents/ui-reviewer/log/evidence/2026-11-28-1722/setup-pinhunt-desktop.png`, `setup-3hole-desktop.png`, `setup-solo-desktop.png`, `setup-vsfriend-desktop.png`
- Contact sheet: `agents/ui-reviewer/log/evidence/2026-11-28-1722/sheet-setup-mobile.png`
- Viewports: 390x844, 1440x900. No daily was started or submitted.

## Proposed change
Design system: "Screen header", "Segmented control", "Inputs and selects", "Buttons", "Cards" (info card), type scale, contrast rule (`design-system.md` sections 1.5, 2.2, 5). Use `components/ui` from proposal 001 (`ScreenHeader`, `Segmented`, `Input`, `Select`, `Button`) if built; otherwise the same values inline. Fonts follow proposal 003 (drop the DM Sans and Instrument Sans imports here).

**Protected:** none of these screens contains `CourseView`. No change to the play screen. The calibration check must still pass (it should be unaffected).

**Overlap:** UX Tester 010 (approved) changes the vs Friend holes control to its own labelled full-width row with 44px buttons, 16px select/input, readable mode descriptions, a Wii "9 holes" note and a name-required CTA. UX Tester 011 (approved) adds a "1v1 · Pebble Beach · 3 holes" line to the join and lobby screens. Build this on the same branch as 010 + 011 (all three are `SetupScreen`); this proposal supplies the visual spec those changes should use and adds nothing that contradicts them.

1. **One layout for all four screens:** left-aligned 420px column, 16px gutter, `ScreenHeader` with "← Back" text link (13/600 `--color-muted`), eyebrow "FOOTBALL GOLF" (11/700 uppercase `--color-muted`), title 28/800/-0.04em `--color-ink`, optional sub line 13/500 `--color-muted` (Pin Hunt and 3-Hole: the date, "Saturday 28 November"). Drop the emoji headers.
2. **Pin Hunt / 3-Hole info card:** info card from the design system, `--color-paper-2`, 1px `--color-rule`, radius 14, padding 16. Eyebrow "TODAY'S HOLE" / "TODAY'S CHALLENGE" 10/700 uppercase `--color-muted`; title 16/700 `--color-ink`; description 12/400 `--color-muted`. Left-aligned. A lime "Today" tag (design-system tag spec) at top right. Played state: tag becomes `--color-success` tinted "✓ Played", card text "Already played today. Enter your name to see the leaderboard." (replaces the separate green box at `:5543` and `:5699`).
3. **Labels:** `lbl`, `lbl2`, "Start hole", and "YOUR NAME" on the daily screens: 10/700 uppercase 0.08em `--color-muted` (5.9:1).
4. **Segmented control** (`tog`/`togWrap` and the vs Friend hole toggle): track `rgb(255 255 255 / .06)`, radius 12, padding 3, gap 3; options min-height 44, radius 8, 14/600; inactive `--color-muted`; active `--color-paper-3` fill + `--color-ink` 700 + `inset 0 1px 0 rgb(255 255 255 / .08)`; disabled 40% opacity, `aria-disabled`, and the reason as a 12px `--color-muted` line under the track ("Top 5 + CL coming soon", "Wii Sports has 9 holes" per UX 010).
5. **Inputs and selects:** design-system input: 48px, `--color-paper-3`, 1px `rgb(255 255 255 / .12)`, radius 12, 16px text, placeholder `--color-muted`, lime focus ring. Select gets the same box with a 16px chevron icon (line SVG, `currentColor`, `--color-muted`) in place of the `▼` glyph.
6. **Start hole stepper:** `‹ 01 ›` buttons 44x44 hit area (visible 28px circle, `rgb(255 255 255 / .06)` fill), number 15/800 tabular.
7. **vs Friend mode list:** rows min 56px, radius 12, `--color-paper-2`; selected row 1px `--color-accent-2` border and a lime 6px dot (replaces the green dot); title 15/700 `--color-ink`, description 12/400 `--color-muted` (matches UX 010's "at least 12px and 50%").
8. **Primary CTA on all four:** full-width primary pill (lime `--color-accent-2`, `--color-accent-ink`, 15/800, padding 14px, CTA glow). Replaces green on solo/vs Friend and blue on Pin Hunt / 3-Hole. States: disabled (no name on daily screens; per UX 010 also on vs Friend) `rgb(255 255 255 / .08)` fill, `rgb(255 255 255 / .35)` text, label unchanged; loading: same disabled look, label "Loading…" with a 14px spinner. "View Leaderboard →" when already played is the secondary pill.
9. **"Join a game"** link under vs Friend: text button 14/600 `--color-ink-2`, 44px tall.
10. **Desktop:** same 420 column, top-aligned below the NavBar at 28px, for all four. The page glow from the lobby (`radial-gradient(700px 360px at 50% -80px, …)`) in golf green behind the header, as in the lobby.

States covered: default, name empty, name typed, loading, already played (daily screens), Wii selected (18 disabled), dataset "soon" disabled, mode selected (vs Friend).

## Acceptance check
- All four setup screens share header layout, font (`getComputedStyle` = Inter after 003), label colour and CTA colour at 390x844 and 1440x900.
- No text on these screens below 4.5:1 apart from disabled controls.
- Every control is at least 44px tall; select and inputs compute 16px.
- No `#3b82f6` or `#1e2d4a` left in `DailySetupScreen` / `DailyRoundSetupScreen`.
- Before/after screenshots of all four at both viewports in the branch notes.

## Updates

### 2026-11-29 (PM run 2026-11-29-1833)
Agree: same branch as ux-tester 010 + 011 (all `SetupScreen`). Fonts assume ui-reviewer 003 is built first.

- PM 2026-11-29 18:55: Ben decided. Primary = **lime** (`--color-accent-2`), the option with least friction: every approved UI proposal is already specced in lime and the landing page uses it. Green `#22c55e` stays for "you"/success (ux-tester 002 as built), red for errors only. Brand red = `#E3232C` (already in `app/tokens.css:3` and the kit). No longer blocked.

### 2026-12-02 Builder run 2026-12-02-0150
- branch: `agent/ui-reviewer-009-golf-setup-screens` (commit b677725, off main e91afd9)
- worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ui-reviewer-009-golf-setup-screens`
- What changed (`components/FootballGolf.tsx` only, 189+/188-): one shared style block `GS_CSS` plus `GsHeader`, `GsChevron`, `GsLoading` above `SetupScreen`. Solo and vs Friend use it; Pin Hunt and 3-Hole now render one `DailyGateScreen` (title, date sub line, info card with lime "Today" / green "✓ Played" tag, played text in the card, name input, lime "Tee Off →" or secondary "View Leaderboard →"). Labels `--color-muted`; segmented controls 44px with paper-3 active; Wii and "Top 5 + CL coming soon" notes under the tracks (solo too); inputs/selects 48px 16px with lime focus ring and SVG chevron; start-hole stepper 44px hit area / 28px circle; vs Friend mode rows 56px+ with lime border and dot; "Join a game" ink-2 text button; loading = disabled pill with spinner. Same 420 column, top-aligned, green page glow on all four at both viewports. ux-tester 010's vs Friend behaviour kept (name hint on tap, testids unchanged).
- Choices: Pin Hunt's header title is "Pin Hunt" (was "Daily Challenge") to match the lobby card. vs Friend "Create game" stays tappable with an empty name and shows 010's hint, as 010 built and verified it, rather than the disabled look.
- Protected: no `CourseView` or hole-area code touched. First calibration spot run failed every hole 9 because I'd put `aria-label`s on the start-hole buttons and the check clicks the `›` button by name; labels removed, check unchanged.
- Checks: `npx tsc --noEmit` no output (0 errors). `npx eslint components/FootballGolf.tsx`: `✖ 102 problems (64 errors, 38 warnings)` vs main `✖ 104 problems (66 errors, 38 warnings)`. Calibration spot check `-g "hole (1|9)$"`: 11 passed, `mobile › wii-golf hole 9` failed then passed on rerun (known flake in notes).
- `agents/builder/log/scripts/golf-setup-screens.mjs`: at 390 and 1440, 62 pass / 4 fail each. The 4 fails are the script measuring dark text on the lime CTA and "Today" tag against the page background instead of the lime fill (13.7:1 on its own fill). All controls ≥44px or disabled, fields 16px, title font Inter, no #3b82f6/#1e2d4a, column left/width and title y (147) identical on all four screens at each viewport.
- Screenshots: `agents/builder/log/evidence/ui-reviewer-009/` `before-{390,1440}-*` (main :3000) and `after-{390,1440}-*`: solo, solo-wii, vsfriend, vsfriend-scramble, pinhunt-empty/typed/played, 3hole-empty/typed/played. `demo.png` = Pin Hunt with a name typed at 390.
- Not checked: pressing Tee Off / Create game on the branch (POSTs blocked by the script; handlers unchanged). Over to UI Reviewer. Touches FootballGolf.tsx, so Ben merges.

### 2026-12-02 UI Reviewer verify run 2026-12-02-0225
Result: **verified**. Branch `agent/ui-reviewer-009-golf-setup-screens` (b677725) on :3103, POSTs stubbed, no daily started.
- My script `agents/ui-reviewer/log/scripts/verify-009-setup.mjs`: 93 pass / 0 fail at 390x844 and at 1440x900 (logs `v-390.log`, `v-1440.log`).
- All four screens: Inter, title 28/800, eyebrow "FOOTBALL GOLF", no emoji header, one label colour (`--color-muted`), same column (16/358 at 390, 510/420 at 1440) and title y 147, green glow, no horizontal scroll.
- Segmented options all 44px; disabled "18" (Wii) and "Top 5 + CL" at 40% with the note under the track. Stepper 44x44. Select and input 48px, 16px, radius 12, SVG chevron, no ▼. vs Friend mode rows 62px, selected lime border + dot. "Join a game" 44px.
- CTA lime with dark ink on all four; disabled (Pin Hunt / 3-Hole empty name) and loading (solo "Loading…" with spinner) use the 8% fill / 35% text look. Played state: green "✓ Played" tag, text inside the card, secondary "View Leaderboard →".
- No `#3b82f6` / `#1e2d4a` on the daily screens (builder check; my visual check agrees).
- Builder's 4 contrast "fails" are a script artefact (dark text measured against page, not lime fill); confirmed visually.
- Not seen: vs Friend "Loading…" (metadata already cached, CTA ready at 200ms). Not pressed: Tee Off / Create game.
- P3 nits, no action needed: vs Friend name hint is amber `#f59e0b` (from 010, not a design-system token).
- Evidence: `agents/ui-reviewer/log/evidence/2026-12-02-verify-009/` (`v-390-*`, `v-1440-*`). Builder `demo.png` exists.
