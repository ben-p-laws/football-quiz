// Today's board on a daily finish screen: the top 5 plus your own row.
// Before your name is saved your entry isn't on the board, so this game slots in where it ranks.
export type DailyRow = { player_name: string; score: number; me: boolean }
export type TopEntry = { key: string; pos: number; name: string; score: number; mine: boolean; game: boolean }

export function dailyTop(rows: DailyRow[], score: number, lowerIsBetter: boolean, limit = 5): TopEntry[] {
  const mi = rows.findIndex(r => r.me)
  const top: TopEntry[] = rows.slice(0, limit).map((r, i) => ({ key: String(i), pos: i + 1, name: r.player_name, score: r.score, mine: r.me, game: false }))
  if (mi >= limit) top.push({ key: 'me', pos: mi + 1, name: rows[mi].player_name, score: rows[mi].score, mine: true, game: false })
  else if (mi < 0) {
    const pos = rows.filter(r => lowerIsBetter ? r.score < score : r.score > score).length + 1
    const game: TopEntry = { key: '__game', pos, name: 'This game', score, mine: true, game: true }
    if (pos <= limit) {
      top.splice(pos - 1, 0, game)
      top.length = Math.min(top.length, limit)
      top.forEach((r, i) => { r.pos = i + 1 })
    } else top.push(game)
  }
  return top
}
