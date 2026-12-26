# Landing page: red accent, Perfect 10 first, rows grow into each game's lobby

## Why
The home page feels off next to the rest of the site. Its lime-yellow accent doesn't match the brand red used on the golf pages and elsewhere. Perfect 10 is the strongest game after golf but sits fourth. Tapping a game cuts straight to a different-looking page, with nothing connecting the two.

## Goals
- Use the site's brand red in place of the lime-yellow accent on the landing page.
- Football order: Perfect 10, Minimise, FPL Draft, Around the World, Grid, Stat Clash, Teammates, Tenable, Bingo, Casino, Footy Countdown.
- Geography stays its own section, with its order unchanged.
- Tapping a game row grows that row into a full card, and the card is the game's existing lobby. Back shrinks it into its row again.
- The Football Golf hero stays at the top, refined, and grows into the golf lobby the same way.

## Non-goals
- Rebuilding or restyling the 16 individual lobbies. They keep their own insides; tidying each one is a later job, game by game.
- Changing any game logic, scoring or saved data.

## Anti-goals
- Lobby code living in two places.
- A transition that blocks or delays the tap, or that breaks Back.

## Approaches
- A. Move each lobby into the landing page: the most seamless, but 16 rebuilds and two copies of every lobby. Rejected.
- **B. Grow into the game's own lobby (picked).** A shared-element view transition morphs the tapped row into the game page. Each lobby stays where it is.
- C. Summary card, then lobby: quick, but it adds a step and doesn't show the lobby. Rejected.

## How (B)
- Turn on `experimental.viewTransition` in `next.config.ts` (Next 16.2, guide in `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`).
- Each landing row (and the golf hero) gets a React `<ViewTransition name="game-<slug>" share="morph">`.
- Each game route's page wraps its content in a matching `<ViewTransition name="game-<slug>">`. That's one shared wrapper component and a one-line change per page.
- Morph lasts about 380ms with a light blur mid-flight. Back navigates to `/` and reverses it.
- Reduced motion: no morph, just a plain cross-fade. Browsers without view transitions navigate normally.
- Accent: the landing CSS reads `--color-accent-2` and friends. Scope it to the red brand values the rest of the site uses, and give the hero's preview bar the red gradient.
- Hero refinement: tighter type, the red accent, no yellow highlights. Same content and demo hole.

## Left to the builder
- Exact morph timing and easing.
- How each lobby's top edge meets the card (radius, background) during the morph.
