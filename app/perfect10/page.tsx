import { DailyLinkCover } from '@/components/daily-run/DailyLinkCover'
import Perfect10 from "@/components/Perfect10"
import { GameCard } from '@/components/ui/GameCard'
import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/og'

export const metadata: Metadata = {
  title: "Perfect Player — Top Bins",
  openGraph: {
    images: [OG_IMAGE],
    title: "Perfect Player — Top Bins",
    description: "Can you draft the perfect player?",
  },
  twitter: {
    images: [OG_IMAGE],
    card: 'summary_large_image',
  },
}

export default function Page() {
  return <GameCard slug="perfect10"><DailyLinkCover /><Perfect10 /></GameCard>
}
