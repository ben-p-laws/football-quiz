# New game: 3D Football Golf M1, a playable random hole on its own route
status: verified
severity: P1
type: new-game
area: golf-solo
source: game-designer · run 2026-12-02-1951 (task 006)
change: Play one random hole of Football Golf in 3D

## Problem
013 (approved 2026-12-02) picked the stack and the look. Nothing playable exists yet. M1 is the smallest build that a player can finish: one generated hole, the photoreal look, the real question flow, a score. Not linked from the site.

## Evidence
- Prototype to port: `agents/game-designer/log/prototypes/3d-hole-real/hud.html` (3D hole + the 2D game's panels + baked map). The look-only version is `index.html` in the same folder.
- Screens at 390x844 (Medium tier) and 1440x900 (High): `agents/game-designer/log/evidence/3d-golf/hud/hud-{mobile-med,desktop-high}-{1-tee,2-map-open,3-flight,4-result,5-second-shot,6-holed}.png`. Driver: `log/scripts/proto-hud-2026-12-02.mjs`.
- 2D design it reuses: `agents/builder/log/evidence/ui-reviewer-007/picks-mobile-after.png`, `ui-reviewer-010/after/shot-result-mobile.png`, `hole-result-1-mobile.png`.

## Proposed change
### Scope
1. **Route.** `app/football-golf/3d/page.tsx` (server component, metadata, `robots: { index: false }`) renders `app/football-golf/3d/Client.tsx` (`'use client'`) which loads `components/golf3d/Golf3D.tsx` with `dynamic(() => import(...), { ssr: false })`. Read `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md` first (`ssr:false` must be in a client component). No link from anywhere on the site.
2. **Packages.** The `npm i` line in 013 "Packages". Dev: `@gltf-transform/cli` for the tree bake.
3. **Shared logic, copied, not moved.** `lib/golf/questions.ts` (category pick + player search, same API routes as 2D), `lib/golf/shot.ts` (yards from picks, driver cap 300, gimme within 5, OOB past +50, water drop, bunker), `lib/golf/holeGen.ts` (random par 3/4/5: distance, hazards and bunkers as yard ranges, seeded). Port from `components/FootballGolf.tsx` by reading it; do not edit it or import any symbol listed in `agents/protected.md`. `lib/golf/shot.test.ts` with fixed cases: gimme at 5, OOB at 51 past, driver 301 capped, water drop, bunker lie.
4. **Scene** (`components/golf3d/`): `Sky`, `Terrain` (turf shader), `Grass`, `Trees`, `Water`, `Pin`, `Ball`, `PostFX`, `QualityTier` (High/Med/Low per 013; `detect-gpu` first guess, phones start at Med, drei `PerformanceMonitor` drops a tier on median < 50 fps for 3 s). All geometry comes from the 2D `Hole` object; scoring never reads 3D. Port the maths from `index.html` lines 58-103 (hole, `surf`, `heightAt`) and the materials as they are.
5. **Camera.** `CameraRig`: tee view (4.6 m back, 1.55 m eye), simple flight follow, lie view for the next shot. **Framing contract from UI Reviewer 021 point 9:** the ball at address sits ~40 px above the question panel's top edge via `camera.setViewOffset(w, h, 0, shift, w, h)` with `shift` from the projected ball and the panel's `getBoundingClientRect().top` (prototype `frameAbovePanel()`; shift capped at 24% of height, eased, 0 during flight). Verified in `hud-mobile-med-1-tee.png`.
6. **HUD.** The 2D game's own blocks, positioned over the canvas (see M2 015 for the final spec): scorecard strip + Overall top, question panel bottom (Hole/Par label, "Shot N · yds", amber "Max N yds", category, 3 pick rows with autocomplete, green Take Shot), shot result card (yds, remaining, breakdown, lime Next Shot), hole result pop. In M1 these may be plain ports of the 2D markup and CSS; M2 finishes them.
7. **Map.** The baked top-down map from the prototype (`bakeMap()` in `hud.html`), 100 px wide top-right on phones, tap to enlarge. M2 brings it up to the course-art level.
8. **Not in M1:** sound, landing/hazard moments, loading art, lobby link, daily, H2H, round of several holes (M1 is one hole, scorecard shows 1 hole plus 2 placeholders).

### Gotchas found in the prototype
- `postprocessing`'s `EffectComposer.setSize(w,h)` calls `renderer.setSize(w,h)` with `updateStyle` defaulting to true, which sets an inline CSS width on the canvas. Always pass `false` when sizing a second composer (the map bake), or the 3D view shrinks to the map's width (seen on desktop, fixed).
- ez-tree's leaf shader breaks under instancing; use the prototype's leaf material.
- Fps varies ~10 run to run; quote medians over 12 s.

### Acceptance check
- `/football-golf/3d` plays one hole from tee to hole-out at 390x844 first, then 1440x900, in headed Chromium; ball visible above the panel at address in both.
- Phone-size fps (Apple M1 Chromium, 390x844 DPR 3, HUD on): Medium median 50+, Low 60. Prototype measured: Medium 52-58, Low 61, High 29 (High is not for phones), Medium with `backdrop-filter` off 60.
- `lib/golf/shot.test.ts` passes; `components/FootballGolf.tsx` and every file in `agents/protected.md` unchanged (`git diff main --stat`); `next build` passes and other routes' output is unchanged.
- **`demo.webm`** at 390x844: load, pick 2 players, take shot, flight, result, next shot, hole out, score updates. Second clip at 1440x900.
- Ben opens it on his phone at `?q=med` and `?q=low` before M3's lobby link.

Build effort: L (new stack, scene port, shared logic, HUD port).

### 2026-12-02: Ben, camera must always stay behind the ball
Ben, watching the tests: "the camera swaps direction as the ball lands, the camera should always follow the ball, never going ahead or on top, it should always stay behind."
- **Rule:** during flight, bounce, roll and landing, the camera sits behind the ball along the shot's direction (tee or last lie towards the aim point), slightly above, looking past the ball down the hole. It never passes the ball, never goes overhead, never flips round.
- **Likely cause to fix:** don't derive the camera direction from the ball's live velocity (it goes near zero or reverses on landing and bounce, so the camera swings). Lock the heading for the whole shot from the shot's start and aim points; position = ball − heading × distance + up × height, eased with a critically damped spring (no overshoot) so it follows smoothly.
- **Between shots:** once the ball stops, keep the same side and ease round to a new behind-the-ball view facing the pin for the next shot. Never cut to the opposite side.
- **Acceptance:** record `demo.webm` at 390x844 of several shots including a short chip and a landing that bounces back; in every frame the ball is in front of the camera (ball's view-space z < 0 and the camera's distance along the heading stays behind the ball). Log a per-frame check in the prototype.

### 2026-12-02 (game-designer run 2026-12-02-2101): camera fixed in the prototype, port this rig
**Cause** (prototype before the fix, same code the Builder would have ported): the flight camera sat at a fixed world offset (ball + 16 m on world z, + 2 m on x), not along the shot; it looked at the ball, then 0.7 s after landing switched to a look point 110 yds ahead and lerped across. On a bent hole the two disagree, so the view swung round on landing. An overshoot also teleported the ball back to the pin, and after a hole-out the next-shot heading was a zero vector, which put the camera on top of the ball.
**Fix**, now in `agents/game-designer/log/prototypes/3d-hole-real/camera-rig.js` (used by `index.html` and `hud.html`). `CameraRig` in M1 should be a port of it:
- `makeShot()`: the ball travels a straight line from its lie to the aim point: carry, two hops, roll. `spin: 'back'` lands 2-7 m past the aim and spins back to it (default for a wedge of 130 yds or less finishing within 20 yds of the pin). Overshoot leaves the ball past the pin as in the 2D game (`calcNewBallState`), and the next shot plays back. No teleport.
- `rig.startShot(heading)`: heading = normalize(aim - start) on xz, locked for the whole shot. Live velocity is never read.
- `rig.update(dt, ball)`: every motion is a critically damped spring (implicit step, no overshoot at any dt): yaw (omega 2.5, shortest arc), address-to-follow blend (3.0), follow point (4 at rest, 12 in flight). Camera = follow - heading x dist + up x height; address 4.6 m back at 1.55 m eye, in flight 9 m back at 2.6 m + half the ball's height. The look direction comes from the eased yaw. At address the camera looks down the hole. In flight it aims just past the ball, so the ball stays framed whatever the lag.
- Guards: the follow point may not lead the ball by more than dist - 2.5 m along the heading (bounce-back), and the camera is never steeper than 35 degrees above the ball.
- Between shots: 0.7 s after the ball stops, `rig.address(ball, nextAim)` sets the new heading, and the camera orbits round the ball by the shortest arc. A 180 degree turn (ball past the pin) peaks at about 155 degrees/s and settles in about 2 s. It never cuts.
- `rig.check(ball, dt)`: the per-frame check, run after the final camera matrices (view offset included). Checks: ball view-space z < 0; camera at least 2.5 m behind the ball along the heading; pitch above the ball at most 35 degrees; ball inside the frustum; yaw rate at most 240 degrees/s. Keep it in M1 behind `?debug=cam` and in the acceptance run.

**Check results** (`log/evidence/3d-golf/camera/check-results.json`, per-frame rows in `hud-check-frames.json` and `index-check-frames.json`). Shots: 250 yd drive, 85 yd approach that lands past the pin and spins back, 30 yd chip that runs 13 yds past the pin (camera eases round 180 degrees), 13 yd putt back to hole out:
| Run | Frames | Ball behind camera (view z) | >= 2.5 m behind on heading | Overhead | Off screen | Flip | Min metres behind | Max pitch | Max yaw rate |
|---|---|---|---|---|---|---|---|---|---|
| hud.html 390x844 DPR 3, Medium | 2265 | 0 fail | 0 fail | 0 | 0 | 0 | 4.6 | 19.6 deg | 154 deg/s |
| index.html 390x844 DPR 3, Medium | 1819 | 0 fail | 0 fail | 0 | 0 | 0 | 4.6 | 19.6 deg | 154 deg/s |
| rig stepped at dt 1/30 / 1/60 / 1/144 | 878 / 1744 / 4172 | 0 fail | 0 fail | 0 | 0 | 0 | 4.58-4.61 | 19.0 deg | 153-158 deg/s |
Frame-rate independence: camera-to-ball distance 1.5 s into the drive is 25.5 / 25.2 / 25.3 m at 30 / 60 / 144 Hz. Phone fps with the HUD: Medium median 61, min 59.
Before the final version, the check caught two faults, both fixed: a separate look-point spring lagged behind the camera during the drive (the view flipped, 136 failing frames), and on the 180 degree ease it lost the ball (66 frames).
Video: `log/evidence/3d-golf/camera/camera-390x844-med.webm` (hud.html, 45 s), contact sheet `video-sheet.png`, stills `hud-<shot>-{1-launch,2-landed,3-next-view}.png`. Script: `log/scripts/camera-2026-12-02.mjs <outDir> [q]`.
**Acceptance for M1 (replaces the camera line above):** port `camera-rig.js`, then the same four shots at 390x844 give 0 failing frames in `rig.check`, and `demo.webm` shows it.

### 2026-12-02: Ben, after watching the camera video
- **No backspin.** "The shot onto the green looked to backspin, don't do that." The ball never rolls backwards after landing on any surface. It lands, maybe a small forward bounce, then rolls forward along the shot line and stops.
- **Aim at the pin.** "The ball moves towards the centre of green rather than pin. Either move the pin to the centre or fix the aim." Decision: fix the aim. Every shot's line runs from the ball to the pin (on the fairway, around hazards only where the 2D game's dog-leg rules say so), so the ball finishes on the pin line at the quiz distance, and "yards left" equals the true distance to the pin. Pin positions stay varied on the green.
- **Show the search in the prototype.** "It doesn't show how it looks when you are searching player names to pick." `hud.html` must use the real typing state from ui-reviewer 021 (question pinned, picked chips, field, suggestions dropping down, panel sized to the keyboard), with real names from the game's autocomplete. Record it at 390x844: tap a pick, type a few letters, choose a suggestion, all three picks, Take Shot.

