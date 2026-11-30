# Population Circle: scoring regression test before the map redesign
status: rejected
severity: P1
type: tech
area: geo
source: team setup · 2026-11-27

## Problem
The UI Reviewer is going to propose replacing Population Circle's Leaflet map with MapLibre. Scoring (`guessPct` and `parsePopGuess` in `lib/geo/circle-puzzles.ts`, used by `components/geo/PopulationCircle.tsx`) must stay identical. Nothing checks that today.

## Proposed change
- A unit test (no browser, `node --test` with `tsx`, or `vitest` if that's simpler) that, for a fixed set of puzzles and guesses, checks `guessPct` returns today's exact values, including edge cases (exact, 0, far over, far under).
- A check that each puzzle's lat, lng, radius and population in `lib/geo/circle-puzzles.ts` match a committed snapshot.
- An npm script `test:circle`.

## Acceptance check
`npm run test:circle` passes on `main`. Changing any number in `guessPct` makes it fail.

## Updates
- 2026-11-27 Ben: rejected. Not needed.
