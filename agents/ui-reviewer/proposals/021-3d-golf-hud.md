# 3D golf HUD: the overlay that floats on the full-screen hole
status: proposed
severity: P1
type: ui
area: golf-solo
source: ui-reviewer · run 2026-12-02-1937
change: 3D golf gets a readable HUD (score, map, question panel, results) over the 3D hole

## Problem
The 3D golf route (Game Designer `proposals/013-3d-golf-stack.md`, M2 is "HUD, UI Reviewer spec") has no HUD spec. The prototype HUD (`agents/game-designer/log/evidence/3d-golf/real-mobile-high-tee.png`) is a placeholder: a hole chip and "Strokes 0" in plain white on a translucent box, an 84px mini map with no ball-to-pin line, a raw fps line, and a question panel with three yellow "+120 / +200 / +260" buttons instead of the real flow (category, 3 player picks with autocomplete, Take shot, shot breakdown, bunker question, hole result, scorecard). Its yellow `#f5c542` buttons and Arial-like text match nothing in `design-system.md`.

The new problem a 3D scene brings: text now sits over a bright, moving photo-like background (white cloud, light grass, sand). Tokens that pass on `--color-paper` fail there. Computed worst case, `--color-paper` at 80% over a white cloud: `--color-muted` 3.2:1 (fail), `--color-error` 4.0:1; at 90%: muted 4.6:1, error 5.6:1 (pass). So the HUD needs its own surface rules, not just the 2D components dropped on top.

Scores today (prototype HUD, there is no shipped page): consistency 1/5, quality 2/5.

## Evidence
- Before (prototype HUD): `agents/game-designer/log/evidence/3d-golf/real-mobile-high-tee.png`, `real-desktop-high-tee.png`.
- Clean 3D backgrounds from the photoreal prototype, HUD hidden: `log/evidence/2026-12-02-1937/bg/` (script `log/scripts/3d-bg.mjs`).
- Static mock of this spec: `log/evidence/2026-12-02-1937/mock/index.html` (`?vp=mobile|desktop&state=loading|tee|typing|flight|result|bunker|oob|hole|scorecard|map|lost`). Screens: `log/evidence/2026-12-02-1937/mobile-*.png` (390x844 @2x) and `desktop-*.png` (1440x900), contact sheets `sheet-mobile-a.png`, `sheet-mobile-b.png`, `sheet-mobile-c.png`, `sheet-desktop.png`. Script `log/scripts/3d-hud-mock.mjs`.
- The mock fakes the camera framing by shifting the screenshot; the real camera rule is point 9.

## Proposed change
Design system: colour roles 1.4, contrast 1.5, type scale 2.2, radii and shadows 4, components "Buttons", "Pick rows", "Autocomplete", "Score panel / HUD", "Modals and toasts", "Result and share cards". Reuse the golf specs already built and verified: ui 007 (HUD labels, numbers, scorecard current-hole style), ui 008 (pick rows, autocomplete, Take shot), ui 010 (result card, bunker grid, hole result pop). Components live in `components/golf3d/Hud*.tsx` per 013; nothing in `components/FootballGolf.tsx` or `agents/protected.md` changes. The 2D hole calibration rule does not apply here (no `CourseView`).

### 1. HUD surfaces (new tokens, add to `app/tokens.css`)
- `--hud-glass: rgb(10 15 30 / .82)` with `backdrop-filter: blur(14px) saturate(1.15)` (and `-webkit-`), 1px `rgb(255 255 255 / .12)` border, floating shadow `0 24px 50px -16px rgb(0 0 0 / .6)`. For chips, buttons and the map: text only `--color-ink`, `--color-ink-2`, `--color-accent-2`, or outcome colours at 17px+ bold.
- `--hud-panel: rgb(10 15 30 / .90)` with the same blur, border and shadow. For the question, result and bunker panels. `--color-muted` is allowed only here.
- No `backdrop-filter` support (`@supports not`): use `--color-paper-2` at 96%.
- Labels on glass are 10/700 uppercase 0.08em in `--color-ink-2` (not `muted` as in ui 007; muted fails over cloud).
- No text ever sits directly on the 3D scene. No text shadows as a substitute.
- Layer: a `div.hud` `position:fixed; inset:0; pointer-events:none` over the canvas; each panel sets `pointer-events:auto` so taps on panels never reach the canvas, and empty space still does.

