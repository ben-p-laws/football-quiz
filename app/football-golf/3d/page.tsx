import type { Metadata } from 'next'
import Client from './Client'

// 3D Football Golf, M1 (game-designer 014). Not linked from the site until M3.
export const metadata: Metadata = {
  title: 'Football Golf 3D — Top Bins',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <Client />
}
