/** Home kit colours for every club in the FPL data. Plain colours only: no crests or badges. */
export type Kit = {
  body: string
  sleeves?: string // defaults to body
  trim: string // collar and cuffs
  stripe?: string // vertical stripes over the body
}

export const KITS: Record<string, Kit> = {
  Arsenal: { body: '#e8202a', sleeves: '#ffffff', trim: '#ffffff' },
  'Aston Villa': { body: '#7a1e3f', sleeves: '#95bfe5', trim: '#95bfe5' },
  Bournemouth: { body: '#d8262d', stripe: '#111111', trim: '#111111' },
  Brentford: { body: '#e30613', stripe: '#ffffff', sleeves: '#e30613', trim: '#111111' },
  Brighton: { body: '#0057b8', stripe: '#ffffff', sleeves: '#0057b8', trim: '#ffffff' },
  Burnley: { body: '#6c1d45', sleeves: '#99d6ea', trim: '#99d6ea' },
  'Cardiff City': { body: '#0070b5', trim: '#ffffff' },
  Chelsea: { body: '#0a4fa8', trim: '#ffffff' },
  'Crystal Palace': { body: '#1b458f', stripe: '#c4122e', trim: '#c4122e' },
  Everton: { body: '#1240a8', trim: '#ffffff' },
  Fulham: { body: '#ffffff', trim: '#111111' },
  'Huddersfield Town': { body: '#0e63ad', stripe: '#ffffff', sleeves: '#0e63ad', trim: '#ffffff' },
  'Hull City': { body: '#f5a12d', stripe: '#111111', sleeves: '#f5a12d', trim: '#111111' },
  Ipswich: { body: '#1a43b0', trim: '#ffffff' },
  Leeds: { body: '#ffffff', trim: '#1d428a' },
  Leicester: { body: '#0a3a9c', trim: '#fdbe11' },
  Liverpool: { body: '#d0102e', trim: '#ffffff' },
  Luton: { body: '#f78f1e', trim: '#002d62' },
  'Man City': { body: '#6cabdd', trim: '#ffffff' },
  'Man Utd': { body: '#da291c', trim: '#111111' },
  Middlesbrough: { body: '#e11b22', trim: '#ffffff' },
  Newcastle: { body: '#ffffff', stripe: '#111111', sleeves: '#111111', trim: '#111111' },
  Norwich: { body: '#fff200', trim: '#00a650' },
  "Nott'm Forest": { body: '#dd0000', trim: '#ffffff' },
  'Sheffield Utd': { body: '#ee2737', stripe: '#ffffff', sleeves: '#ee2737', trim: '#111111' },
  Southampton: { body: '#d71920', stripe: '#ffffff', sleeves: '#d71920', trim: '#111111' },
  Spurs: { body: '#ffffff', trim: '#132257' },
  'Stoke City': { body: '#e03a3e', stripe: '#ffffff', sleeves: '#e03a3e', trim: '#ffffff' },
  Sunderland: { body: '#eb172b', stripe: '#ffffff', sleeves: '#eb172b', trim: '#111111' },
  'Swansea City': { body: '#ffffff', trim: '#111111' },
  Watford: { body: '#fbee23', trim: '#111111' },
  'West Brom': { body: '#122f67', stripe: '#ffffff', sleeves: '#122f67', trim: '#ffffff' },
  'West Ham': { body: '#7a263a', sleeves: '#1bb1e7', trim: '#1bb1e7' },
  Wolves: { body: '#fdb913', trim: '#111111' },
}

/** Keepers wear their own colours: one bright keeper kit keeps the GK obvious. */
export const GK_KIT: Kit = { body: '#b6f23a', trim: '#111111' }

export const FALLBACK_KIT: Kit = { body: '#e5e7eb', trim: '#111111' }
