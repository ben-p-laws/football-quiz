// Leaderboard name filter (ui-reviewer proposal 019).
// isNameAllowed() is checked on every leaderboard save and every leaderboard read.

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' }

function mapChars(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[013457@$]/g, c => LEET[c])
}

/** Lower-case, accents stripped, leet mapped, everything but a-z removed. */
export function normaliseName(name: string): string {
  return mapChars(name).replace(/[^a-z]/g, '')
}

/** Blocked anywhere in the name, even across spaces and dots ("f.u.c.k", "Hitler Junior"). */
export const BLOCKED = [
  // profanity
  'fuck', 'shit', 'cunt', 'twat', 'wank', 'bollock', 'pussy', 'bastard', 'bitch', 'whore',
  'arsehole', 'bareass', 'asshole', 'dickhead', 'cocksuck', 'motherf',
  // sexual
  'porn', 'cumshot', 'paedo', 'pedophile', 'paedophile', 'rapist', 'blowjob', 'wanker', 'dildo', 'jizz',
  // hate figures and terms
  'hitler', 'siegheil', 'kkk', 'swastika', 'holocaust', 'auschwitz', 'gaschamber', 'whitepower',
  // racial slurs
  'nigger', 'nigga', 'golliwog', 'wetback', 'raghead', 'towelhead', 'beaner', 'gyppo', 'pikey',
  // homophobic and transphobic slurs
  'faggot', 'fagot', 'poofter', 'tranny', 'shemale',
  // disability slurs
  'retard', 'spastic', 'mongoloid',
]

/** Blocked only as a whole word: short stems that sit inside real names
 *  ("Arsenal", "Dickson", "Peacock", "Cummings", "Canales", "Nazim", "Torpedo", "Fagan", "Spicer", "Pakistan"). */
export const BLOCKED_WORDS = [
  'dick', 'cock', 'prick', 'slag', 'cum', 'anal', 'rape', 'nonce', 'pedo', 'nazi', 'nazis', 'heil', 'isis',
  'ass', 'arse', 'fag', 'fags', 'paki', 'pakis', 'chink', 'spic', 'kike', 'coon', 'gook', 'wog', 'dyke', 'poof',
  'spaz', 'mong', 'nig',
]

/** Real names that would otherwise be caught. Exact match on the normalised name, checked first. */
export const ALLOW = [
  'Dick Advocaat', 'Scunthorpe', 'Scunthorpe United', 'Shittu', 'Danny Shittu',
].map(normaliseName)

export function isNameAllowed(name: string): boolean {
  if (typeof name !== 'string') return false
  const norm = normaliseName(name)
  if (ALLOW.includes(norm)) return true
  if (BLOCKED.some(b => norm.includes(b))) return false
  const words = mapChars(name).split(/[^a-z]+/).filter(Boolean)
  return !words.some(w => BLOCKED_WORDS.includes(w))
}

/** Keeps the rows whose name field passes. */
export function allowedRows<T>(rows: T[] | null | undefined, field: keyof T): T[] {
  return (rows ?? []).filter(r => isNameAllowed(String(r[field] ?? '')))
}
