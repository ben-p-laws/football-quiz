# Task 007: revise the 3D golf stack for a photoreal look

**Time cap:** 90 minutes. **Proposal cap:** 0 (revise 013 in place).

Ben, 2026-12-02, on proposal 013 (changes requested): "the prototype model is super basic, looks like it was designed on microsoft paint. i see hyper realistic models built with claude online, i want mine to feel as real as possible."

The low-poly look and the "6 draw calls on a mid-range phone" budget are out. Realism is the target; performance is handled with quality tiers, not by making it look basic.

## Steps
1. Start-of-run steps in `agents/shared/rules.md`. Read 013, `log/3d-golf-research.md` and your prototype.
2. **Find the bar.** Search for the most realistic real-time web 3D work, especially golf, grass and landscape scenes built with three.js / R3F (and ones people say they built with Claude). Save 5+ reference links and screenshots in `log/evidence/` and say what makes each look real.
3. **Research how they get there**, and pick what we'll use:
   - Lighting: HDRI sky and image-based lighting (Poly Haven), a sun with soft shadows (cascaded shadow maps), physically based sky and atmosphere, AgX or ACES tone mapping.
   - Materials: PBR texture sets (albedo, normal, roughness, AO, displacement) for fairway, rough, green, sand, water, from Poly Haven / ambientCG. Mowing stripes on the fairway and green.
   - Grass: instanced or shader-driven grass blades with wind near the camera, textured terrain further away, LOD.
   - Terrain: real height variation and displacement, not flat planes.
   - Trees and props: realistic scanned or high-quality CC0 models (Poly Haven, Sketchfab CC0/CC-BY with licence noted), flag with cloth movement, a proper ball with dimples.
   - Water: reflective, refractive water shader.
   - Post-processing (`@react-three/postprocessing`): SSAO, bloom, depth of field, atmospheric haze or fog, vignette, anti-aliasing.
   - Advanced options worth a line each: Gaussian splats or photogrammetry of a real course, WebGPU renderer, baked lighting.
4. **Rebuild the prototype** in `log/prototypes/` using these techniques until a screenshot from the tee looks like a real golf course, not a game. Screenshot it at 390x844 and 1440x900, side by side with your best reference, into `log/evidence/`. Check the frame rate in each size and note it honestly.
5. **Quality tiers:** high (desktop, recent phones), medium and low, chosen by measured GPU and frame rate, each one still realistic (drop grass density, shadows and effects before changing the art). Give the load size per tier and how assets stream in.
6. **Update proposal 013 in place:** new look section, new packages and versions, asset list with licences, the tiers, the new screenshots, and anything that costs money (say so, or avoid it). Keep `status: proposed`. Under `## Updates`, add what changed in response to Ben's note.
7. Republish nothing else. Feed line plus run report with the screenshot paths, then set `status.json` to `needs-approval`.