### 2. Top bar (always on, every state except loading)
`top: calc(8px + env(safe-area-inset-top))`, left/right 12px (24px at 720+), gap 8, height 44.
- **Leave** `←` 44x44 circle, `--hud-glass`, `aria-label="Leave round"`. Opens the existing "leave round?" confirm as a dialog (design system Dialog).
- **Hole chip** (flex 1, radius 14, padding 6px 12px): label "HOLE 4 · PAR 4"; value "352 yds" 17/800 -0.02em tabular plus " to pin" 13/600 `ink-2`. Yards update when the ball lands (count down over 400ms, `--ease-out`; instant under reduced motion).
- **Score chip** (min-width 76, radius 14): label "SCORE"; value 20/800 tabular, `--color-success` under par, `--color-error` over, `--color-ink` "E". It is a button: opens the scorecard sheet (point 7). `aria-label="Score -1, open scorecard"`.
- **Rules** `?` 44x44 circle, opens the restyled rules dialog from ui 011.
- **Club pill** below the hole chip at `top + 52`: "Driver · max 300", radius 999, 12/700, `--hud-glass`. A second pill for lie status in `--color-warning` text with a `rgb(245 158 11 / .45)` border: "In bunker", "Bad lie · max 150", "Penalty +1". Hidden during flight.
- Keyboard open (point 5): the bar shrinks to one 36px row: "H4 · Par 4 · 352 yds" 14/800 and the score 15/800. Leave and `?` hide.

### 3. Mini map (mobile)
- 88x160 at `top + 52`, right 12, radius 12, `--hud-glass`, padding 4. SVG drawn from the generated `Hole` data (not a second 3D render): rough `oklch(42% .09 140)`, fairway `oklch(62% .14 140)`, green `oklch(70% .15 140)`, water `#2f78b8`, sand `#e6d3a3`, ball white 3px with a 1px `--color-paper` ring, pin a white line with a brand-red `#E3232C` flag (content, not a button, so brand red is fine here), white dashed ball-to-pin line.
- During flight the ball dot moves along the same path in sync with the 3D ball.
- Tap opens the hole map sheet: bottom sheet at 74% height (Dialog standard), the same SVG large plus dashed range rings at the current club's 50% and 75% max, and one legend line ("Water 270-310 · Bunker 240-260") 12/600 `ink-2`. `aria-label="Hole map, open"`. Expand glyph 20x20 in the corner.
- Hidden while the keyboard is open.

### 4. Question panel (keyboard closed)
Bottom, left/right 8px, `bottom: calc(8px + env(safe-area-inset-bottom))`, radius 20, padding 14px 14px 12px, `--hud-panel`. Total height about 300px at 390.
- Row 1: label "SHOT 1 · PICK UP TO 3" left; "TOTAL 142" right with the number in `--color-accent-2` tabular (running total of picked stats; "TOTAL 0" before any pick).
- Category 17/800 -0.02em, the key word ("Scottish", "Arsenal") in `--color-accent-2`.
- Three pick rows, 44px tall, gap 6, ui 008 states: picked (check in `--color-success`, name 16/700, stat value right in `--color-accent-2` 800, clear `×` with 44px hit area), next-to-fill (`--color-paper-3`, placeholder `muted`), optional (dashed, `rgb(255 255 255 / .5)` placeholder "Player 3 (optional)").
- Take shot: primary lime pill, 48px, full width. Disabled until 1 pick: `rgb(255 255 255 / .08)` fill, `rgb(255 255 255 / .4)` text. While submitting: label "Taking shot…", disabled look.
- Loading players: the 3 rows show as skeleton bars, Take shot disabled. Error loading players: one line 12/600 `--color-error` "Couldn't load players" plus a "Retry" text button; the 3D view stays.
- Panel enters with a 220ms slide up (`--ease-out`), leaves with a slide down when the shot is taken. Reduced motion: fade.

