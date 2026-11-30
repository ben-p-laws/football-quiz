# Running the site locally

## Start it
```bash
cd /Users/benlaws/Documents/top-bins
npm run dev -- -p 3100        # run in the background; leave it running for the whole run
```
Browse `http://localhost:3100`. If port 3100 is already serving the site, reuse it. Stop the server at the end of your run if you started it.

Browser: the Playwright MCP tools (`browser_navigate`, `browser_resize`, `browser_take_screenshot`, ...) for one player, or a Playwright script (`node` with `playwright`, run with `npx`) when you need two players at once. Scripts go in `agents/<you>/log/scripts/`, not in the app.

## Viewports
Mobile **390x844** first, then desktop **1440x900**. Record video (Playwright `recordVideo`) for anything involving motion or turn changes.

## What local play touches
The local site uses `.env.local`, which points at the **production** Supabase project. There is no test database yet. So:

- **Allowed:** browsing every page, playing solo and practice rounds, and H2H rooms between the two test players below. Rooms are short-lived.
- **Blocked:** anything that saves a score or a player record. In every Playwright script, block these requests before loading the page:
  ```js
  await context.route(/\/api\/(golf-daily|golf-daily-round|golf-handicap|golf-leaderboard|golf-club|golf-device-link|bingo-leaderboard|roulette-leaderboard)(\?|$)/, r =>
    r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 200, body: '{}' }))
  ```
  With the MCP browser, use `browser_run_code_unsafe` to set the same route first. If a flow you need to test only works by saving a score, note it as "not tested: would write to production" and move on.
- Never submit a daily puzzle, leaderboard entry or handicap from a real-looking name.

## Test players
H2H has no accounts. A player is a browser context with its own `localStorage` (`golf_device_id`) and the name typed into the H2H screen. Use two separate contexts:

| Player | `golf_device_id` | Name |
|---|---|---|
| A (host) | `agent-test-host-0001` | Agent Test A |
| B (guest) | `agent-test-guest-0002` | Agent Test B |

Set `golf_device_id` with `context.addInitScript` before loading the page. Leave `golf_rules_seen` unset on at least one run so the first-time rules screen gets tested too.
