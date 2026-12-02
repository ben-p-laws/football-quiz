# Task 005: HUD spec for 3D golf

**Time cap:** 60 minutes. **Proposal cap:** 2.

Run once the Game Designer's 3D golf proposals exist (`agents/game-designer/proposals/*3d*`). If they don't yet, verify any `built` work and stop.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`. Read the Game Designer's research (`agents/game-designer/log/3d-golf-research.md`) and the M2 HUD proposal.
2. Spec the overlay that floats on the full-screen 3D hole: scorecard, 2D map view of the generated hole, question and answer panel with the 3 pick slots and autocomplete, shot result, hole result. Every state, at 390x844 (keyboard open and closed) and 1440x900. Glass or solid panels that stay readable over a bright sky and green grass. Reuse `design-system.md` tokens and the golf components the Builder already restyled (ui 007-011) where they fit.
3. Write it as a `type: ui` proposal referencing the Game Designer's M2 proposal, with a static HTML mock or annotated screenshot in `log/evidence/`.
4. Once 3D milestones are `built`, verify them against the spec (standing work 1).
