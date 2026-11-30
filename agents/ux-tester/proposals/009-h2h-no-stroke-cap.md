# Golf H2H: a hole has no shot limit, so a bad hole can run for 25+ shots
status: in-progress
severity: P3
type: ux
area: golf-h2h
source: ux-tester · run 2026-11-27-1521

## Problem
Nothing caps strokes on a hole. Our test players (picking players who didn't fit the category) took 24 and 27 shots on Augusta hole 1, a par 4, about 7 minutes of play. The auto-concede (006) only starts once the opponent has holed out. If both players are struggling, or one is in a category they don't know, the hole drags on and the other player sits in "play along" the whole time. Real players will hit this less often than our bots, but a single stuck hole is enough to make someone quit a match.

## Evidence
1. Start a 1v1 room (steps in 001). Pick players who score 0 for the category, shot after shot.
2. Shot 25 on a par 4: `agents/ux-tester/log/evidence/2026-11-27-1521/390-066-t81-click-Next-Shot-.png`, `agents/ux-tester/log/evidence/2026-11-27-1521/390-104-t138-click-Next-Shot-.png`. Full log in `agents/ux-tester/log/evidence/2026-11-27-1521/h2h-390.log` (ticks 3 to 138 are all hole 1).
- Viewport: 390x844

## Proposed change
Add a pick-up rule for H2H: at triple par (12 on a par 4), the ball is picked up and that score is recorded (or the hole is conceded if the opponent is already lower). Show it in the turn banner one shot earlier: "Last shot before you pick up". Put the rule in the rules overlay. This is a game-rule change, so Ben should confirm the cap number.

## Acceptance check
- A player who reaches the cap gets a "Picked up" result, the hole resolves, and both phones move on.

## Updates
