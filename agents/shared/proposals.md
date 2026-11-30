# Proposals: how findings become approved work

Every suggested change is one Markdown file: `agents/<you>/proposals/NNN-short-slug.md`, numbered from 001 within your folder. These are the approval queue. The Agent Hub lists every proposal whose status is `proposed` under the agent that wrote it, with Approve and Reject buttons.

## Format
The first lines are fixed: the hub reads them.

```markdown
# Golf H2H: no visual change between your shot and the opponent's shot
status: proposed
severity: P1
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-28-0713
change: Shots now flash your colour when it's your turn

## Problem
What's wrong, in a few sentences, from the player's point of view.

## Evidence
1. Repro steps, numbered, from a cold start
- Screenshots: `agents/ux-tester/log/evidence/2026-11-28-0713/turn-state-mobile.png`
- Viewports: mobile 390x844, desktop 1440x900

## Proposed change
What to change, where (`path:line` if known), and why it improves the experience.

## Acceptance check
How the verifier will know it's fixed.

## Updates
(new evidence, Ben's notes, Builder's branch name)
```

| Field | Values |
|---|---|
| `status` | `proposed`, `approved`, `rejected`, `in-progress`, `built`, `verified` |
| `severity` | `P0` broken, blocks play · `P1` major friction · `P2` noticeable · `P3` polish |
| `type` | `bug` `ux` `ui` `new-game` `tech` `video` |
| `change` | One plain line, max 10 words, saying what a player will notice. The Agent Hub shows it on Ready to push. The Builder fills or fixes it when it builds. |
| `area` | `golf-h2h` `golf-solo` `golf-lobby` `golf-daily` `landing` `geo` `other-games` `site` |

## Who changes `status`
- You create proposals as `proposed`.
- Ben sets `approved` or `rejected` (hub buttons or by hand). Agents never approve. When Ben rejects, he may add a reason under `## Updates`; respect it and don't raise it again without new evidence.
- Builder: `approved` to `in-progress` when it starts, to `built` when the branch is ready, adding `branch: agent/<agent>-NNN-slug` under `## Updates`.
- UX Tester (or UI Reviewer for `type: ui`): `built` to `verified` after testing the branch, or back to `approved` with notes if it failed. The Agent Hub starts them automatically when something is built, and only offers Merge once it's `verified`. `tech` and `video` need no play test.
- Builder: merges `verified` low-risk branches into `main` itself (see Auto-merge). Ben merges the rest.
- Nobody but Ben pushes.

## Auto-merge (low risk)
A `verified` proposal is low risk, and the Builder merges it into local `main` at the start of its next run, when **all** of these hold:
- severity `P2` or `P3`, type `ui`, `ux` or `bug`
- the diff touches no file listed in `agents/protected.md`, nothing under `app/api/`, `lib/supabase*`, `supabase/`, `data/`, no `package.json` or lock file, no env file
- the diff is under 200 changed lines (`git diff --stat main...<branch>`)
- the branch holds only its own commits (`git log --oneline main..<branch>` names only this proposal), so it can't drag in unverified work
- the verifier's note under `## Updates` says it passed at both viewports

Everything else (P0, P1, `new-game`, `tech`, anything touching data or saving) waits for Ben in the Agent Hub. Merged work stays on this Mac until Ben pushes.

## Evidence
Screenshots and videos go in `agents/<you>/log/evidence/<run-id>/`. That folder is git-ignored, so it stays on this Mac.
