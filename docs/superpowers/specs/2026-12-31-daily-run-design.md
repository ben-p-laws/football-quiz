# Daily Run — design

Approved approach: run bar inside each game (Ben, 2026-12-31).

## Why

TopBins has a lot of games. Most visitors play one or two and leave. The Daily Run gives a reason to come back every day and plays them through eight games in a row, without them having to find or choose anything. The only thing they do between games is tap **Next challenge**.

Success: people who start the run finish it, and come back the next day to do it again.

## What it is

A fixed route through eight daily games, the same for everyone each day:

1. Closest to the pin (golf)
2. Longest drive (golf)
3. Putting gauntlet (golf)
4. Chip-on challenge (golf)
5. Goal Map: Today's 5
6. Ultimate Club: today's game (this is Minimise, renamed)
7. Perfect Player: today's game
8. FPL Draft: today's game

The golf games run in the order the site already lists them.

The FPL Draft game over screen reworked on 2026-12-31 (Pick by pick folded into a plain toggle, board showing the top 5 plus your own row) is committed before this work starts. It is the model for the new daily finish screens.

**No overall score (Ben: option A).** The run is only the route. Each game keeps its own daily leaderboard, and there's no combined total, run timer or run leaderboard.

### The popout

The first time someone opens the home page, or the lobby of one of the eight run games, on a London day, a popout appears. "Not now" closes it for the rest of the day. It doesn't appear on any other page, so games outside the run are unchanged (my call).

```
┌──────────────────────────────┐
│  Today's Daily Run           │
│  8 challenges                │
│  ⛳⛳⛳⛳ 🌍 🏟 🔟 👕          │   one mark per game; done ones ticked
│  [ Start ]      Not now      │
└──────────────────────────────┘
```

- No time estimate (Ben).
- Start opens the first game not yet played today.
- If the visitor has already played all eight today, the popout doesn't appear.
- It never appears over a game in progress. On the run games' pages, it shows only while the lobby is on screen.

### The button

The home page always has a **Daily Run** button, near the top. It shows progress ("3 of 8", or "Done ✓" when the run is finished) and works the same way as Start. My call is to put it in the home page's header area. Placement is left to the builder, as long as it's visible without scrolling on a phone.

### Between games

When a game in the run ends, the game's normal finish screen shows, with its daily leaderboard. Pinned under it is a shared **run bar**:

```
  ── Daily Run · 3 of 8 ─────────────
  [  Next challenge: Putting  →  ]
```

- Tapping it goes straight into the next game's daily. Each game's own start screen is skipped: no lobby, and no name screen if the name is known. The aim is that the player does nothing but tap Next challenge.
- After game 8, the bar reads **Run complete ✓** with a button back to the home page.
- Any game already played today, inside the run or not, is skipped. If someone played Goal Map in the morning, the run goes from Chip-on straight to Ultimate Club.
- Someone who plays a game outside the run sees no run bar and no change to that game.

### Names (my proposal, accepted)

Each game keeps its own saved name today (`golf_username`, `topbins_goal_map_username`, `topbins_minimise_username`, `perfect10_name`, `fpl_draft_name`). The run asks for a name once, at the first game that needs one, and every game in the run uses it. Rules (my call):
- **The run name:** the first saved name found, checked in run order (golf, then Goal Map, then Ultimate Club, Perfect Player, FPL Draft). If there isn't one, the player is asked once.
- **It never overwrites a game's own saved name.** A game with its own name keeps it, so the player's history on that board stays under one name. A game with no saved name gets the run name, and its name screen is skipped.
- Golf asks for a name before play and the others ask after. In the run, both are skipped whenever a name is known.

## The three new dailies

Ultimate Club, Perfect Player and FPL Draft deal a random game every time today. Each gets a **Today's** mode, alongside the normal unlimited mode, the way Goal Map has Today's 5 and Practice:

