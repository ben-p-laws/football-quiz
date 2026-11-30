# Task 001: Review the current games, pitch 3 to 5 new ones

**Goal:** know the site's current games well enough to avoid overlap, then pitch 3 to 5 original ideas.
**Time cap:** 45 minutes. **Proposal cap:** 5.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`.
2. **Review the site.** For each game in `log/ideas.md` under "Already on the site", read its page and component and play one round locally (`agents/shared/environment.md`, no score saving). Write a one-paragraph summary per game in `log/notes.md`: core loop, data it uses, what works, what's missing. Note the data the site already has (`data/`, `lib/`, `app/api/`), since ideas that reuse it are cheaper.
3. **Research.** Search the web for football, geography, trivia and puzzle games, daily-puzzle formats and social-video-friendly formats. List your sources in the run report. Use them as inspiration only.
4. **Pitch 3 to 5 ideas**, at least 2 football or geography, and at most 2 on other topics. For each give:
   - The pitch (one paragraph)
   - How a round plays, step by step
   - The data source (named), how the data gets in, and the cost to keep it fresh
   - Build effort: S, M or L
   - What inspired it, and what makes it different
   - Scores 1 to 5: originality, data availability, replayability, shareability, fit
5. Check each idea against the site and `log/ideas.md` so none overlaps an existing game.

## Output
- One proposal per idea in `agents/game-designer/proposals/` (`type: new-game`, `severity: P3`)
- Each idea added to `log/ideas.md` under Pitched
- Run report `log/runs/<run-id>.md`: the ranked shortlist with a one-line reason for each rank, and research sources
- Mark this task done in `tasks.md`
