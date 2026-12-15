// Start of the current leaderboard week (Monday 00:00 London) as a UTC ISO string,
// for client-side "this week" boards. Same week as Football Golf and Minimise.
import { weekStartLondon } from './golf/weekly'

export function londonMidnightUtc(day: string) {
  const guess = Date.parse(day + 'T00:00:00Z')
  const londonHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(guess))
  return new Date(guess - londonHour * 3600e3).toISOString()
}

export const weekStartIso = () => londonMidnightUtc(weekStartLondon(new Date()))