- **The same deal for everyone** on a London date. Ultimate Club gets the same clubs, Perfect Player the same players in the same order, and FPL Draft the same team-season for each round. The deal is worked out from the date, so it needs no stored puzzle.
- **One attempt per device per day, starting at the first card (Ben).** The attempt begins when the first club, player or team-season is dealt, not when the game finishes. Each pick is saved on the server, by device and London date, as it's made, the way Goal Map saves each guess. Quitting, reloading or closing the tab never gives a fresh deal: reopening the daily picks up at the same point with the same picks in place, and a reload mid-run carries on the same way. A finished daily can't be replayed; opening it again shows that day's result and leaderboard.
- **The server keeps the deal secret ahead of play.** The next card comes from the server only after the previous pick is saved, so the browser never holds the cards still to come. Otherwise a player could read the whole day's deal from the page code without playing. The date-based deal is worked out on the server.
- **A daily leaderboard after the game.** It shows today's scores only and ranks the same way the game does now: Ultimate Club lowest first, the other two highest first. The game over screen shows this board on the daily, with the same layout and fit-on-screen rule as FPL Draft's new game over screen.
- **Free play is unchanged.** It keeps its current boards (weekly and all-time for Ultimate Club and Perfect Player; all-time best per device for FPL Draft), and today's daily scores don't go on them.
- **Lobby:** each game's lobby gets a "Today's game" entry next to Play. Once today's game is done, it shows Done ✓ and the score.

## Renames (Ben: everywhere)

Two games get new names: **Minimise → Ultimate Club** and **Perfect 10 → Perfect Player**. Every place a player sees either name changes: the home page row, the lobby title, page title and metadata, the share text, the social image and the golf-style sheet. My call is to keep the web addresses `/minimise` and `/perfect10`, so shared links and the existing leaderboards keep working. The database tables `minimise_scores` and `perfect10_scores` keep their names, because players never see them.

## Constraints

- Next 16.2.3 / React 19.2.4. Per AGENTS.md, read `node_modules/next/dist/docs/` before writing code.
- **Database access goes through server routes only**, using `serverDb()` from `lib/supabase-server.ts`. No browser code talks to Supabase. New tables get RLS on with no policies, so only the server can reach them. Ben runs any new SQL himself; ship it as a file in `docs/` like `docs/goal-map/daily-table.sql`.
- **Server routes check saves:** a valid name of 20 characters or fewer, a date that is today in London, and a score the server can recompute from what was played wherever that's cheap. Ultimate Club already recomputes its score; Perfect Player and FPL Draft can recompute theirs from the picks.
- **Day boundary:** the run and the three new dailies use the London date, like Goal Map. The golf dailies currently key "played today" by the UTC date. The run reads each game's own record of whether it was played today, so this mismatch never makes the run skip or repeat a game. Changing golf's day is out of scope.
- **Mobile first:** everything must work and fit on a 375×812 phone screen. The run bar must not push a game's leaderboard off screen.
- **Testing never writes to the real leaderboards.** Browser tests block non-GET `/api/**` calls.

## Non-goals

- No combined run score, timer or run leaderboard (Ben chose A; a combined result could come later).
- No accounts or log-in. The run's progress lives on the device.
- No changes to how any game plays, apart from the new Today's modes.
- No run on other games (Grid, Teammates, Countdown and so on).

## Anti-goals

These would make it a failure even if it technically works:
- the popout covering a game someone is in the middle of, or appearing more than once a day after "Not now";
- the run sending someone into a game they've already finished today;
- a game outside the run behaving differently from today;
- the player having to type their name more than once, or tap anything except Next challenge between games.

## Approaches considered

1. **Run bar inside each game (chosen).** Each game is opened at its own address with a run marker, and today's run progress is kept on the device. A shared run bar appears on each game's finish screen. The games stay intact; each gains a direct way into its daily and the bar. The fiddliest part is golf: its dailies can only be reached through the golf lobby today, and `components/FootballGolf.tsx` is the site's largest file.
2. **One page hosting every game in turn.** Smoother, with no page loads between games, but every game would need rebuilding to live inside another page. Golf, Perfect Player and FPL Draft all assume they own the screen. That's several times the work, with more risk to games that work today. Rejected.

## Left to the builder

- How the run marker travels: a query parameter, saved state, or both. A reload mid-run must keep the run going.
- How each game opens straight into its daily. Golf currently opens dailies through its setup steps (`DailyGate`, `startDailyChallenge` / `startDailyDrive` / `startDailyPutt` / `startDailyChip`). Its finish screens are `DailyDoneScreen` / `DailyRoundDoneScreen` (closest to the pin), `DriveDoneScreen`, `PuttDoneScreen` and `ChipDoneScreen`.
- Knowing what's played today: golf and the three new dailies can tell from the device. Goal Map keeps its daily on the server (by device), so the run asks its API.
- How the date-based deal is worked out on the server (a seeded shuffle is fine), as long as it's stable for the whole London day.
- The daily table design and route shape for the three new dailies. Goal Map's daily (`app/api/goal-map`, `docs/goal-map/daily-table.sql`) is a working pattern. Now that the server holds the secret key, the security-definer functions aren't needed.
- The popout's exact look, within the site's existing style (the golf lobby and the `components/ui/kit` styles).
