# Task 006: write up the golf seasons list bug

**Time cap:** 30 minutes. **Proposal cap:** 1.

Ben, 2026-12-03: "write it up". Found while verifying 018: `/api/football-golf?seasons=1` reads `player_seasons` once without paging, so it returns only 5 seasons (1992-93, 1993-94, 2017-18 to 2019-20), on main too.

1. Start-of-run steps in `agents/shared/rules.md`.
2. Find every place the seasons list is used (setup screens, filters, categories, daily, H2H) and what a player sees because of it, at 390x844 then 1440x900. Screenshot it.
3. Check `?season=` and any other single-read query in `app/api/football-golf/route.ts` for the same paging problem.
4. File one proposal with repro, severity based on what players actually see, and the fix (page through like `fetchAllPlayerSeasons`, or a distinct-seasons query). Then stop.
