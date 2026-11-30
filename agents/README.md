# The TopBins agent team

Six Claude Code agents that test, review, design and build TopBins. They run locally on this Mac, inside Claude Code. Ben approves everything. Only the Builder changes code, only on local branches, and nothing reaches `main` unless Ben merges it.

| Agent | What it does | First task |
|---|---|---|
| [UX Tester](ux-tester/agent.md) | Plays the games like a real user, files findings with repro, screenshot, P0-P3 and a fix | [Golf H2H end to end](ux-tester/tasks/001-golf-h2h-end-to-end.md) |
| [UI Reviewer](ui-reviewer/agent.md) | Keeps the UI consistent and modern, measured against the landing page and golf lobby | [Design system, then audit](ui-reviewer/tasks/001-design-system-and-audit.md) |
| [Game Designer](game-designer/agent.md) | Pitches original games, 70% football and geography | [Review and pitch 3-5](game-designer/tasks/001-review-and-pitch.md) |
| [Builder](builder/agent.md) | Builds approved proposals, one local branch each | [First approved build](builder/tasks/001-first-approved-build.md) |
| [Product Manager](pm/agent.md) | Dedupes and orders the queue, writes Ben's updates | [First queue review](pm/tasks/001-first-queue-review.md) |
| [Social Video](social-video/agent.md) | 30s golf hole video for Reels and TikTok, for approval | [First video](social-video/tasks/001-first-video.md) |

Shared rules: [`shared/rules.md`](shared/rules.md). Protected areas: [`protected.md`](protected.md). Limits: [`config.json`](config.json).

## Each agent's folder
```
agents/<agent>/
  agent.md        definition: role, rules, what it can and can't do
  tasks.md        ongoing tasks, and which one runs next
  tasks/NNN-*.md  each task written out, ready to run
  proposals/      suggested changes waiting on Ben (the approval queue)
  status.json     live status the hub shows (not committed)
  log/
    feed.jsonl    activity feed and Ben's notes (not committed)
    notes.md      what the agent carries between runs
    runs/         one report per run
    evidence/     screenshots and videos (not committed)
```

## Running an agent
- **Agent Hub:** press **Run now** on the agent's card. It asks Claude in the current session to run that agent's next task.
- **Or ask Claude Code:** "Run the UX Tester agent."

Suggested first order: UX Tester, UI Reviewer and Game Designer (any order), then PM, then approve Builder 001 and run the Builder.

## Approving
Every proposal with `status: proposed` shows on its agent's card in the hub with **Approve** and **Reject**. Those buttons rewrite the file's `status:` line. You can also edit the line by hand. To give a reason for a reject, add it under `## Updates` in the file.

## Merging the Builder's work
The Builder sets a proposal to `built` and writes the branch name under `## Updates`. Each branch has its own worktree in `../top-bins-worktrees/`. Look at it, then:
```bash
git merge --no-ff agent/<agent>-NNN-slug
git worktree remove ../top-bins-worktrees/agent/<agent>-NNN-slug
```

## Notes to an agent
Type in the box on the agent's page in the hub. It goes into `log/feed.jsonl`, and the agent reads it at the start of its next run.

## The hub
`hub-mod/` is the Agent Hub mod (a fork of the agent-deck demo with the same cards and approvals). It reads the files above every 15 seconds. To load it in every Claude Code session:
1. In `~/.claude/settings.json`, add `"env": { "CLAUDE_CODE_PLUGIN_DIRS": "/Users/benlaws/Documents/top-bins/agents/hub-mod" }`.
2. In the same file, set `"agent-deck@claude-mods": false` under `enabledPlugins` (the demo version).
3. Restart Claude Code. `/agent-deck` opens it. Run starts the agent as a separate background session (`claude --bg`), so nothing shows in your chat; `claude agents` lists runs, `claude attach <id>` opens one. The hub notifies you only when an agent leaves proposals or is blocked.

## Adding an agent
1. Copy an agent folder, rewrite `agent.md`, `tasks.md` and `tasks/001-*.md`, empty `proposals/` and `log/`.
2. Add it to `config.json` with name, role and limits.
3. The hub picks it up on its next refresh.
