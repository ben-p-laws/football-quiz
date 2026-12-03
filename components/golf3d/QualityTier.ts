// Quality tiers (013): same art, less density and fewer effects. Phones start no higher than Medium.
export type TierName = 'high' | 'med' | 'low'
export type Tier = { name: TierName; dpr: number; shadow: number; shadowR: number; blades: number; trees: number; ao: 'full' | 'half' | 'off'; bloom: boolean; water: 'mirror' | 'env'; hdr: string; aniso: number; seg: number }
export const TIERS: Record<TierName, Tier> = {
  high: { name: 'high', dpr: 2,   shadow: 4096, shadowR: 90, blades: 320000, trees: 1.0, ao: 'full', bloom: true,  water: 'mirror', hdr: 'sky_2k.hdr', aniso: 8, seg: 1.0 },
  med:  { name: 'med',  dpr: 1.5, shadow: 2048, shadowR: 70, blades: 130000, trees: 0.7, ao: 'half', bloom: true,  water: 'mirror', hdr: 'sky_1k.hdr', aniso: 4, seg: 0.7 },
  low:  { name: 'low',  dpr: 1,   shadow: 1024, shadowR: 45, blades: 45000,  trees: 0.5, ao: 'off',  bloom: false, water: 'env',    hdr: 'sky_1k.hdr', aniso: 2, seg: 0.5 },
}
export const lowerTier = (t: TierName): TierName | null => t === 'high' ? 'med' : t === 'med' ? 'low' : null

/** First guess: ?q= wins; otherwise detect-gpu (benchmarks served from /golf3d/gpu, no CDN), phones capped at Medium. */
export async function chooseTier(q: string | null): Promise<TierName> {
  if (q === 'high' || q === 'med' || q === 'low') return q
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  try {
    const { getGPUTier } = await import('detect-gpu')
    const g = await getGPUTier({ benchmarksURL: '/golf3d/gpu' })
    const mobile = g.isMobile || touch
    if (g.tier >= 3) return mobile ? 'med' : 'high'
    if (g.tier === 2) return 'med'
    return 'low'
  } catch {
    return touch ? 'med' : 'high'
  }
}
