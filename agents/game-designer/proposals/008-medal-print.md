# New game: Medal Print, guess the country from its Olympic medal mix
status: rejected
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-29-1841

## Pitch
A daily puzzle outside football, but still sport and still on a map. You see one country's all-time Summer Olympic medals as a bar chart by sport, no name, no flag: a tall bar for athletics and a few for boxing points one way, a wall of swimming and gymnastics another, a single bar for wrestling a third. Guess the country. Each wrong guess shows the distance and direction from your guess, Worldle style, so the map does half the work. It tests the site's audience with something they half know (big tournaments, national pride) without needing football data.

## How a round plays
1. Open `/medal-print`. A bar chart of the mystery country's medals by sport (top 8 sports, gold/silver/bronze stacked), with total medals hidden.
2. Type a country (autocomplete).
3. Wrong guess: km and an arrow from your guess to the answer, plus the guessed country's own chart shown small for comparison.
4. Clues after guesses 2 and 4: the total medal count, then the best Games (city and year).
5. 6 guesses. Share: one emoji per guess by distance, plus guesses used.
6. Pool: countries with 15+ all-time medals (about 90), so every chart has a shape.

## Data
- Kaggle "120 years of Olympic history: athletes and results" (CC0) covers 1896 to 2016. Tokyo 2020 and Paris 2024 medal tables per sport added from Wikipedia (CC BY-SA, attribution needed). One-off script builds `data/medal-print/medals.json` (`{ iso3, sport, gold, silver, bronze }`).
- Country centroids for the distance arrow: the same `world-atlas` TopoJSON Around the World already loads (`components/AroundTheWorld.tsx:13`), centroid via d3-geo.
- Historical states (USSR, East Germany, Yugoslavia) are excluded from the pool and not merged into successors, which the help text says.
- Cost to keep fresh: one update every two years (LA 2028), about an hour of data work. Zero cash cost.

## Build effort
M. Small page and chart, but the one-off data join (Kaggle plus two Wikipedia tables, NOC codes to ISO) needs care.

## Inspiration and what's different
Inspired by Worldle's distance arrows and by "guess the country from its exports chart" puzzles. Different because the shape is a sporting identity, which suits a sports site, and the Olympics come round every two years as a built-in marketing moment. This is the non-football pitch for the run, chosen to stay close to the site (sport, map, distance) after Tip the Scales was declined.

## Scores
- Originality: 4
- Data availability: 4
- Replayability: 3
- Shareability: 3
- Fit with the site: 3

## Updates
- 2026-11-29: Ben rejected: reject but i like the olympics topic as an option moving forward
