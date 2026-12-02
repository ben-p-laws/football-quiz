# Task 004: re-rank the queue for the new focus

**Time cap:** 20 minutes.

Ben, 2026-12-02 set two focuses (see `agents/shared/rules.md`): social video that brings people to the site, and 3D immersive Football Golf.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`.
2. Rewrite `agents/builder/queue.md`: top section **Focus** with the 3D golf proposals (in milestone order) and any approved social-video or tracking work (e.g. `?ref=` links), then any P0. Move everything else to a **Paused** section with its old rank, so it can come back. Keep "Waiting for Ben's merge" as is.
3. Flag to Ben in your update anything paused you think shouldn't be (for example ui-reviewer 019, the leaderboard name filter: offensive names on shareable screens). Don't move it back yourself.
4. Overwrite `log/onepager.md` with the new focus, what's waiting on Ben, and what's next.
5. From now on, standing runs judge progress by the two focuses only.
