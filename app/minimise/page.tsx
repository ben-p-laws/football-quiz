import MinimiseGame from "@/components/MinimiseGame"
import { GameCard } from '@/components/ui/GameCard'

export const metadata = { title: "Ultimate Club — Top Bins" }

export default function Page() {
  return <GameCard slug="minimise"><MinimiseGame /></GameCard>
}
