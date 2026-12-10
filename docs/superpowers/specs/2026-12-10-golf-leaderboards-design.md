# Football Golf: weekly leaderboard, all-time handicap board and streak

Date: 2026-12-10 · Status: ready for approval

## Why

The lobby's "You" section (Handicap, Clubs) does nothing to bring people back, and its pages look old. Ben wants it to become the retention engine:

- **Every week:** a fresh board anyone can climb (weekly Stableford).
- **Every day:** a visible streak, backed by the existing handicap decay (miss a day, lose 0.15).
- **Long term:** the handicap as the global all-time leaderboard.

Success means players have a reason to play today (the streak), this week (the weekly board) and over months (the handicap rank).

## Goals

1. **Weekly board:** a "This week" leaderboard scored in Stableford points, summed over every hole played in every mode, resetting each week.
2. **All-time board:** the Handicap page becomes the global all-time leaderboard.
3. **Streak:** a daily streak shown on the lobby and the Handicap page, with no upper limit.
4. **Removals:** Clubs and "Link another device" go entirely.
5. **Look:** both pages are rebuilt in the new lobby style (Apple-style grouped lists, one accent colour per meaning).

## Non-goals

- No change to how the handicap index is calculated (best 5 rounds, 0.15/day decay, tiers).
- No new account system. Identity stays device ID plus saved name; each device is its own player.
- No streak bonus points; the streak is display only.
- No other weekly metrics (most eagles etc.) for now.

## Anti-goals (failure even if it "works")

- A weekly board that can be faked from inside the game, or by posting impossible holes (the server checks each hole; see Anti-cheat level).
- New players seeing an empty or broken page because they have no name or no rounds yet.
- Breaking Head to head, the dailies or the handicap while adding hole tracking.

## Decisions made with Ben

