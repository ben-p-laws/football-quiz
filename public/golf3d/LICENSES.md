# 3D Football Golf assets (all free, no attribution required unless noted)

| File | Source | Licence |
|---|---|---|
| sky_2k.hdr, sky_1k.hdr | Poly Haven `kloofendal_48d_partly_cloudy_puresky` (https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | CC0 |
| turf/color.jpg, normal.jpg, rough.jpg | ambientCG `Grass004` 1K-JPG (https://ambientcg.com/view?id=Grass004) | CC0 |
| sand/Diffuse.jpg, nor_gl.jpg | Poly Haven `aerial_sand` 1k (https://polyhaven.com/a/aerial_sand) | CC0 |
| waternormals.jpg | three.js repo `examples/textures/waternormals.jpg` (r187) | MIT (three.js) |
| gpu/*.json | `detect-gpu@5.0.70` benchmark data, served locally so the tier guess makes no CDN request | MIT |
| Trees | generated in the browser by `@dgreenheck/ez-tree@1.1.0` (bark/leaf textures ship inside the package) | MIT |

Copied from the prototype (`agents/game-designer/log/prototypes/3d-hole-real/assets/LICENSES.md`).

## M3 (game-designer 016)
- Sounds: none shipped as files. Strike, whoosh, landings (grass, sand, water), cup rattle, crowd, wind and birds are synthesised in the browser with the Web Audio API (`components/golf3d/Sound.ts`) from generated noise and oscillators. Nothing to license.
- Turf and sand JPGs above re-encoded smaller (same sources and licences): colour q70, normals q65, roughness resized to 512 px.
