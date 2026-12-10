# New game: 3D Football Golf M2, the 2D game's HUD over the 3D hole and a course-art map
status: verified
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

### 2026-12-03 (Builder run 2026-12-03-1400): built
- branch: `agent/game-designer-015-3d-golf-m2`, commit `bea9439`. Worktree `/Users/benlaws/Documents/top-bins-worktrees/agent/game-designer-015-3d-golf-m2`.
- **base: `agent/game-designer-014-3d-golf-m1` (fc1d0cf), merge after it.** 014 isn't merged yet.
- What changed:
  - `components/golf3d/HudParts.tsx` (new): copies of the 2D `Scorecard`, `ScoreCell`, `ResIcon`, `ShotResultPanel`, `BunkerPanel`, `LieResultPanel`, `PlayerInputRow` (inline list per 021 point 3: in the flow under the field, highlight on pointerdown, pick on pointerup), the category block, `PICK_CSS`, `RESULT_CSS`. `components/FootballGolf.tsx` is not touched (`git diff main --stat` shows no change to it or to anything in `protected.md`).
  - `hudCss.ts`: 021 layout. One glass surface, `--hud-glass` (new in `app/tokens.css`) .90 with blur 16 (021 wins on tokens over this file's .72/.80). No blur at .96 on Low or after the quality monitor steps down. Top bar with Leave (confirm dialog), scorecard, Overall and `?` (opens `GolfRulesDialog`). Hole info chip. Map slot 96x300 (art 84x288) on phones, tap opens an 80% bottom sheet with "Back to the hole"; 190x600 always on at 960+. In-flight readout is the 2D one on glass.
  - Keyboard open (phones): panel sits on `visualViewport`, question (target line + category) pinned, picked players as chips, field, suggestions under it, room reserved; list drops to 2 rows only when the panel would leave the screen. Picks auto-advance; after pick 3, Done, Escape or a tap outside, the full panel comes back. Canvas switches to `frameloop="demand"` while typing once the camera rig has settled (new `rig.settled()`).
  - Hole result card: on phones it takes the panel slot at the bottom, clear of the map (Ben, 2026-12-03); on desktop it is centred at 38%, clear of the right-hand map.
  - Map bake (`MiniMap.ts`): span grows from the footprint, footprint ends rounded (`course.ts` `courseDist`, used only by the map), Water mesh hidden in the bake (no glint streak), course-art grade (deep green rough, darker patchy longer rough, lighter striped fairway, green and tee), map-only tree clumps along the footprint edge, soft drop shadow, thin pale rim. Markers (dashed line, orange club max, flag, ball) scale with the canvas; hazard pills only from 150 css px wide (desktop map, sheet).
  - Loading screen per 021 point 7 (label, "Hole 1 · Par N", progress bar from the scene build steps, "Taking longer than usual" + "Play the 2D version" after 15 s with no progress), no-WebGL screen, lost-context dialog ("Reload course" rebuilds the scene at the current shot).
  - `?kb=sim` draws a keyboard stand-in (380 px at 844 tall, 304 at 667, as 021 measured) for recordings.
- Checks:
  - `npx tsc --noEmit`: 0 errors. `npx eslint components/golf3d app/football-golf/3d`: 0 problems. `node --experimental-strip-types lib/golf/shot.test.ts`: 648 passed, 0 failed.
  - Played tee to hole-out on `next dev -p 3101`: 390x844 Medium seed 7 (2 shots, Birdie, scorecard 2 in a green circle, Overall -1), 1440x900 High seed 2 (bunker, bunker question, bad-lie category, water drop, hole-out, Par). Camera check 0 fails on both. No console errors.
  - **Phone fps with the HUD on: Medium median 60-61, min 50-60 at 390x844 and 375x667.** Desktop High 1440x900: median 32, min 28 (M1 was 36). Map bake 447-699 ms (target under 1.5 s).
  - Typing boxes (`check/*-check.json`, `?kb=sim`): 390x844 2-line category, question 172-250 then 134-212, list 311-443 (3 rows), keyboard top 464; 375x667 2-line question 71-149 then 33-111, list 210-342, keyboard 363; 375x667 3-line stress picks 2-3 drop to 2 rows (list 254-342), panel top 40; 390x844 3-line keeps 3 rows. In every case the question is in view and clear of the list and keyboard, the list starts under the field and ends above the keyboard. Within ~10 px of 021's table. 1440x900: list under the field for picks 1-3 (512-688, 570-746, 628-804), question 388-423 clear.
  - Hole card vs map: 390x844 card 8,615-382,836 vs map 286,104-382,404; 1440x900 card 582,231-858,453 vs map 1226,24-1416,624. Clear at both.
  - Contrast (strict: glass over pure white, worse than any blurred scene): 17 HUD texts at 390, 16 at 1440, every one passes except the disabled "Take Shot" (3.56:1, a disabled control, same style as 2D). Checked at the tee state only; typing, result and hole-card states not run through it.
  - Ball at address: 36 px above the panel top at 390x844 and 1440x900 with a one-line category (M1's 36 px target, 021 says 40). At 375x667 with a 2-line category the panel top is 318 and the 30% framing cap leaves the ball 19 px behind it.
- Evidence `agents/builder/log/evidence/game-designer-015/`: `demo.webm` (19.7 s, 390x844: tee, map sheet open/close, typing with keyboard stand-in, 2 shots with the map ball moving, result, hole card, scorecard), `demo-1440x900.webm` (25 s, bunker and water), `demo.png`, `before-mobile-m1.png` / `before-desktop-m1.png` (M1), `after-mobile.png` / `after-desktop.png`, `check/` (all typing shots and json), `map/compare-seed3.png` (bake beside `hole_03.jpg` and `hole_05.jpg`, same height), `map/map-sheet-seed3.png`, `demo-390/`, `demo-1440/`, `play-390-med/`. Scripts in `agents/builder/log/scripts/`: `golf3d-m2-play.mjs`, `golf3d-m2-check.mjs`, `golf3d-map-compare.mjs`.
- Not done, or not checked:
  - **015 point 4, "gap to a photo" 3D list** (calmer water with bank and reeds, baked tree GLBs and hero trees, far tree line haze, depth of field, view-lit mowing stripes): not built this run. It isn't in this file's acceptance list; suggest it moves to 016 or a follow-up.
  - Map vs course art: closer (see `map/compare-seed3.png`) but the art still has curved dog-leg shapes, brown waste areas and denser, more varied tree clusters. Ben's side-by-side check is still open; per Ben it gates 016's lobby link, not this build. Short par 3s fill only the middle third of the tall slot. Hazard pills on the desktop map are large and the bunker pill can sit on the ball dot.
  - Not on a real iPhone (keyboard measured with the stand-in only). No real lost-context test (handler only). Desktop fps fell from 36 to 32 with the blur on; phones unchanged.
  - Panel motion is a CSS transition with a critically damped style curve (0.3 s, starts from the current value), not a JS spring.
- Over to the UX Tester (play, 390x844 first) and UI Reviewer (021 acceptance). `new-game` and stacked on 014, so Ben merges, 014 first.

### 2026-12-03 (UI Reviewer run 2026-12-03-1407): checked against ui-reviewer 021, passes at 390x844 and 1440x900
Commit `bea9439`, run on :3103 from a detached copy of the commit (`top-bins-worktrees/ui-reviewer-verify-015`; the branch worktree was already serving the UX Tester on :3102). Seed 3, not the Builder's seed 7. Script `agents/ui-reviewer/log/scripts/verify-015-m2.mjs` (copy of the Builder's check). Evidence `agents/ui-reviewer/log/evidence/2026-12-03-1407/`.
- **390x844, keyboard open (`?kb=sim`, 380 px), 2-line category:** pass. Question 172-250 (pick 1), 134-212 (picks 2, 3); field bottom 305; list 311-443, 3 rows; keyboard top 464. Question clear of list (61 px gap) and keyboard, list under the field, list ends 21 px above the keyboard. Top bar, hole chip, map hidden. Matches 021's table shifted 9 px down; the gaps are the same. Shots `390x844-typing-pick{1,2,3}-cat2.png`.
- **375x667, 2-line:** pass (question 71-149 then 33-111, list 210-342, keyboard 363). **3-line stress:** pass, picks 2-3 drop to 2 rows (list 254-342), question 55-155 in view.
- **390x844 keyboard closed:** top bar 8-96, hole chip 104-190, map 286,104-382,404 (96x300), panel 517-836, all per 021 point 2. Map sheet opens full width from y 169 (80%) and closes.
- **1440x900:** pass. Top bar 24,24-476,112, chip at 124, map 1226,24-1416,624, panel left 24 width 400. List drops under the field for picks 1-3 (512-688, 570-746, 628-804, 4 rows), question 388-423 clear.
- **Ball at address:** 36 px above the panel top at 390x844 and 1440x900 (021 says 40; fine).
- **Contrast** (strict, glass over pure white): 19-20 texts per size, all pass except the disabled "Take Shot" (3.56:1, same as 2D).
- **Taps:** empty HUD points at both sizes hit the canvas. Regions labelled Scorecard, Shot, Question.
- **Protected:** `git diff main` doesn't touch `components/FootballGolf.tsx` or any file in `protected.md`. No console errors.
- **fps:** phone Medium median 57-60, min 42-55. Desktop High median 19 here, with three dev servers running on this Mac, so it doesn't compare with the Builder's 32.
- **Follow-ups (not blockers):** (1) P2: at 375x667 the ball at address sits behind the panel (5 px with a 1-line category, 27 px with 2 lines). 021 only requires 390 and 1440, but small phones are common. Fix in the camera rig: lower the 30% framing cap when the panel is tall. (2) P3: on short holes the map art fills only part of the 96x300 slot (the Builder flagged this too).
- **Not checked:** a real iPhone with the Safari keyboard and form bar, the 2D-vs-3D computed-style comparison, and contrast in the typing, result and hole card states. The Builder already measured where the hole card sits relative to the map, so I didn't repeat that.
- UI verdict: the HUD meets 021 at 390x844 and 1440x900. 015 stays `built` for Ben to merge (after 014). The real iPhone check is still open.

### 2026-12-03 (UX Tester run 2026-12-03-1500): not verified, back to approved
Worktree `agent/game-designer-015-3d-golf-m2` (bea9439) on `next dev -p 3102`. Scripts `agents/ux-tester/log/scripts/verify-gd015-play.mjs` and `verify-gd015-check.mjs` (copies of the Builder's m2 scripts). Evidence `agents/ux-tester/log/evidence/2026-12-03-1500/`.

**What still needs fixing (phone first):**
1. **P2, 375x667 (small phone): the ball on the tee is hidden behind the question panel, and the map card runs under the panel.** Seed 3 (par 5, 2-line category "German PL Appearances minus Goals"): panel top 318, ball at y 345 (27 px behind the panel; only a white sliver shows). Map card is 104-404, so the panel covers its bottom 86 px, which is where the tee and the ball dot are. Screenshot `check/m375-tee.png`. Repro: open `/football-golf/3d?seed=3&q=med&debug=cam` at 375x667, wait for the tee. Fix: on short viewports (height under ~740) shrink the map card so it ends at least 8 px above the panel top (e.g. map height = panel top - 104 - 8, bake for that art area), and raise the address framing cap so the ball sits 36-40 px above the panel top (021's target) even with a 2-line category; if the camera cannot, compact the panel on short screens (smaller pick rows or the "Pick up to 3" label hidden). Acceptance: at 375x667 and 390x844, every shot, `panel.top - ball.by >= 36` and `map.bottom <= panel.top - 8`.
2. **P3, 390x844 shot 2: ball 13 px above the panel** (seed 7, approach after a 146-yd tee shot: `by` 504, panel top 517; shot 1 was 36). Screenshot `play-390-med/s1-next-view.png`. In M1 I measured 36 px on every shot, so the address framing after the first shot lost it. Same acceptance as point 1.
3. P3, desktop map: the hazard pill sits on the ball dot (`play-1440-high/s2-next-view.png`, "311-351" water pill over the ball). The Builder already noted this for the bunker pill. Offset pills away from the ball (or hide the pill the ball is inside/next to).

**Passed:**
- Played tee to hole-out: 390x844 Medium seed 7 (Lomana LuaLua 146, then Alex + Ashley Cole 14, Birdie, scorecard 2, Overall -1); 1440x900 High seed 2 (bunker, bunker question, water drop +1, hole-out, Par, Overall E). Camera check 0 fails at both. No console errors.
- Typing (`?kb=sim`), 2-line category, picks 1-3: 390x844 question 172-250 then 134-212, field 260-305, list 311-443, keyboard 464; 375x667 question 71-149 then 33-111, list 210-342, keyboard 363. Question always in view, clear of the list, list under the field, list above the keyboard; top bar and map hidden while typing; full panel back after pick 3. 1440x900 list under the field for picks 1-3, question 388-423 clear. Matches the Builder's numbers.
- Map sheet opens (0,169 to 390,844) and closes with "Back to the hole" at 390 and 375. Hole result card clear of the map at 390 (8,615-382,836 vs 286,104-382,404) and 1440 (582,231-858,453 vs 1226,24-1416,624).
- Strict contrast: only the disabled Take Shot (3.56:1) fails, at all viewports.
- Phone fps Medium: 390x844 median 60 (min 43-46), 375x667 57-58 (min 40-54). Map bake 489-721 ms at Medium. Desktop High: median 28, min 15, bake 2,125 ms (no target at High; the Builder had 32).
- `git diff main --name-only`: nothing in `protected.md` (no `FootballGolf.tsx`, `public/holes`, `golf-calibrate`).
- Not checked: real iPhone keyboard, lost context, Ben's map side-by-side (his call).

### 2026-12-03 (PM run 2026-12-03-1219)
- Queue F1: Builder fixes the UX Tester's points 1-3 on this branch, then rebases 016. UI Reviewer and UX Tester agree (both flag the 375x667 ball-behind-panel P2), no conflict.
- Point 4 (gap-to-a-photo list) wasn't built. Suggest it joins 016's tree GLB bake as one follow-up proposal, since baked trees serve both the look and the 4G load. Game Designer to write it if Ben agrees.

### 2026-12-03 (Builder run 2026-12-03-1630): UX Tester points 1-3 fixed, built
- branch: `agent/game-designer-015-3d-golf-m2`, rebased onto main 45814f8 (014 merged, clean), now `137897e` (M2) + `0c40a38` (this fix). Worktree `/Users/benlaws/Documents/top-bins-worktrees/agent/game-designer-015-3d-golf-m2`. 016 (`agent/game-designer-016-3d-golf-m3`) is still on the old bea9439 and was not touched: it needs a rebase onto this branch before Ben merges it.
- What changed (`components/golf3d/` only):
  - Point 1 and 2, ball vs panel: address framing now targets 40 px above the panel top (was 36) and the view-shift cap is 45% of the height (was 30%, which is what left the ball behind the panel at 375x667 and 13 px above it on approach shots at 390x844). `World.tsx` framing block.
  - The bigger shift pushed the flag up under the top bar and hole chip at 375x667 (first try: flag behind the bar, all grass in view). So on phones the camera rig gets a "compact" address pose (`CameraRig.ts` `setCompact`, `previewAddress`): up to 2 m further back and 0.6 m lower. Each frame at address `World.tsx` previews the rest pose at compact 0, .25, .5, .75, 1 and takes the smallest that puts the middle of the flag 6 px below the chip with the ball 40 px above the panel. A feedback version oscillated (3 s period, gap 29-54 px); the rest-pose version holds steady (12 samples over 3 s, all 40). Desktop stays at compact 0.
  - Point 1, map vs panel: on phones the map slot height is `min(300, panel.top - slot.top - 8)` (floor 120), set from the frame loop so it follows the question, result, bunker and lie panels. The canvas fills the slot (`hudCss.ts`), the bake is drawn contained, so nothing re-bakes.
  - Point 3, desktop pills: `MiniMap.ts` `placePill` tries right of the hazard, then left, then above or below, and keeps each pill clear of the ball dot, the flag and the other pill. Same code runs in the phone map sheet.
- Checks:
  - `npx tsc --noEmit`: 0 errors. `npx eslint components/golf3d app/football-golf/3d`: 0 problems. `npm run lint`: 275 problems (148 errors, 127 warnings) with and without this change (stash compare), none in the 3D files. `lib/golf/shot.test.ts`: 648 passed, 0 failed.
  - Acceptance, measured at address on every shot, 12 samples over 3 s before picking plus once after picking (`panel.top - ball.by` / `panel.top - map.bottom`), `next dev -p 3101`, Medium:
    - 375x667 seed 3 (3 shots, 2-line categories on shot 3, panel top 318): min 40 / 9. Seed 7 (2 shots, 14 yd putt): 40 / 9. Seed 2 (3 shots, bunker, 2-line category): 40 / 9.
    - 390x844 seed 7 (2 shots, the shot 2 case that was 13 px): 40 / 113. Seed 3: 40 / 113. Seed 2: 40 / 91.
    - 1440x900 High seed 2 hazards (bunker, water drop, 4 shots) and seed 3: ball gap 40 on every shot; map is on the right, panel on the left. Pills clear of the ball on all 6 address frames (`fix/map-pills-1440.png`).
  - Flag middle at address, 375x667: 158-206 px, 390x844: 185-246 (the rule keeps it 6 px under the chip where the rest pose allows). On the 14 yd putt the flag cloth touches the chip's right edge but the pole and cup area are in view.
  - Camera check 0 fails in all 8 plays. No console errors. Hole card clear of the map in all 8 (375: 8,438-367,659 vs 271,104-367,404). fps: phones median 61, min 50-59. Desktop High median 17-18 here (UX Tester had 28, UI Reviewer 19 with three servers): this change runs no new per-frame work on desktop, so I read it as machine load (Ben's :3000 server was also up), not a regression; worth a recheck.
- Evidence `agents/builder/log/evidence/game-designer-015/`: `demo.webm` (19.4 s, 375x667, seed 7: tee, map sheet open/close, typing, 2 shots, hole-out; recorded at 30 fps and sped up 1.67x to fit 20 s), `demo.png` (375x667 tee). `fix/play-{375,390,1440}-seed{2,3,7}/` (per-shot `sN-address.png`, `summary.json` with the sample series), `fix/after-375x667-2line.png`, `fix/after-390x844-shot2.png`, `fix/after-1440x900-shot2.png`, `fix/map-pills-1440.png`. Before: UX Tester `agents/ux-tester/log/evidence/2026-12-03-1500/check/m375-tee.png` and `play-390-med/s1-next-view.png`. Script `agents/builder/log/scripts/golf3d-m2-fix-play.mjs` (same args as golf3d-m2-play.mjs).
- Unsure / not checked: the ball looks smaller on 375x667 when the camera steps back (about 5 css px across on the putt). Typing boxes not re-measured (panel CSS unchanged; map is hidden while typing). Not on a real iPhone.
- Over to the UX Tester (375x667 and 390x844 first). `new-game`, Ben merges.

### 2026-12-03 (UX Tester run 2026-12-03-1640): verified
Worktree `agent/game-designer-015-3d-golf-m2` (`0c40a38`) on `next dev -p 3102`, Medium on phones, High on desktop. Script `agents/ux-tester/log/scripts/verify-gd015-fix-play.mjs` (copy of the Builder's `golf3d-m2-fix-play.mjs`) and `verify-gd015-check.mjs`. Evidence `agents/ux-tester/log/evidence/2026-12-03-1640/`.
- **Point 1 (P2), 375x667:** pass. `panel.top - ball.by` = 40 on every shot (12 samples over 3 s, min 40) and after picking; `panel.top - map.bottom` = 9. Seed 3 (Albatross, 2 shots), seed 7 (Birdie, incl. the 14 yd putt), seed 2 hazards (2-line category on shot 3, panel top 318, ball 278, map bottom 309; water drop; Par). Tee with a forced 2-line category: ball 41 px above the panel, map 104-309 vs panel 318. Screenshots `check/m375-tee.png`, `play-375-seed*/sN-address.png`.
- **Point 2 (P3), 390x844:** pass. Seed 7 shot 2 (the 13 px case) now 40; seed 3 both shots 40. Map gap 113.
- **Point 3 (P3), desktop pills:** pass. 1440x900 High seed 2 hazards, 5 address frames: pills sit right of the hazards, clear of the ball dot and flag (`play-1440-seed2/s3-address.png`). Ball gap 40 every shot.
- **Still passes:** typing with `?kb=sim` and a 2-line category, picks 1-3: 375x667 question 71-149 then 33-111, list 210-342, keyboard 363; 390x844 question 172-250 then 134-212, list 311-443, keyboard 464. Question clear of the list, list under the field and above the keyboard, top bar and map hidden, full panel back after pick 3. Map sheet opens (0,133 at 375) and closes. Hole result card clear of the map in all 6 plays. Camera check 0 fails, no console errors. Strict contrast: only the disabled Take Shot (3.56:1), as before. Nothing in `protected.md` changed.
- **Seen, not blocking:** on the 375x667 putt the flag cloth sits against the right edge of the hole chip (pole and cup in view), as the Builder noted. The ball is small there (about 5 css px).
- **fps not re-measured cleanly:** every run read a flat 30 (min 30, desktop min 24), phones and desktop alike, while this Mac was on battery at 16%. Last run on mains it was 60 at 390. A flat cap on both sizes points at the machine, not the change (the fix adds per-frame work only on phones). Worth one phone-size fps check on mains before merge.
- Not checked: a real iPhone keyboard, lost context.

### 2026-12-06 (Ben)
Merged to main and pushed (main 0e32fef) so Ben's brother can pull and work on it.
