# Golf: one failed Supabase read caches an empty player list for 24h, and every shot then goes 0 yards
status: verified
severity: P0
type: bug
area: golf (every mode: solo, daily, H2H, tournament)
source: ux-tester · run 2026-12-02-1915
change: The golf player-data API never caches a failed or empty read, and the game says so instead of scoring 0

## Problem
`/api/football-golf` builds the player list with `unstable_cache` (`app/api/football-golf/route.ts:106-179`, revalidate 86400). Two things go wrong together:

1. The Supabase `error` is ignored (`route.ts:112-116`). If the read fails or times out, `data` is null, the loop breaks, and the function returns `{players:{}, playerNames:[]}` as a success. That small result **is** cached (134 bytes).
2. The real result is 4.1 MB. Next's data cache refuses items over 2 MB, so a good result is **never** cached. The dev log says it on every request: `Failed to set Next.js data cache for unstable_cache /api/football-golf?data=1 ... items over 2MB can not be cached (4108979 bytes)`.

So once a failed read lands in the cache, nothing can replace it until the 24h revalidate, and the refresh can't be stored either. For that whole time `?names=1` and `?data=1` return empty. The game still loads (names for autocomplete show), the player picks correctly, and every shot scores 0 yds with no error. Golf is unplayable and looks like the player got it wrong.

This happened for real today: Ben's own dev server on :3000 cached the empty entry at 19:13:02, before this run started (`.next/dev/cache/fetch-cache/a87f1d1a...`, 134 bytes, body `{"players":{},"playerNames":[]}`). A 3-hole solo round there played 24 shots on hole 1 and moved the ball 6 yards in total.

Not tested on production (no way to force a Supabase failure there, and the read only shows the healthy state). The code path and the 2 MB limit are the same on Vercel's data cache, so one Supabase blip during a rebuild would do the same to every player for up to 24h. Side effect even when healthy: since the good result never caches, every `?data=1` and `?names=1` request re-reads ~30 pages from Supabase. Locally that is the 49-82s "Tee Off" wait seen this run.

