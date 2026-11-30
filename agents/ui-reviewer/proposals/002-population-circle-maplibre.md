# Population Circle: replace the Leaflet map with a smooth MapLibre map styled to the site
status: approved
severity: P1
type: ui
area: geo
source: ui-reviewer · run 2026-11-28-1417
change: Population Circle map is smoother and matches the site

## Problem
The map is the whole game, and it looks borrowed. It is Esri's light street map run through a CSS `invert(1) hue-rotate(180deg)` filter (`components/geo/CircleMapView.tsx:50`), so water, land and labels come out as muddy greys and browns, labels look washed out, and the raster tiles go blurry between zoom levels. Pan and zoom step through whole zoom levels (`setView(getZoom() ± 1)`, `:27-28`) instead of gliding, and the zoom buttons are off-brand navy squares. Attribution is switched off (`attributionControl={false}`, `:48`), which Esri's terms do not allow. On a phone the map is a 50vh box with no visual link to the rest of the site.

Scores today: consistency 2/5, quality 2/5.

## Evidence
1. Open `/geo/circle` cold at 390x844, then at 1440x900.
- Screenshots: `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo_circle-mobile.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo_circle-desktop.png`, `agents/ui-reviewer/log/evidence/2026-11-28-1417/geo_circle-mobile-full.png`
- Viewports: mobile 390x844, desktop 1440x900

## Proposed change
Rewrite **only** `components/geo/CircleMapView.tsx` with MapLibre GL JS. Keep its props exactly (`{ lat, lng, radiusKm }`) and its default export, so `components/geo/PopulationCircle.tsx` does not change at all. The dynamic import with `ssr: false` (`PopulationCircle.tsx:15`) keeps working as is.

**Protected, do not edit:** `lib/geo/circle-puzzles.ts`, `guessPct`, `parsePopGuess`, the scoring in `components/geo/PopulationCircle.tsx`, `scripts/compute-circle-populations.ts`, `lib/geo/cities.json`, `lib/geo/city-data.ts` (`agents/protected.md`). Population is precomputed per puzzle, so the map has no effect on scoring as long as these files are untouched.

1. **Library:** add `maplibre-gl` (BSD-3, free). Import `maplibre-gl/dist/maplibre-gl.css`. Remove `leaflet`, `react-leaflet` and `@types/leaflet` from `package.json` (nothing else imports them; `grep -rln leaflet components app lib` returns only this file).
2. **Tiles:** OpenFreeMap vector tiles, no key, no billing: style URL `https://tiles.openfreemap.org/styles/dark` as the base (fallback `.../positron` if `dark` is unavailable). Fetch the style JSON once, then override layer paint values in code (`map.setPaintProperty`) to match the design system:
   - background / land: `--color-paper` `#0a0f1e`
   - water: `oklch(21% 0.042 265)` (`--color-paper-3`, about `#0f182c`) so seas read as a darker blue than land would in a normal map; land a touch lighter than water: `#141b2d`
   - roads: major `rgb(255 255 255 / .14)`, minor `rgb(255 255 255 / .06)`; hide minor roads below zoom 9
   - boundaries: country `rgb(255 255 255 / .22)` 1px, region dashed `rgb(255 255 255 / .10)`
   - labels: Inter is not in the tile glyph set, so keep the style's `Noto Sans` glyphs; city labels `--color-ink-2`, smaller places `--color-muted`, halo `#0a0f1e` 1.2px. Country labels uppercase, letter-spacing 0.08em.
   - Hide POIs, buildings, transit.
   Alternative if Ben prefers no third-party tile host: a self-hosted Protomaps `.pmtiles` file in `public/` with the `pmtiles` protocol. Not needed for v1.
3. **Circle:** a GeoJSON source holding a 128-point geodesic polygon around `[lng, lat]` with radius `radiusKm` (compute the points in the component with the haversine destination formula; no extra dependency). Two layers: fill `#E3232C` at opacity 0.14, and line `#E3232C` width 2 (2.5 on desktop). Add a soft outer glow line: `#E3232C` width 10, opacity 0.12, blur 6. Centre dot: none (keeps the guess honest).
   Note: Leaflet's `Circle` is a screen-space circle; the geodesic polygon is a true ground circle, so for very large circles at high latitude the outline will look very slightly egg-shaped. That is more accurate and does not touch scoring.
