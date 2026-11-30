# 002: Rank the Builder's backlog

Ben asked for this on 2026-11-30. The Builder has 30+ approved proposals and builds them by severity only.

1. Use the `prioritize-features` skill (`.claude/skills/prioritize-features/SKILL.md`). Objective: TopBins players keep playing and come back daily. Score each `status: approved` proposal across `agents/*/proposals/` on impact, effort, risk and strategic fit.
2. Hard rules on top of the scores:
   - P0 stays at the top.
   - Dependencies come first (for example, the design system before the screens that use it).
   - Proposals that touch the same screen go next to each other.
3. Write the full ranked list to `agents/builder/queue.md`. Use one table row per proposal: `| rank | path | severity | why (one line) |`. Put the date at the top.
4. In your update for Ben, put the top 5 with a short reason for each, plus anything you moved well above or below its severity.
5. Don't change any proposal's status or severity.
