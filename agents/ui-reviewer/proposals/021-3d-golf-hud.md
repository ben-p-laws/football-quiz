# 3D golf HUD: the 2D game's own panels, floated over the full-screen hole
status: approved
severity: P1
type: ui
area: golf-solo
source: ui-reviewer · run 2026-12-02-1937, revised run 2026-12-02-1951 (Ben's changes requested)
change: 3D golf reuses the 2D game's scorecard, score, question/answer and result panels, moved over the 3D view on .90 glass

## Problem
The 3D golf route (Game Designer `proposals/013-3d-golf-stack.md`, M2 "HUD, UI Reviewer spec") has no HUD. The prototype HUD (`agents/game-designer/log/evidence/3d-golf/real-mobile-high-tee.png`) is a placeholder: a hole chip, plain "Strokes 0", an 84px mini map, a raw fps line and three yellow "+120 / +200 / +260" buttons in place of the real question flow. Its `#f5c542` buttons and Arial-like text match nothing in `design-system.md`.

Ben (2026-12-02): the HUD keeps the 2D game's design for the question and answer panel, score and scorecard, positioned for the 3D view, semi-transparent where that helps. So this is not a new HUD design. It is the shipped 2D components (as restyled by ui 007-012) with three new things: where each one sits over the 3D view, the glass surface they sit on, and how they behave with the phone keyboard open.

The one real design problem: text now sits over a bright scene (white cloud, light fairway). Measured on the real prototype frames with the real 2D components (see Evidence), the 10px uppercase labels in `--color-muted` (HOLE / PAR / SCORE, OVERALL, "HOLE 1 · PAR 4", "PICK UP TO 3 PLAYERS") drop below 4.5:1 at any surface opacity under .86. At .70 they are 3.0-3.8:1. So the glass has to be fairly solid; the transparency mainly shows as colour through the blur at the edges.

Scores today (prototype HUD, nothing shipped): consistency 1/5, quality 2/5.

## Evidence
All in `agents/ui-reviewer/log/evidence/2026-12-02-1951/`.
- **Mock (real components):** `mobile-tee.png`, `mobile-typing.png`, `mobile-result.png` (390x844 @2x) and `desktop-tee.png`, `desktop-typing.png`, `desktop-result.png` (1440x900). Made by `log/scripts/3d-hud-2d.mjs`: it opens the real 2D golf game on Ben's `localhost:3000` (main, ui 007-012 merged), plays to the question, and moves the 2D game's own DOM over a prototype frame with injected CSS. Nothing is redrawn, so what you see is the shipped scorecard, Overall score, hole info, category, `PlayerInputRow`s, autocomplete and `ShotResultPanel`. The keyboard in `mobile-typing.png` is a drawn stand-in at the iPhone 390x844 height (336px with the suggestion bar). The map slot shows the 2D Augusta art, scaled, as a stand-in for the Game Designer's map (point 4). The scorecard says Augusta because the mock plays a real course; a generated hole shows "Random" data.
- **Typing (keyboard open), current:** `log/evidence/2026-12-02-2101/`, replaces `mobile-typing.png` / `desktop-typing.png` above, which show the old upward list. Made by `log/scripts/3d-hud-typing.mjs`; bounding boxes in `boxes-*.json`, table in point 3.
- **3D frames:** `bg/` from the Game Designer's photoreal prototype `game-designer/log/prototypes/3d-hole-real` (seed 7, `q=high`, prototype HUD hidden), shot this run with `log/scripts/3d-bg.mjs`.
- **2D reference:** `ref/2d-play-mobile.png`, `ref/2d-play-desktop.png` (same screen as the 2D game shows it today).
- **Contrast:** `contrast-mobile.json`, `contrast-desktop.json`: `states` is every text node in each mocked state at .90, `sweep` is the fails at surface opacity .60 to 1.0 on the tee frame and the ball-landed frame. Method: for each text node, the brightest pixel of the scene under it after a 16px blur (what `backdrop-filter` shows), then the glass layer, then each 2D background on the way down to the text, then the text colour. Also run unblurred as a strict worst case.
- Before (prototype HUD): `agents/game-designer/log/evidence/3d-golf/real-mobile-high-tee.png`, `real-desktop-high-tee.png`.
- Superseded first draft (new HUD design, not wanted): `log/evidence/2026-12-02-1937/`.

| Surface opacity | Mobile fails, worst of 2 frames (of 22 texts) | Desktop fails, worst of 2 frames |
|---|---|---|
| .60 | 14 | 15 |
| .70 | 12 | 12 |
| .78 | 12 | 11 |
| .82 | 9 | 4 |
| .86 | 2 | 3 ("PICK UP TO 3 PLAYERS" 4.45:1) |
| **.90** | **2** | **2** |
| 1.0 (solid, like 2D) | 2 | 2 |

The 2 that never pass are the "Player 2 (optional)" / "Player 3 (optional)" placeholders (`rgb(255 255 255 / .35)` on not-yet-active rows, `FootballGolf.tsx:5004`), 3.14:1 even on the solid 2D panel. That failure is already in the 2D game, the glass doesn't cause it (P3, logged in the run report, not in scope here). At .90 every other text in every mocked state passes, lowest 4.95:1 blurred, and the strict unblurred check passes too.

## Proposed change
Design system: colour roles 1.4, contrast 1.5, radii and shadows 4, components "Score panel / HUD", "Pick rows", "Autocomplete", "Result and share cards", "Modals and toasts". Reused as built and verified: ui 007 (scorecard, Overall, hole info), ui 008 (`PlayerInputRow`, autocomplete, Take Shot), ui 010 (`ShotResultPanel`, `BunkerPanel`, `LieResultPanel`, `GimmePanel`, hole result pop), ui 011 (`GolfRulesDialog`), ui 012 (round done).

**How to reuse without touching the 2D game:** `components/FootballGolf.tsx` is protected for the 2D game. The Builder extracts the pieces the 3D route needs (`Scorecard`, `ScoreCell`, `PlayerInputRow`, `ShotResultPanel`, `BunkerPanel`, `LieResultPanel`, `GimmePanel`, `ResIcon`, the hole info and Overall blocks, and their `fg-*` CSS) into new files under `components/golf3d/` as copies, per 013's rule "extract into new files rather than editing the protected symbols". Same markup, same tokens, same class names, same sizes. The 3D route styles them only through the wrapper rules below. A later, separate change can point the 2D game at the shared copies; that is not part of this proposal. `GolfRulesDialog.tsx` is already its own file and is imported as is.

### 1. One surface for every HUD panel
- New token in `app/tokens.css`: `--hud-glass: rgb(10 15 30 / .90)` (`--color-paper` at 90%). Used with `backdrop-filter: blur(16px) saturate(1.15)` (and `-webkit-`), border `1px solid rgb(255 255 255 / .12)`, shadow `0 24px 50px -16px rgb(0 0 0 / .6)`.
- `@supports not (backdrop-filter: blur(1px))`: `--color-paper` at 96%.
- Radii: top bar 18, hole info chip 14, map 14, question panel 20.
- Inside a glass panel the 2D panels drop their own fill so there is no box inside a box: `.fg-res` background `transparent` (its 3px outcome bar and 1px border stay). `PlayerInputRow` fills, the autocomplete list (`--color-paper-3`) and the primary lime button stay exactly as in 2D.
- No text sits on the 3D scene without a panel under it. No text shadows.
- Do not go below .90 to make it look lighter: the sweep above shows the 10px labels fail from .86 down. If more see-through is wanted later, that needs those labels moved from `--color-muted` to `--color-ink-2`, which is a 2D design change and a separate proposal.
- Layer: `div.hud` `position:fixed; inset:0; pointer-events:none; z-index:10` over the canvas. Each panel sets `pointer-events:auto`, so taps on panels never reach the canvas and taps on empty space do.
- The site nav (`TopBins` bar) is not shown on the 3D route.

### 2. Mobile, keyboard closed (390x844; any width under 720): `mobile-tee.png`, `mobile-result.png`
All offsets add `env(safe-area-inset-*)` on that side.
- **Top bar** (glass, top 8, left 8, right 8, height 88): the 2D scorecard component and the 2D Overall + `?` block, unchanged inside.
  - Left: a 44x44 Leave button, the 2D nav's `←` (22px, `--color-ink-2`, transparent fill, `aria-label="Leave round"`), at left 12 inside the bar, vertically centred. It opens the 2D game's existing leave confirm. This takes the place of the course logo, which a generated hole doesn't have: the extracted `Scorecard` gets a `showLogo` prop, false in 3D.
  - Then the HOLE / PAR / SCORE grid (from left 60). With more holes than fit (9 or 18), the grid scrolls sideways inside the bar with the current hole kept in view, as the 2D one does.
  - Right (right 16, width 120): "OVERALL" label and the 28/800 score, and the 44px `?` (opens `GolfRulesDialog`).
- **Hole info chip** (glass, top 104, left 8, width auto up to 56% of the screen, padding 10px 14px): the 2D hole info block unchanged: "HOLE 1 · PAR 4" label, "Shot 1 · 455 yds" 22/800, "Max 300 yds" in `--color-warning`, and the bunker / bad lie / penalty lines the 2D block shows. Its 2D bottom rule becomes the chip border.
- **Map slot** (glass, top 104, right 8, **96 wide x 300 tall**, radius 14, padding 6, surface may be lighter: `rgb(10 15 30 / .45)` because it holds no body text). What goes inside is the Game Designer's (point 4).
- **Question panel** (glass, left 8, right 8, bottom 8, padding 14px 14px 12px): the 2D left-column content in 2D order: category ("**Goals** by European Manchester City players"), "PICK UP TO 3 PLAYERS", the three `PlayerInputRow`s, Take Shot. Gap 10. Height is content height, about 330px with a one-line category, 350 with two.
- **Results** take the question panel's place, same slot and surface: `ShotResultPanel` (`mobile-result.png`; the category stays above it as in 2D), `BunkerPanel`, `LieResultPanel`, `GimmePanel`. Same buttons, same focus-on-appear as in 2D.
- **Hole result pop** (ui 010): centred horizontally, its centre at 38% of the screen height, so it sits between the top bar and the panel. Unchanged otherwise.
- **Flight:** the question panel slides down out of view (220ms `--ease-out`). The 2D in-flight readout (`FootballGolf.tsx:4105`: "SHOT" label, 40/900 yards counting up, "pin N yds") shows bottom centre, 16 from the bottom, on `--hud-glass` instead of its 2D `rgba(0,0,0,.65)`. The hole info chip and map stay.
- The space between the top row (ends at y≈186 for the chip, 404 for the map) and the panel top (y≈490-510) is the course. The ball at address must sit in it (point 6).

### 3. Mobile, keyboard open (revised run 2026-12-02-2101, Ben's non-negotiable fix): `log/evidence/2026-12-02-2101/mobile-*-typing-pick*.png`
Rule: **the question is never covered.** Suggestions drop down from the field, into room the panel makes for them; they never open upward over the category.
- **Sizing:** place from `window.visualViewport` (`height`, `offsetTop`; listen to `resize` and `scroll`). The panel's bottom is the visual viewport bottom - 8 (the keyboard top - 8, on iOS Safari above the form bar). Don't use `100vh`/`dvh`; iOS doesn't shrink them for the keyboard. The panel is bottom-anchored and as tall as its content, so it grows upward.
- **Hidden while an input has focus:** top bar (scorecard, Overall, `?`, Leave), hole info chip, map slot, "PICK UP TO 3 PLAYERS" label, Take Shot, and the empty later pick rows. They come back when the keyboard closes (Done, or tapping outside). The top bar leaves upward and returns from the top; nothing else moves.
- **Panel, top to bottom while typing** (one reading order: question, picked, field, suggestions, keyboard):
  1. **Target line** (new, `.hud-target`): the hole info chip's "Shot 1 · 455 yds" and "Max 300 yds" on one line, 13/700, `--color-ink-2` and `--color-warning`, gap 8, margin-bottom 4. It sits inside the category block, above the category, so the question block = target + category.
  2. **Category**, the 2D block unchanged (17px, line-height 1.3, bold metric + muted rest, bottom rule). It wraps to as many lines as it needs and never truncates.
  3. **Picked players** as compact chips: a 2-column grid (`grid-template-columns: minmax(0,1fr) minmax(0,1fr)`, gap 6), one chip per picked row, 32px high, radius 999, 13/700, the 2D tick at left 9 and a 32px clear `×` at the right, name truncates with an ellipsis. Always one line, so the panel height doesn't depend on name length. No chips while typing pick 1.
  4. **Active field**: the 2D `PlayerInputRow` input, full width, unchanged.
  5. **Suggestions**: the 2D `.fg-pick-list` taken out of absolute positioning and put in the flow directly under the field: `position: static; margin-top: 6px; max-height: 3 × 44 = 132px; overflow-y: auto; box-shadow: none`, same left edge and width as the field. Solid `--color-paper-3` (no translucent list on the glass), rows 44px min, matched letters bold, the lime left bar on the highlighted row, as built in ui 008. Rows highlight on `pointerdown`, pick on `pointerup` (today it is `onMouseDown`).
- **Reserved room:** while a field has focus, its row keeps `min-height: field height + 6 + 132px` whether the list shows 0, 1, 2 or 3 rows, the skeleton or "No players match". So the panel, and the question in it, does not move as the player types.
- **Too tall:** if the panel's top would go above the visual viewport top + 8 (a 3-line category on a small phone), the list shows 2 rows (88px, still scrolls). The question is never the thing that gives. Measured: only the 3-line stress case at 375x667, picks 2 and 3, needed it.
- **After a pick:** focus moves to the next empty field and the keyboard stays open (the picked one becomes a chip). After pick 3, or on Done, the keyboard closes and the full panel with Take Shot comes back.
- `listPlacement` prop on the extracted `PlayerInputRow` (from the previous revision) becomes `'inline'` in 3D (`'overlay'` = the 2D absolute list). There is no `'up'` any more.
- **Motion:** the panel's height and top change with a critically damped spring (no bounce, response 0.3s, e.g. Motion `{type:'spring', bounce:0, duration:0.3}`), started from the current on-screen value so a quick Done-then-tap doesn't jump. The list grows from the field's bottom edge (`transform-origin: top`) and closes back into it. `prefers-reduced-motion`: 150ms cross-fade, no movement.
- The canvas switches to `frameloop="demand"` while an input has focus. The camera does not move for the keyboard; the ball may be covered while typing.

Measured (CSS px, `getBoundingClientRect`, question = target line + category; keyboard = iOS form bar 44 + QuickType 44 + keys, 380 at 390x844, 304 at 375x667; files `boxes-*.json`):

| Viewport | Pick | Category lines | Question box (top-bottom) | Field bottom | List (top-bottom, rows shown) | Keyboard top | Question vs list | List vs keyboard | Panel top |
|---|---|---|---|---|---|---|---|---|---|
| 390x844 | 1 | 2 | 163-241 | 296 | 302-434, 3 | 464 | clear, 61 gap | clear, 30 gap | 151 |
| 390x844 | 2 | 2 | 125-203 | 296 | 302-434, 3 | 464 | clear, 99 | clear, 30 | 113 |
| 390x844 | 3 | 2 | 125-203 | 296 | 302-434, 3 | 464 | clear, 99 | clear, 30 | 113 |
| 375x667 | 1 | 2 | 62-140 | 195 | 201-333, 3 | 363 | clear, 61 | clear, 30 | 50 |
| 375x667 | 2 | 2 | 24-102 | 195 | 201-333, 3 | 363 | clear, 99 | clear, 30 | 12 |
| 375x667 | 3 | 2 | 24-102 | 195 | 201-333, 3 | 363 | clear, 99 | clear, 30 | 12 |
| 375x667 (stress) | 1 | 3 | 40-140 | 195 | 201-333, 3 | 363 | clear, 61 | clear, 30 | 28 |
| 375x667 (stress) | 2, 3 | 3 | 46-146 | 239 | 245-333, 2 (fallback) | 363 | clear, 99 | clear, 30 | 34 |
| 390x844 (stress) | 2, 3 | 3 | 103-203 | 296 | 302-434, 3 | 464 | clear, 99 | clear, 30 | 91 |

In every case the question box is inside the viewport and intersects neither the list nor the keyboard, the field and list are above the keyboard, and the list starts below the field. At 390x844 there are 113-151px of course above the panel; at 375x667 almost none, by design.

### 4. Map slot (position and size only; the look is the Game Designer's)
Ben asked for the map to be uplifted to at least the 2D course art. The Game Designer owns how it looks (their suggested route: an orthographic top-down render of the generated hole made once at load, with ball, pin and shot line drawn on top). This spec fixes only the frame:
- Mobile: top 104 (+ safe area), right 8, 96 x 300, radius 14, 6px inner padding, so the art area is 84 x 288 (about 1:3.4, close to the 2D hole art's 1:3.1). Tap opens it large as a bottom sheet (Dialog standard, 80% height, `--color-paper-2` solid, "Back to the hole" secondary button, Escape and scrim close). `aria-label="Hole map, open"`.
- Desktop (960+): top 24, right 24, 190 x 600, always shown, no sheet.
- 720-959: mobile layout.
- Hidden while the keyboard is open.
- No text of the HUD's own goes in the map slot. Any labels the Game Designer draws inside it (the 2D art's "max" and range pills) bring their own backgrounds, as in 2D.

### 5. Desktop (1440x900; any width 960+): `desktop-tee.png`, `desktop-typing.png`, `desktop-result.png`
- Top bar: glass, top 24, left 24, width 452, height 88. Leave `←` at left 28 (button), scorecard from left 76, Overall + `?` at left 356.
- Hole info chip: top 124, left 24.
- Question / result panel: glass, left 24, bottom 24, width 400, padding 16px 16px 14px.
- Autocomplete drops down in the flow under the active field, as on mobile (point 3), max 4 rows (176px), room reserved while the field has focus. The other pick rows, the label and Take Shot stay; the bottom-anchored panel grows upward, so nothing runs off the screen and the question stays in view. Measured at 1440x900 (`boxes-1440x900.json`): question 355-412, list 501-677 (pick 1), 561-737 (pick 2), 619-795 (pick 3), panel top 343-345, question vs list clear in all three.
- Map: point 4. The middle of the screen stays clear for the ball and the flight.
- Keyboard: Tab order Leave, `?`, panel inputs, Take Shot, map. Enter in an input picks the highlighted player as in 2D.

### 6. Camera framing contract (for the Builder's `CameraRig`)
- The HUD publishes the question panel's top edge: a `ResizeObserver` on the panel writes `--hud-panel-top` and a React context value. The camera uses `camera.setViewOffset` so the ball at address sits 40px above the panel top on mobile and at the vertical centre of the free area on desktop. Without this, at 390x844 the prototype puts the ball at y≈700, behind the panel (top ≈490-510). The mock fakes this by sliding the frame up 230px (`mobile-tee.png`: ball at y≈470).
- Re-frame when the panel height changes (one-line vs two-line category, result card), with a 300ms ease, not a cut. Not while typing.

### 7. Loading, failure, round done
- **Loading:** solid `--color-paper` page with the golf glow (`radial-gradient(700px 360px at 50% -80px, oklch(55% .14 150 / .16), transparent 70%)`), label "FOOTBALL GOLF 3D", title "Hole 1 · Par 4" 28/800, the existing `.pvBar` progress bar 220 wide with real asset progress (drei `useProgress`), "Loading course… 62%" 12px `--color-muted`. After 15s with no progress: "Taking longer than usual" and a secondary "Play the 2D version" link to `/football-golf`.
- **Loading players:** the `PlayerInputRow`s show the 2D loading state (`fg-pick-skel`), Take Shot disabled, as in 2D.
- **WebGL context lost:** scrim `rgb(0 0 0 / .6)`, dialog 320 wide `--color-paper-2`, label "DISPLAY PAUSED", title "The 3D view stopped", body "Your round is saved. Reload the course to carry on from shot N.", primary "Reload course". Game state lives in React, not the canvas.
- **No WebGL:** the loading screen says "3D isn't supported on this device" with a primary "Play Football Golf" to `/football-golf`.
- **Round done:** the 2D `DoneScreen` as restyled by ui 012, on a solid page.
- fps and draw-call readout only with `?debug=1`.

### 8. Motion and accessibility
- Panels enter with a 220ms slide (question panel up from the bottom, chips fade), `--ease-out`, nothing bounces. `prefers-reduced-motion`: fades only, yards jump, camera cuts (013 owns the camera; flag it there).
- 44px minimum hit areas, 2px `--color-focus` focus ring offset 2 on every control, as in 2D. Panels `role="region"` with an `aria-label` ("Scorecard", "Shot", "Question"); result panels keep their 2D `role="status"`.

States in the mock: tee (keyboard closed), typing (keyboard open), shot result, at both sizes. Not mocked, specified above: flight, bunker, lie, gimme, hole result pop, map sheet, loading, context lost, round done. All of those are 2D components already verified under ui 010-012, placed in the slots above.

H2H and daily modes in 3D are not in 013 M1/M2. When they come, the 2D turn banner (UX Tester 003) goes under the top bar on the same glass.

## Acceptance check
- At 390x844 (headed Chromium and an iPhone) and 1440x900, tee, typing and shot result match `mobile-*.png` / `desktop-*.png` in `log/evidence/2026-12-02-1951/` within normal rendering differences, and every other state sits in the slot given above.
- Every visible HUD text component is the extracted copy of the 2D one: same font size, weight, colour token and spacing as `ref/2d-play-*.png` (checked with computed styles on both routes).
- Contrast, run with `log/scripts/3d-hud-2d.mjs`'s method against the real 3D frame at tee and after the first shot: every text 4.5:1 or more (3:1 for 24px+, or 18.66px+ bold), except the two "optional" placeholders that already fail in 2D.
- With the iOS keyboard open, at 390x844 and 375x667, on a 2-line category, typing in pick 1, 2 and 3: the question box (target line + category) never intersects the suggestion list or the keyboard, the list starts below the active field, and the field and list end above the keyboard. Measured with `getBoundingClientRect` as in `log/scripts/3d-hud-typing.mjs`, numbers within a few px of the table in point 3, a screenshot each. Same on a real iPhone (Safari, form bar on).
- At 1440x900 the list drops below the field and the question stays clear, picks 1-3.
- The ball at address is visible above the question panel at 390x844 and 1440x900.
- Taps on empty HUD space reach the canvas; taps on panels don't.
- `git diff main --stat` shows no change to `components/FootballGolf.tsx` or anything in `agents/protected.md`.

## Updates

### 2026-12-02: Ben's feedback on the photoreal prototype
- "model looks good": the 3D look is approved.
- **Mobile first, always:** most players are on phones. Every 3D screenshot, check and demo is at 390x844 first (desktop second), and every milestone states the phone frame rate.
- **2D map view must be uplifted:** "the 2d model looks very average, it should also be uplifted to at least the level of the 2d courses we already use" (the hole images in `public/holes/`, as seen in the 2D game). Suggested route: render the generated 3D hole top-down (orthographic camera, same terrain, textures, trees, water and sand) to an image once at load, then draw ball, pin and shot line on top. That way it looks like the 2D course art.
- **HUD = the 2D game's design:** "keep the same design as the 2d game for the question and answer and score and scorecard and position them appropriately, they can also be semi transparent if that works to improve the visual effect." Reuse the 2D game's existing question/answer panel, score and scorecard components and styling (as restyled by ui 007-012); place them over the 3D view; semi-transparent backgrounds are allowed where they help.
- Changes requested on 021 (still `proposed`): rework it so the panels are the 2D game's own components, moved and made semi-transparent where that helps, not a new HUD design. Keep the contrast checks over sky and cloud. Replace the flat SVG mini map with the uplifted map above.

### 2026-12-02 (run 2026-12-02-1951): revised per Ben's changes
- Reworked from a new HUD design to the 2D game's own components (scorecard, Overall + `?`, hole info, category, `PlayerInputRow`s, Take Shot, `ShotResultPanel` and the other result panels), extracted as copies into `components/golf3d/`, placed over the 3D view. The 2D game and protected files stay untouched.
- Dropped from the first draft: the new hole chip, score chip, club pill, the custom 3-slot typing strip, the new flight pill (now the 2D flight readout on glass), the scorecard sheet (the 2D scorecard is always in the top bar now) and the flat SVG mini map.
- Semi-transparent: one `--hud-glass` surface at .90 with a 16px blur. Measured on the real prototype frames with the real components: below .86 the 2D 10px `--color-muted` labels fail 4.5:1 over sky; at .90 everything passes (lowest 4.95:1) except the two "optional" placeholders, which fail on the solid 2D panel too.
- Keyboard: the 2D autocomplete opens upward in 3D (new `listPlacement` prop on the extracted copy), on mobile and desktop.
- Map: only its slot (mobile 96x300 top right, desktop 190x600 top right) is in this spec; its look is the Game Designer's.
- New mock built from the live 2D game, not redrawn: `log/evidence/2026-12-02-1951/` (script `log/scripts/3d-hud-2d.mjs`). Status stays `proposed`.

### 2026-12-02: Ben, non-negotiable: suggestions must never cover the question
Ben: "the issue with the search bar covering the question is a non-negotiable fix, use /apple-design to ensure it's placed in the right spot." Spec (from the apple-design skill: grouping and mapping, wayfinding, spatial consistency, materials):
- **The question is always visible.** While a pick field has focus, the category line ("Appearances minus Goals by Coventry") and the target ("Shot 1 · 352 yds", "Max 300") stay pinned at the top of the panel, never overlapped, clipped or scrolled away. Long categories wrap to 2 lines; they never truncate.
- **Suggestions drop down from the field, between the field and the keyboard,** not upward over the question. They emerge from the field they belong to (anchored to it, same left edge and width) and close back into it.
- **Make room instead of overlapping:** while typing, the other pick rows collapse into compact one-line chips (name + stat) or hide, so the stack reads top to bottom: question, active field, up to 3 suggestions, keyboard. Size the panel to `window.visualViewport.height` (keyboard open on iOS Safari and Android Chrome) so nothing sits behind the keyboard.
- **Suggestion rows:** solid surface (no translucent list on the translucent panel), 44px min height, matched letters bold, max 3 visible, tap highlights on touch-down.
- Motion: the panel resizes with a critically damped spring (no bounce, ~0.3s); reduced motion uses a cross-fade.
- **Acceptance:** at 390x844 with the keyboard open, and at 375x667 (small phone), on a 2-line category: the question's bounding box never intersects the suggestion list or the keyboard, while typing in pick 1, 2 and 3. Screenshot each.

### 2026-12-02 (run 2026-12-02-2101): suggestions drop down, the question stays pinned
Change note: point 3 rewritten, point 5's autocomplete line and the keyboard acceptance line replaced. The previous revision opened the list upward, over the category (`log/evidence/2026-12-02-1951/mobile-typing.png`: the list covers "Appearances minus Goals by Coventry"). That is gone.
- Suggestions now sit in the flow directly under the active field (`.fg-pick-list` static, 3 rows on mobile, 4 on desktop), anchored to it, solid `--color-paper-3`. Room for them is reserved while the field has focus, so the question doesn't move per keystroke.
- On mobile while typing the panel is sized from `visualViewport` and holds only: target line ("Shot 1 · 455 yds  Max 300 yds", moved in from the hidden hole chip), category, picked players as one-line chips in a 2-column grid, active field, suggestions. Top bar, hole chip, map, label, Take Shot and empty rows hide until the keyboard closes. If it still doesn't fit (3-line category on a small phone), the list drops to 2 rows; the question never gives.
- Picks auto-advance with the keyboard open; Done brings the full panel back.
- Motion: critically damped spring 0.3s on the panel, list grows from the field's bottom edge, reduced motion cross-fades (apple-design: spatial consistency, interruptibility from the current value, no bounce without momentum).
- Measured at 390x844 and 375x667 (keyboard open, 380 and 304px blocks incl. the Safari form bar), picks 1, 2, 3, 2-line category, plus a 3-line stress case, then 1440x900: every case clear. Table in point 3. Evidence: `log/evidence/2026-12-02-2101/` (`mobile-390x844-typing-pick{1,2,3}.png`, `mobile-375x667-typing-pick{1,2,3}.png`, `*-cat3.png` stress shots, `desktop-1440x900-typing-pick{1,2,3}.png`, `boxes-*.json`). Script: `log/scripts/3d-hud-typing.mjs <evDir> 390x844|375x667|1440x900` (`CAT3=1` for the stress case). Same method as before: the real 2D components from `localhost:3000`, moved by injected CSS; the 2-line category text is forced (the round's real category is random), the keyboard is drawn.
- Not re-measured: contrast of the new target line. It uses `--color-ink-2` and `--color-warning` on the same .90 glass where the dimmer 10px `--color-muted` labels already pass, so it should pass; the Builder's contrast acceptance run covers it.
- Seen, out of scope: the 2D list still suggests players already picked (Aaron Doran in pick 2 and 3 shots). 2D behaviour, not raised here.
- Status stays `proposed`.
- 2026-12-03: Ben approved in chat, with the search placement fix.
