# Football Golf Weekly Leaderboard, Handicap Board and Streak Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the lobby's Handicap + Clubs with a weekly Stableford board, an all-time Handicap board and a visible daily streak, and remove Clubs and device linking.

**Architecture:**
- **Pure scoring and date logic** lives in `lib/golf/weekly.ts`, shared by a new API route and the client, and tested with the repo's plain Node test pattern.
- **Recording:** the client records holes once per finished game from a single effect in `FootballGolf`. It posts them to `/api/golf-weekly`, which validates, scores and upserts one `golf_weekly` row per device per week.
- **UI:** the new pages are rendered by `SetupScreen` steps, in the existing `fg-*`/`gs-*` styles.

**Tech Stack:** Next.js 16.2 (App Router route handlers), React client component, Supabase JS (anon key, from API routes), Node 24 `--experimental-strip-types` tests.

**Spec:** `docs/superpowers/specs/2026-12-10-golf-leaderboards-design.md`

## Global Constraints

- **Next.js docs:** read `node_modules/next/dist/docs/` (route handlers) before writing route code (AGENTS.md).
- **Stableford:**
  - Points per hole: eagle or better 4, birdie 3, par 2, bogey 1, double bogey or worse 0.
  - Every hole counts, with no cap.
- **Week:** Monday 00:00 Europe/London to Sunday. Streak days and played days are Europe/London dates too.
- **Modes:**
  - Points and streak days come from Solo, Tournament, 3-hole shootout and Head to head.
  - Closest to the pin gives no points and no streak day.
- **Server checks:**
  - par is an integer 3–5; strokes is an integer ≥ 1; 1–18 holes per post.
  - About 120 holes per device per hour.
  - Name passes `isNameAllowed`; board names pass `allowedRows`.
- **Holes before a name:** queued in localStorage key `golf_weekly_pending` and posted once a name exists. Only finished games post.
- **Streak:**
  - No upper limit.
  - Handicap decay counts missed days from the same played days.
  - Index formula unchanged.
- **Style:**
  - Lists use `fg-group`/`fg-row`; 17px semibold titles; red only for the flag and the friend; gold tint `rgba(232,194,106,.12)` / `#f3dca0` for "you".
  - Streak flame is a filled SVG in `#ff9f0a`, with grey "N days" text. No pill, no emoji.
- **Table:** `golf_weekly(device_id, week_start date, username, points, holes, eagles, birdies, pars, updated_at)`, with primary key `(device_id, week_start)`. It already exists in Supabase.
- **Don't commit `.superpowers/`:** add it to `.gitignore` in Task 1.

## Review Focus

- **No saved name when a game ends:** the holes are queued, not lost, and appear on the board after a name is saved. Test lives in Task 3.
- **Week boundary across a clocks change:** Sunday 23:30 and Monday 00:30 London fall in different weeks, in both GMT and BST. Test lives in Task 1.
- **Streak when today isn't played yet:** played yesterday and earlier still shows the full streak; a gap of one or more whole days ends it. Test lives in Task 1.
- **Head to head sudden death:** extra holes are recorded once, and the whole round is not re-posted. Test lives in Task 3.
- **Rate-limited (429) or failed post:** holes stay queued for the next flush. A 400 (invalid) drops them. Test lives in Task 3.

---

### Task 1: Scoring, week and streak logic

**Files:**
- Create: `lib/golf/weekly.ts`
- Test: `lib/golf/weekly.test.ts`
- Modify: `.gitignore` (add `.superpowers/`)

**Interfaces:**
- **Produces (all exported from `lib/golf/weekly.ts`):**
  - `type HoleScore = { par: number; strokes: number }`
  - `type WeeklyTally = { points: number; holes: number; eagles: number; birdies: number; pars: number }`
  - `stablefordPoints(par: number, strokes: number): number`
  - `tallyHoles(holes: HoleScore[]): WeeklyTally`: eagles counts eagle-or-better.
  - `validateHoles(holes: unknown): HoleScore[] | null`: null if any rule in Global Constraints fails.
  - `londonDate(d: Date): string`: `YYYY-MM-DD` in Europe/London.
  - `weekStartLondon(d: Date): string`: the Monday of `d`'s London week.
  - `daysLeftInWeek(d: Date): number`: 1 on Sunday, 7 on Monday.
  - `streakFrom(days: Iterable<string>, today: string): number`: unbounded.
  - `missedDays(days: Iterable<string>, today: string): number`: whole days since the last played day minus 1 (one day of grace); 0 if none played.
  - `isRateLimited(lastUpdate: Date | null, now: Date, holeCount: number): boolean`: true when `now - lastUpdate < holeCount × 30 s`.

