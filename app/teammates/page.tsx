import TeammatesPageClient from '@/components/TeammatesPageClient'
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: 'Teammates — TopBins' }

export default function Page() {
  return <GameCard slug="teammates"><TeammatesPageClient /></GameCard>
}
