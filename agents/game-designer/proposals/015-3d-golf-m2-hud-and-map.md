# New game: 3D Football Golf M2, the 2D game's HUD over the 3D hole and a course-art map
status: approved
severity: P1
type: new-game
area: golf-solo
source: game-designer · run 2026-12-02-1951 (task 006)
change: the 3D hole gets the 2D game's scorecard, question and result panels, semi-transparent, and a map as good as public/holes

## Problem
Ben (013 `## Updates`): keep the 2D game's design for question/answer, score and scorecard, positioned over the 3D view, semi-transparent where it helps; and the 2D map "looks very average", it must reach at least the level of the `public/holes/` art. M1 ports the panels plainly; M2 finishes them and the map, and closes the "gap to a photo" list from 013.

## Evidence
- Prototype: `agents/game-designer/log/prototypes/3d-hole-real/hud.html`. Screens `log/evidence/3d-golf/hud/hud-mobile-med-*.png` (390x844 first) and `hud-desktop-high-*.png`.
- Map vs the course art, same height: `log/evidence/3d-golf/hud/compare-map-2d-vs-baked.png` (left `public/holes/hole_03.jpg`, middle the baked map of the generated hole, right the map in the HUD). Map alone: `map-baked-seed7.png`.
- **UI spec: UI Reviewer `agents/ui-reviewer/proposals/021-3d-golf-hud.md`**, which they are revising now to use the 2D game's own components (Ben's change request on 021). M2 builds 021 as revised; where 021 and this file differ, 021 wins on layout and tokens, this file wins on the map bake.

## Proposed change
### 1. HUD = 2D components over the canvas (spec: ui-reviewer 021)
What the prototype shows works at 390x844:
- Top: the 2D scorecard strip (HOLE / PAR / SCORE, current hole with the lime top line from ui 007) + OVERALL + `?`, one glass bar.
- Bottom: the 2D question panel (ui 008 pick rows), then the 2D shot result card (ui 010) in the same slot, and the 2D hole result pop (ui 010) at 36% height.
- Semi-transparent: `rgb(10 15 30 / .72)` bars and `.80` panels with `backdrop-filter: blur(14px)`. Contrast checks over cloud and sky per 021 point 1 stay.
- `backdrop-filter` costs fps on phones: Medium 52-58 with blur vs 60 without (prototype, M1 Chromium). On the Low tier, and whenever `QualityTier` drops, switch to no blur at `.86` opacity (`body.noblur` in the prototype).
- Components: new `components/golf3d/Hud*.tsx` that reuse the 2D game's class names and tokens. Do not import from or edit `components/FootballGolf.tsx`; copy markup.

### 2. Map: bake the 3D hole top-down, styled like `public/holes/`
How the prototype does it (`bakeMap()` in `hud.html`, ~0.7 s on an M1, once at load):
1. Orthographic camera straight down over the hole span, `up = (0,0,-1)` so the green is at the top.
2. Shadow camera widened to the whole hole (and `far` 2000) and the sun raised, so tree shadows read from above; grass blades and fog off; sky background off.
3. Render through a small composer (AgX, saturation, contrast) into a 480 px wide target; read back; restore renderer and shadow settings.
4. Repaint sand (pale, `#eee2c4`-ish with a darker lip) and water (blue, deeper in the middle) from the same `surf()` maths, keep dark canopy pixels.
5. Mask to the course footprint (fairway + 46 m rough band + green surround + tee) with a feathered edge and a pale rim, transparent outside, like the course art.
6. Per frame, draw on top in a 2D canvas: dashed ball-to-pin line, orange club-max line, red flag, hazard yardage pills (blue water, sand bunker), ball. Ball dot moves with the 3D ball in flight.

**Gap to the course art** (from `compare-map-2d-vs-baked.png`), which M2 must close:
1. Colour: course art has deep green rough and lighter fairway; the bake is olive and flat. Separate grade for the bake (more saturation, darker rough).
2. Trees: the art has dense clumps hugging the rough edge; the 3D trees sit beyond 34 m, so the map shows only a few. Add map-only tree clumps along the footprint edge (or bring 3D tree spots in to the rough edge, which also helps the 3D view).
3. Edge: the art has a soft dark drop shadow around the footprint; ours has a pale rim only. Add a blurred shadow layer under the mask.
4. Footprint clipped by the bake span at the top (straight cut at the green end): grow the span from the mask, not fixed margins.
5. Water glint: a white streak from the Water mesh's sun glint shows beside the pond; hide the Water mesh in the bake and paint water only.
6. Rough texture: add the darker, patchy longer-rough tone the art has between fairway and trees.
Acceptance: Ben compares the new bake against two `public/holes/` images side by side and agrees it's at least that level.

