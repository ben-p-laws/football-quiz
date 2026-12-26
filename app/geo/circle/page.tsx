import type { Metadata } from 'next'
import { GameCard } from '@/components/ui/GameCard'
import PopulationCircle from '@/components/geo/PopulationCircle'
import { OG_IMAGE } from '@/lib/og'

export const metadata: Metadata = {
  title: 'Population Circle — TopBins',
  description: 'A daily geography puzzle. Estimate the population inside the circle on the map. One puzzle per day, plus free play.',
  openGraph: {
    images: [OG_IMAGE],
    title: 'Population Circle — TopBins',
    description: 'A daily geography puzzle. Estimate the population inside the circle on the map.',
    url: 'https://www.topbinsfooty.com/geo/circle',
    siteName: 'TopBins',
    locale: 'en_GB',
    type: 'website',
  },
  twitter: {
    images: [OG_IMAGE],
    card: 'summary_large_image',
    title: 'Population Circle — TopBins',
    description: 'A daily geography puzzle. Estimate the population inside the circle on the map.',
  },
}

export default function CirclePage() {
  return <GameCard slug="geo-circle"><PopulationCircle /></GameCard>
}
