# New game: Tip the Scales, balance a mystery weight with animals and objects
status: rejected
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-27-1412

## Pitch
A non-football daily puzzle, to test whether a general-knowledge game draws the same audience. A balance scale is drawn on screen. The right pan holds one mystery item with its picture, for example "an adult giraffe". You pick up to 3 items from a tray of 12 (a fridge, a cow, a grand piano, a Mini, a polar bear) for the left pan to make it balance. Weights are hidden. When you lock in, the scale tips and the real weights appear. Closer to level, better score. It is visual, it starts arguments ("a piano weighs more than a cow?"), and the tipping scale is a strong video beat.

## How a round plays
1. Open `/tip-the-scales`. Mystery item on the right pan, tray of 12 items below.
2. Tap up to 3 items onto the left pan. The scale does not move until you lock in.
3. Lock in: the beam tips toward the heavier side and settles at an angle based on the difference. All weights are shown.
4. Score: percentage off the mystery weight (0% is perfect). 5 scales a day, total percentage, lower is better.
5. Each tray item can be used once per day, so later scales get harder.
6. Share: 5 small scale emoji or icons, tilted by how far off you were, plus the total.

## Data
- A curated list of about 300 items with typical weights in kg: animals (adult averages), vehicles, household objects, a few landmarks for silly rounds.
- Source: Wikidata mass property (P2067), free, plus Wikipedia infoboxes for gaps. One script pulls it once into a static file. A human check is needed on the averages (animal weights vary by sex and species), roughly 2 hours.
- Images: emoji or simple SVG icons in the MVP. Photos would need licensing, so not in scope.
- Cost to keep fresh: zero after curation. 300 items give over a year of daily mystery items without repeats.

## Build effort
M. Simple data, but the scale animation and tray interaction need care on mobile.

## Inspiration and what's different
Inspired by "which is heavier" comparison quizzes and estimation games. Different because you build a combination to match a target, the same "add up to a number" feel as Football Golf, on a topic anyone can play. Counts toward the 30% non-football share.

## Scores
- Originality: 4
- Data availability: 4
- Replayability: 3
- Shareability: 5
- Fit with the site: 3

## Updates
- 2026-11-28: Ben declined on the review page.
