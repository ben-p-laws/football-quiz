# pm: notes between runs

- Last run 2026-11-29 (standing work). Update: `log/updates/2026-11-29.md`. First weekly report due 2026-12-05.
- Reviewed up to: ux-tester 014, ui-reviewer 011, game-designer 008, builder 002. Next run, start from anything newer.
- Answered 18:55: primary = lime, brand red = #E3232C (Ben delegated). ui-reviewer agent.md still says #E2222F; flagged to Ben. Heartbeat rows and 29px banner taken as yes from his 'all approved' (18:38), unless he corrects it. OpenFreeMap answered.
- 2026-11-29 18:42: no-op run, nothing new since 18:41. Next run should wait for Builder 1835, UI Reviewer 1840, Game Designer 1841 to finish.
- 2026-11-29 18:41: all ui-reviewer 004/007-011 approved. Builder on 012 (run 1835); check its branch and whether 014 follows. UI Reviewer task 003 running; review its new proposals next run.
- Branches: 001 (calibration passed) and 002 merge clean; 003 conflicts with 001, needs a rebase after 001/002 merge.
- Suggested Builder do P0s ux-tester 012 + 014 next; check whether it did.
- Watch: UX Tester hasn't verified 001-003 yet. Dev overlay "1 Issue" on /grid, /countdown, /bingo, /geo/challenge still unowned.
- Social Video has no next task file. Game Designer needs build briefs for Route Map and Halfway.
- 2026-11-29 18:55: queue empty. Next run: check Builder 012 branch, UX Tester verify of 001-003, UI Reviewer task 003 proposals, Social Video video 2. Game Designer 006 Scout's Map, 007 First Light need build briefs.
- 2026-11-30 00:03: task 002 done. `builder/queue.md` is the build order (ranks 0-30). Re-rank it whenever new proposals are approved. Open for Ben: ux-tester 016 option 2 and production row cleanup. Builder agent.md:21 already reads queue.md.
- 2026-11-30 21:30: task 003 done. Queue re-ranked for more players (26 rows). All approved/built/verified proposals now have change: lines. Open question for Ben: protected-file vs protected-symbol for auto-merge of golf UI. Videos 001/002 are Ben's to post, kept out of the queue. Next run: check ux 006 verify/merge, ux 009 build, weekly report due 2026-12-05.
- 2026-12-01 21:13: standing run. Queue top: ux 017, ui 016, ui 017, Halfway, First Light. 6 golf branches wait on Ben (protected file). Open for Ben: social-video 004 script+voice, golf auto-merge question. Weekly report due 2026-12-05. Next run: check merges, ux 007 verify, ux 012/015/016 verify on main.
- 2026-12-01 21:32: Ben merged ui 012 + lobby chain (ux 011/008/010/007). Only open branch is ux 009, now conflicting with main; queue #0 tells the Builder to rebase it, then build 017 on top. Social video 004 approved, building. Open for Ben: golf auto-merge question. Weekly report due 2026-12-05. Next run: check the 009 rebase, the 017 build, and Daily Hole #4.
- 2026-12-02 06:40: Builder built ranks 0-10 overnight. 7 merge tips wait on Ben (order in queue.md, all clean). Route Map back to approved (2 data bugs), queue #0. New for Ben: ui 019 (P1), 020, 018, social-video 005, 006. Reviewed up to ui-reviewer 020, social-video 006, ux-tester 017. Weekly report due 2026-12-05. Next run: check merges, Route Map fix, UX Tester's Finish Hole double-shot lead, H2H harness picker.mjs broken by ui 008.
- 2026-12-02 06:58: no-op run, nothing changed since 06:40. Next run: same checks as the 06:40 note.
- 2026-12-02 07:00: no-op run, nothing changed since 06:40. Next run: same checks as the 06:40 note.
- 2026-12-02 19:13: task 004 done. Queue now Focus / P0 / Paused. Ben merged all 7 branches. Focus empty until Ben approves game-designer's 3D stack proposal (task 005) or social-video's format refresh (task 006). When the 3D build brief (game-designer task 006) lands, list each milestone as its own Focus row. Asked Ben: unpause ui 019? Route Map branch still open (paused). picker.mjs harness broken by ui 008, needs fixing before 3D playtests. Judge progress by the two focuses only. Weekly report due 2026-12-05.
