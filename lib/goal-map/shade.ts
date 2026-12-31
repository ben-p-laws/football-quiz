// Goal Map shading (spec 2026-12-31): one hue, 5 levels on a square-root scale so 1, 3 and 30 all read
import { computeProjection } from '@/lib/world-map'
import { NO_SHAPE, countryCentroid } from './countries'

export function shadeLevel(total: number, max: number): number {
  if (total <= 0 || max <= 0) return 0
  return Math.max(1, Math.min(5, Math.ceil(5 * Math.sqrt(total / max))))
}

/** The lit countries that have no shape to fill, so the map marks them with a dot. */
export const markerCountries = (codes: string[]): string[] => codes.filter(c => NO_SHAPE.has(c))

/** Projection centre and scale that keep every lit country in view on a w × h canvas.
 *  computeProjection's scales are tuned for 800 × 600, so each bound is scaled by the canvas side it fills. */
export function frame(codes: string[], w = 800, h = 600): { center: [number, number]; scale: number } {
  const base = computeProjection(codes, countryCentroid)
  const pts = codes.map(countryCentroid).filter(Boolean) as [number, number][]
  if (!pts.length) return base
  const lons = pts.map(p => p[0]), lats = pts.map(p => p[1])
  const spanLon = Math.max(Math.max(...lons) - Math.min(...lons), 8)
  const spanLat = Math.max(Math.max(...lats) - Math.min(...lats), 6)
  const byLon = 147 * (300 / (spanLon + 25)) * (w / 800)
  const byLat = 147 * (180 / (spanLat + 20)) * (h / 600)
  return { center: base.center, scale: Math.min(byLon, byLat, 900 * Math.min(w / 800, h / 600)) }
}
