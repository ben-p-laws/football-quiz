// Goal Map framing (spec 2026-12-31): fit the map to the outlines of the lit countries, edge to edge.
import { geoArea, geoEqualEarth, type GeoProjection } from 'd3-geo'
import type { Feature, MultiPolygon, Point, Polygon } from 'geojson'

type Shape = Feature<Polygon | MultiPolygon>

/** A country without its small far-off parts (French Guiana, Alaska, Svalbard…), which would drag the frame
 *  across the world: keeps every polygon at least 30% the size of the largest. */
export function mainland<T extends Shape>(f: T): T {
  if (f.geometry.type !== 'MultiPolygon') return f
  const parts = f.geometry.coordinates
  const areas = parts.map(p => geoArea({ type: 'Polygon', coordinates: p }))
  const big = Math.max(...areas)
  return { ...f, geometry: { type: 'MultiPolygon', coordinates: parts.filter((_, i) => areas[i] >= big * 0.3) } }
}

/** Equal Earth projection fitted so the lit countries (and dot-only countries) fill a w × h canvas less pad. */
export function fitProjection(shapes: Shape[], dots: [number, number][], w: number, h: number, pad: number): GeoProjection {
  const features: Feature<Polygon | MultiPolygon | Point>[] = [
    ...shapes.map(mainland),
    ...dots.map(c => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: c } })),
  ]
  const proj = geoEqualEarth()
  if (!features.length) return proj.translate([w / 2, h / 2])
  return proj.fitExtent([[pad, pad], [w - pad, h - pad]], { type: 'FeatureCollection', features })
}
