# Public leaderboards show hate and profanity names ("Hitler Junior" tops Roulette); add a name filter
status: approved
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
