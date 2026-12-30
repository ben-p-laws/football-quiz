# Minimise with clubs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the player version of Minimise with 100 clubs ranked in 8 categories, from a checked data file.

**Architecture:** Club figures live in `lib/minimise-clubs.ts`; a pure ranking module turns them into a rank table in the browser. `MinimiseGame.tsx` deals clubs from that table; `/api/minimise` only serves and stores leaderboard scores, counting scores from the launch date on.

**Tech Stack:** Next.js 16.2 (read `node_modules/next/dist/docs/` before touching the route), React 19, TypeScript, Supabase (`minimise_scores`), plain node test scripts (`node --experimental-strip-types --no-warnings <file>.test.ts`).

**Spec:** `docs/superpowers/specs/2026-12-30-minimise-clubs-design.md`

## Global Constraints
- Two human gates: Ben approves the 100-club list (end of Task 1) before any figures are gathered; Ben signs off the figures (end of Task 2) before the game ships.
- Category ids, in lane order: `trophies`, `founded`, `capacity`, `attendance_pct`, `fee_paid`, `fee_received`, `instagram`, `altitude`.
- #1 is most/biggest/highest in every category except `founded`, where #1 is the oldest (lowest year).
- Ties share the rank of the first in the group (e.g. values 30, 30, 20 → ranks 1, 1, 3).
- Every club has a rank 1–100 in every category; no "unranked 100" rule.
- Attendance %: average home league crowd ÷ population of the city the club is named after (LA Galaxy → Los Angeles), as a %.
- Trophies: league titles + main national cup only, from each club's English Wikipedia honours.
- Sunderland is in the 100.
- Never write test scores to the real board: in Playwright, fulfil every non-GET to `/api/**` with a dummy response.
- Commit only when Ben asks; push only when Ben asks, main only. Don't touch `agents/social-video/`, `.claude/skills/football-golf-share-image/*`, or untracked screenshots.

