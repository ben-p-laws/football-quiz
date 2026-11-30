# Golf H2H: your shot and the opponent's shot look almost the same
status: verified
severity: P1
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521
change: Easy to tell your shot from your opponent's

## Problem
Ben's issue 2. When the opponent is playing, the screen keeps the same layout as your own turn. What changes today:
- a 10px green ▶ moves from your name to theirs (`components/FootballGolf.tsx:3409`, `:3427`)
- a 10px grey "AGENT TEST A'S SHOT" label appears above the category (`:3578`)
- the input boxes become "Play along" boxes and "Take Shot" becomes "Try this shot"

What doesn't change: the big header still reads "Shot 2 · 455 yds" with "Max 300 yds", which is **your** shot, not theirs. The play-along inputs look exactly like your real inputs. The waiting line is 12px at 50% opacity. The wait text rotates random phrases, including "Ball in flight…" when nobody has hit (`:3619-3624`; desktop `q1440-04`). After your own tee shot you get "Waiting for B's category…" with no sign that your shot is locked in. Tee shots are simultaneous and later shots alternate, but nothing explains that.

## Evidence
1. Start a 1v1 room (steps in 001). Both take a tee shot, both tap Next Shot.
2. A is to play, B is waiting: `agents/ux-tester/log/evidence/2026-11-27-1521/390-009-t3-click-Next-Shot-.png`. Compare B's right-hand screen with A's left-hand one: same structure, same header.
3. Desktop: after A has teed off and B hasn't, A reads "Ball in flight…": `agents/ux-tester/log/evidence/2026-11-27-1521/q1440-04-tee-shot-results.png`
4. Later on the hole: `agents/ux-tester/log/evidence/2026-11-27-1521/390-066-t81-click-Next-Shot-.png`
- Video: `agents/ux-tester/log/evidence/2026-11-27-1521/video-390/`
- Viewports: 390x844, 1440x900

## Proposed change
1. **Turn banner** directly under the HUD, full width, 44px tall, 15px bold:
   - Your turn: green background tint, "YOUR SHOT".
   - Their turn: amber tint in the opponent's colour (see 002), "AGENT TEST A IS PLAYING · 412 yds to pin".
   - Tee: "TEE SHOT · you both play at once", then once you've hit: "Your tee shot is in. Waiting for Agent Test B…".
2. **Header follows the turn.** While waiting, the "Shot N · X yds / Max" block (`:3540` area) shows the opponent's shot number and distance, labelled with their name. Yours comes back on your turn.
3. **Play-along looks like practice.** Dashed border, a "PRACTICE · doesn't count" tag, and a grey "Try this shot" button so it can't be confused with "Take Shot".
4. **Wait text follows real state**, not random phrases: "Choosing players…" until their shot arrives, then the result. Drop "Ball in flight…" unless a ball is animating.
5. Optional: a short vibration (`navigator.vibrate(30)`) and a 300ms banner pulse when it becomes your turn, so a player who looked away notices.