4. **Initial view:** `map.fitBounds(circleBounds, { padding: 32 on mobile / 48 on desktop, duration: 0 })` so the circle fills the box at any container size. This replaces `circleZoom()`.
5. **Interaction:** drag pan, pinch zoom, double-tap zoom, scroll zoom on desktop; `dragRotate: false`, `touchPitch: false`, `pitchWithRotate: false`, rotation gesture disabled. `cooperativeGestures: false` (the map is the main element of the page; a two-finger requirement would be friction). `minZoom` = fit zoom - 3, `maxZoom` 14. Limit panning with `maxBounds` = circle bounds padded by 3x so players cannot get lost.
6. **Controls:** custom React overlay, bottom-right, 12px inset, vertical stack gap 6: zoom in, zoom out, recentre. Each 40x40 (44x44 on touch), radius 12 (`--radius-sm`), `--color-paper-2` at .85 with `backdrop-filter: blur(8px)`, 1px `--color-rule` border, icon `--color-ink` 18px line icons (plus, minus, crosshair) in the landing icon style (stroke 1.7). Hover border `rgb(255 255 255 / .16)`; focus-visible 2px `--color-focus` outline; pressed `scale(.96)`. Zoom uses `map.zoomIn({ duration: 220 })`; recentre uses `fitBounds` with `duration: 420` and easing matching `--ease-out`.
7. **Attribution:** MapLibre's compact attribution control, bottom-left, styled 10px `--color-muted` on `rgb(10 15 30 / .6)`, text "© OpenFreeMap © OpenMapTiles © OpenStreetMap". Required by the tile licences.
8. **States:**
   - Loading (before style loads): the existing `loading` placeholder in `PopulationCircle.tsx` covers the dynamic import; inside the component, keep a `#0a0f1e` background with the circle outline drawn as an inline SVG at the centre until `map.on('load')`, then fade the map in over 220ms.
   - Tile error (offline / host down): keep the map with background + circle + a small pill top-left "Map tiles unavailable" in `--color-muted`. The game stays playable because the circle is still drawn.
   - Puzzle change: `PopulationCircle` remounts the view by `key={puzzle.id}` (`:199`); call `map.remove()` on unmount to avoid leaking WebGL contexts.
   - Reduced motion: all `duration` values 0.
   - WebGL unavailable: `maplibregl.supported()` false → render a static fallback: the dark background with the circle and the text "Map needs WebGL". Rare; do not add a second map library for it.
9. **Container:** leave the container in `PopulationCircle.tsx` as is (50vh, radius 14). The map fills it and clips to `border-radius: inherit`.

## Acceptance check
- `git diff main --stat` on the branch shows changes only in `components/geo/CircleMapView.tsx`, `package.json`, `package-lock.json`. No protected file appears.
- **Score check by hand, on `main` and on the branch** (record both in the branch notes): today's daily puzzle and the first 3 free-mode puzzles; for each, submit the same three guesses (the exact population shown after the first guess, half of it, and double it). The percentage and the result row must be identical on both. Note: daily guesses save via `/api`; run the check with writes blocked as in `agents/shared/environment.md`, or use free mode only if the daily save cannot be blocked.
- Mobile 390x844: one-finger pan and pinch zoom are smooth, no page scroll is captured while panning the map, controls are 44px and reachable with a thumb, attribution visible. Screenshots on the branch at 390x844 and 1440x900 next to the before screenshots above.
- For 3 puzzles, the circle is centred on the same place as on `main` and encloses the same towns (compare screenshots side by side); at the default view it fills the box with the padding in step 4.
- No API key, no billed service, no console errors. Lighthouse performance on `/geo/circle` mobile not worse than `main` by more than 5 points.

## Updates

### 2026-11-28 (PM run 2026-11-28-1434)
Severity: PM would make this P2, not P1. The current map works and the game is playable; this is a visual upgrade. It also adds a third-party tile host (OpenFreeMap) at runtime, which is Ben's call. Independent of every other proposal, can go any time.
