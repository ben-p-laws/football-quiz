# 3D Football Golf: research notes

Started 2026-12-02 (task 005). Keep current; the Builder reads this alongside `proposals/013-3d-golf-stack.md`.

## What the 3D mode must share with the 2D game
All of it lives inside `components/FootballGolf.tsx` today, mostly not exported. Only `lib/golf-logic.ts` (types, `CLUB_THRESHOLD`, `cacheKeyFor`) is already shared.

| Logic | Where | Protected? |
|---|---|---|
| Question pool: `pickCategory`, `typeProbs`, `sampleFilterKind`, labels, stat keys | `components/FootballGolf.tsx:40-310` | No |
| Player data + top-3 cache fetch | `/api/football-golf` (+ `/euro`), loaded at `components/FootballGolf.tsx:1200-1220` | No |
| Stat total per pick (goals, assists, apps, since/before years, club, comp) | inside the shot handler, `components/FootballGolf.tsx:~2030-2090` | No |
| Club by distance: `getClub` (driver >260, iron >70, wedge >20, putter), `CLUB_RANGES` (driver max 300) | `components/FootballGolf.tsx:938-946` | No |
| Shot result: club max OOB, water drop, >50 past pin OOB, holed exact, gimme within 5, bunker on landing | `components/FootballGolf.tsx:2091-2152` | No |
| Ball state after a shot: `calcNewBallState` | `components/FootballGolf.tsx:1019` | No |
| Random hole: `generateHoles`, `generateBunkers` (par 3/4/5, distance, one hazard yard range, one bunker 20 yds, island par 3s) | `components/FootballGolf.tsx:582, 737` | No |
| Bunker questions, bad-lie season categories | `components/FootballGolf.tsx:308-420` | No |
| `CourseView`, `yardToSVG`, `holeXY`, path helpers, all course data | | **Yes**, do not touch or import-and-change |

**How to reuse without touching protected code:** M1 copies the unprotected pieces into new files under `lib/golf/` (`questions.ts`, `shot.ts`, `holes.ts`) as pure functions with the same behaviour, and leaves `FootballGolf.tsx` unchanged. The shot handler mixes evaluation with animation refs (`oobDir`, `oobTargetArcOffset`), so the copy must return a plain `ShotResult` plus a `lateralDir` for the 3D side to animate. Switching the 2D game to import from `lib/golf/` is a later, separate proposal, so no 2D behaviour changes now. Risk: two copies drift. Mitigate with a small unit test on `lib/golf/shot.ts` that replays fixed inputs.

The 3D hole only needs the 2D `Hole` shape (`distance`, `par`, `hazards[]`, `bunkers[]`, `isIsland`, `dropZoneYards`). The 3D generator turns that into terrain; scoring never reads 3D geometry. **The quiz decides yards; 3D only shows them.**

## Rendering stack compared

| | three.js + R3F + drei | plain three.js | Babylon.js | PlayCanvas |
|---|---|---|---|---|
| Fit with Next 16 / React 19 | Native React; `@react-three/fiber@9.8.2` peers `react >=19 <19.4` (site: 19.2.4). Client component loaded with `dynamic(..., { ssr: false })` from a client component (Next 16 docs `01-app/02-guides/lazy-loading.md`: `ssr:false` is not allowed in Server Components) | Works, but we hand-write the React bridge, resize, disposal | Works imperatively; React wrapper (react-babylonjs) is small community | Engine-first, editor-centric; React use is awkward |
| Bundle (min+gz) | ~170 kB three + ~45 kB fiber + only the drei parts imported | ~170 kB | ~1.4 MB full, tree-shakable to a few hundred kB with effort | ~400 kB+ |
| Mobile GPU | Same as three.js; perf is in our hands (instancing, DPR cap) | Same | Good, slower first frame reported on mobile | Strong mobile focus |
| Licence | MIT | MIT | Apache-2.0 | MIT |
| Docs / community | Largest web-3D community, pmndrs ecosystem, many agent skills | Largest | Good docs, smaller | Smaller, editor-led |

