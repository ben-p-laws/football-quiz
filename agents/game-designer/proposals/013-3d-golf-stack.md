# Tech: 3D Football Golf stack (three.js + React Three Fiber, own route)
status: approved
severity: P1
type: tech
area: golf-solo
source: game-designer · run 2026-12-02-1910, revised run 2026-12-02-1922
change: Football Golf in full 3D, on its own page

## Problem
Ben wants a 3D immersive Football Golf: full-screen 3D hole the player feels inside, with scorecard, 2D map and the question panel floating on top, starting with a random hole. The site has no 3D stack, and the golf logic is locked inside `components/FootballGolf.tsx` next to protected calibration code.

## Evidence
- Research and sources: `agents/game-designer/log/3d-golf-research.md` (section "Photoreal pass, task 007").
- **Photoreal prototype (current):** `agents/game-designer/log/prototypes/3d-hole-real/index.html`, driven by `agents/game-designer/log/scripts/proto-real-2026-12-02.mjs`. Same generated par 4 as before, now with an HDRI sky, PBR turf with mowing stripes, instanced grass blades with wind, 280 procedural trees with real canopies and shadows, reflective water, raked-sand bunkers, a dimpled ball on a tee peg, AO and AgX tone mapping.
- Before / after / reference: `agents/game-designer/log/evidence/3d-golf/compare-desktop.png` (low-poly prototype, new tee view, new flight view, real course photo). Phone tiers side by side: `compare-mobile-tiers.png`. Raw shots: `real-{mobile,desktop}-{high,med,low}-{tee,flight,second}.png`.
- Reference scenes: `agents/game-designer/log/evidence/3d-golf/refs/` (what each does well is in the research notes).
- Old low-poly prototype kept for comparison: `log/prototypes/3d-hole/index.html`.

## Proposed change
### Look: as real as we can make it, on a phone
Target: a screenshot from the tee should read as a golf course, not a game. Performance is handled by quality tiers that drop density and effects, never by simplifying the art.

| Layer | What we use | Why it reads as real |
|---|---|---|
| Sky and light | Poly Haven HDRI (`kloofendal_48d_partly_cloudy_puresky`) as background and image-based lighting; a sun light placed where the HDRI's sun is (found by scanning the image), sky rotated so the sun side-lights the hole | Real photographed sky and matching light. The biggest single change from the prototype |
| Shadows | One directional shadow map that follows the camera (4096 / 2048 / 1024 by tier), soft PCF | Trees cast shadows on the turf, the ball sits in its own shadow |
| Tone and grade | AgX tone mapping, a light saturation/contrast grade, vignette, SMAA (`postprocessing`) | Removes the flat "plastic" look of untone-mapped three.js |
| Turf | One PBR material (ambientCG `Grass004`: colour, normal, roughness) on the terrain. Fairway, first cut, rough, green, tee and sand are worked out per pixel from the same hole maths the rules use. Two texture scales mixed plus a large colour drift, so no visible tiling | Real grass texture, crisp natural edges, nothing repeats |
| Mowing | Tee-to-green stripes on the fairway (4.5 m), diamond cut on the green, lighter roughness where it's mown | The first thing that says "golf course" |
| Grass blades | Instanced blades (8 triangles each) in the first cut and rough, wind in the vertex shader, normal lighting and fog. 320k / 130k / 45k by tier | Real depth at the edges of the fairway; moves in the wind |
| Terrain | Height from noise, a gentle corridor, hills rising outside the rough, a raised, tilted green, bunkers dug into a dish with a lip, a basin under the water | No flat planes |
| Trees | `@dgreenheck/ez-tree` procedural trees (oak, ash, aspen, pine), instanced per type, with a lighter model past 75 m from the fairway. Leaves use our own material because ez-tree's leaf shader breaks under instancing (found in the prototype) | Real branch structure and canopies, varied species and autumn colour |
| Water | three.js `Water` (planar reflection + animated normals) on a pond outline traced from the hazard shape | Reflects the sky and trees |
| Bunkers | Poly Haven `aerial_sand` (raked) | Looks raked, not flat yellow |
| Pin and ball | Waving cloth flag in the vertex shader, cup, ball with a dimple bump map and clear coat, wooden tee peg, tee markers | Small details that sell scale |

