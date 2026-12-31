// Each game keeps its own localStorage name key; the run shares one name across them.
export const RUN_NAME_KEYS: readonly string[] = [
  'golf_username',
  'topbins_goal_map_username',
  'topbins_minimise_username',
  'perfect10_name',
  'fpl_draft_name',
]

/** First non-blank trimmed name in key order, or null. */
export function resolveRunName(get: (k: string) => string | null): string | null {
  for (const k of RUN_NAME_KEYS) {
    const v = get(k)?.trim()
    if (v) return v
  }
  return null
}

/** Set `key` to the resolved name only when `key` is blank. Never overwrites. */
export function fillEmptyName(key: string, get: (k: string) => string | null, set: (k: string, v: string) => void): void {
  if (get(key)?.trim()) return
  const name = resolveRunName(get)
  if (name) set(key, name)
}
