import PLStatClash from '@/components/PLStatClash'
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: 'Stat Clash — TopBins' }

export default function Page() {
  return <GameCard slug="stat-clash"><PLStatClash /></GameCard>
}