**Pick: three.js r187 + React Three Fiber 9 + drei 10.** Reasons: the overlay HUD, question panel and scorecard are React, and R3F lets the 3D scene read the same React state with no glue; smallest bundle; the agent skills that exist (installed gamedev marketplace `web-engines` plugin, community R3F skills) target this stack; the prototype already holds 60 fps with 6 draw calls.

Rejected: Babylon (bundle 5-8x bigger for features we won't use: physics, GUI, inspector); PlayCanvas (editor-centric workflow doesn't fit agents editing code in the repo); plain three.js (we'd rebuild what R3F gives: lifecycle, resize, disposal tied to React unmount). Physics engine (`@react-three/rapier`) rejected for M1: the ball's path is decided by the quiz, so a scripted arc is simpler and deterministic.

## The hole itself
- **Generate from the 2D `Hole`**: centreline = a smooth curve with a random lateral bend (straight, left, right, like `RANDOM_PATHS`), parameterised in yards. Every surface is a function of (yards along, metres off centre): tee box, fairway band with a wobbling width, green disc at `distance`, water band at each hazard yard range, bunker patch at each bunker yard range on its side, rough elsewhere. This keeps every 3D feature exactly where the rules put it.
- **Terrain**: one `PlaneGeometry` (~128 x 230 segments, ~70k tris), heights from 2D noise (`simplex-noise@4.0.3`, MIT, 3 kB), flattened near the centreline so the playing corridor is gentle and hills rise at the edges. Surface colour baked into vertex colours, one material. Water as one transparent plane.
- **Trees**: one `InstancedMesh` (400 trees = 1 draw call), only in rough, kept 30 m off the centreline.
- **Seed**: seeded RNG so a hole can be replayed or shared (also makes a "daily 3D hole" possible later).
- **Look: superseded 2026-12-02 (task 007).** Ben rejected the low-poly look ("looks like it was designed on microsoft paint"). The target is now photoreal; see "Photoreal pass" below.
- **CC0 assets if we want more than primitives**: Kenney Minigolf Kit and Nature Kit (kenney.nl, CC0, glTF), Quaternius Ultimate Nature pack (quaternius.com, CC0), Poly Haven HDRIs for sky lighting (polyhaven.com, CC0; use a 1k HDRI or just a gradient sky), ambientCG textures (CC0). M1 needs none: primitives + vertex colours are enough.

## Feeling inside it
- **Tee camera**: low (2.2 m) and 6 m behind the ball, looking 120 yds ahead along the centreline (or the pin when closer). Prototype note: at 6 m the ball looks huge on a phone; use 8-10 m and a 0.21 m ball (real size is 0.0427 m, scale it up 4-5x so it reads).
- **Flight-follow**: after the picks lock, the ball flies a parabola from current yards to new yards over `1.2 + yards/250` s, apex `min(35 m, yards x 0.11)`. Camera trails behind and above the ball with exponential smoothing (`1 - 0.02^dt`). Landing: hold 0.6 s on the ball, then glide to the next tee camera.
- **Results the 3D must show**: club-max OOB (ball hooks off to `lateralDir` side into trees), water (splash, then drop at the 2D drop position), bunker (lands in sand), >50 past (bounces off the back), gimme (rolls within 5 yds, tap-in), holed (drops in cup, flag shake).
- **Putts**: under 20 yds, switch to a low camera at the ball looking at the cup; roll along the ground instead of an arc.
- **Sound** (M3): club hit by club type, ball land by surface, splash, cup rattle, crowd for birdie or better. CC0 from Kenney Impact/UI audio or freesound CC0. Respect the device mute; start audio only after the first tap.
- **Game feel** (M3): small camera shake on hit, ball trail, hit-stop of ~60 ms at impact, ease-out on landing roll.

## Overlay
- Full-screen `<Canvas>` fixed behind everything (`position:fixed; inset:0; height:100dvh`).
- Top: hole / par / yards left chip and strokes chip. Top right: mini map (84 x 150 at 390 wide), a 2D canvas or SVG drawn from the same generated hole data, not a second 3D render (saves a render pass).
- Bottom: question + 3 pick slots in a panel. With the keyboard open on a phone the visible height drops to ~450 px: the panel must sit on `visualViewport` height, collapse the mini map, and the canvas keeps rendering behind (or pauses with `frameloop="demand"` while typing to save battery).
- Scorecard: a sheet the player opens from the strokes chip, not always on screen.
- The UI Reviewer writes the M2 HUD spec from the task 006 brief.

## Claude Code skills, plugins and tools
- **Install: `web-engines@awesome-gamedev-agent-skills`** (`claude plugin install web-engines@awesome-gamedev-agent-skills`). The marketplace is already added; only `disciplines` and `genres` are installed. It brings `threejs-scene-setup`, `threejs-gltf-loading`, `threejs-materials-lighting` (the one `shader-programming` refers to), all targeting r187, which matches `three@0.187.0`. It also brings Phaser and PixiJS skills we won't use (harmless). None of them cover R3F.
- **R3F skill (optional, review first)**: community skills exist, none official: `freshtechbro/claudedesignskills` react-three-fiber (MIT, `npx skills add freshtechbro/claudedesignskills --skill react-three-fiber --agent claude-code`), `enzed/r3f-skills` r3f-fundamentals, `emalorenzo/three-agent-skills` r3f-best-practices. Not checked line by line; some show R3F v8 examples. Recommend Ben reads one before installing, or skip and rely on the bundled pmndrs docs in `node_modules/@react-three/fiber` plus the three.js skills.
- **MCP**: `threejs-devtools-mcp` (npm, MIT) inspects a live three.js scene (objects, draw calls, memory). Third-party, tool counts differ across listings; not needed for M1. Playwright MCP + an in-page fps counter covers the checks we need.
- **Already installed and relevant**: `disciplines:camera-systems`, `game-feel`, `game-ui-ux`, `procedural-gen`, `performance-optimization`, `shader-programming`, `create-game-assets`, `audio-design`, `input-systems`.
- **Frame-rate checks in Playwright**: headless Chromium without a GPU falls back to SwiftShader (needs `--enable-unsafe-swiftshader`), which renders but gives meaningless fps. On this Mac, launch headed with `--use-angle=metal`: the prototype reported `ANGLE Metal Renderer: Apple M1`. Count `requestAnimationFrame` frames per second in the page (`window.__fps`) and read `renderer.info.render.calls` / `.triangles`. An M1 is far faster than a mid-range phone, so also run with Chrome DevTools CPU throttling 4x and, before linking from the lobby, on Ben's real phone.

## Prototype (2026-12-02)
`log/prototypes/3d-hole/index.html` (plain HTML, three@0.187.0 from jsDelivr), driven by `log/scripts/proto-3d-2026-12-02.mjs`. Seeded par 4, 352 yds, water 270-310, bunker 240-260 left, bend, 400 instanced trees, flight-follow camera, mini map.
- 60 fps at 390x844 (DPR 3, capped to 1.5) and 1440x900 on the M1, headed Chromium with Metal. 6 draw calls, ~70k triangles.
- Screenshots: `log/evidence/3d-golf/proto-mobile-{tee,flight,next-shot}.png`, `proto-desktop-*.png`.
- What it settled: vertex-coloured low-poly terrain + instanced trees easily fits the budget; the flight-follow camera reads well (the water and green come into view mid-flight); the HUD floats fine over the canvas.
- What it showed needs fixing: ball too big at the tee (camera too close); the fog and flat sky look plain (add a gradient sky dome); mini map at 84 px is readable but tight.
- Not tested: a real mid-range phone, CPU throttling, keyboard-open layout, putting.

## Photoreal pass, task 007 (2026-12-02)
### The bar (screenshots in `log/evidence/3d-golf/refs/`)
| Reference | What makes it look real |
|---|---|
| al-ro instanced grass (https://al-ro.github.io/projects/grass/, `refs/al-ro-grass.png`) | 100k instanced blades with wind as two sine waves around the blade base, a bright sun disc in a gradient sky. Proves dense grass at 60 fps in WebGL |
| three-landscape (https://three-landscape.vercel.app/, `refs/three-landscape.png`) | R3F terrain with splatted PBR textures, anisotropy and distance-blended detail, no visible tiling. Heightmaps made offline |
| three.js `webgl_shaders_sky` (`refs/three-sky.png`) | Physically based sky (Preetham) with sun position. We use a photographed HDRI instead: better clouds, no tuning |
| three.js `webgl_shaders_ocean` (`refs/three-ocean.png`) | The `Water` object: planar reflection plus scrolling normals. What our pond uses |
| Terra by Mike Linkovich (https://spacejack.github.io/terra/, page shows a START screen in `refs/terra.png`) | Grassy terrain with wind and water at hundreds of thousands of blades with per-device presets. The idea behind our tiers |
| Poly Haven `golf_course_sunrise` and `limpopo_golf_course` (`refs/ph-golf-hdri.png`, `refs/limpopo-golf-photo.webp`) | Real photos of courses. The bar for colour, haze and water |
| Three.js Grassworks (discourse.threejs.org/t/94175) | WebGPU grass with LOD, terrain interaction, water, trees. Paid plugin, not proposed |
| "How I get Claude to build photoreal 3D worlds in the browser" (levelup.gitconnected.com, paywalled) | Visible part: a builder and critic loop judged against real photos, one place at one time of day. We did the same: screenshot, compare to the photo, fix, repeat |
No public realistic three.js golf game turned up; the Claude-built golf examples found are low-detail or promotional (mewayz blog).

### What we picked and why
- **HDRI over a procedural sky**: real clouds and light for 1.4-5.3 MB. The sun light is placed by scanning the HDRI for its brightest pixel, then the sky is rotated so the sun side-lights the hole.
- **AgX tone mapping in `postprocessing`** plus a mild saturation/contrast grade. AgX alone looked grey and washed out; +0.32 saturation, +0.12 contrast fixed it. Renderer tone mapping off (the post chain does it).
- **One terrain material, surfaces per pixel**: the fragment shader recomputes fairway, green, tee and bunker shapes from the same functions as the JS (centreline bend, fairway width, bunker blobs), so edges are sharp at any distance and match the rules exactly. Vertex colours were too blurry at 1.5 m spacing.
- **Anti-tiling**: the turf texture sampled at two scales (1x and 0.27x, offset) and mixed, plus value noise for colour drift.
- **Grass blades on `MeshStandardMaterial` with `onBeforeCompile`** (not a raw `ShaderMaterial`) so they get lighting, shadows, fog and IBL for free; wind added in `begin_vertex`. Blades only in first cut and rough; mown areas stay texture.
- **Trees: ez-tree** (MIT). Poly Haven's scanned trees are 46 MB to 980 MB each, unusable. ez-tree gives real branching at 7-22k triangles per tree. **Gotchas found:** (1) its leaf material's custom vertex shader ignores `instanceMatrix`, so instanced canopies all land at the origin: replace it with a `MeshStandardMaterial` using the same leaf texture; (2) leaf cards need ~2.2x the preset size (3x for the lite model) to read at 100 m+; (3) presets are 65-100 units tall, scale by the branch mesh's bounding box.
- **Water**: three `Water` (planar reflection). Hide the grass and lite trees during its reflection render (wrap `onBeforeRender`), otherwise it re-renders millions of triangles.
- **Shadows**: one 4096 map following the camera, snapped to texels to stop shimmer. `PCFSoftShadowMap` is removed in r187 (falls back to `PCFShadowMap`, which supports `shadow.radius`). `THREE.Clock` is deprecated in r187: use `THREE.Timer` (call `update()` each frame).
- **n8ao** needs the import map entry `three/examples/jsm/` as well as `three/addons/`.
- `HDRLoader` replaces `RGBELoader` (deprecated since r180; in r187 it is a thin subclass that logs a warning).

### Measured (headed Chromium, Metal, Apple M1; median / min fps over 12 s incl. a shot)
| | High | Medium | Low |
|---|---|---|---|
| 390x844 | 35 / 32 | 60 / 27 | 60 / 51 |
| 1440x900 | 31 / 29 | 46 / 23 | 60 / 59 |
Triangles 9.4M / 6.0M / 3.0M, draw calls 93 / 94 / 51. Assets 12.1 / 8.0 / 8.0 MB plus ~3.5 MB of CDN libraries (ez-tree alone is ~4 MB raw because its textures are inlined, so bake trees to GLB at build time). Runs vary by ~10 fps between runs on the same machine. No real phone tested.

### Still not photo-real (next steps, in order)
1. Water reads flat grey from above: lower distortion, add a shore texture and reeds, tune `waterColor` against the reference photo.
2. Trees read as good game trees, not scans: bake to GLB, add one or two lightweight scanned hero trees near the tee.
3. Horizon: fogged tree line on far hills and aerial haze.
4. DOF on the flight camera.
5. Mowing stripes that flip light/dark with view direction.

## Sources
- three.js: https://threejs.org, npm `three` 0.187.0 (2026-10-30), MIT
- React Three Fiber: https://r3f.docs.pmnd.rs, npm `@react-three/fiber` 9.8.2 (2026-10-14); drei https://drei.docs.pmnd.rs, 10.7.9 (2026-09-25)
- Comparisons: https://blog.logrocket.com/three-js-vs-babylon-js/ , https://www.utsubo.com/blog/threejs-vs-babylonjs-vs-playcanvas-comparison , https://forum.babylonjs.com/t/babylon-bundle-size/48068
- Next 16 docs: `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`
- Skills: `~/.claude/plugins/marketplaces/awesome-gamedev-agent-skills/skills/web-engines/`, https://skills.sh/freshtechbro/claudedesignskills/react-three-fiber , https://skills.sh/emalorenzo/three-agent-skills/r3f-best-practices , https://claudeskills.info/skills/enzed/r3f-skills/r3f-fundamentals/
- MCP: https://socket.dev/npm/package/threejs-devtools-mcp
- Headless WebGL: https://chromium.googlesource.com/chromium/src/+/da170c2267b2201954efe1c8fa5d2d89ab09f7bf/docs/gpu/swiftshader.md , https://developer.chrome.com/blog/supercharge-web-ai-testing
- Assets (CC0): https://kenney.nl/assets , https://quaternius.com , https://polyhaven.com , https://ambientcg.com
- Photoreal pass (task 007): https://al-ro.github.io/projects/grass/ , https://github.com/nwpointer/three-landscape , https://threejs.org/examples/webgl_shaders_sky.html , https://threejs.org/examples/webgl_shaders_ocean.html , https://spacejack.github.io/terra/ , https://discourse.threejs.org/t/high-performance-grass-rendering-in-three-js-webgpu/94175 , https://levelup.gitconnected.com/how-i-get-claude-to-build-photoreal-3d-worlds-in-the-browser-bfcea51b7b38 , https://github.com/dgreenheck/ez-tree , https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky , https://polyhaven.com/a/aerial_sand , https://ambientcg.com/view?id=Grass004 , https://polyhaven.com/a/golf_course_sunrise , https://polyhaven.com/a/limpopo_golf_course

