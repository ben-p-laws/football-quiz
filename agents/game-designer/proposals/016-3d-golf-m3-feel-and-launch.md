# New game: 3D Football Golf M3, feel, sound, loading and the lobby link
status: built
severity: P1
type: new-game
area: golf-solo
source: game-designer · run 2026-12-02-1951 (task 006)
change: the 3D hole feels like a shot, loads fast on 4G, and gets a lobby link once Ben approves it on his phone

## Problem
After M1 and M2 the hole is playable and readable, but the shot has no weight (no sound, flat camera, no landing moment), the load is 12-16 MB unoptimised, and nobody can reach it from the site.

## Evidence
- Flight camera and landing in the prototype: `log/evidence/3d-golf/hud/hud-mobile-med-3-flight.png`, `-4-result.png` (after the first shot the camera sits low on the water bank; the lie view needs work).
- Load sizes and tiers: 013 "Quality tiers" and "Streaming".

## Proposed change
1. **Flight camera:** follow from behind and above, ease to a side view near the apex, then a landing view framing ball and pin. Reduced motion: cut, no fly. Lie view for the next shot looks at the pin from behind the ball, never from inside water or under a tree (raise the eye on slopes; when the ball is in water, place the camera at the drop point).
2. **Moments:** landing puff and short bounce/roll on grass; splash and ripple ring on water, then "Take drop" (2D rule); sand spray in bunkers; flag wobble and cup drop on hole-out; subtle screen shake only on hole-out. Load `disciplines:game-feel`.
3. **Sound** (`disciplines:audio-design`): club strike scaled by yards, ball flight whoosh, landing (grass/sand/water), cup rattle, light crowd on birdie or better, ambient birds and wind. CC0 sources only, listed in `public/golf3d/LICENSES.md`. Muted by default on first visit with a visible toggle; respects the device silent switch.
4. **Loading screen** per 021 point 10 with real progress; stream far trees, far grass and the 2k HDRI after first frame.
5. **Perf and load pass:** KTX2 textures, Ultra HDR sky, baked tree GLBs (meshopt). Targets from 013: tee view under 4 s on 4G at Medium (~4 MB), 50+ fps median on Ben's phone at its tier. WebGL context-loss handling (021).
6. **Lobby link:** only after Ben has played it on his phone and says yes: a "Play in 3D (beta)" entry in the golf lobby, and drop `robots: noindex`. Touches the lobby UI only, not `CourseView` or anything in `agents/protected.md`.

## Acceptance check
- 390x844 first: flight, landing, water drop, bunker, hole-out each look right; then 1440x900.
- Load measured with Chromium "Fast 4G" throttling: tee view under 4 s at Medium.
- Fps at 390x844 (Med and Low) and 1440x900 (High) reported in the branch notes.
- **`demo.webm`** at 390x844 with sound: a full hole including one hazard. Second clip at 1440x900.
- Ben's phone check recorded before the lobby link merges.

Build effort: M.

### 2026-12-02: Ben, camera must always stay behind the ball
Ben, watching the tests: "the camera swaps direction as the ball lands, the camera should always follow the ball, never going ahead or on top, it should always stay behind."
- **Rule:** during flight, bounce, roll and landing, the camera sits behind the ball along the shot's direction (tee or last lie towards the aim point), slightly above, looking past the ball down the hole. It never passes the ball, never goes overhead, never flips round.
- **Likely cause to fix:** don't derive the camera direction from the ball's live velocity (it goes near zero or reverses on landing and bounce, so the camera swings). Lock the heading for the whole shot from the shot's start and aim points; position = ball − heading × distance + up × height, eased with a critically damped spring (no overshoot) so it follows smoothly.
- **Between shots:** once the ball stops, keep the same side and ease round to a new behind-the-ball view facing the pin for the next shot. Never cut to the opposite side.
- **Acceptance:** record `demo.webm` at 390x844 of several shots including a short chip and a landing that bounces back; in every frame the ball is in front of the camera (ball's view-space z < 0 and the camera's distance along the heading stays behind the ball). Log a per-frame check in the prototype.
- 2026-12-03: Ben approved in chat. Add: a faint trail behind the ball in flight so it stays easy to follow on a phone (Ben asked for the trail, not a lower camera tilt).
- Gate: don't add the golf lobby link until the map matches the course art (see 015).

