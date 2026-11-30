# Task 002: golf gameplay UI outside the hole area

**Goal:** bring the golf play screens up to `design-system.md` without touching the hole box.
**Time cap:** 60 minutes. **Proposal cap:** 10.

1. Start-of-run steps. Verify any of your proposals marked `built` first.
2. Screenshot at 390x844 and 1440x900, writes blocked: solo play (HUD, mini scorecard, pick rows, autocomplete open / empty / no match, shot result, hole result, round done), first-time rules screen, Pin Hunt and 3-Hole Round setup screens, solo setup and vs-friend setup. Do not submit a daily.
3. Read the UX Tester's approved H2H proposals (`agents/ux-tester/proposals/001-009`) and align: they will add turn and standings UI; your spec must fit theirs.
4. Write proposals for the HUD + scorecard, pick rows + autocomplete, shot/hole result, setup screens (segmented controls, contrast). Every proposal states that `CourseView` and its container keep their size and position (`agents/protected.md`) and that the calibration check must pass.
5. Audit modals, toasts and result/share cards seen in golf and firm up those sections of `design-system.md`.
6. Re-score golf pages; add the trend to the run report.
