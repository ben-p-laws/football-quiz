# Football Golf: Chip-on challenge (daily)

## Intent
A fourth daily with sudden-death tension: one question all run, name 10 players who
land on a small island green.

## Rules (Ben)
- One Premier League question for the whole run, target 30–60, the same for everyone that day.
- Each chip is one player; it must land within ±10 of the target. Players can't repeat.
- Always 10 chips (changed 2026-12-30: a miss no longer ends the run). Score = chips on the green.
- Ties: lower total distance, a miss counting 20.

## Calls (mine, Ben can change)
- A question is only used if at least 15 players land within ±10, so 10 is possible but hard.
- Zone stays ±10 every chip.

## Look (Ben)
- Like the putting screen but its own: question and pick on the left; on the right an island green
  whose edge is the ±10 zone, water all round, the ball chipped from a floating tee box.
- Made chips stay on the green as dots; a miss splashes into the water.

## Data
- Table `golf_daily_chip_entries` (date, player_name, device_id, made 0–10, total_distance 0–200,
  unique date+device). Route `/api/golf-daily-chip` GET/POST. localStorage `golf_daily_chip_${date}`.
- Logic in `lib/golf/chip.ts`, tests in `chip.test.ts`. Never post test scores to real boards.

## Approaches
- Chosen: its own screen beside PuttScreen, sharing the pick row and result card.
- Reuse PuttScreen with a flag: rejected, the island green and fixed target differ too much.