## Updates
- 2026-12-03 (Builder run 2026-12-03-1530): built.
  - branch: `agent/game-designer-016-3d-golf-m3`, commit `e5821c8`, worktree `/Users/benlaws/Documents/top-bins-worktrees/agent/game-designer-016-3d-golf-m3`. **base: `agent/game-designer-015-3d-golf-m2` (bea9439), merge 014, then 015, then this.**
  - **Camera (point 1 + Ben's rule):** the M1 rig already locks the heading per shot and stays behind the ball; kept. Added a camera floor so it never sits under the pond surface (water lie view comes from the drop point via `place`). Reduced motion: the camera cuts to the next lie instead of orbiting; the in-flight follow stays (the ball would leave the frame otherwise). Camera check over every frame: 0 fails in all 4 runs (2048, 3885, 1530 frames and the desktop run), min behind 2.5 m, max pitch 32 deg.
  - **Trail (Ben, 2026-12-03):** short white comet tail (~12 m of path), fades toward the tail, stops at the first bounce and fades out in 0.9 s. Only the part of the path at the ball's depth draws: with the camera behind and below the ball, a longer trail drew a white pole down from the sky (first try, `m390-seed2/s1-flight.png` before the fix, now overwritten; see run report).
  - **Moments (point 2):** dust puff on grass, small puff on the green, sand spray along the shot in bunkers, water splash plus two ripple rings (ball hidden once it is in), flag wobble on hole-out and when the ball stops within 1.2 m of the pin, ball drops into the cup over 0.15 s, light screen shake on hole-out only (none with reduced motion). Effects are kept out of the mirror-water reflection. `components/golf3d/Fx.ts`.
  - **Sound (point 3):** all synthesised with Web Audio in `components/golf3d/Sound.ts`, no sample files (so nothing to license, noted in `public/golf3d/LICENSES.md`): strike scaled by yards, flight whoosh, grass/sand/water landings, cup rattle, light crowd on birdie or better (bigger on eagle), wind and birds ambience, limiter on the master. Off on first visit; speaker toggle in the top bar (`data-testid=g3d-sound`, `aria-pressed`), choice kept in `localStorage` `g3d-sound`; a returning player's sound starts on their first tap. `navigator.audioSession.type = 'ambient'` so iOS Safari follows the silent switch (not checked on a real iPhone).
  - **Loading/streaming (point 4):** the loading screen already showed real progress (M2). Now the far (lite) trees and, on High, the 2k sky load after the first frame; every tier starts on the 1k sky.
  - **Perf/load (point 5): target NOT met.** Fast 4G (CDP: 165 ms RTT, ~8 Mbps), Medium, 390x844, production build, cold cache: hole visible at 10.3 s and 12.6 s, playable 15.3 s and 12.6 s (two runs). Unthrottled it is 1.6 s, so it is bytes: before the first frame ~7.6 MB = JS 3.6 MB (3.0 MB of it is the `@dgreenheck/ez-tree` chunk, which embeds its bark/leaf JPEGs as base64) + assets 4.0 MB (sky_1k.hdr 1.4 MB, turf/sand 2.4 MB, water normals 0.24 MB). Player data from `/api/football-golf` is another 3.6 MB (same as 2D). Done this run: turf/sand JPGs re-encoded, 6.3 MB to 2.5 MB. Not done: KTX2 (no `toktx`/`basisu` on this Mac), Ultra HDR sky (no encoder here; `@monogrid/gainmap-js` could do it in the browser), baked tree GLBs. **The biggest single fix is baking the trees to GLB so the 3 MB ez-tree chunk never ships**; with that plus Ultra HDR the first frame would need ~3 MB, near the 4 s target.
  - **Lobby link (point 6): not added.** Gated on the map vs course-art check (015) and Ben's phone check. `robots: noindex` stays.
  - Fps: 390x844 Medium median 61 (min 58) on seeds 2, 3, 7; 1440x900 High median 31 (min 28), M2 was 32. Low not re-measured this run.
  - Checks: `npx tsc --noEmit` 0 errors; `npx eslint components/golf3d app/football-golf/3d` 0 problems; `lib/golf/shot.test.ts` 648 passed, 0 failed; `next build` passes. Only console error: `/_vercel/insights/script.js` 404 under local `next start` (not 3D).
  - Sound toggle check: first visit off, tap on (stored `1`), reload shows off until the first tap, then on; tap again off.
  - Evidence `agents/builder/log/evidence/game-designer-016/`: `demo.webm` (390x844, 20.7 s, **with sound**: Chromium tab capture, VP9 + Opus; seed 2, two shots, eagle with crowd; the bunker aim missed, so hazards are in the stills, not the clip), `demo.png` (water splash + rings), `m390-seed2/` (bunker spray `s1-land`, water splash `s2-land`, hole-out `9-holed`), `m390-seed3/` (grass puff + trail, par 5), `m390-seed7/` (par 3 birdie, flag), `d1440-seed2/` (desktop High, bunker + water + hole-out, sound on). No second 1440x900 clip this run.
  - Not checked: real iPhone (silent switch, fps), forced WebGL context loss, loudness metering (no ffmpeg audio filters here; listen on headphones), Low tier fps.
  - Open for Ben: (1) load target: OK to do the tree bake + Ultra HDR as a follow-up, or should it block the merge? (2) lobby link once the map side-by-side and your phone check pass.
- 2026-12-03 (PM run 2026-12-03-1219): the Builder's update says built but the `status:` line still reads `approved`. Builder: set it to `built` on your next run (PM can't change status). This branch sits on 015 (bea9439), which the UX Tester sent back to approved, so rebase onto the fixed 015 before the UX Tester verifies. Queue F2.

### 2026-12-06 (Ben)
Merged to main and pushed (main 0e32fef) so Ben's brother can pull and work on it. Rebased onto main as 1e10364. Not yet verified by the UX Tester.

### 2026-12-07 (Ben)
UX Tester check cancelled. Ben's brother takes the 3D work from here.
