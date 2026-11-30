# Reporting status to the Agent Hub

The Agent Hub (the Agents sidebar in Claude Code, `/agent-deck`) reads two files per agent. Keep them current. The hub refreshes every 15 seconds.

## `agents/<you>/status.json`
Replace the whole file each time you update it:

```json
{
  "status": "running",
  "task": "Golf H2H: testing turn switching on Augusta 1-3",
  "progress": 0.35,
  "updatedAt": 1795800000000,
  "runId": "2026-11-28-0713"
}
```

- `status`: one of `running`, `needs-approval`, `waiting`, `blocked`, `done`.
- `task`: one line, what you're doing right now (or the reason, when `blocked`).
- `progress`: 0 to 1. Update it at each real milestone (each phase of your plan). Don't fake smooth progress.
- `updatedAt`: milliseconds since epoch (`date +%s000`).
- `runId`: `YYYY-MM-DD-HHMM` of the run's start, matching your run report's file name.

`needs-approval` means you finished and proposals are waiting on Ben. The hub also shows that state on its own whenever one of your proposals has `status: proposed`.

## `agents/<you>/log/feed.jsonl`
Your activity feed, one JSON object per line, newest last. The hub shows the last 8.

```json
{"who":"agent","text":"Starting: 2-player H2H on Augusta, mobile first. Checking turn state, who-is-who, standings.","at":1795800000000}
```

- Append, never rewrite. (`echo '{...}' >> agents/<you>/log/feed.jsonl`)
- Post one line when the run starts (your plan), a few at milestones at most, and one summary at the end.
- Lines with `"who":"you"` are notes Ben wrote from the hub. Read them at the start of each run and act on them.