### 2026-12-02 (game-designer run 2026-12-02-2120): no backspin and aim at the pin, done in the prototype
Both fixes are in `log/prototypes/3d-hole-real/camera-rig.js`, used by `hud.html` and `index.html`. Port them with the rig.
- **No backspin.** `makeShot()` has no `spin` option any more. Every shot is carry, two small forward hops (30% and 12% of the roll), then a forward roll. Distance along the shot line never decreases: the carry ease `1.6u - 0.6u²` is increasing on [0,1] and the hops and roll only add. The old "land past and spin back" wedge is gone.
- **Aim at the pin.** New `aimAtPin({pos, pin, yards, YD, onGreen})`: the shot line is the straight line from the ball to the pin; the ball finishes `yards` along it. Gimme within 5 yds goes in. An overshoot finishes past the pin on the same line (as 2D `calcNewBallState`) and the next shot plays back. "Yards left" is `distance(ball, pin)`, so it is always the true distance. If the rest point is on the green, the roll is cut so the landing is on the green too (an approach lands on the putting surface and runs on towards the flag).
- **Game state** in 3D is the ball's x,z, not a yards-along-the-centreline number. `holeGen` reports the hole's yardage as the straight tee-to-pin distance (351 yds on seed 7, was 352 along the centreline).
- **Hole generator:** the fairway bend is capped at ±8 m (was ±28 m). The 2D game has no dog-leg aim rule (its curved path is only drawn), so a straight line at the pin must stay on the fairway; with ±28 m it ran through the rough from 100 to 280 yds on seed 7 (`log/scripts/bend-check.mjs`). Narrowest fairway half width is ~11 m. Real dog-legs would need an aim rule first; not in M1.
- **Pin:** seeded, anywhere on the green 30-60% of its radius from the centre (was fixed 3 m off centre). Camera at address faces the pin.

