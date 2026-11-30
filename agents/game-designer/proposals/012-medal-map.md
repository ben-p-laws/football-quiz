# New game: Medal Map, guess the Olympic event from the countries that win it
status: approved
severity: P3
type: new-game
area: other-games
source: game-designer · run 2026-11-30-1834
change: New daily game: guess the Olympic event from a map

## Pitch
A daily Olympics puzzle on a world map, following Ben's note on Medal Print that the Olympics are a welcome topic. The map lights up every country that has won a medal in one Olympic event, shaded by how many: Kenya, Ethiopia and Morocco glowing means one thing, the Netherlands and Norway another, Cuba and Kazakhstan a third. Guess the event. Medal Print asked "which country?" from a bar chart; Medal Map asks "which event?" from a map, so the map does the talking and the answer space is new.

## How a round plays
1. Open `/medal-map`. World map, medal-winning countries shaded (1 medal light, 10+ dark). Under it: Summer or Winter, and the number of Games the event has been held.
2. Type an event (autocomplete over about 300 events, grouped: "Athletics · 3000m steeplechase (men)"). Matching is on sport + event; men's and women's versions are separate answers, but guessing the right event with the wrong gender scores as "close" and reveals the gender.
3. Wrong guess: if it is the right sport, the sport chip turns yellow ("Right sport"). The guessed event's map flashes in grey for 2 seconds for comparison.
4. Clues after guesses 2, 4 and 5: the country with the most golds (flag), the first year held, the most recent champion's country.
5. 6 guesses. Share: `Medal Map #N 🟨🟨🟩 3/6 topbinsfooty.com/medal-map`.
6. Daily pool: events held at 8+ Games with medals from 10+ countries, so every map has a shape. Free play: any event, filter by Summer / Winter.

## Data
- Kaggle "120 years of Olympic history: athletes and results" (CC0), 1896 to 2016, plus Tokyo 2020, Beijing 2022, Paris 2024 and Milano Cortina 2026 medallists from Wikipedia event pages (CC BY-SA, attribution line on the page). One-off script `scripts/build-medal-map.ts` writes `data/medal-map/events.json`: `{ sport, event, gender, season, games: n, medals: { ISO3: { g, s, b } } }`.
- Team events count once per team (the Kaggle file has a row per athlete; dedupe by Games + event + NOC + medal).
- Historical teams (USSR, East Germany, Yugoslavia, Unified Team) are shown on the modern map as their main successor (Russia, Germany, Serbia), with a note on the reveal. This is the one judgement call; it affects mostly older events.
- Map: `world-atlas@2/countries-50m.json` as in `components/AroundTheWorld.tsx:13`, ISO3 to ISO numeric with a small table.
- Cost to keep fresh: one update every two years (LA 2028 next), about an hour. Zero cash cost.

## Build effort
M. The page is small; the data join (Kaggle plus Wikipedia, team dedupe, NOC to ISO) is the work, and is the same join Medal Print would have needed.

## Inspiration and what's different
Inspired by Worldle-style map reading and by the Medal Print feedback. Olympic host-city map quizzes exist (Jetpunk, Sporcle), but I found no game that turns an event's medal history into a map to identify. It sits in the 30% non-football slot but stays sport and map, which matches what Ben has approved so far, and LA 2028 gives it a built-in moment.

## Scores
- Originality: 5
- Data availability: 4
- Replayability: 4
- Shareability: 3
- Fit with the site: 3

## Updates