## Review Focus
1. A club missing a figure (e.g. no published attendance) — the data test must fail rather than the game rank it silently.
2. Ties at the top of `trophies` (several clubs on 0 or equal counts) — ranks shared exactly as the rule says, best-category hint still correct.
3. `founded` ranked the wrong way round (newest #1) — pinned by a test with a known oldest club.
4. Old player scores leaking onto the boards — weekly and all-time both start at the launch date.
5. Two clubs dealt twice in one round, or a round of fewer than 8 — pinned by a deal test.

---

### Task 1: Draft the 100-club list (gate: Ben approves)

**Files:**
- Create: `docs/minimise-clubs/club-list.md`

- [ ] **Step 1:** Check the 2026-27 members of the Premier League, LaLiga, Serie A, Bundesliga and Ligue 1 against a live source (Wikipedia season pages); record the source URLs at the top of the file.
- [ ] **Step 2:** Write the list as a table: club, country, league, in/out, one-line reason for each cut. Cut the 20 least-known top-5 clubs (mostly Bundesliga, Serie A, Ligue 1); Sunderland stays in. Add the giants from the spec plus enough of similar stature to reach exactly 100.
- [ ] **Step 3:** Verify: `grep -c "| in |" docs/minimise-clubs/club-list.md` → `100`, and Sunderland's row reads `in`.
- [ ] **Step 4:** Stop. Show Ben the list (in-list, cut list) and wait for approval or edits. No figures before approval.

### Task 2: Gather figures into the data file (gate: Ben signs off)

**Files:**
- Create: `lib/minimise-clubs.ts`, `lib/minimise-clubs.test.ts`, `docs/minimise-clubs/review-sheet.csv`

**Interfaces:**
- Produces:
  ```ts
  export type ClubCat = 'trophies'|'founded'|'capacity'|'attendance_pct'|'fee_paid'|'fee_received'|'instagram'|'altitude'
  export type Club = { id: string; name: string; country: string } & Record<ClubCat, number>
  export const CLUBS: Club[]                         // exactly 100
  export const CLUB_DATA_AS_OF: { instagram: string; attendance: string } // e.g. { instagram: 'Dec 2026', attendance: '2025-26 (see sheet)' }
  ```

- [ ] **Step 1: Write the failing data test** `lib/minimise-clubs.test.ts`:
  - `CLUBS.length === 100`; ids unique; `sunderland` present.
  - Every club has every `ClubCat` as a finite number ≥ 0 (altitude may be 0); `founded` between 1850 and 2025; `attendance_pct` > 0 and < 100.
- [ ] **Step 2:** Run `node --experimental-strip-types --no-warnings lib/minimise-clubs.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Research the 8 figures for the approved 100 (batches of ~20 clubs, parallel subagents allowed), following the spec's Data rules. Write `review-sheet.csv` with columns `club,<8 figures>,attendance_season,city,city_population,<8 source URLs>,notes`; flag any figure that couldn't be found in `notes` instead of guessing. Write `CLUBS` from the sheet.
- [ ] **Step 4:** Run the test → PASS (flagged gaps block this until Ben decides them).
- [ ] **Step 5:** Stop. Send Ben the review sheet; apply his corrections to both files; re-run the test.

### Task 3: Ranking and dealing

**Files:**
- Create: `lib/minimise-rank.ts`, `lib/minimise-rank.test.ts`

**Interfaces:**
- Consumes: `Club`, `ClubCat`, `CLUBS` (Task 2).
- Produces:
  ```ts
  export const CLUB_CATS: ClubCat[]                         // lane order from Global Constraints
  export function rankClubs(clubs: Club[]): Record<string, Record<ClubCat, number>> // id → cat → rank
  export function bestCat(ranks: Record<ClubCat, number>): { cat: ClubCat; rank: number } // lowest rank, ties → earliest lane
  export function dealClubs(ids: string[], n: number, rand?: () => number): string[]      // n distinct ids
  export function rankBand(rank: number): '1'|'2'|'3'|'4'|'5'
  ```
- [ ] **Step 1: Write failing tests** in `lib/minimise-rank.test.ts` on a 4-club fixture:
  - `capacity` 80000, 60000, 60000, 30000 → ranks 1, 2, 2, 4.
  - `founded` 1857, 1878, 1902, 1902 → ranks 1, 2, 3, 3 (oldest is #1).
  - `bestCat` on `{trophies:3, founded:3, ...rest 50}` → `{cat:'trophies', rank:3}`.
  - `dealClubs` of 100 ids, n=8, over 200 seeded runs: always 8 distinct ids.
  - `rankBand`: 1→'1', 10→'1', 11→'2', 25→'2', 26→'3', 50→'3', 51→'4', 75→'4', 76→'5', 100→'5'.
  - Real data: `rankClubs(CLUBS)` gives every club a rank 1–100 in all 8 categories.
- [ ] **Step 2:** Run `node --experimental-strip-types --no-warnings lib/minimise-rank.test.ts` → FAIL.
- [ ] **Step 3:** Implement in `lib/minimise-rank.ts`.
- [ ] **Step 4:** Run → PASS.

### Task 4: API serves the boards only, from the launch date

**Files:**
- Modify: `app/api/minimise/route.ts`

**Interfaces:**
- Produces: `GET /api/minimise` → `{ leaderboard: LbEntry[]; weekly: LbEntry[]; weekStart: string }`; POST unchanged (`{ username, score, player_slots }`, where slots now hold `{ category, player: clubName, rank }`).
- [ ] **Step 1:** Add `const LAUNCH_DATE = '<deploy date, YYYY-MM-DD>'` (London). All-time query filters `created_at >= londonMidnightUtc(LAUNCH_DATE)`; weekly uses the later of the week start and the launch date.
- [ ] **Step 2:** Remove `fetchPlayerSeasons`, `buildRankings`, `buildClubList`, the cache and the `club` param.
- [ ] **Step 3:** POST: reject `score` outside 8–800 or not an integer with 400.
- [ ] **Step 4:** Verify: `npx tsc --noEmit -p .` clean; `curl -s localhost:3000/api/minimise | jq 'keys'` → `["leaderboard","weekStart","weekly"]`.

### Task 5: The game deals clubs

**Files:**
- Modify: `components/MinimiseGame.tsx`, `components/Minimise.module.css` (bands only if needed)

**Interfaces:**
- Consumes: `CLUBS` (Task 2); `CLUB_CATS`, `rankClubs`, `bestCat`, `dealClubs`, `rankBand` (Task 3); GET shape (Task 4).
- [ ] **Step 1:** Replace `CATS` with the 8 club categories. Labels: Domestic trophies / Trophies, Year founded / Oldest, Stadium capacity / Capacity, Attendance % of city / Crowd %, Record fee paid / Fee paid, Record fee received / Fee received, Instagram followers / Instagram, Stadium altitude / Altitude. One new 24×24 line icon per category in the existing `ICONS` style.
- [ ] **Step 2:** Ranks come from `rankClubs(CLUBS)` computed once at module level; deal with `dealClubs`; best-category hint from `bestCat`; colour band from `rankBand` (add band `'5'` styling if the CSS has only four). Remove `UNRANKED`, `RANKED_TOP`, `weightedSample`, the club picker and `selectedClub`.
- [ ] **Step 3:** Copy: lobby/how-to/loading mention clubs and "8 clubs, 8 categories"; how-to drops the top-50 rule and says every club is ranked 1–100, perfect game 8; loading animation uses club names; the lobby's "#1 in each category" uses clubs; a footnote gives `CLUB_DATA_AS_OF`.
- [ ] **Step 4:** Verify: `npx tsc --noEmit -p .` clean; `npx eslint components/MinimiseGame.tsx` no new errors.

### Task 6: Play it in the browser

- [ ] **Step 1:** Playwright script in the scratchpad, non-GET `/api/**` fulfilled with `{}`: play a full round at 390×844 and 1280×800; screenshot lobby, mid-round, game over, review.
- [ ] **Step 2:** Expected: 8 distinct clubs dealt, score = sum of shown ranks, 8 ≤ score ≤ 800, no page errors, no POST reaching the real board.
- [ ] **Step 3:** Run all tests: `lib/minimise-clubs.test.ts`, `lib/minimise-rank.test.ts` → PASS. Show Ben the screenshots; commit/push only on his word.