**Measured** (`log/evidence/3d-golf/round2/results.json`, hud.html, 390x844 DPR 3, Medium, seed 7, real picks):
| Shot | Yards | Yds left before | Yds left after (true) | Expected | Rollback | Max / final offset from shot line | Landing | Rest |
|---|---|---|---|---|---|---|---|---|
| Drive: Willian 92 + Richarlison 103 + Gabriel Martinelli 65 (G+A, BRA) | 260 | 351.3 | 91.3 | 91.3 | 0 m | 0 / 0 m | fairway | fairway |
| Approach: Fernandinho 20 + Joelinton 24 + Matheus Cunha 40 (Goals, BRA) | 84 | 91.3 | 7.3 | 7.3 | 0 m | 0 / 0 m | green | green, 5 m roll forward, short of the pin |
Rig stepped at dt 1/30, 1/60, 1/144 (`rig-test.html`, drive, approach, chip past the pin, putt back): rollback 0 m and line offset 0 m in all three.
**Camera rule kept:** per-frame `rig.check` over the whole recording, 2412 frames, 0 failing (min 4.6 m behind, max pitch 19.1°); rig-test 925 / 1840 / 4400 frames, 0 failing. Phone fps with the HUD and typing: median 60, min 58.

**Acceptance for M1 (adds to the camera line):** `lib/golf/shot.test.ts` also checks: the 3D path's distance along the shot line never decreases (rollback 0 at 1/30, 1/60, 1/144 dt), the rest point is on the ball-to-pin line (offset < 1 cm), yds left after = |yds left before - yards| (or 0 on a gimme). `demo.webm` shows an approach landing on the green and rolling forward to the flag.
Evidence: `log/evidence/3d-golf/round2/` (`round2-390x844-med.webm`, `video-sheet.png`, `shot2-landing.png`, `shot2-rolling.png`, `shot2-rest.png`). Script: `log/scripts/round2-2026-12-02.mjs <outDir> [q]`.
- 2026-12-03: Ben approved 014, 015 and 016 in chat. Build in order 014, 015, 016.

