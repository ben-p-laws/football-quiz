import Link from 'next/link'
import { GameCard } from '@/components/ui/GameCard'
import { Page, Title, Icon, Chevron } from '@/components/ui/kit'
import k from '@/components/ui/kit.module.css'
import c from './casino.module.css'

export const metadata = { title: 'Casino – TopBins' }

export default function CasinoLobbyPage() {
  return (
    <GameCard slug="blackjack">
    <Page>
      <Title title="Casino" sub="Football stats meet the tables. The chips are pretend; the bragging rights aren’t." />
      <section className={k.hero} aria-label="Blackjack">
        <div className={c.cards} aria-hidden="true">
          <span className={c.card} data-s="♠"><b>Shearer</b><i>K</i></span>
          <span className={c.card} data-s="♥"><b>Henry</b><i>A</i></span>
        </div>
        <div className={k.heroFoot}>
          <div className={k.heroText}><span className={k.eyebrow}>Blackjack</span><br />Beat the dealer with player stats</div>
          <Link href="/blackjack/play" className={k.btn}>Play</Link>
        </div>
      </section>
      <h2 className={k.sec}>More tables</h2>
      <div className={k.group}>
        <Link href="/blackjack/roulette" className={k.row}>
          <span className={k.ico}><Icon name="target" /></span>
          <span className={k.rowT}>Roulette</span>
          <span className={k.rowV}>Match the wheel</span>
          <span className={k.chev}><Chevron /></span>
        </Link>
        <div className={k.row} aria-disabled="true">
          <span className={k.ico}><Icon name="cards" /></span>
          <span className={k.rowT} style={{ opacity: .5 }}>Poker</span>
          <span className={k.rowV}>Coming soon</span>
        </div>
        <div className={k.row} aria-disabled="true">
          <span className={k.ico}><Icon name="grid" /></span>
          <span className={k.rowT} style={{ opacity: .5 }}>Craps</span>
          <span className={k.rowV}>Coming soon</span>
        </div>
      </div>
    </Page>
    </GameCard>
  )
}