### 3. Map placement
Frame per 021 point 4 (revised run 2026-12-02-2101). Phone (any width under 960): top 104 (+ safe area), right 8, 96 x 300 card, radius 14, 6 px padding, art area 84 x 288; tap opens 021's bottom sheet (80% height, "Back to the hole"). Desktop (960+): top 24, right 24, 190 x 600, always on, no sheet. Hidden while a pick field has focus (021 point 3). The prototype's 100 px card and centred 300 px pop-out are superseded; bake the map for the 84 x 288 art area (and the sheet size), not 100 px.

### 4. "Gap to a photo" list from 013 (3D view)
In this order: calmer water reflection with a bank texture and reeds; baked tree GLBs plus one or two hero scanned trees by the tee (under 3 MB each); fogged far tree line and aerial haze; depth of field on the flight camera only; mowing stripes lit by view direction.

### Acceptance check
- All 021 acceptance points, at 390x844 first and 1440x900.
- Map gap items 1-6 done; Ben's side-by-side check passes.
- Phone fps unchanged from M1 (Medium median 50+ at 390x844 with the HUD on); map bake under 1.5 s at Medium.
- Search placement: 021 point 3's measured table holds in the 3D route (question box clear of the list and keyboard at 390x844 and 375x667, picks 1-3, 2-line category, plus the 3-line fallback to 2 rows).
- **`demo.webm`** at 390x844: tee, map tap open/close, typing with keyboard (suggestions drop down under the field, question pinned), flight with map ball moving, result, hole pop, scorecard update. Second clip at 1440x900.

Build effort: M (HUD port + map bake polish), after M1.

### 2026-12-02: Ben, non-negotiable: suggestions must never cover the question
Ben: "the issue with the search bar covering the question is a non-negotiable fix, use /apple-design to ensure it's placed in the right spot." Spec (from the apple-design skill: grouping and mapping, wayfinding, spatial consistency, materials):
- **The question is always visible.** While a pick field has focus, the category line ("Appearances minus Goals by Coventry") and the target ("Shot 1 · 352 yds", "Max 300") stay pinned at the top of the panel, never overlapped, clipped or scrolled away. Long categories wrap to 2 lines; they never truncate.
- **Suggestions drop down from the field, between the field and the keyboard,** not upward over the question. They emerge from the field they belong to (anchored to it, same left edge and width) and close back into it.
- **Make room instead of overlapping:** while typing, the other pick rows collapse into compact one-line chips (name + stat) or hide, so the stack reads top to bottom: question, active field, up to 3 suggestions, keyboard. Size the panel to `window.visualViewport.height` (keyboard open on iOS Safari and Android Chrome) so nothing sits behind the keyboard.
- **Suggestion rows:** solid surface (no translucent list on the translucent panel), 44px min height, matched letters bold, max 3 visible, tap highlights on touch-down.
- Motion: the panel resizes with a critically damped spring (no bounce, ~0.3s); reduced motion uses a cross-fade.
- **Acceptance:** at 390x844 with the keyboard open, and at 375x667 (small phone), on a 2-line category: the question's bounding box never intersects the suggestion list or the keyboard, while typing in pick 1, 2 and 3. Screenshot each.

### 2026-12-02 (game-designer run 2026-12-02-2101): search placement synced with 021's revision
021 was revised in UI Reviewer run 2026-12-02-2101 and now meets the spec above. **M2 builds search exactly as 021 point 3**; this file no longer carries its own version. In short:
- While a pick field has focus, the panel sits on `window.visualViewport` (bottom = viewport bottom - 8, not `100vh`/`dvh`), bottom-anchored, growing upward. Top bar, hole chip, map, "Pick up to 3" label, Take Shot and empty pick rows hide.
- Panel order while typing: target line (`.hud-target`, "Shot N · yds" + amber "Max N yds"), category (never truncates), picked players as one-line chips in a 2-column grid, the active field, then `.fg-pick-list` **in the flow under the field** (`position: static`, 3 rows of 44 px on mobile, 4 on desktop, solid `--color-paper-3`). Room for the list is reserved while the field has focus, so the question does not move per keystroke. If the panel would leave the viewport, the list drops to 2 rows; the question never gives.
- `listPlacement: 'inline'` on the extracted `PlayerInputRow` in 3D (`'overlay'` stays for 2D). No upward list.
- Picks auto-advance with the keyboard open; Done brings the full panel back. Rows highlight on `pointerdown`, pick on `pointerup`. Panel motion: critically damped spring 0.3 s; reduced motion cross-fades.
- 3D side (this file): the canvas goes to `frameloop="demand"` while a field has focus, and the camera does not move for the keyboard. With the new camera rig (014 Updates) that means: let the address ease finish (yaw spring settled, ~2 s after the ball stops) before the panel opens, or keep the loop running until `rig.state` is still.
- Map placement in point 3 above now matches 021 point 4.
Evidence (UI Reviewer): `agents/ui-reviewer/log/evidence/2026-12-02-2101/` (`mobile-390x844-typing-pick{1,2,3}.png`, `mobile-375x667-typing-pick{1,2,3}.png`, `boxes-*.json`).

