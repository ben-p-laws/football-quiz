# Public leaderboards show hate and profanity names ("Hitler Junior" tops Roulette); add a name filter
status: verified
severity: P1
type: bug
area: site
source: ui-reviewer · run 2026-12-02-0400
change: Offensive names are blocked and hidden on every leaderboard

## Problem
Every leaderboard POST stores whatever name a player types. Today the Roulette top 10, shown on every finished game, has "Hitler Junior" at #1, "Hitler Jr." at #2 and "Hitler Juniorek" at #6. The UX Tester found the golf 18-hole top 10 shows "Fuckin Gout man", "Fuckin ell Jev" and "Harry Bare-ass" (`agents/ux-tester/proposals/016-golf-tournament-round-saved-as-3-holes.md:67`, flagged in the feed, no proposal yet). Players arriving from Instagram and TikTok see this on the screen where we ask them to share. It is a brand and platform risk, and it puts off the new players the month's goal is about. This proposal covers it for all boards so it isn't raised twice.

## Evidence
1. Open `/blackjack/roulette`, play 10 rounds, Finish Game (do not save).
- Screenshot: `agents/ui-reviewer/log/evidence/2026-12-02-0400/roulette-gameover-full-mobile.png`
- Code: no check on the name in `app/api/roulette-leaderboard/route.ts:22-30`, `app/api/golf-leaderboard/route.ts:42-52`, `app/api/bingo-leaderboard/route.ts:45-48`, `app/api/golf-handicap/route.ts:58-65`, `app/api/golf-daily/route.ts:115-117`, `app/api/golf-club/route.ts:131-133` (club name and username).

## Proposed change
Free, no dependency, no data deletion.

1. New `lib/name-filter.ts` exporting `isNameAllowed(name: string): boolean`:
   - Normalise: lower-case, NFKD and strip accents, map `0→o 1→i 3→e 4→a 5→s 7→t @→a $→s`, then remove everything that isn't a-z.
   - Return false if the normalised string contains any entry of a `BLOCKED` array in the same file. Seed it with: common English profanity (fuck, shit, cunt, twat, wank, bollock, dick, cock, pussy, bastard, bitch, whore, slag, prick), sexual terms (porn, cum, anal, rape, nonce, paedo, pedo), hate figures and terms (hitler, nazi, heil, kkk, isis), and the standard English racial, homophobic and disability slurs (the Builder writes these out in full). Skip short ambiguous stems that break real footballer names (no "ass" alone, so "Harry Amass" and "Cassano" pass; use "arse", "bareass" instead).
   - Export `BLOCKED` and a small test list of allowed real names (Harry Amass, Dick Advocaat is a real manager: allow by an `ALLOW` exact-match list checked first, plus Cassano, Scunthorpe, Hitzlsperger, Shittu).
2. Every POST above: if any stored name field fails `isNameAllowed`, return `400 { error: 'name' }` and write nothing.
3. Every GET that returns names (`roulette-leaderboard`, `golf-leaderboard`, `bingo-leaderboard`, `golf-handicap`, `golf-daily`, `golf-club`): filter out rows whose name fails before slicing to the top N (fetch N + 20 so the board stays full). Existing rows stay in the database for Ben to clean up.
4. Client: where a save gets `error: 'name'`, show under the name input, 12px `--color-error`: "Pick a different name". Callers: `grep -rn "roulette-leaderboard\|golf-leaderboard\|bingo-leaderboard\|golf-handicap\|golf-club" components app --include=*.tsx`.

## Acceptance check
- A unit check (node script or test) shows: "Hitler Junior", "H1tler", "Fuckin ell Jev", "f.u.c.k" blocked; "Harry Amass", "Dick Advocaat", "Cassano", "Hitzlsperger", "Shittu", "Ben" allowed.
- On the branch, GET `/api/roulette-leaderboard` and the golf 18-hole board return no row containing "hitler" or "fuck".
- A POST with a blocked name returns 400 against a local route mock only; do not write to production to test it (route-level check by calling the handler or reading the code is enough).
- Saving a normal name still works (Ben checks once, since it writes to production).

