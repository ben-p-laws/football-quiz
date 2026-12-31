// Goal Map shading (spec 2026-12-31): one hue, 5 levels on a square-root scale so 1, 3 and 30 all read
import { NO_SHAPE } from './countries'

export function shadeLevel(total: number, max: number): number {
  if (total <= 0 || max <= 0) return 0
  return Math.max(1, Math.min(5, Math.ceil(5 * Math.sqrt(total / max))))
}

/** The lit countries that have no shape to fill, so the map marks them with a dot. */
export const markerCountries = (codes: string[]): string[] => codes.filter(c => NO_SHAPE.has(c))