### 2026-12-02: Ben, after watching the camera video
- **No backspin.** "The shot onto the green looked to backspin, don't do that." The ball never rolls backwards after landing on any surface. It lands, maybe a small forward bounce, then rolls forward along the shot line and stops.
- **Aim at the pin.** "The ball moves towards the centre of green rather than pin. Either move the pin to the centre or fix the aim." Decision: fix the aim. Every shot's line runs from the ball to the pin (on the fairway, around hazards only where the 2D game's dog-leg rules say so), so the ball finishes on the pin line at the quiz distance, and "yards left" equals the true distance to the pin. Pin positions stay varied on the green.
- **Show the search in the prototype.** "It doesn't show how it looks when you are searching player names to pick." `hud.html` must use the real typing state from ui-reviewer 021 (question pinned, picked chips, field, suggestions dropping down, panel sized to the keyboard), with real names from the game's autocomplete. Record it at 390x844: tap a pick, type a few letters, choose a suggestion, all three picks, Take Shot.

### 2026-12-02 (game-designer run 2026-12-02-2120): the typing state is built in the prototype
`log/prototypes/3d-hole-real/hud.html` now has the real 021 point 3 typing state, with the game's real data, and a 390x844 recording of it.
- **Data:** names from `localhost:3000/api/football-golf?names=1` (5,794, saved to `data/player-names.json`; the endpoint returned an empty list because of ux-tester 018's cached empty read, so the list was fetched with `Cache-Control: no-cache`). Stats from `?data=1`, trimmed to goals, assists, games, nationality (`data/player-stats.json`, 182 KB). Search is the 2D game's (`FootballGolf.tsx:1832`): `normSearch`, `includes()`, first 8, list order. Shot yards are the real totals; a non-matching nationality scores 0 and over the max is the 2D penalty, as in 2D.
- **Keyboard closed:** top bar, hole info chip (top 104, left 8), map, question panel: category, "Pick up to 3 players", three pick fields (2D `PlayerInputRow` look: tick + name + clear when picked), Take Shot.
- **Tap a field:** keyboard opens; top bar, hole chip, map, label, Take Shot and empty rows hide; the panel sits on the keyboard top - 8 (`visualViewport`; `?kb=sim` draws a 380 px iOS stand-in for recordings). Panel order: target line ("Shot 1 · 351 yds  Max 300 yds"), category, picked players as one-line chips (2 columns, tick, ellipsis, ×), active field, suggestions in the flow under it (solid `--paper-3`, 44 px rows, matched letters bold, lime bar on the highlighted row, 3 visible, scrolls), room for 3 rows reserved so the question doesn't move per keystroke. Highlight on `pointerdown`, pick on `pointerup`; Arrow keys and Enter work. A pick moves focus to the next empty field with the keyboard still open; after pick 3 (or Done, or a tap outside) the full panel and Take Shot come back. Panel moves with a critically damped spring (0.3 s response) from its current on-screen position; reduced motion skips it. The camera does not move while typing.
- **Measured** at 390x844 (keyboard top 464), both shots, picks 1-3 (`results.json` → `typingBoxes`): question box 160-244, field bottom 305-307, list 311-445, panel top 147-191. In all 6 states the question is clear of the list (gap 67-111 px), the list starts under the field, and the field and list end above the keyboard (19 px or more). Pick 1 has no chips, so the panel is 40 px lower there, as 021 specifies.
- Video: `log/evidence/3d-golf/round2/round2-390x844-med.webm` (46 s): tap pick 1, type "willian", choose Willian, "richarl" → Richarlison, "martine" → Gabriel Martinelli, Take Shot, drive, result, Next Shot, then Fernandinho, Joelinton, Matheus Cunha, Take Shot, the approach lands on the green and rolls forward to the flag. Contact sheet `video-sheet.png`, stills `shot{1,2}-typing-pick{1,2,3}.png`. Fps median 60, min 58 at Medium.
- Not checked: a real iPhone keyboard (the stand-in only matches the height), 375x667, a 2-line category (the real categories in this run fit on one line), desktop.
- Seen: the hole info chip updates when the result card appears and then shows the next shot ("Shot 3 · 7 yds"); I did not check how the 2D game times this. The 2D list still offers players already picked (021 noted it, not changed here).
- 2026-12-03: Ben approved in chat. Add: the hole result card ("Par", "Birdie") must not cover the map: place it clear of the map at 390x844 and 1440x900.
- Map: build with the current baked map. Reaching the level of the `public/holes/` course art is a must-have before 016 links 3D golf from the golf lobby (Ben: "build, keep improving").