### 5. Typing (mobile, keyboard open)
- Size and place the panel from `window.visualViewport` (`height` and `offsetTop`, listen to `resize` and `scroll`); `bottom` = keyboard top + 8. Do not rely on `100vh` or `dvh`; iOS does not shrink them for the keyboard.
- Panel content while typing: label "SHOT 1 · PLAYER 2 OF 3"; category 15/800; a strip of chips for the other slots (radius 8, 12/700: picked "1 Kenny Miller 142", empty dashed "3 optional"); the active input (ui 008 focused state, 16px text so iOS does not zoom). Take shot hides; it comes back when the keyboard closes.
- Autocomplete opens **upward**, above the panel (`bottom: calc(100% + 6px)`), max 3 rows visible then scroll, rows 44px, ui 008 row style, club name right-aligned 12/600 `muted`. Highlighted row has the 2px lime left bar. Empty: "No players match "Zzqx"". Enter picks the highlighted row and moves focus to the next empty slot; after the 3rd pick (or Done on the keyboard) the keyboard closes.
- Mini map, club pill, Leave and `?` hide (point 2, 3). The canvas switches to `frameloop="demand"` while an input has focus.
- Visible height at 390x844 with the iOS keyboard is about 508px (mock `mobile-typing.png`): top bar 44 + autocomplete 132 + panel 140 + gaps fits with about 150px of course still visible.

### 6. Flight, shot result, bunker, OOB / water, gimme
- **Flight:** the panel is gone. A centred pill at the bottom (`--hud-glass`, radius 999, padding 10px 18px): "SHOT 1" label, distance 22/800 tabular counting up with the ball, "YDS" label. `aria-live="polite"` announces the final yards only.
- **Shot result:** ui 010 result card, in the panel slot with `--hud-panel`: 3px left bar and headline in the outcome colour (normal `--color-ink` with `--color-rule` bar, good `--color-success`, bunker / water / bad lie `--color-warning`, OOB `--color-error`), 18px line icon, headline 22/800 tabular ("214 yds", "In the hole", "Out of bounds"), sub 13/500 `ink-2` ("Fairway · 138 yds to pin"), breakdown rows 13px (a 0 stat in `muted`), primary pill "Next shot" / "Retake shot" / "Take drop" / "Finish hole", focused on appear. The 3D camera holds on the landed ball behind it.
- **Bunker question:** ui 010 bunker card: label "SAND TRAP · ANSWER TO PLAY ON" in `--color-warning`, question 17/800, hint 12px `ink-2`, 2x2 answer grid (48px, radius 12, secondary style, focus/hover border `--color-warning`). Right answer: the chosen cell gets a `--color-success` border and the card moves on after 800ms; wrong: `--color-error` border, the right one `--color-success`, then "Bad lie" pill appears in the top bar.
- **Gimme / holed:** result card in `--color-success` with "Pick it up" / "Finish hole".

### 7. Hole result and scorecard
- **Hole result pop:** ui 010 celebration pop, centred at 38% of the visible height (above the panel slot), `white-space: nowrap`, outcome colours from ui 010 (eagle lime, birdie success, par ink, bogey warning, double+ error). 3s, `pointer-events:none`, `aria-live="polite"`. The score chip updates as the pop appears.
- **Scorecard sheet** (mobile, from the score chip): Dialog standard bottom sheet, `--color-paper-2` (solid, not glass), label "ROUND · 9 HOLES", title "Scorecard" with the overall score right in its outcome colour. Table: header 10/700 `ink-2`, rows 36px, 14/800 tabular, current hole cell `rgb(255 255 255 / .08)` with a 2px `--color-accent-2` top line (ui 007 point 4), under/over par colours. Secondary pill "Back to the hole". Escape and scrim tap close.
- **Round done:** route to the existing round-done screen pattern (design system "Result and share cards") on a solid page over a blurred last frame. Out of scope for this proposal beyond that; it reuses ui 012.

### 8. Desktop (1440x900, and any width 960+)
- Top bar left-aligned (hole chip min-width 260, not flex 1), 24px insets.
- Right column, 320 wide, `top: 80`, gap 12: **hole map card** (360 tall, radius 16, `--hud-glass`, label "HOLE MAP", the large map with range rings, always on) and **scorecard card** (radius 16, the point 7 table, always on, so the score chip does not open a sheet on desktop).
- Question / result / bunker panel: bottom-left, 400 wide, 24px from the edges. Autocomplete opens downward over the rows below it (there is no keyboard). Keyboard: Tab order top bar, panel, map; Enter submits Take shot when at least one pick is made.
- The centre of the screen stays clear for the ball and flight.
- 720-959 (tablets): mobile layout with the panel max 420 wide, centred.

