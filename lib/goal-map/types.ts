// Goal Map (spec docs/superpowers/specs/2026-12-31-goal-map-design.md)
export type Stat = 'goals' | 'apps' | 'assists' | 'yellows'
export const STATS: Stat[] = ['goals', 'apps', 'assists', 'yellows']
export const STAT_LABEL: Record<Stat, string> = { goals: 'Goals', apps: 'Appearances', assists: 'Assists', yellows: 'Yellow cards' }

/** One country on one map: the club's total for the stat from that country's players. */
export type CountryCell = { total: number; players: number; top: { name: string; value: number }[] } // top: up to 3, by value
export type GoalMap = { season: string /* '2023-2024' */; club: string /* player_seasons spelling */; stat: Stat; countries: Record<string, CountryCell> /* FIFA code */ }
export type GoalMapData = { seasons: Record<string, string[] /* the 20 clubs */>; maps: GoalMap[] /* only maps with >= MIN_COUNTRIES */ }

export const MIN_COUNTRIES = 6
export const FIRST_SEASON = '2005-2006'
export const LAST_SEASON = '2025-2026'