## Updates
### 2026-12-03 (builder run 2026-12-03-1200): built
- branch: `agent/game-designer-014-3d-golf-m1` (commit `fc1d0cf`), base `main` (d2785c9). No earlier 3D branch existed. Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/game-designer-014-3d-golf-m1`. Never auto-merged (new-game, package.json): Ben merges.
- **Route:** `app/football-golf/3d/page.tsx` (noindex, no links anywhere) -> `Client.tsx` (`dynamic(..., { ssr:false })`) -> `components/golf3d/Golf3D.tsx`.
- **Packages:** the 013 `npm i` line at its versions, plus `@types/three@0.187.0`. Not added: `@gltf-transform/cli` (nothing to compress yet, see below).
- **Shared logic, copied not moved:** `lib/golf/questions.ts` (category pick incl. the <50 yd club question, bad-lie season questions, bunker questions, player value, the 2D search), `lib/golf/shot.ts` (club max, water drop, OOB past 50, gimme within 5, bunker lie, calcNewBallState, strokes), `lib/golf/holeGen.ts` (seeded par 3/4/5 by the 2D rules; island par 3s left out of M1), `lib/golf/shotPath.ts` (camera-rig.js `aimAtPin`/`makeShot`, no backspin). `components/FootballGolf.tsx` and every protected file unchanged (`git diff main --stat` on them is empty). PL data only, no euro mode.
- **Scene:** `components/golf3d/` Sky, Terrain, Grass, Trees, Water, Pin, Ball, PostFX, QualityTier, CameraRig, MiniMap, course.ts, World.tsx (R3F canvas: build, flight, rig, shadow follow, framing, post FX, map). Ported from `index.html`/`hud.html` as they are.
- **How 3D follows the 2D state:** every shot runs on the straight tee-to-pin line, so the ball's spot is `pin + (yards left) along the line` (past-pin side flips). The pin is solved so tee-to-pin is exactly the hole's yards. The rule pond and the rule bunker are centred on that line and their wobble is zero on it, so the water/sand edge sits exactly at the 2D yard range. One decorative greenside bunker sits off the line.
- **Changes from the prototype, and why:**
  1. At address the camera looks at the pin (spring-eased, `min(0.9 x distance, 70 m)`), not 70 m past it: on a 14 yd putt the flag was hidden behind the info chip.
  2. Framing shift cap 30%, not 24% (UI 021 point 9): off the tee the ball sits 5 cm lower and with 24% it ended 13-16 px *behind* the panel at Low and on desktop. With 30% it is 36 px above on every shot measured. UI Reviewer may want to check this.
  3. Pond bank starts 1 m outside the rule edge (was 6 m) and the water mesh traces the edge exactly: the 2D water drop (hazard start - 1 yd) used to sit under the water surface.
  4. `?debug=1` shows the fps/tier/camera overlay; any `?debug=` exposes a test hook (`window.__g3dQ`) that scripts use to pick real players. `?q=high|med|low`, `?seed=N`, `?noblur=1` as in the prototype.
  5. Trees are generated in the browser by ez-tree (own lazy chunk), as in the prototype. Baking them to GLB is item 2 of 013's gap list.
- **Checks run:**
  - `node --experimental-strip-types --no-warnings lib/golf/shot.test.ts`: `648 passed, 0 failed` (gimme at 5 both sides, no gimme at 6, gimme tap-in stroke, holed exact, OOB at 51 past, 50 past plays back, driver 301 over / 300 fine, water drop to 279, no water from past the pin, bunker lie, no new bunker from the bunker, 199 seeds valid and deterministic, path rollback 0 / on the line < 1 cm / yds left = |before - yards| at dt 1/30, 1/60, 1/144).
  - `npx tsc --noEmit`: 0 errors. `npx eslint app/football-golf/3d components/golf3d lib/golf`: 0 problems (the branch changes no existing source file). `npx next build`: passes, `/football-golf/3d` is the only new route (static); route list otherwise identical. Not byte-compared.
  - Played tee to hole-out in headed Chromium (Metal, Apple M1) with real players typed into the autocomplete (`agents/builder/log/scripts/golf3d-play.mjs`):

| run | viewport | tier | result | camera check (frames, fails) | fps median / min | ball px above panel at address |
|---|---|---|---|---|---|---|
| demo-run | 390x844 DPR 3 | med | Birdie (146 yds onto green, roll forward, 14 yd holed) | 0 fails | 60 / 33 | 36, 36 |
| play-past | 390x844 DPR 3 | low | 190 yds, 30 past the flag; camera orbits 180 deg (max 162 deg/s), plays back, holed | 1915, 0 | 60 / 42 | 36, 36 |
| play-hazards (seed 2) | 390x844 DPR 3 | med | bunker -> bunker question -> bad lie season question -> water drop at 310 (x2) -> holed, Triple Bogey 7 | 4561, 0 | 61 / 33 | 28-36 (run before the 30% cap; ball above panel on every shot) |
| play-mobile-auto (seed 23, no ?q) | 390x844 DPR 3 | auto: med, dropped to low by PerformanceMonitor | Par 4 in 4 | 3712, 0 | 60 / 33 | above panel on all 4 |
| play-desktop | 1440x900 | high | Birdie | 1256, 0 | 36 / 31 | 36, 36 |
  Ready (loading screen gone) 10.6-13.3 s on localhost with a warm cache; 21.7 s on the auto run. Most of it is tree generation. Min fps is the frame after a shot starts or the map/scene first draw. Phone fps is an M1 at 390x844, not a real phone: Ben checks on his phone at `?q=med` and `?q=low`.
- **Evidence:** `agents/builder/log/evidence/game-designer-014/`: `demo.webm` (390x844, 19.8 s, the 23.8 s screencast sped up 1.2x with Playwright's ffmpeg; 1x original `demo-raw-1x.webm`), `demo-1440x900.webm`, `demo.png`, `before-{mobile,desktop}.png` (main: 404, the route is new), `after-{mobile,desktop}.png`, and per run folders `demo-run/ play-past/ play-hazards/ play-mobile-auto/ play-desktop/ play-mobile/ play-mobile-low/` with screenshots (tee, typing, picked, flight, result, bunker, next view, holed) and `summary.json`. No golf hole area exists on this route, so the 2D calibration is untouched by construction.
- **Not done / unsure:**
  - Load size: `public/golf3d` is 14 MB uncompressed (High loads the 5.4 MB 2k HDR). KTX2 / Ultra HDR / baked trees are in 013's plan; not in M1. Load time on 4G not measured.
  - The phone keyboard path uses `visualViewport` (panel sits on the keyboard); only checked in desktop Chromium, where there is no on-screen keyboard. Needs a real phone.
  - Rendering does not pause while typing (013 risk list): `frameloop="demand"` would starve PerformanceMonitor and drop a tier. Left for M2.
  - WebGL context loss (iOS background) is not handled yet (013 risk list).
  - No rules dialog (`?` button) in M1; the hole result offers "Play another hole" (new random seed).
  - The suggestion list in the 2D game shows the club after the name (ui 008 picks); M1 shows names only.

### 2026-12-03 (ux-tester run 2026-12-03-1134): verified
Worktree `/Users/benlaws/Documents/top-bins-worktrees/agent/game-designer-014-3d-golf-m1` (fc1d0cf), `next dev -p 3102`, headed Chromium (Metal, M1), real players typed into the autocomplete, score POSTs blocked. Evidence: `agents/ux-tester/log/evidence/2026-12-03-1134/`. Scripts: `agents/ux-tester/log/scripts/verify-gd014-{play,bad,extras}.mjs`.

| run | viewport / tier | what | result | camera check frames, fails | fps median / min | ball px above panel |
|---|---|---|---|---|---|---|
| m-med (seed 11) | 390x844 DPR 3, med | drive 271, 213 holed | Albatross on par 5, Overall -3 | 2147, 0 | 60 / 45 | 36, 36 |
| m-low-past (seed 5) | 390x844, low | 208 on 178 (30 past), plays back, holed | Birdie | 2032, 0 | 60 / 25 | 36, 36 |
| m-bad (seed 11) | 390x844, med | drive 340 over driver max, then a 0-value pick, then 300, then holed | OOB "Exceeded Driver max of 300 yds", Retake Shot, Shot 3 shown; 0 yds; Par 5 | 2655, 0 | 40 / 28 (2 browsers at once) | 36 on every shot |
| m-hazards (seed 2) | 390x844, med | bunker, bunker question, water drop at 310 (+1), gimme 3 yds | Bogey 5 on par 4 | 1977, 0 | 39 / 26 (2 browsers at once) | 36 on every shot |
| d-high (seed 31) | 1440x900, high | 300 drive, 132 holed | Albatross | 994, 0 | 27 / 23 | 36, 36 |

- Acceptance: plays tee to hole-out at both viewports; ball above the panel at address on all 13 shots; 0 failing camera frames in 9,805; phone-size med median 60 when run alone (the 39-40 medians were two browsers rendering at once); scoring matches 2D (OOB stroke and distance, water +1, gimme tap-in, bunker question).
- `node --experimental-strip-types lib/golf/shot.test.ts`: 648 passed, 0 failed. `git diff main --name-status`: only `package.json` / `package-lock.json` modified, everything else added; no file in `protected.md` changed. No link to `/football-golf/3d` anywhere in app/components/lib. `/football-golf` (2D) still 200. No page or console errors in any run.
- Map: tap enlarges to 292x683 at 390, tap outside closes it.
- Not checked: real phone (keyboard over panel, real fps), 4G load. `next build` not re-run (Builder ran it).
- P3 leftovers for M2 (not blocking): back arrow is 36x36 (under 44); enlarged map on phone is cut flat at the top and its tee end sits behind the question panel (`x-map-open.png`); "Loading course..." plain text for 13.6 s on a cold no-query load; Next warns `themeColor` belongs in the `viewport` export (`app/football-golf/3d/page.tsx`); desktop High is 27 fps on M1.

### 2026-12-06 (Ben)
Merged to main and pushed (main 0e32fef) so Ben's brother can pull and work on it.
