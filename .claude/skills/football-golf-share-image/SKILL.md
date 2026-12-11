---
name: football-golf-share-image
description: Make the square Football Golf share image (hole on top with the ball flight, home-page style question card below with the 3 picks and the result, TopBins wordmark). Use for every social video run so Ben gets an image post alongside the video, built from the same question, picks and result as the video, or whenever a still Football Golf post for Instagram, X or a group chat is needed.
---

# Football Golf share image

One square still (2160x2160 PNG) per video, with the same hole, question, picks and result as that day's video. Ben approved this design on 2026-12-11.

The layout is fixed:
- "Football Golf" title top left, the **TopBins** wordmark and topbinsfooty.com top right.
- The hole runs left to right, tee on the left. A dashed ball flight goes from the tee to where the picks' total lands.
- Under the hole sits the question card in the home-page style:
  - a top line, e.g. "HOLE 12 · PAR 3 · 155 YDS";
  - the bold question;
  - the picks, with numbers in lime;
  - an orange-to-lime distance bar;
  - the result line.

The hole and the card never overlap.

## Make one

1. Write `share-image.json` in the run's output folder:

```json
{
  "hole": "augusta-12",
  "target": 155,
  "question": "Premier League appearances by African Chelsea players",
  "picks": [
    { "name": "Victor Moses", "value": 87 },
    { "name": "Hakim Ziyech", "value": 64 },
    { "name": "Mohamed Salah", "value": 13 }
  ]
}
```

   - `hole`: one of `augusta-04`, `augusta-06`, `augusta-12`, `augusta-16` (from `holes/holes.json`). The par, hole number and art come from there.
   - `target`: the yards to the pin. Use the same number as the video.
   - `question`: the day's question written out in full as "[competition] [stat] by [group] players", e.g. "Premier League assists by European Man City players". Don't abbreviate "PL", and don't write "Can you name...". It's a card, not the hook.
   - `picks`: the user's picks exactly as in the video, with full names and their stat values (1 to 3 picks). Use the values from the build-day re-count.

2. Render it from the repo root:

```bash
node .claude/skills/football-golf-share-image/render.mjs <run folder>/share-image.json <run folder>/<video name>-square.png
```

The script prints `ok ... · hole-card gap Npx`. It exits with an error if the JSON is wrong or the hole would overlap the card. If it overlaps, shorten the question wording; don't touch the layout.

3. Open the PNG and check it:
   - every name and number matches the video;
   - the ball sits where the result line says it does;
   - nothing is cut off.

## What it shows

The template works these out from the picks; never type them in:
- **Total** is the sum of the picks.
- **Ball** lands on the tee-to-pin line, scaled by total ÷ target. Short stops before the pin and long goes past it.
- **Distance bar** fills to total ÷ target, capped at full.
- **Result line**:
  - exact: "hole in one!";
  - within 10: "on the green" (in green);
  - otherwise "N yds short/long" (in amber).

  The series' no-hazard rule holds: it never mentions water or sand.

## Files

- `template/index.html`: the design. It reads `window.DATA` and `window.HOLE`, which the renderer injects. Change it only when Ben asks for a design change.
- `holes/augusta-NN.png`: the hole art, rotated so the tee is on the left.
- `holes/holes.json`: art size plus tee and pin points in image pixels. These come from `AUGUSTA_POSITIONS` in `components/FootballGolf.tsx`, rotated; hole 6 was placed by eye.
- **Adding a hole:** rotate its art with `sips -r 90` and add its entry. A point (fx, fy) moves to (H·(1−fy), 300·fx), where H is the original art height. Then render a test and check the pin is on the green.

Fonts load from Google Fonts, so rendering needs a network connection. Playwright comes from the repo's own `node_modules`.
