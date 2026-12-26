import type { Metadata } from 'next'
import { GameCard } from '@/components/ui/GameCard'
import Halfway from '@/components/geo/Halfway'
import { OG_IMAGE } from '@/lib/og'

const title = 'Halfway — TopBins'
const description = 'Two cities, one line. Name the city closest to the halfway point. 5 new pairs every day.'

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    images: [OG_IMAGE],
    title,
    description,
    url: 'https://www.topbinsfooty.com/geo/halfway',
    siteName: 'TopBins',
    locale: 'en_GB',
    type: 'website',
  },
  twitter: { images: [OG_IMAGE], card: 'summary_large_image', title, description },
}

export default function HalfwayPage() {
  return <GameCard slug="geo-halfway"><Halfway /></GameCard>
}