**Honest gap to a photo** (visible in `compare-desktop.png`): the prototype now reads as a modern golf video game, not yet a photograph. What's left, in the order I'd do it in M2/M3:
1. Water: calmer, clearer reflection (lower distortion, a bank/shore texture, reeds). It still looks flat grey from the flight camera.
2. Trees: bake the ez-tree models to GLB at build time and add one or two hero scanned trees near the tee (Poly Haven's are 46 MB+, too heavy; look for game-ready CC0 scans under 3 MB).
3. Distance: a fogged tree line on the far hills and aerial haze so the horizon has depth.
4. Depth of field on the flight camera only (blurs the background while the ball flies).
5. Grass colour variation by mowing direction (light and dark from the viewer's side) rather than a fixed stripe tint.

### Packages (all free)
`npm i three@0.187.0 @react-three/fiber@9.8.2 @react-three/drei@10.7.9 @react-three/postprocessing@3.2.2 postprocessing@6.39.6 n8ao@2.1.0 @dgreenheck/ez-tree@1.1.0 detect-gpu@5.0.70 simplex-noise@4.0.3 && npm i -D @types/three@0.187.0`

| Package | Version | Licence | Use |
|---|---|---|---|
| three | 0.187.0 | MIT | renderer, `HDRLoader`, `Water`, `KTX2Loader` |
| @react-three/fiber | 9.8.2 | MIT | React renderer (peers react >=19 <19.4; site is 19.2.4) |
| @react-three/drei | 10.7.9 | MIT | `Environment`, `PerformanceMonitor`, `AdaptiveDpr`, `useKTX2` (check names against the installed package) |
| @react-three/postprocessing | 3.2.2 | MIT | R3F wrapper (peers fiber >=9.7, postprocessing ^6.36) |
| postprocessing | 6.39.6 | Zlib | SMAA, bloom, AgX tone mapping, grade, vignette (peers three <0.188) |
| n8ao | 2.1.0 | ISC | screen-space ambient occlusion |
| @dgreenheck/ez-tree | 1.1.0 | MIT | procedural trees. Used at **build time** to export GLBs, not shipped (its bundle is ~4 MB because textures are inlined) |
| detect-gpu | 5.0.70 | MIT | first guess at the tier from the GPU name (last release Feb 2025; fine for a first guess, fps decides) |
| simplex-noise | 4.0.3 | MIT | terrain noise |

Build-time only (dev): `gltf-transform` CLI (`@gltf-transform/cli`, MIT) to compress tree GLBs with meshopt and textures to KTX2. Not installed yet; the Builder adds it in M1 if Ben agrees.

### Assets and licences (no cost)
| Asset | Source | Licence | Shipped size (target) |
|---|---|---|---|
| Sky HDRI `kloofendal_48d_partly_cloudy_puresky` | Poly Haven | CC0 | 1k: 1.4 MB `.hdr`; 2k: 5.3 MB. Ship as Ultra HDR JPG (three's `UltraHDRLoader`) to cut to ~0.4 / ~1 MB |
| Turf `Grass004` colour/normal/roughness | ambientCG | CC0 | 1k JPG 5 MB now; KTX2 ~1.5 MB |
| Sand `aerial_sand` colour/normal | Poly Haven | CC0 | ~1.1 MB now; KTX2 ~0.4 MB |
| Water normals | three.js examples | MIT | 0.25 MB |
| Trees (4 species x hero/lite) | generated with ez-tree, baked to GLB | MIT | ~1.5 MB total with meshopt + KTX2 |
| Ball dimples, flag | generated in code | n/a | 0 |
All recorded in `public/golf3d/LICENSES.md` (the prototype's version: `log/prototypes/3d-hole-real/assets/LICENSES.md`). Nothing here costs money. Paid options I looked at and am not proposing: Three.js Grassworks (paid grass plugin), Sketchfab paid scans.

### Quality tiers
Each tier keeps the same art (same textures, sky, trees, materials). It changes density and effects only.

| | High | Medium | Low |
|---|---|---|---|
| Who | desktop, recent iPhones (A16+), flagship Android | most phones from the last 3-4 years | older/low-end phones, or fps drop |
| Pixel ratio cap | 2 | 1.5 | 1 |
| Grass blades | 320k | 130k | 45k |
| Trees (hero within 75 m, lite beyond) | 280 | 200 | 140 |
| Terrain grid | 300 x ~570 | 0.7x | 0.5x |
| Shadow map | 4096, 90 m | 2048, 70 m | 1024, 45 m |
| AO (n8ao) | full res, 16 samples | half res, 8 | off |
| Bloom | on | on | off |
| Water | planar reflection (grass and lite trees skipped in the reflection pass) | same | env-map reflection only |
| HDRI | 2k | 1k | 1k |
| Load (prototype, uncompressed) | 12.1 MB assets + ~3.5 MB libs | 8.0 + 3.5 | 8.0 + 3.5 |
| Load target (production, KTX2 + Ultra HDR + baked trees) | ~6 MB | ~4 MB | ~3.5 MB |

**Choosing the tier:** `detect-gpu` gives the first guess (phones start no higher than Medium). Then drei `PerformanceMonitor` watches the frame rate: median under 50 fps for 3 s drops a tier (first pixel ratio, then grass, then shadows/AO); steady 60 for 10 s on Medium allows High on desktop only. The player can override in settings.

**Streaming:** the tee view renders first with the sky, terrain, turf and trees within 150 m (about 60% of the load). Far trees, the grass blades beyond 80 m and the 2k HDRI (High) stream in after the first frame. A short "walking to the tee" fade covers the first second.

### Measured frame rate (prototype)
Headed Chromium, Metal, **Apple M1** (integrated GPU), 12 s including a shot. Median / min fps:

| | High | Medium | Low |
|---|---|---|---|
| 390x844 at DPR 3 (capped by tier) | 35 / 32 | 60 / 27 | 60 / 51 |
| 1440x900 | 31 / 29 | 46 / 23 | 60 / 59 |
Draw calls 51-94; triangles 3.0M (Low) to 9.4M (High), most of it grass and trees drawn twice (main + shadow/reflection). Not tested on a real phone; an M1 is roughly a recent iPhone and well above a mid-range Android, so expect Low or Medium on most players' phones. **Ben checks on his phone before the lobby link.** The `?q=high|med|low` switch in the prototype makes that a 1-minute check.

### Where it lives (guardrail, unchanged)
- New route `app/football-golf/3d/page.tsx` (server component, metadata, `robots: noindex` until Ben links it) rendering a client wrapper that loads `components/golf3d/Golf3D.tsx` with `dynamic(() => import(...), { ssr: false })`. Per `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`, `ssr:false` must sit in a client component.
- New `lib/golf/` with copies of the unprotected logic as pure functions: `questions.ts`, `shot.ts`, `holes.ts`. `components/FootballGolf.tsx` is not edited, nothing in `agents/protected.md` is imported or changed.
- `components/golf3d/`: `Sky` (HDRI + sun), `Terrain` (+ turf shader), `Grass`, `Trees`, `Water`, `Pin`, `Ball`, `CameraRig`, `PostFX`, `QualityTier`, `MiniMap`, `QuestionPanel`, `Hud`. 3D geometry is generated from the 2D `Hole` object, so scoring never reads 3D.
- Assets in `public/golf3d/` (KTX2 textures, Ultra HDR sky, tree GLBs, `LICENSES.md`).

### Skills and plugins to install (Ben, unchanged)
- `claude plugin install web-engines@awesome-gamedev-agent-skills` (`threejs-scene-setup`, `threejs-gltf-loading`, `threejs-materials-lighting`, all r187). `threejs-materials-lighting` covers PBR, IBL and shadows, which this pass leans on.
- Builder loads per milestone: `disciplines:shader-programming` (turf and grass shaders), `disciplines:procedural-gen`, `disciplines:camera-systems`, `disciplines:performance-optimization`, `disciplines:game-ui-ux`, then `disciplines:game-feel` and `disciplines:audio-design` in M3.

### Advanced options considered (not now)
- **Gaussian splats / photogrammetry of a real course:** the most photo-real option there is, but it is a fixed captured place (we generate random holes), 50-200 MB per hole, and can't be reshaped to the quiz's yardages. Possible later as a backdrop or a "signature hole" mode.
- **WebGPU renderer (three `WebGPURenderer` + TSL):** faster grass and GPU culling, but `postprocessing` and `n8ao` are WebGL-only and iOS WebGPU support is recent. Revisit after M2; R3F supports it.
- **Baked lighting:** the holes are generated, so no offline bake. We can bake terrain AO into a texture at hole generation time if the n8ao cost is too high on Medium.

### Risks
- Real phones may land a tier lower than the M1 numbers suggest. Mitigation: the tier system above, and Ben's phone check before linking.
- Load size on 4G: the prototype's 12-16 MB is too much. Mitigation: KTX2, Ultra HDR, baked trees, streaming; acceptance check below.
- Copied logic drifting from the 2D game: small test on `lib/golf/shot.ts` with fixed cases (gimme at 5, OOB at 51 past, driver 301, water drop, bunker).
- Phone keyboard covering the panel: size the panel from `visualViewport`, hide the mini map while typing, pause rendering (`frameloop="demand"`) while typing.
- WebGL context loss on iOS when backgrounded: handle `webglcontextlost` and show a reload button.
- ez-tree's leaf shader breaks under instancing: replaced with our own leaf material (done in the prototype).

## Acceptance check
Ben compares `compare-desktop.png` and `compare-mobile-tiers.png`, ideally opens the prototype on his phone (`?q=med` and `?q=low`), approves the look direction and the stack, and installs the plugin. Production M1 must: load the tee view in under 4 s on 4G at Medium, hold 50+ fps median on Ben's phone at its chosen tier, and keep the 2D game and `next build` output for other routes unchanged. Then task 006 splits the build into M1 (playable random hole at this look), M2 (HUD + the "gap to a photo" list), M3 (feel, sound, lobby link).

## Updates

### 2026-12-02 (task 007): revised for a photoreal look, Ben's feedback
Ben: "the prototype model is super basic, looks like it was designed on microsoft paint... i want mine to feel as real as possible."
- Dropped the stylised low-poly direction and the "6 draw calls, no shadows, no post-processing" budget.
- Rebuilt the prototype (`log/prototypes/3d-hole-real/`) with an HDRI sky and lighting, PBR turf with mowing stripes, instanced grass with wind, procedural trees with shadows, reflective water, raked sand, AO and AgX tone mapping. Before/after/reference: `log/evidence/3d-golf/compare-desktop.png`.
- Added packages: `@react-three/postprocessing`, `postprocessing`, `n8ao`, `@dgreenheck/ez-tree` (build time), `detect-gpu`. All free.
- Replaced the single perf budget with High / Medium / Low tiers (same art, less density), measured on an M1, with load sizes and a streaming plan.
- Listed the remaining gap to a photo (water, hero trees, distance haze, DOF, mowing direction) for M2.
- Nothing costs money.


### 2026-12-02: Ben's feedback on the photoreal prototype
- "model looks good": the 3D look is approved.
- **Mobile first, always:** most players are on phones. Every 3D screenshot, check and demo is at 390x844 first (desktop second), and every milestone states the phone frame rate.
- **2D map view must be uplifted:** "the 2d model looks very average, it should also be uplifted to at least the level of the 2d courses we already use" (the hole images in `public/holes/`, as seen in the 2D game). Suggested route: render the generated 3D hole top-down (orthographic camera, same terrain, textures, trees, water and sand) to an image once at load, then draw ball, pin and shot line on top. That way it looks like the 2D course art.
- **HUD = the 2D game's design:** "keep the same design as the 2d game for the question and answer and score and scorecard and position them appropriately, they can also be semi transparent if that works to improve the visual effect." Reuse the 2D game's existing question/answer panel, score and scorecard components and styling (as restyled by ui 007-012); place them over the 3D view; semi-transparent backgrounds are allowed where they help.
- Approved by Ben in chat, 2026-12-02 (recorded by the setup session).

### 2026-12-02 (task 006): split into milestones
- M1 `proposals/014-3d-golf-m1-playable-hole.md`, M2 `proposals/015-3d-golf-m2-hud-and-map.md` (points at UI Reviewer 021), M3 `proposals/016-3d-golf-m3-feel-and-launch.md`.
- Ben's three notes are prototyped in `log/prototypes/3d-hole-real/hud.html`: the 2D game's panels over the 3D view (semi-transparent), a top-down baked map, phone-first screens in `log/evidence/3d-golf/hud/`.
