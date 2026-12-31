import GoalMapGame from '@/components/goal-map/GoalMapGame'
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: 'Goal Map — Top Bins' }

export default function Page() {
  return <GameCard slug="goal-map"><GoalMapGame /></GameCard>
}
