import type { Metadata } from 'next'
import { GameCard } from '@/components/ui/GameCard'
import FirstLight from '@/components/geo/FirstLight'
import { OG_IMAGE } from '@/lib/og'

const title = 'First Light — TopBins'
const description = 'Five cities. Put them in the order the sun rises today. 3 new sets every day.'

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    images: [OG_IMAGE],
    title,
    description,
    url: 'https://www.topbinsfooty.com/geo/first-light',
    siteName: 'TopBins',
    locale: 'en_GB',
    type: 'website',
  },
  twitter: { images: [OG_IMAGE], card: 'summary_large_image', title, description },
}

export default function FirstLightPage() {
  return <GameCard slug="geo-first-light"><FirstLight /></GameCard>
}
