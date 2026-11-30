# Builder queue

Re-ranked 2026-11-30 21:30 by the PM (task 003, `prioritize-features` skill) for Ben's goal: **more players** (arrive, share, return). Build top down. Skip anything that isn't `status: approved` when you reach it.

Rules applied: P0 first (none open), work already in hand next, then what gets new players in through a shared link (H2H invites, share buttons, guest screens), then new daily games that bring players back, then friction in golf (the flagship), then polish. Dependencies and same-screen proposals stay next to each other. Ben's own moves keep their rank.

Removed since the last ranking: everything merged into `main` (ux-tester 001-005, 012-016, ui-reviewer 003, builder 001) and the two social videos (Ben posts those by hand; no build needed).

| rank | path | severity | why (one line) |
|---|---|---|---|
| 0 | ux-tester/proposals/006-h2h-auto-concede-unexplained.md | P2 | fix: built on `agent/ux-tester-006-h2h-auto-concede`, waiting for UX Tester verify and Ben's merge. Hole lost with no reason drives H2H players off. |
| 1 | ux-tester/proposals/009-h2h-no-stroke-cap.md | P3 | fix: in progress now. 25-shot holes are where H2H players quit. |
| 2 | ui-reviewer/proposals/012-golf-round-done.md | P2 | share: puts "Challenge a friend" right under the final score on solo golf, the game the videos send people to. Tokens it uses already exist in `app/tokens.css`. |
| 3 | ux-tester/proposals/011-golf-lobby-join-hides-game-details.md | P2 | arrive: a guest from a WhatsApp link sees what they're joining. Same `SetupScreen`/join branch as 008 and 010. |
| 4 | ux-tester/proposals/008-h2h-join-dead-ends.md | P3 | arrive: a guest who hits "Room is full" gets "Start your own game" instead of a dead end. Small, same join screen as 011. |
| 5 | ux-tester/proposals/010-golf-lobby-setup-controls.md | P2 | share: the host's invite screen zooms on iPhone; every H2H invite starts here. |
| 6 | ux-tester/proposals/007-h2h-guest-never-sees-rules.md | P2 | arrive: invited guests are new players and never see the rules. Build with 011 (when vs how). |
| 7 | ui-reviewer/proposals/011-golf-rules-dialog.md | P3 | arrive: the only golf explanation for players from Instagram/TikTok. Same overlay as ux 007. Ben moved this to #7 on 2026-11-30. |
| 8 | game-designer/proposals/003-halfway.md | P3 | return: new daily geo game, S effort, no external service. Its city file feeds First Light. Use the build brief in Updates. |
| 9 | game-designer/proposals/007-first-light.md | P3 | return: daily puzzle whose answer changes with the seasons. S, reuses Halfway. |
| 10 | ui-reviewer/proposals/009-golf-setup-screens.md | P2 | share: Pin Hunt and 3-Hole setup restyle; same `SetupScreen` as 010, so build right after the lobby set while it is fresh. |
| 11 | ui-reviewer/proposals/007-golf-play-hud-and-scorecard.md | P2 | return: golf HUD is hard to read on phones; golf is the most-played game. Before 008 and 010 (same panel). |
| 12 | ui-reviewer/proposals/008-golf-pick-rows-and-autocomplete.md | P2 | fix: player search shows nothing on no match, so players think it is broken. Same panel as 007. |
| 13 | ui-reviewer/proposals/010-golf-shot-and-hole-results.md | P2 | return: result panels; needs 007's `--color-warning`. |
| 14 | game-designer/proposals/001-route-map.md | P3 | return: football daily, best fit for the Instagram audience, but M effort and a Wikidata scrape. |
| 15 | game-designer/proposals/006-scouts-map.md | P3 | return: reuses Route Map's map and Wikidata script; its birthplace file feeds Born Here. |
| 16 | game-designer/proposals/009-born-here.md | P3 | return: new. Football daily, S once Scout's Map's birthplace file exists. |
| 17 | ui-reviewer/proposals/001-tokens-and-ui-kit.md | P2 | fix: no visible change; the kit 004, 005, 006 use. Landing must look identical. |
| 18 | ui-reviewer/proposals/004-game-shell-and-name-gate.md | P2 | arrive: one name screen across games, the first thing a new player sees. Needs 001. Large diff, touches 11 files. |
| 19 | game-designer/proposals/012-medal-map.md | P3 | return: new. Olympics, off the football core; M effort is a data join (Kaggle plus Wikipedia). |
| 20 | ui-reviewer/proposals/005-around-the-world-hub.md | P2 | return: puts today's daily first in Around the World. After 001. |
| 21 | ui-reviewer/proposals/015-geography-hub.md | P3 | return: daily first on the geo hub. After Halfway and First Light so the hub can include them; reuses 005's card. |
| 22 | ui-reviewer/proposals/013-population-guesser-play-and-result.md | P2 | polish: geo readability, needs 004's header. Next to 014. |
| 23 | ui-reviewer/proposals/014-population-challenge-play-and-result.md | P2 | polish: same family as 013. |
| 24 | ui-reviewer/proposals/006-casino-lobby-and-headers.md | P2 | polish: casino is off the football audience. After 001 and 004. |
| 25 | ui-reviewer/proposals/002-population-circle-maplibre.md | P1 | polish: the current map works; new tile host and a new package. PM rated it P2 on 2026-11-28. |