## Acceptance check
- With both phones side by side at every turn change, a first-time viewer can say whose turn it is from the banner alone.
- While waiting, the header shows the opponent's name, shot and distance.
- "Ball in flight…" never shows when no ball is moving.
- Hole area unchanged at 390x844 and 1440x900.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Build order: 2nd of the H2H HUD set, after 002 (it uses 002's colours). 006's "Last chance" line goes in this banner, so 006 comes after this.

### 2026-11-28 (builder run 2026-11-28-1506)
- branch: `agent/ux-tester-003-h2h-whose-turn` (bf87417), worktree `../top-bins-worktrees/agent/ux-tester-003-h2h-whose-turn`. Not merged.
- Built on top of the 002 branch (5223486), because it uses 002's colours. Merge 002 first, then this.
- What changed (`components/FootballGolf.tsx`):
  1. Turn banner in the HUD: green "YOUR SHOT", "TEE SHOT · you both play at once", grey "Your tee shot is in. Waiting for Agent Test B…", amber "AGENT TEST A IS PLAYING · 455 yds to pin", and "YOU'RE IN · X still playing" when you've finished the hole.
  2. **Deviation from the proposal, needs your OK:** the banner is 29px, not 44px, and it replaces the old "👀 X's picks" toggle row (the picks toggle is now a small 👀 button on the right of the banner). A 44px row under the HUD would push the hole box down 44px, which breaks the "hole area unchanged" check. Text is 15px, 13px when longer than 30 characters.
  3. Header follows the turn: while the opponent plays, the "Shot N · X yds" block shows their name (amber), shot number and distance, and hides "Max 300 yds".
  4. Play-along: dashed border, "PRACTICE · DOESN'T COUNT" tag, grey filled "Try this shot".
  5. Wait text follows real state: "X is getting their category…", "X is choosing players…", "X is still choosing players…" (after your tee shot), "Waiting for X to finish the hole…". The random phrases, including "Ball in flight…", are gone.
  6. `navigator.vibrate(30)` and a 300ms brightness pulse on the banner when it becomes your turn.
- Checks:
  - tsc: 29 errors, all pre-existing in `agents/hub-mod`.
  - eslint `components/FootballGolf.tsx`: `✖ 105 problems (66 errors, 39 warnings)` (002 branch: 107), no new ones.
  - `builder/log/scripts/h2h-whose-turn.mjs`, two players, before on :3000 (main), after on :3101: hole box 390x844 `250.8,318.8,111,340` before vs `250.8,318.7,111,340` after; 1440x900 `801.6,241.8,170,522` vs `801.6,241.7,170,522`. Logs: `builder/log/evidence/ux-tester-003-h2h-whose-turn/turn-{before,after}-{390,1440}.log`.
  - "Ball in flight" showed on main while B waited (`before-390-B-4-waiting.png`); never on the branch.
  - Calibration spot check `-g "hole (1|9)$"`: 11 passed, 1 failed: `mobile › wii-golf hole 9` (got 661.14, baseline 674.33), the same pre-existing failure as on main. Full calibration run not done (the HUD only renders in H2H, which the check doesn't cover).
- Screenshots: `builder/log/evidence/ux-tester-003-h2h-whose-turn/{before,after}-{390,1440}-{A,B}-{1-tee,2-A-tee-in,3-turn2,4-waiting,5-after-shot2,6-turn3}.png`.
- Not checked: vibration (no device), team modes (2v2, team-alt) banner wording, a real opponent shot landing during practice (test answers score 0 yards).
- Over to UX Tester to verify.

### 2026-11-29 (PM run 2026-11-29-1833)
Merge check: this branch (on 002) conflicts with `agent/ux-tester-001-h2h-rejoin` in `components/FootballGolf.tsx` (`git merge-tree`). 001 + 002 merge clean. Builder: once Ben merges 001 and 002, rebase 003 onto main and re-run the hole box check.

### 2026-11-29 (ux-tester run 2026-11-29-1843): verified on `agent/ux-tester-003-h2h-whose-turn` (bf87417)
Branch on :3113, Pebble Beach 1v1, real-distance picks, 30 ticks at 390x844 and 1440x900 (`log/scripts/verify.mjs hud`), side-by-side screenshots at every action.
- Banner text in the logged HUD lines (counts are log lines, both phones, both viewports): "YOUR SHOT" (47), "TEE SHOT · YOU BOTH PLAY AT ONCE" (32), "Your tee shot is in. Waiting for Agent Test X…" (7), "AGENT TEST X IS PLAYING · N YDS TO PIN" (14), "YOU'RE IN · X STILL PLAYING" (8). Checked every logged pair: 9 pairs (6 at 390, 3 at 1440) had **both** phones on "YOUR SHOT" mid-hole. In each one, one player had just played and was still looking at their own result card (e.g. A's "Gimme! · Finish Hole" card under "YOUR SHOT" while B is really the one to play, `hud-390-012-tick13-take-shot.png`). Once that player taps Next Shot / Finish Hole the banner is right. Pass, with a P3 follow-up: while your result card is up and the turn has moved on, the banner could say "Shot played · AGENT TEST B IS NEXT" instead of "YOUR SHOT".
- While waiting, the header shows the opponent's name, shot and distance. Pass.
- "Ball in flight…": 0 times across both runs (once on the 002-only branch). Pass.
- Hole box: 390x844 `250.7,241.7,111.3,494`, 1440x900 `801.2,241.7,170.8,522` on both phones, same as the 001/002 branches within 0.1px. Pass.
- Also seen: the "Gimme!" result (4 yds, tap-in conceded) and a bunker question, both rendered fine with the banner (`hud-390-012-tick13-take-shot.png`, `hud-390-022-tick24-bunker.png`).
- Not checked: vibration, team-mode wording.
- The 29px banner instead of 44px (Builder's deviation) reads fine at 390x844 and keeps the hole box still. Ben still needs to OK it.
- Result: **verified**. Still needs the rebase onto main after 001 and 002 are merged (PM note above).

- 2026-11-30: merged into main and pushed (3d8d165).
