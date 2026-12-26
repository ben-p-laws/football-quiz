import AroundTheWorld from '@/components/AroundTheWorld'
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: 'Around the World in 80 Goals — Top Bins' }

export default function Page() {
  return <GameCard slug="around-the-world"><AroundTheWorld /></GameCard>
}
