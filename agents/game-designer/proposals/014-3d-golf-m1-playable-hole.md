# New game: 3D Football Golf M1, a playable random hole on its own route
status: approved
severity: P1
type: new-game
area: golf-solo
source: game-designer · run 2026-12-02-1951 (task 006)
change: /football-golf/3d plays one random 3D hole end to end with the 2D game's question flow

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