| Topic | Decision |
|---|---|
| Weekly metric | Stableford points per hole: eagle or better 4, birdie 3, par 2, bogey 1, double bogey or worse 0 |
| Volume | Every hole counts, no cap |
| Modes that count | Solo, Tournament, 3-hole shootout, Head to head. Closest to the pin counts for nothing: no points and no streak day |
| Streak | Shown, display only. Consecutive days with at least one game played (any mode). Never resets on a schedule, no maximum length (today's 365-day loop limit is removed) |
| Streak look | Option A: a small filled orange flame and "6 days" in grey, trailing the "You" section heading on the lobby. No pill, no emoji |
| Pages | Option A: two separate pages, "This week" and "Handicap" |
| Storage | One row per player per week; server computes points from hole scores |
| Clubs | Removed: lobby row, Clubs page, club lobby screen, club filtering of daily leaderboards |
| Device linking | Removed: "Link another device" UI |

## Approaches considered (storage)

1. **One row per player per week (chosen).** After each round the client posts that round's hole scores; the server computes Stableford points, validates and adds them to `(device, week)`. Simple query for the board; server-side scoring limits faking. Only totals kept.
2. **One row per hole.** Most flexible for future boards, but needs a DB view or function to aggregate and the table grows fast.
3. **Client posts its weekly total.** Simplest, but trivially fakeable with uncapped points. Rejected.

## Design

### Lobby "You" section

```
You                               🔥 6 days      ← flame is an SVG in #ff9f0a, text grey; hidden when streak is 0
┌──────────────────────────────────────────┐
│ ◷  This week            24 pts · 12th  › │
│ ↗  Handicap               +1.2 · #38   › │
└──────────────────────────────────────────┘
```

- **This week row:** "{points} pts · {ordinal position}". With no points yet this week: no trailing value.
- **Handicap row:** "{index} · #{rank}". Before a handicap exists: "{n}/5 rounds".
- **Clubs row:** removed.
- **Icons:** in the existing `LobbyIcon` line style. "This week" gets a new icon (clock or calendar); Handicap keeps `trend`.

### "This week" page

```
← Football Golf
This week
Stableford · resets Monday

┌ hero ───────────────────────────┐
│ 24  pts · 12th of 340           │
│ 3 birdies   7 pars   11 holes   │
└─────────────────────────────────┘
Top 10                      3 days left
┌──────────────────────────────────┐
│ 1  Brendo                     96 │
│ …                                │
│ ···                              │
│ 12 You                        24 │   ← gold-tinted, pinned when outside the top 10
└──────────────────────────────────┘
```

- **Hero:** your points, position and field size, plus birdie, par and hole counts.
- **Board:** top 10, with your row pinned below if you're outside it.
- **Copy:** "resets Monday" and "N days left".
- **No name saved:** the hero is replaced by a name field ("Add your name to appear on the board"), using the shared saved name.
- **Empty week:** "No rounds yet this week. Every hole you play scores points."

### Handicap page

```
← Football Golf
Handicap
All-time · best 5 rounds

┌ hero ───────────────────────────┐
│ +1.2  Scratch · #38             │
│ 🔥 6 day streak   42 rounds      │
│ Miss a day and it drops 0.15    │
└─────────────────────────────────┘
World top 10
┌──────────────────────────────────┐
│ 1 JC's Meat Hammer          +4.1 │
│ …                                │
│ 38 You                      +1.2 │  ← pinned
└──────────────────────────────────┘
```

- **Before 5 rounds:** the hero shows "{n}/5 rounds to your handicap" with a simple progress bar, and the board still shows.
- **Removed:** the tier band table and device linking. Tier name stays in the hero.

### Data

New Supabase table, created by hand (the project has no migration files; Ben runs the SQL in the dashboard):

```sql
create table golf_weekly (
  device_id   text not null,
  week_start  date not null,          -- Monday, Europe/London
  username    text not null,
  points      int  not null default 0,
  holes       int  not null default 0,
  eagles      int  not null default 0,
  birdies     int  not null default 0,
  pars        int  not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (device_id, week_start)
);
create index golf_weekly_board on golf_weekly (week_start, points desc);
```

New route `app/api/golf-weekly/route.ts`:

- **`POST { deviceId, username, holes:[{par, strokes}] }`:**
  - Server computes `week_start` (Monday 00:00 Europe/London) and points per hole.
  - Rejects invalid holes: par outside 3–5, strokes < 1, or more than 18 holes in one post.
  - Rate limits: rejects more than ~120 holes per device per hour.
  - Name goes through `isNameAllowed`.
  - Read-modify-write upsert; a rare lost update under concurrency is acceptable.
- **`GET ?deviceId=…`:** top 10 for the current week, your row, your position and the field size. Names are filtered with `allowedRows`.

### Recording holes from every mode

Add one client helper, `recordHoles(holes:{par,strokes}[])`, called once at the end of each game, in every mode:

| Mode | Call point |
|---|---|
| Solo and Tournament | The done screen, beside `saveGolfRound` |
| 3-hole shootout | Where `daily-round-done` is reached |
| Head to head | Where `h2h-done` is reached, with your own hole strokes; picked-up holes count as their capped strokes (0 points) |
| Closest to the pin | Not called: it scores no points and doesn't count as a streak day |

`recordHoles` posts to `/api/golf-weekly` and also records today's date in a local `golf_played_days` set, which is what the streak reads. Today the streak only sees Solo and Tournament rounds; with this it sees every mode.

### Streak

- **Calculation:** `getStreak` counts back from today (or yesterday, if not played today) through consecutive dates in `golf_played_days`, merged with existing round dates. No 365-day limit.
- **Server:** it is still posted with the handicap upsert, as today.

### Removals

- **Clubs:**
  - The `clubs` setup step, `ClubExpandedPanel`, `ClubLobbyScreen` and the `club-lobby` phase.
  - The club helpers and `getActiveClubCode` filtering in the daily done screens.
  - The `/api/golf-club` route (builder's call; DB tables untouched).
- **Device linking:** the "Link another device" UI in the handicap panel and the `/api/golf-device-link` route (builder's call; DB untouched).

## Constraints

- **Codebase:**
  - Next.js 16.2: read `node_modules/next/dist/docs/` before writing route code (AGENTS.md).
  - Everything lives in `components/FootballGolf.tsx` (a ~7,300-line client component) and `app/api/*`.
  - Supabase is accessed from API routes with the anon key.
- **Style:** must match the new lobby: `fg-group`/`fg-row` lists, 17px semibold titles, red only for flag/friend, gold tint for "you".
- **Rollout:** the weekly board starts empty at launch; no backfill is possible because past rounds have no hole data.

## Calls made in writing this up (check these)

- **Decay follows the streak (my call).** Handicap decay counts missed days from `golf_played_days`, the same days as the streak, so a player who only plays Head to head or the dailies doesn't lose 0.15 a day while keeping a streak. The index formula itself is unchanged.
- **Holes before a name (my call).** Played holes are queued in localStorage (`golf_weekly_pending`) and posted as soon as a name is saved, so new players keep their first points. The server table keeps `username not null`.
- **Unfinished games (my call).** Only finished games post holes; quitting mid-game forfeits that game's points. This keeps one call site per mode and doesn't reward quitting.
- **Days are London time (my call).** Streak days, played days and the weekly reset all use Europe/London dates, replacing today's UTC `toISOString()` dates for the streak.

## Left to the builder

- **Copy and layout details:**
  - Exact icon for "This week".
  - Exact hero layout and spacing within the sketches above.
  - Empty-state copy.
- **Backend and code:**
  - Rate-limit implementation details.
  - Whether `recordHoles` retries on failure (fire-and-forget is acceptable).
  - Splitting the new pages into components outside the main file.
- **Process:** how to verify each mode records holes (scripts under `agents/builder/log/scripts` show the existing Playwright approach).

## Anti-cheat level (Ben)

Basic server checks only: par 3–5, strokes ≥ 1, at most 18 holes per post, about 120 holes per device per hour, and allowed names. No validation against course, daily or room data. A determined cheat could still post made-up holes; entries can be removed by hand and checks tightened later if that happens.