- [ ] **Step 1: Write `lib/golf/weekly.test.ts`** in the style of `lib/golf/shot.test.ts`: a header comment with the run command, `await import('./weekly.ts')`, an `ok(cond, name)` counter, and exit 1 on any fail. Assertions:

```ts
ok(stablefordPoints(4,2)===4 && stablefordPoints(5,2)===4,'eagle or better = 4')
ok(stablefordPoints(4,3)===3 && stablefordPoints(4,4)===2 && stablefordPoints(4,5)===1,'birdie/par/bogey')
ok(stablefordPoints(4,6)===0 && stablefordPoints(3,9)===0,'double bogey or worse = 0')
const t=tallyHoles([{par:4,strokes:2},{par:3,strokes:2},{par:5,strokes:5},{par:4,strokes:7}])
ok(t.points===9 && t.holes===4 && t.eagles===1 && t.birdies===1 && t.pars===1,'tally')
ok(validateHoles([{par:4,strokes:3}])!==null,'valid')
ok(validateHoles([{par:6,strokes:3}])===null && validateHoles([{par:2,strokes:3}])===null,'par 3-5')
ok(validateHoles([{par:4,strokes:0}])===null && validateHoles([{par:4,strokes:2.5}])===null,'strokes int >=1')
ok(validateHoles([])===null && validateHoles(Array(19).fill({par:4,strokes:4}))===null && validateHoles('x')===null,'1-18 holes')
// GMT: Sun 2026-12-13 23:30Z vs Mon 2026-12-14 00:30Z
ok(weekStartLondon(new Date('2026-12-13T23:30:00Z'))==='2026-12-07','GMT sunday night')
ok(weekStartLondon(new Date('2026-12-14T00:30:00Z'))==='2026-12-14','GMT monday')
// BST (UTC+1): Mon 2026-06-15 00:30 London = 2026-06-14T23:30Z
ok(weekStartLondon(new Date('2026-06-14T23:30:00Z'))==='2026-06-15','BST monday 00:30 london')
ok(londonDate(new Date('2026-06-14T23:30:00Z'))==='2026-06-15','london date in BST')
ok(daysLeftInWeek(new Date('2026-12-14T12:00:00Z'))===7 && daysLeftInWeek(new Date('2026-12-13T12:00:00Z'))===1,'days left')
ok(streakFrom(['2026-12-08','2026-12-09'],'2026-12-10')===2,'not played today yet keeps streak')
ok(streakFrom(['2026-12-08','2026-12-09','2026-12-10'],'2026-12-10')===3,'played today')
ok(streakFrom(['2026-12-07','2026-12-08'],'2026-12-10')===0,'one whole missed day ends it')
const long=Array.from({length:400},(_,i)=>new Date(Date.UTC(2026,11,10)-i*864e5).toISOString().slice(0,10))
ok(streakFrom(long,'2026-12-10')===400,'no 365 cap')
ok(missedDays(['2026-12-09'],'2026-12-10')===0 && missedDays(['2026-12-07'],'2026-12-10')===2 && missedDays([],'2026-12-10')===0,'missed days with 1-day grace')
const now=new Date('2026-12-10T12:00:00Z')
ok(isRateLimited(new Date(now.getTime()-60e3),now,9) && !isRateLimited(new Date(now.getTime()-300e3),now,9) && !isRateLimited(null,now,18),'rate limit 30s/hole')
```

- [ ] **Step 2: Run the test and confirm it fails.**
  - Run: `node --experimental-strip-types --no-warnings lib/golf/weekly.test.ts`
  - Expected: it fails to import `./weekly.ts`.
- [ ] **Step 3: Implement the interfaces above in `lib/golf/weekly.ts`.**
  - Use `Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London'})` for London dates.
  - Week start: London date minus `(weekday+6)%7` days, using UTC date arithmetic on the `YYYY-MM-DD`.
  - No imports from React or Next.
- [ ] **Step 4: Run the test again.** Expected: no FAIL lines and exit 0.
- [ ] **Step 5: Add `.superpowers/` to `.gitignore`, then commit:**