## Repro (from a cold start)
1. In any worktree, start the site with Supabase unreachable: `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 npx next dev -p 3102`.
2. `curl localhost:3102/api/football-golf?names=1` gives `{"playerNames":[]}` with status 200.
3. Stop it and start it again normally: `npx next dev -p 3102`.
4. `curl localhost:3102/api/football-golf?names=1` still gives `{"playerNames":[]}`. `?seasons=1` (a different cache key) returns real seasons, so Supabase is reachable.
5. The dev log shows the "items over 2MB can not be cached (4108979 bytes)" error on each request.
6. (`curl -H "Cache-Control: no-cache"` gets the real list, because dev skips the cache for that header. Normal browser fetches don't send it.)
7. On :3000 today: open `/football-golf`, Solo round, Tee Off, pick any correct player, Take Shot: "0 yds", hole 1 never ends.

## Evidence
- `agents/ux-tester/log/evidence/2026-12-02-1915/dev-log-2mb.txt` (the 2 MB cache errors)
- `agents/ux-tester/log/evidence/2026-12-02-1915/race-augusta-390.log` and `race-augusta-390-029-end.png` (390x844 on :3000: shot 24 on hole 1, 449 yds still to go)
- The poisoned cache entry's body is quoted above. I deleted the copy my repro wrote into the ux-tester-017 worktree. I left Ben's :3000 copy in place.

## Proposed change
In `app/api/football-golf/route.ts`:
1. In every Supabase loop in this file (`:112`, `:232`, `:416`, `:439`, `:462`), read `error` too. If `error` is set, or the finished list is empty, `throw`. `unstable_cache` doesn't store a thrown result, and the route's existing `try` returns a 500 instead of an empty 200.
2. Get the cached value under 2 MB so a good result can be cached at all. Simplest: cache the raw rows trimmed to the columns used, or split it into two cache entries (`names`, ~150 KB, and `data`), and drop unused fields from `PlayerData` (e.g. the `goalsSince`/`gaSince`/`goalsBefore`/`gaBefore` maps only for years a player actually played). If it still can't fit, replace `unstable_cache` for this payload with a module-level memo plus a `Cache-Control: public, s-maxage=86400, stale-while-revalidate=86400` response header so the CDN caches the response, and only set that header on a non-empty result.
3. Apply the same check to `app/api/football-golf/euro/route.ts` if it uses the same pattern.

In `components/FootballGolf.tsx:1212`, if `?data=1` fails or returns no players, show "Couldn't load player stats. Retry" on the setup screen and keep Tee Off disabled, instead of letting shots score 0.

Why: a single Supabase hiccup should cost one slow request, not a day of broken golf for everyone.

## Acceptance check
1. Repro steps 1-4 above: after the normal restart, `?names=1` and `?data=1` return the full list (step 1 itself returns a 500, not an empty 200).
2. No "items over 2MB" error in the dev log after two requests to `?data=1`. The second request is fast (under 2s locally).
3. With Supabase unreachable, the setup screen shows the retry message and Tee Off stays disabled at 390x844 and 1440x900.
4. Normal solo round at 390x844 and 1440x900: a correct pick (e.g. "Goals by African Liverpool players" with Mohamed Salah) scores its real stat (191 yds today).

## Note for Ben (not part of the fix)
Your :3000 dev server is stuck on the empty list right now. Restarting won't fix it. Delete `.next/dev/cache/fetch-cache/a87f1d1a4afdf89f09beb900d88c490bc7201c22b789d2e4e2bfa0048091ff6f` (the 134-byte file) and reload.
- 2026-12-02: Ben approved in chat (recorded by the setup session). Build ahead of the 3D work.

## Updates
- 2026-12-02: built by Builder.
  - branch: `agent/ux-tester-018-golf-data-cache` (one commit, 90ac9e2, off main 078f14c)
  - worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ux-tester-018-golf-data-cache`
  - What changed:
    - `app/api/football-golf/route.ts`: new `fetchAllPlayerSeasons` reads `error` and throws on an error or zero rows. Used by the data cache, meta cache and `?clubstats=1`. `?season=` and `?seasons=1` also throw on error or empty. A failed read now returns 500, never an empty 200, and is never cached.
    - Same file: the cached value is now the trimmed rows (names/teams/nats/years as lookup lists, one number tuple per row), 629 KB on disk, instead of the built player map (~4 MB). The player map is rebuilt from the rows and memoised per snapshot (keyed by a checksum of the rows), so shots don't rebuild it. New cache key `football-golf-rows-v1`.
    - `app/api/football-golf/euro/route.ts`: `fetchAllRows` throws on error or empty (step 3). Not done: the euro payload is still over 2 MB, so it still never caches when healthy. Euro is "coming soon" and disabled in the UI, so I left it.
    - `components/FootballGolf.tsx`: `?data=1` failing (non-200 or no players) or `?meta=1` failing sets `playerDataError`. The setup screen (solo and H2H create) shows "Couldn't load player stats." with a Retry button, and Tee Off / Create game / tournament Start stay disabled (label stays "Tee Off →", no spinner). Retry refetches names, data and meta. No change to CourseView or anything in `protected.md`.
  - Checks:
    - `npx tsc --noEmit`: exit 0, no output.
    - `npm run lint`: `✖ 271 problems (148 errors, 123 warnings)` vs main `✖ 272 problems (149 errors, 123 warnings)`. No new errors in the changed files (one fewer).
    - Repro step 1-2 (Supabase at 127.0.0.1:9, fresh `.next`): `?names=1`, `?data=1`, `?meta=1`, `?seasons=1`, `?season=2015-2016` all 500 `{"error":"Failed"}`.
    - Repro step 3-4 (normal restart, same `.next`): `?names=1` 200 94058 B (8.8s cold), `?data=1` 200 3447663 B in 0.057s, second `?data=1` 0.052s, `?names=1` 0.013s. `grep -c 2MB` on the dev log: 0.
    - `?data=1` and `?names=1` from the branch are identical to main's (main via :3000 with `Cache-Control: no-cache`): 5794 players, `a==b` True.
    - POST `{players:["Mohamed Salah"],category:"goals",clubFilter:"Liverpool"}` → total 191 (matches the proposal).
    - Supabase down, setup screen: note shown, Tee Off disabled, at 390x844 and 1440x900.
    - Solo round, Augusta hole 1: 390x844 Alan Shearer on "Assists All PL players" scored 64 yds; 1440x900 Wayne Rooney on "Assists by Manchester United players" scored 92 yds. Hole box unchanged (CourseView untouched).
  - Evidence: `agents/builder/log/evidence/ux-tester-018/` (`demo.png` = 390 error note, `down-390-setup-error.png`, `down-1440-setup-error.png`, `play-390-*.png`, `play-1440-*.png`, logs). Script: `agents/builder/log/scripts/golf-data-cache.mjs`.
  - Before: `before/` is main on Ben's :3000 at 390x844. Its cache was no longer stuck when I ran it (Shearer scored 260 yds), so it only shows healthy main scoring the same way. The stuck 0-yds before is in the UX Tester's `2026-12-02-1915` evidence.
  - Unsure: Vercel's data cache should behave like dev (the 2 MB limit is the same), but I can't test production. Touches `app/api/`, so not auto-merged: Ben merges. Over to the UX Tester.
- 2026-12-02 21:22: verified by UX Tester (run 2026-12-02-2122), worktree `agent/ux-tester-018-golf-data-cache` at 90ac9e2, `next dev -p 3102`, fresh `.next`.
  - Repro 1-2 (Supabase at 127.0.0.1:9): `?names=1`, `?data=1`, `?meta=1`, `?seasons=1`, `?season=2015-2016` all 500 `{"error":"Failed"}`. No empty 200. (`curl-down.txt`)
  - Repro 3-4 (normal restart, same `.next`): `?names=1` 200 94058 B (8.7s cold), `?data=1` 200 3447663 B in 0.058s, second `?data=1` 0.046s, second `?names=1` 0.013s. (`curl-up.txt`)
  - Acceptance 2: `grep -c 2MB dev-up.log` = 0 across the whole run, including both rounds. Cached rows entry is 628795 B.
  - Acceptance 3: Supabase down, setup screen shows "Couldn't load player stats. Retry" and Tee Off is disabled at 390x844 and 1440x900 (`down-390-setup-error.png`, `down-1440-setup-error.png`).
  - Extra: with `?data=1` failed once in the browser then let through, Retry clears the note and enables Tee Off at both viewports (9.2s at 390, 5.6s at 1440, label "Loading…" meanwhile). (`retry-390-after.png`, `retry-1440-after.png`)
  - Acceptance 4: full 3-hole solo round on Augusta at 390x844 (12 strokes, -1) and 1440x900 (11 strokes, -2), both reached the end screen. Every on-category pick moved the ball by its stat, e.g. 390 hole 1: 455 → 155 → 15 → holed; 1440 hole 1 Gerrard+Kuyt+Clough 300 yds. Shots that scored 0 were the bot picking for the previous question (off-category), which is correct. (`v018-augusta-390-*.png`, `v018-augusta-1440-*.png`, logs)
  - Hole box: diff touches only the two API routes and `components/FootballGolf.tsx` setup screen; CourseView and `protected.md` symbols untouched.
  - Not part of 018, pre-existing on main too: `?seasons=1` reads `player_seasons` once without paging, so it returns only 5 seasons (1992-93, 1993-94, 2017-18 to 2019-20). Not raised (verify-only run).
  - Evidence: `agents/ux-tester/log/evidence/2026-12-02-2122/`. Scripts: `agents/builder/log/scripts/golf-data-cache.mjs` (down), `agents/ux-tester/log/scripts/verify-018-solo.mjs`, `verify-018-retry.mjs`.
  - Ready for Ben to merge. After merging, delete the old 134-byte `.next/dev/cache/fetch-cache/a87f1d1a...` file on :3000 (the new code uses a new cache key, so it is ignored anyway).
- 2026-12-03: merged into main (3eba9b2) and pushed to production by the setup session at Ben's request.
