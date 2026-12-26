import MinimiseGame from "@/components/MinimiseGame"
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: "Minimise — Top Bins" }

export default function Page() {
  return <GameCard slug="minimise"><MinimiseGame /></GameCard>
}
