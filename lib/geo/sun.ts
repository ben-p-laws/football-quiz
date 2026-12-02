// Sunrise maths for First Light. NOAA solar equations, no dependency.
// "Sunrise on a date" means sunrise on that local calendar date, returned as a UTC instant.
// Far-east cities (Tokyo, Sydney) rise on the previous UTC day.

const rad = Math.PI / 180
const ZENITH = 90.833 // refraction + solar disc

function julianDay(ms: number) { return ms / 86400000 + 2440587.5 }

/** Solar declination (degrees) and equation of time (minutes) at a UTC instant. */
export function sunAt(ms: number): { dec: number; eqTime: number } {
  const T = (julianDay(ms) - 2451545) / 36525
  const L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T)
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
  const Mr = M * rad
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289
  const omega = (125.04 - 1934.136 * T) * rad
  const lambda = (L0 + C - 0.00569 - 0.00478 * Math.sin(omega)) * rad
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
  const eps = (eps0 + 0.00256 * Math.cos(omega)) * rad
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda)) / rad
  const y = Math.tan(eps / 2) ** 2
  const L = L0 * rad
  const eqTime = 4 / rad * (y * Math.sin(2 * L) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L)
    - 0.5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * Mr))
  return { dec, eqTime }
}

function dayStartMs(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Minutes after 00:00 UTC of `date` for sunrise (sign -1) or sunset (+1); null on polar day or night. */
function riseSet(lat: number, lng: number, date: string, sign: 1 | -1): number | null {
  const day0 = dayStartMs(date)
  let m = 720 - 4 * lng // first guess: local solar noon
  for (let i = 0; i < 3; i++) {
    const { dec, eqTime } = sunAt(day0 + m * 60000)
    const cosH = (Math.cos(ZENITH * rad) - Math.sin(lat * rad) * Math.sin(dec * rad)) / (Math.cos(lat * rad) * Math.cos(dec * rad))
    if (cosH > 1 || cosH < -1) return null
    const H = Math.acos(cosH) / rad
    m = 720 - 4 * (lng - sign * H) - eqTime
  }
  return m
}

export function sunriseUtc(lat: number, lng: number, date: string): Date | null {
  const m = riseSet(lat, lng, date, -1)
  return m === null ? null : new Date(dayStartMs(date) + Math.round(m * 60000))
}

export function dayLengthMinutes(lat: number, lng: number, date: string): number | null {
  const r = riseSet(lat, lng, date, -1), s = riseSet(lat, lng, date, 1)
  return r === null || s === null ? null : s - r
}

/** Point on Earth where the sun is overhead at a UTC instant. */
export function subsolarPoint(ms: number): { lat: number; lng: number } {
  const { dec, eqTime } = sunAt(ms)
  const d = new Date(ms)
  const utcMin = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / 60000
  const lng = (720 - utcMin - eqTime) / 4
  return { lat: dec, lng: ((lng + 540) % 360 + 360) % 360 - 180 }
}

/** Radius (degrees) of the night cap around the antisolar point, matching the sunrise zenith. */
export const NIGHT_RADIUS = 180 - ZENITH
