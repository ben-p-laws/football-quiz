import FootyCountdown from '@/components/FootyCountdown'
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: 'Footy Countdown — TopBins' }

export default function Page() {
  return <GameCard slug="countdown"><FootyCountdown /></GameCard>
}