### 9. Camera framing contract (for the Builder's `CameraRig`)
- The HUD publishes the panel's top edge (a `ResizeObserver` on the panel writes `--hud-panel-top` and a React context value). The camera uses `camera.setViewOffset` so the ball at address sits 40px above the panel top and the horizon sits below the top bar. Without this, at 390x844 the panel covers the ball (prototype ball at y≈700, panel top at y≈544).
- While typing the ball can be hidden; the camera does not move for the keyboard.

### 10. Loading and failure
- **Loading:** solid page, golf glow (`radial-gradient(700px 360px at 50% -80px, oklch(55% .14 150 / .16), transparent 70%)` over `--color-paper`), label "FOOTBALL GOLF 3D", title "Hole 1 · Par 4" 28/800, the `.pvBar` progress bar 220 wide with real asset progress (drei `useProgress`), "Loading course… 62%" 12px `muted`. If 15s pass with no progress: "Taking longer than usual" plus a secondary "Play the 2D version" link to `/football-golf`.
- **WebGL context lost** (`webglcontextlost`): scrim `rgb(0 0 0 / .6)`, centred dialog 320 wide `--color-paper-2`, label "DISPLAY PAUSED", title "The 3D view stopped", body "Your round is saved. Reload the course to carry on from shot N.", primary "Reload course". Game state lives in React, not the canvas, so the round continues.
- **No WebGL at all:** the loading screen shows "3D isn't supported on this device" and a primary "Play Football Golf" to `/football-golf`.
- The fps / draw-call readout is debug only (`?debug=1`); never in the shipped HUD.

### 11. Motion and accessibility
- Every HUD transition 120-220ms `--ease-out`; nothing bounces. Under `prefers-reduced-motion`: fades only, yards count jumps, and the camera cuts instead of flying (013 owns the camera; flag it there).
- All buttons 44px minimum hit area. Focus ring 2px `--color-focus` offset 2 on every control. Panels are `role="region"` with `aria-label`; results `role="status"`.

States covered in the mock: loading, tee (keyboard closed), typing (keyboard open), flight, shot result, bunker question, OOB, hole result, scorecard sheet, map sheet, context lost (mobile); tee, typing, flight, result, bunker, hole result (desktop). Not mocked: gimme, water, putting camera, round done, error loading players (specified above).

H2H and daily modes in 3D are not in M1/M2 of 013. When they come, the turn banner from UX Tester 003 sits under the top bar as a 36px `--hud-glass` pill.

## Acceptance check
- At 390x844 (headed Chromium and an iPhone) and 1440x900, every state in point "States" matches the mock screens within normal rendering differences.
- Contrast check over the brightest frame (`log/scripts/token-contrast.mjs` against a screenshot pixel under each panel): every text/background pair 4.5:1 or more for text under 17px bold, 3:1 for larger.
- With the iOS keyboard open the active input, its autocomplete and at least one row of course are visible; nothing sits behind the keyboard.
- The ball at address is visible above the question panel at 390x844 and 1440x900.
- Taps on empty HUD space reach the canvas; taps on panels do not.
- `components/FootballGolf.tsx` and files in `agents/protected.md` unchanged (`git diff main --stat`).

## Updates

### 2026-12-02: Ben's feedback on the photoreal prototype
- "model looks good": the 3D look is approved.
- **Mobile first, always:** most players are on phones. Every 3D screenshot, check and demo is at 390x844 first (desktop second), and every milestone states the phone frame rate.
- **2D map view must be uplifted:** "the 2d model looks very average, it should also be uplifted to at least the level of the 2d courses we already use" (the hole images in `public/holes/`, as seen in the 2D game). Suggested route: render the generated 3D hole top-down (orthographic camera, same terrain, textures, trees, water and sand) to an image once at load, then draw ball, pin and shot line on top. That way it looks like the 2D course art.
- **HUD = the 2D game's design:** "keep the same design as the 2d game for the question and answer and score and scorecard and position them appropriately, they can also be semi transparent if that works to improve the visual effect." Reuse the 2D game's existing question/answer panel, score and scorecard components and styling (as restyled by ui 007-012); place them over the 3D view; semi-transparent backgrounds are allowed where they help.
- Changes requested on 021 (still `proposed`): rework it so the panels are the 2D game's own components, moved and made semi-transparent where that helps, not a new HUD design. Keep the contrast checks over sky and cloud. Replace the flat SVG mini map with the uplifted map above.