## Updates
- 2026-12-02 (PM): Not a duplicate. Covers the UX Tester's golf 18-hole profanity flag (ux 016 Updates), which had no proposal. Severity P1 agreed: the names show on the share screens. Suggested queue rank 1 once approved. Touches app/api, so Ben merges. If 004 (name gate) is built later, it keeps this error message.
- 2026-12-03: Ben unpaused it in chat: build it alongside the 3D work.
- 2026-12-03 (Builder): built. Hand to UI Reviewer to verify.
  - branch: `agent/ui-reviewer-019-leaderboard-name-filter` (off main d2785c9), commit dad02fc. Worktree: `/Users/benlaws/Documents/top-bins-worktrees/agent/ui-reviewer-019-leaderboard-name-filter`.
  - `lib/name-filter.ts`: `isNameAllowed`, `normaliseName`, `BLOCKED` (substring on the normalised name), `BLOCKED_WORDS` (whole word only), `ALLOW` (exact, checked first), `allowedRows`. Short stems are whole-word only because as substrings they hit real names: arse (Arsenal), dick (Dickson, Dickov), cock (Peacock), cum (Cummings), anal (Canales), nazi (Nazim), pedo (Torpedo), fag (Fagan), spic (Spicer), paki (Pakistan). Not listed: niger (Niger, Nigeria), adolf (Adolfo).
  - POST 400 `{error:'name'}` before any database call in roulette-leaderboard, golf-leaderboard, bingo-leaderboard, golf-handicap, golf-daily, golf-club (create: club name + username; join: username).
  - GETs filter before slicing: roulette fetches 30 for a top 10, golf-handicap fetches limit+20, golf-leaderboard filters its 500 before dedupe. golf-club filters rankings (club name) and member lists. Own-entry reads (`golf-handicap?deviceId`, `golf-club?deviceId`) are not filtered.
  - Client, 12px `--color-error` "Pick a different name" (testid `name-error`): Roulette save box (from the 400), golf round-done save (from the 400), Pin Hunt and 3-Hole daily gate (`DailyGateScreen`, checked before play so no round is wasted), Bingo name screen (checked before saving the name). Golf clubs show it in the existing message line. No protected symbols touched; the hole area isn't on any changed screen.
  - Unit check `agents/builder/log/scripts/name-filter-check.ts`: 13 blocked (Hitler Junior, H1tler, Fuckin ell Jev, f.u.c.k, Harry Bare-ass, ...) and 19 allowed (Harry Amass, Dick Advocaat, Cassano, Hitzlsperger, Shittu, Ben, Arsenal fan, Jason Cummings, Sergio Canales, Joe Fagan, Nazim, Niger, ...): `all passed`.
  - GET main (:3000) vs branch: removed only `Hitler Jr.`, `Hitler Junior`, `Hitler Juniorek` (roulette) and `Fuckin Gout man`, `Fuckin ell Jev`, `Harry Bare-ass` (golf 18). Roulette still 10 rows, golf 18 still 20. 9-hole, bingo, handicap, daily, club rankings unchanged.
  - POST check on a branch server with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9` (no production write possible): all 7 blocked cases `{"error":"name"} [400]`; Dick Advocaat / Harry Amass pass the check and reach the (dead) database: 500 fetch failed.
  - `npx tsc --noEmit`: 0 errors. `npm run lint` on the 10 files: 114 problems (72 errors, 42 warnings), identical to main; `lib/name-filter.ts` clean.
  - Evidence `agents/builder/log/evidence/ui-reviewer-019/`: roulette-board, roulette-save, golf-daily-gate, each before/after x mobile/desktop; `demo.png`, `demo.webm` (19.1s, 390x844: 10 Roulette rounds fast-forwarded, clean board, "Hitler Junior" refused). Script `agents/builder/log/scripts/name-filter-demo.mjs` (all POSTs fulfilled locally).
  - Not tested: a real save with a normal name (writes to production; Ben checks once, per the acceptance check). Existing offensive rows stay in the database for Ben to clean up.
  - Touches app/api, so Ben merges.
- 2026-12-03 (UX Tester, run 2026-12-03-1130): verified on the branch worktree, :3102, 390x844 then 1440x900.
  - Unit: the Builder's `name-filter-check.ts` all passed (13 blocked, 19 allowed).
  - GETs main vs branch: roulette drops only the 3 Hitler rows (10 still shown), golf 18 drops only the 3 profane rows (20 still shown); 9-hole, 3-hole, bingo, handicap, daily, club unchanged. No "hitler"/"fuck" on any branch board.
  - POSTs with blocked names sent to the branch server for real (the check sits before any database call in every handler, read in the code): roulette, golf-leaderboard, bingo, golf-handicap, golf-daily, golf-club create (club name and username) and join, all `{"error":"name"} [400]`. No allowed-name POST reached the server.
  - UI, both viewports (`agents/ux-tester/log/scripts/verify-019-name-filter.mjs`, 22/22): Roulette game-over board clean; saving "Hitler Junior" shows "Pick a different name" (12px, error red, inside the card), clears on typing, an allowed name saves with no error. Pin Hunt gate refuses "Fuckin ell Jev" before play with no POST and stays on setup. Bingo name screen refuses "H1tler". Screenshots `agents/ux-tester/log/evidence/2026-12-03-1130/` (roulette-board, roulette-blocked, golf-gate-blocked, bingo-blocked x mobile/desktop).
  - Not tested: a real save with a normal name (production write; Ben checks once). Golf round-done save and golf clubs message line were checked in code only.
  - Small leftovers, not blocking (P3, for a later pass): whole-word "kike" blocks the real nickname Kike (Kike Garcia, Kike Sola); substring "shit" blocks Yoshito Okubo; "dyke" blocks Greg Dyke; ALLOW is exact so "Scunthorpe fan" and "Danny Shittu fan" are blocked. Evasions like "fvck" and "phuck" pass. Script `agents/ux-tester/log/scripts/verify-019-names.ts`.
  - Ready for Ben to merge `agent/ui-reviewer-019-leaderboard-name-filter` (touches app/api).
- 2026-12-03 (UX Tester, run 2026-12-03-1055): **verified.** Worktree `agent/ui-reviewer-019-leaderboard-name-filter` at dad02fc, branch site on :3102, main on :3000.
  - Unit check: Builder's `name-filter-check.ts` all passed. Extra 35 cases (`agents/ux-tester/log/scripts/name-filter-extra-019.ts`): 34 pass. Blocked as expected: HITLER, Hìtlér, h i t l e r, Fück, Kim Jong Hitler, motherfucker, Shitty Arsenal. Allowed as expected: De Bruyne, Đorđe Petrović, Scott Dickinson, Hancock, Cockerill, Mascherano, Passarella, Assane Diao, Arsène Wenger, Torpedo Moscow. One miss: "Sh!t" passes (`!` isn't in the leet map). P3, outside the spec; add `'!': 'i'` to `LEET` in `lib/name-filter.ts:4` in a later pass if wanted.
  - GETs, main vs branch: roulette 10 -> 10 rows, removed only Hitler Junior / Hitler Jr. / Hitler Juniorek; golf 18 20 -> 20, removed only Fuckin Gout man / Fuckin ell Jev / Harry Bare-ass. Bingo, handicap, daily, 9-hole identical. No name on any branch board fails `isNameAllowed`.
  - POST: every name check sits after the existing field checks and before the first database call (read in all 6 routes). Live on :3102 with blocked names only (no write possible): roulette, golf-leaderboard, bingo, golf-handicap, golf-daily, golf-club create and join all `{"error":"name"} [400]`.
  - UI at 390x844 then 1440x900 (`agents/ux-tester/log/scripts/verify-019-name-filter.mjs`, blocked POSTs reach the branch server, allowed ones fulfilled locally): Roulette game over board clean; "H1tler" save shows "Pick a different name" (12px, `--color-error`), clears on edit, "Agent Test A" then saves (mocked). Golf Pin Hunt gate: "Fuckin ell Jev" shows the error and stays on the gate, clears on edit. Bingo name screen: "Harry Bare-ass" shows the error, "Harry Amass" continues. Same at both viewports.
  - Not tested: golf round-done save and golf club message line in the browser (read the code: `components/FootballGolf.tsx:6701,6814`, `:5841,5853`); a real save with a normal name (production write, Ben checks once). Bingo shows a Next dev "1 Issue" badge on main too, so not from this branch.
  - Evidence: `agents/ux-tester/log/evidence/2026-12-03-1055/` (roulette-board, roulette-save-blocked, roulette-save-allowed, golf-gate-blocked, bingo-name-blocked, each mobile + desktop). Builder `demo.png` present.
