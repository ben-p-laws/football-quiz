// A seeded random hole in the 2D game's terms (game-designer 014).
// Same rules as generateHoles/generateBunkers in components/FootballGolf.tsx (copied, not moved),
// with a seeded RNG so a seed always gives the same hole. Island par 3s are not in M1.
import type { GolfHole, Hazard, Bunker } from './shot'

/** mulberry32, the prototype's RNG. */
export function makeRng(seed: number) {
  let s = seed | 0
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}

export function generateHole(seed: number, number = 1, par?: 3 | 4 | 5): GolfHole {
  const rnd = makeRng(seed * 7919 + 13)
  const between = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1))
  const p: 3 | 4 | 5 = par ?? ([3, 4, 5] as const)[Math.floor(rnd() * 3)]
  const distance = p === 3 ? between(160, 240) : p === 4 ? between(320, 380) : between(430, 500)
  const PIN_CLEAR = 20
  let start: number
  if (p === 3) start = Math.round(distance * (0.60 + rnd() * 0.12) / 5) * 5
  else if (p === 5) start = between(36, 46) * 5
  else start = distance - Math.round(between(40, 100) / 5) * 5
  const hazard: Hazard = { start, end: Math.min(start + 40, distance - PIN_CLEAR) }
  const bunkers: Bunker[] = []
  const minStart = distance - 100, maxStart = distance - 40
  if (minStart < maxStart) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const bs = Math.round(between(minStart, maxStart) / 5) * 5, be = bs + 20
      if (bs < hazard.end + 10 && be > hazard.start - 10) continue
      bunkers.push({ start: bs, end: be }); break
    }
  }
  return { number, par: p, distance, hazards: [hazard], bunkers }
}
