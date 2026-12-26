import PLGridGame from '@/components/PLGridGame'
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: 'Grid — TopBins' }

export default function GridPage() {
  return <GameCard slug="grid"><PLGridGame /></GameCard>
}