```bash
git add lib/golf/weekly.ts lib/golf/weekly.test.ts .gitignore
git commit -m "Golf weekly: Stableford, London week and streak logic"
```

### Task 2: `/api/golf-weekly` route

**Files:**
- Create: `app/api/golf-weekly/route.ts`

**Interfaces:**
- **Consumes (Task 1):** `validateHoles`, `tallyHoles`, `weekStartLondon`, `daysLeftInWeek`, `isRateLimited`. Also `isNameAllowed` and `allowedRows` from `@/lib/name-filter`.
- **Produces:**
  - **`POST {deviceId:string, username:string, holes:HoleScore[]}`**:
    - `200 {ok:true, points}`, where points is the row's new weekly total.
    - `400 {error:'invalid'|'name'|'missing'}`.
    - `429 {error:'rate'}`.
  - **`GET ?deviceId=…`:** `200 { weekStart:string, daysLeft:number, top:{username,points,holes}[] (10), me:{points,holes,eagles,birdies,pars,position}|null, field:number }`.

- [ ] **Step 1: Read `node_modules/next/dist/docs/` for route handlers. Copy the `getClient()` and `export const dynamic = 'force-dynamic'` pattern from `app/api/golf-handicap/route.ts`.**
- [ ] **Step 2: Implement POST.**
  1. Validate the body (`missing`, `name`, `invalid`).
  2. Compute `week_start` from `new Date()`.
  3. Read the existing `(device_id, week_start)` row and reject with 429 if `isRateLimited(row.updated_at, now, holes.length)`.
  4. Upsert the row with the summed tally, the latest `username`, and `updated_at = now`.
- [ ] **Step 3: Implement GET.**
  - Read the top 30 for the week by `points desc`, pass them through `allowedRows`, and slice to 10.
  - Read `me` by device.
  - Position = count of rows with `points > me.points` in the week, plus 1. Field = count of rows in the week.
- [ ] **Step 4: Verify against the dev server.** No rows are written by these checks.

```bash
curl -s -XPOST localhost:3000/api/golf-weekly -H 'content-type: application/json' -d '{"deviceId":"plan-test-1","username":"Ben","holes":[{"par":7,"strokes":3}]}'
```
Expected: `{"error":"invalid"}`, status 400.

```bash
curl -s 'localhost:3000/api/golf-weekly?deviceId=plan-test-1'
```
Expected: JSON with `weekStart` set to this week's Monday, `me:null` and a `top` array.

- [ ] **Step 5: Commit**

```bash
git add app/api/golf-weekly/route.ts
git commit -m "Golf weekly: API route with server-side Stableford scoring"
```

### Task 3: Record holes from every counted mode, played days and the pending queue

**Files:**
- Create: `lib/golf/weeklyClient.ts` (localStorage queue and played days; no React)
- Test: `lib/golf/weeklyClient.test.ts`
- Modify: `components/FootballGolf.tsx`:
  - `saveGolfRound`, `getStreak`, `getDecayDays`, `upsertHandicap` (around lines 830–935).
  - A new effect next to the phase effects (around line 1175).

