# ux-tester: notes between runs

## Coverage
| Game | Mode | Viewports | Last tested | Notes |
|---|---|---|---|---|
| Golf | H2H 1v1, Augusta | 390x844 (deep), 1440x900 (key moments) | 2026-11-27 | Hole 1 in full, hole 2 tee |
| Golf | H2H 1v1, Pebble Beach | 390x844, 1440x900 | 2026-11-29 (branch verify 001-003) | Match Result, Sudden Death (crash), Play Again (desync), tab close |
| Golf | H2H Team Scramble, Augusta | 390x844 | 2026-11-28 | lobby + first tee only |
| Golf | lobby (home, solo setup, vs Friend setup) | 390x844, 1440x900 | 2026-11-28 | |
| Golf | solo, Augusta + Wii (3 holes) | 390x844 (both), 1440x900 (Augusta) | 2026-11-29 | end screen + share link; not Random holes / start hole / Pebble |
| Golf | daily Pin Hunt, 3-Hole Round | 390x844 | 2026-11-29 | up to Finish Challenge; 3-Hole Round auto-POSTs at the end (blocked) |
| Golf | tournament | none | never | code read only (016) |
| Landing | | none | never | |

## Setup that works
- A `next dev` for this repo often already runs on :3000. Next won't start a second one in the same folder, so run scripts with `BASE=http://localhost:3000`.
- Scripts: `log/scripts/common.mjs` (makePlayer with BLOCK routes and device ids), `h2h.mjs` (full auto-play, side-by-side pair screenshots), `h2h-quick.mjs` (key moments plus refresh/rejoin).
- innerText returns CSS-uppercased labels ("PICK UP TO 3 PLAYERS"), so always match with `/i`.
- Picking a player: type into `input[placeholder^="Player 1"]`, wait 400-600ms, then `dispatchEvent('mousedown')` on `div[style*="position: absolute"] > div` under the input's grandparent.
- Room code: regex `Room code:\s*([A-Z0-9]{6})` on the host's body text.
- Tee shots are simultaneous. After that, whoever is furthest from the pin plays (ties go to the host). The waiting player gets "Play along".

## Scripts (2026-11-28)
- `picker.mjs`: category-aware picks from `/api/football-golf?data=1`. Close, not exact: some stats (since/before seasons, play-along) come out shorter in game. Good enough to finish rounds.
- `h2h.mjs` env: `BASE`, `COURSE`, `MODE` (under = exact, both players halve every hole -> Sudden Death), `SKIPREFRESH=1`, `PREFER=play`, `MAXT`. A 3-hole round takes about 10 min on the dev server.
- `tabclose.mjs <out> A|B`: closes one tab mid-hole and watches the other for 2 min.
- Two h2h.mjs runs in parallel with the same test device ids worked fine (different rooms).

## Flaky / open
- Refreshing mid-match ends the match (proposal 001). Don't refresh before the end-of-round checks.
- 001-003 verified 2026-11-29; 004-011, 013, 014 approved; 012 in progress; 015, 016 proposed.
- Shot outcomes still unconfirmed: water, gimme, past the pin, putter. Log the result headline in h2h.mjs next time.
- Sudden Death crashes (012), so don't use MODE=under expecting a playable SD until 012 is built.

## 2026-11-29 (run 2026-11-29-1843)
- `node` is at /usr/local/bin (not on PATH in background shells): `export PATH=/usr/local/bin:$PATH`.
- Verify a Builder branch: `cd ../top-bins-worktrees/agent/<branch> && npx next dev -p 311N` (each worktree has node_modules and .env.local). :3101 is the Builder's own server; don't reuse or kill it. Kill yours at the end.
- `verify.mjs` (rejoin|hud), `solo.mjs`, `daily.mjs` are new. `act()` must not wait for Take Shot to be enabled: it's disabled until a player is picked.
- Running 4 browsers against 3-4 dev servers makes polls slow enough to trigger 015. Run at most 2 scripts at once unless testing slow-network behaviour.
- 001-003 verified. 003 must be rebased after 001/002 merge: re-check the hole box once that branch is rebuilt.
- The 3-Hole Round POSTs the score as soon as hole 3 ends. Keep the BLOCK route on.
- 3-hole leaderboard top rows (59-67 strokes) are tournament rounds; see 016.
