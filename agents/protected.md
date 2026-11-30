# Protected files and areas

These are calibrated or score-critical. No agent changes them unless an **approved** proposal names the exact file or symbol below. The Builder must quote that proposal in its branch notes.

## Golf hole calibration
The hole images are calibrated to the course data. The hole area's size, position, aspect ratio and coordinate mapping must not change. Everything around it (HUD, scorecards, controls, panels, typography, colours) can be restyled, as long as the hole box doesn't move or resize.

- `components/FootballGolf.tsx`:
  - `CourseView` (the hole renderer) and its sizing logic (outer/inner box, `innerSize`, ResizeObserver)
  - `yardToSVG`, `holeXY`, `pathEndAngle`, `pathToD`, `fracToSVG` and the path/curve helpers they use
  - Course data: `AUGUSTA_HOLES`, `AUGUSTA_POSITIONS`, `AUGUSTA_YSCALE`, `AUGUSTA_HAZARDS`, `PEBBLE_BEACH`, `HOLE_POSITIONS`, `PEBBLE_YSCALE`, `PEBBLE_PHOTO_ROTATIONS`, `REAL_COURSE_HAZARDS`, all `WII_GOLF_*` constants, `getWiiEffectiveGeometry`, `getWiiPostForkFracs`
  - `BranchPickerModal`'s map (Wii hole 9 route picker)
  - The layout box the hole view sits in: any change to the container around `<CourseView>` that changes its size counts as touching the hole
- `app/golf-calibrate/page.tsx`
- `public/holes/**`
- `scripts/extract-augusta-images.mjs`, `scripts/recolor-augusta-bunkers.py`

To be enforced by the calibration check (`agents/builder/proposals/001-golf-calibration-check.md`: bounding box within 1px and a visual snapshot per hole, mobile and desktop). Until that check exists and passes, the Builder must not touch anything listed here at all, and must compare before/after screenshots of the hole area by eye on every golf change.

## Population Circle scoring
- `lib/geo/circle-puzzles.ts` (puzzle lat/lng/radius/population)
- `guessPct`, `parsePopGuess` (`lib/geo/circle-puzzles.ts`) and the scoring in `components/geo/PopulationCircle.tsx`
- `scripts/compute-circle-populations.ts`, `lib/geo/cities.json`, `lib/geo/city-data.ts`

Population is precomputed per puzzle today, not calculated from the map. There is no automated scoring test (Ben rejected one on 2026-11-27). The map redesign must keep scoring identical: leave the files above untouched, and compare the scores for a few known guesses on `main` and on the branch by hand.

## Infrastructure
- `.github/workflows/**` and `agents/**`: changed only by Ben, or by an approved `type:tech` proposal that names them. (Agents still write their own `status.json`, `tasks.md`, `tasks/`, `proposals/` and `log/`.)
