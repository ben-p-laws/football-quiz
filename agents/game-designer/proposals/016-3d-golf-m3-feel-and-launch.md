# New game: 3D Football Golf M3, feel, sound, loading and the lobby link
status: approved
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