**Interfaces:**
- **Consumes (Task 1):** `londonDate`, `streakFrom`, `missedDays`, `HoleScore`.
- **Produces (`lib/golf/weeklyClient.ts`, with storage passed in so it's testable):**
  - `type KV = { getItem(k:string):string|null; setItem(k:string,v:string):void }`
  - `markPlayed(kv:KV, now:Date): void`: adds `londonDate(now)` to `golf_played_days` (a JSON string array, deduplicated).
  - `playedDays(kv:KV): string[]`
  - `queueHoles(kv:KV, holes:HoleScore[]): void`: appends to `golf_weekly_pending`.
  - `flushPending(kv:KV, post:(holes:HoleScore[])=>Promise<number>, name:string): Promise<void>`:
    - Does nothing if `name` is empty.
    - Otherwise posts the queue in chunks of at most 18, in order.
    - Status 200 or 400: remove that chunk. 429 or a network error: stop and keep the rest.
- **In `FootballGolf.tsx`:**
  - `recordFinishedGame(holes: HoleScore[]): void`: calls `markPlayed`, then `queueHoles`, then `flushPending` with the saved username. The `post` callback POSTs to `/api/golf-weekly` and returns the status, or 0 on a network error.

- [ ] **Step 1: Write `lib/golf/weeklyClient.test.ts`** (same runner style), using an in-memory `KV` and a fake `post`:
  - After `markPlayed` twice on the same day, `playedDays` has length 1.
  - `flushPending` with name `''` makes no `post` call and keeps the queue.
  - Queue 21 holes and name `'Ben'`, with `post` returning 200: two calls of 18 and 3, and the queue is empty after.
  - `post` returns 429 on the first call: one call, and the queue still has 21.
  - `post` returns 400: the chunk is dropped.
  - `post` throws: the queue is kept.
- [ ] **Step 2: Run the test and confirm it fails.**
  - Run: `node --experimental-strip-types --no-warnings lib/golf/weeklyClient.test.ts`
  - Expected: FAIL (missing module).
- [ ] **Step 3: Implement `lib/golf/weeklyClient.ts` and run the test until it passes.**
- [ ] **Step 4: Wire `FootballGolf.tsx`.**
  - **New effect on game end:**
    - A ref `recordedThrough` resets to 0 whenever `phase==='playing' && holeIdx===0`.
    - When `phase` changes from `'playing'` to `'done'`, `'daily-round-done'` or `'h2h-done'`, call `recordFinishedGame` for holes `recordedThrough..` where `scores[i]` is a number (par from `holes[i].par`), then set `recordedThrough` to `scores.length`.
    - Track the previous phase with a ref.
    - `'daily-done'` (Closest to the pin) is never recorded.
  - **Flush on lobby load:** call `flushPending` when back at the lobby (`phase==='setup'`), so a name saved there posts the queue.
  - **`saveGolfRound`:** date becomes `londonDate(new Date())`.
  - **Streak:** `getStreak(rounds)` becomes `streakFrom([...playedDays(localStorage), ...round dates], londonDate(new Date()))`.
  - **Decay:** `getDecayDays` uses `missedDays` over the same merged days.
- [ ] **Step 5: Verify in the browser (localhost, mobile preset).**
  1. Block `/api/golf-weekly` POSTs with a page-level `fetch` stub that records bodies. Do not write test rows to the live table.
  2. Play a 3-hole shootout to its end: one recorded body with 3 holes, and `golf_played_days` includes today.
  3. Play to `'daily-done'`: nothing recorded.
  4. Simulate the H2H sudden-death path (`h2h-done` → `playing` at `holeIdx>0` → `h2h-done`): the second record contains only the new hole.
  5. With `golf_username` removed, the holes are in `golf_weekly_pending`.
- [ ] **Step 6: Commit**

```bash
git add lib/golf/weeklyClient.ts lib/golf/weeklyClient.test.ts components/FootballGolf.tsx
git commit -m "Golf weekly: record finished games from every counted mode, London-day streak"
```

### Task 4: Lobby rows, streak label and "This week" page

**Files:**
- Modify: `components/FootballGolf.tsx`:
  - The `SetupStep` type: `'clubs'` → `'weekly'`.
  - The lobby "You" section JSX and CSS.
  - The new `setupStep==='weekly'` page.
  - `LOBBY_ICON_PATHS`: add a `clock` icon.

**Interfaces:**
- **Consumes:**
  - Task 2's GET shape.
  - Task 3's `getStreak` (the streak value) and `recordFinishedGame`'s pending flush.
  - The existing `hcp`, `globalRank`, `getSavedUsername`/`setSavedUsername`.
- **Produces:** `SetupStep` includes `'weekly'`. Lobby rows have `aria-label`s "This week…" and "Handicap…".

- [ ] **Step 1: Lobby.**
  - **Section header:** `h2.fg-sec` becomes a flex row. When the streak is above 0, its trailing element is an inline SVG flame (`fill:#ff9f0a`, 13px) followed by `"{n} day"/"{n} days"` at 13px in `rgba(255,255,255,.6)`.
  - **Rows:**
    - "This week" (clock icon): trailing `"{points} pts · {ordinal(position)}"` when `me` exists, otherwise none.
    - "Handicap" (trend icon): trailing `"{index} · #{rank}"`, or `"{n}/5 rounds"` before a handicap exists.
  - **Data:** fetch the weekly GET once on lobby mount.
- [ ] **Step 2: "This week" page.**
  - **Header:** `GsHeader title="This week" sub="Stableford · resets Monday"`.
  - **Hero card:** big points, `"pts · {ordinal} of {field}"`, then a row of three stats: birdies (count eagles and birdies together), pars and holes.
  - **"Top 10" list:** labelled, with `"{daysLeft} days left"` on the right, styled like the Tournament `gs-board`. Your row gets the gold tint, and is pinned after a `···` row when outside the top 10.
  - **No saved name:** the hero becomes a name field plus "Add your name to appear on the board". On save, call `setSavedUsername` and then flush the pending queue.
  - **Empty week:** "No rounds yet this week. Every hole you play scores points."
- [ ] **Step 3: Verify (mobile preset).**
  - The lobby shows both rows, and the streak label appears when `golf_played_days` holds yesterday and today.
  - The weekly page renders the empty state and the board from the live GET.
  - Run `npx tsc --noEmit -p .`: no errors in `FootballGolf.tsx`.
- [ ] **Step 4: Commit:** `git commit -am "Golf weekly: lobby rows, streak label and This week page"`

### Task 5: Handicap page rebuild

**Files:**
- Modify: `components/FootballGolf.tsx`: replace `HandicapExpandedContent` (around line 5709) and the `setupStep==='handicap'` page body.

**Interfaces:**
- **Consumes:**
  - `GET /api/golf-handicap?limit=10` (existing) and `?deviceId=` for rank.
  - `hcp`, the streak, `roundCount`.
- **Produces:** no new exports.

- [ ] **Step 1: Page.**
  - **Header:** `GsHeader title="Handicap" sub="All-time · best 5 rounds"`.
  - **Hero:** the index (signed, as the lobby shows it), `"{tier} · #{rank}"`, a stats row ("{streak} day streak" with the flame, "{totalRounds} rounds"), and the note "Miss a day and it drops 0.15".
  - **Before 5 rounds:** the hero shows `"{n}/5 rounds to your handicap"` and a thin progress bar (`width: n/5`).
  - **"World top 10":** the same list style, with your row pinned when outside it.
  - **Removed:** the tier band table, the club view toggle and "Link another device".
- [ ] **Step 2: Verify (mobile preset):** the page fits without the old tier table, and the board loads from the live GET.
- [ ] **Step 3: Commit:** `git commit -am "Golf handicap: all-time board page in the new lobby style"`

### Task 6: Remove Clubs and device linking

**Files:**
- Modify: `components/FootballGolf.tsx`. Delete:
  - `ClubLobbyScreen`, `ClubExpandedPanel`, `ClubInfo`, `getMyClubs`, `saveMyClubs`, `getActiveClubCode`, `setActiveClubCode`.
  - `lobbyClub` state, the `'club-lobby'` phase and its render line, and the `onViewLobby` prop.
  - The `clubView`/`activeClubCode` code in `DailyDoneScreen` and `DailyRoundDoneScreen`.
  - The device-link handlers.
- Delete: `app/api/golf-club/route.ts`, `app/api/golf-device-link/route.ts`.
- Modify: `app/api/golf-handicap/route.ts` (drop the `clubCode` branch), and `app/api/golf-daily*/route.ts` only if they take `clubCode` (drop that param).

- [ ] **Step 1: Delete the items above.** `grep -n "club\|Club\|device-link" components/FootballGolf.tsx` should then show only golf "club" (driver/iron) and football-club question code.
- [ ] **Step 2: Run `npx tsc --noEmit -p .` and `npx eslint components/FootballGolf.tsx`.** Expected: no type errors, and lint problems ≤ the count before this task.
- [ ] **Step 3: Verify:** both daily done screens and the Handicap page render without a club toggle.
- [ ] **Step 4: Commit:** `git commit -am "Golf: remove Clubs and device linking"`

### Task 7: End-to-end check

- [ ] **Step 1: Run** `node --experimental-strip-types --no-warnings lib/golf/weekly.test.ts && node --experimental-strip-types --no-warnings lib/golf/weeklyClient.test.ts`. Expected: both exit 0.
- [ ] **Step 2: Run `npx tsc --noEmit -p .`** (ignore pre-existing `.next/types` errors) **and `npm run build`.** Expected: the build succeeds.
- [ ] **Step 3: Live write check (needs Ben).**
  1. With Ben's OK, finish one real 3-hole shootout on localhost under the name `plan-test`. Confirm the row appears on "This week".
  2. Ben then runs `delete from golf_weekly where username = 'plan-test';` in Supabase.
