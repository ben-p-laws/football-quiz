# Golf hole calibration check

The golf hole photos are calibrated to the course data, so the hole area must never move or resize. This check opens every hole of every real course (Augusta 18, Pebble Beach 18, Wii Sports Golf 9) in a solo round at 390x844 and 1440x900 and, for each hole image on screen:

- compares the bounding box of `CourseView`'s outer box, its inner photo box and the SVG overlay with the baseline (within 1px, aspect ratio within 1%) and the SVG `viewBox` (exact)
- compares a screenshot of the photo box with the baseline (up to 1% of pixels may differ)

Score-saving API calls are blocked, so the check never writes to production.

## Run it
```bash
npm run test:calibration
```
It starts `next dev` on port 3101 (or reuses one already running there). Use another port with `CAL_PORT=3102 npm run test:calibration`. Failures, with diff images, land in `tests/calibration/test-results/`.

## Baselines
Baselines are in `__snapshots__/` (`<course>-<hole>-<viewport>.json` for boxes, `-<n>.png` for screenshots). They were generated from `main`.

Only regenerate them when an approved proposal says the hole area is meant to change:
```bash
npm run test:calibration -- --update-snapshots=all
```
Never regenerate them to make a failing UI change pass.
