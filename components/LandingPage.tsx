'use client'

import Link from 'next/link'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import s from './LandingPage.module.css'
import Wordmark from './Wordmark'
import { GameCard } from './ui/GameCard'
import { GrowSheet, type SheetRect } from './ui/GrowSheet'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useRunProgress, RunRing } from './daily-run/RunButton'
import { RUN_STEPS } from '@/lib/daily-run/steps'
import { RunPopout, openRunPopout } from './daily-run/RunPopout'

// Lobbies load only when their card opens, so the home page stays light
const LOBBIES: Record<string, { title: string; sub: string; Lobby: React.ComponentType<{ embedded?: { onPlay: (mode?: string) => void } }> }> = {
  '/perfect10': {
    title: 'Perfect Player',
    sub: 'Build the perfect footballer, one legend per skill. Ratings stay hidden until the end.',
    Lobby: dynamic(() => import('./Perfect10'), { ssr: false }),
  },
  '/minimise': {
    title: 'Ultimate Club',
    sub: 'Put 8 clubs where they rank highest. Lowest total wins.',
    Lobby: dynamic(() => import('./MinimiseGame'), { ssr: false }),
  },
  '/goal-map': {
    title: 'Goal Map',
    sub: 'A club season on the world map, shaded by where its players are from. Name the club.',
    Lobby: dynamic(() => import('./goal-map/GoalMapGame'), { ssr: false }),
  },
}

// done: daily games only; the row shows Done ✓ once today's game is finished on this device
// sheet: the row grows into a card on this page holding the game's lobby
type Game = { name: string; desc: string; route: string; icon: ReactNode; done?: () => boolean; sheet?: true }

// 24×24 line icons, drawn with currentColor
const I = {
  goalmap: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9z"/></>,
  minimise: <><path d="M4 5h16M7 10h10M10 15h4"/><path d="M12 18v3m-2-2 2 2 2-2"/></>,
  globe: <><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.4 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.4-3.6-8.5S9.5 6.1 12 3.5z"/></>,
  ten: <><path d="M12 2.8 20.2 7v10L12 21.2 3.8 17V7z"/><path d="M8.6 9.4 10 8.5v7M13.8 8.5h1.4a1.4 1.4 0 0 1 1.4 1.4v4.2a1.4 1.4 0 0 1-1.4 1.4h-1.4a1.4 1.4 0 0 1-1.4-1.4V9.9a1.4 1.4 0 0 1 1.4-1.4z"/></>,
  shirt: <><path d="M8.5 3.5 4 6l1.5 4L8 9v11.5h8V9l2.5 1L20 6l-4.5-2.5c-.6 1.4-1.9 2.3-3.5 2.3S9.1 4.9 8.5 3.5z"/></>,
  cards: <><rect x="4" y="6" width="10" height="14" rx="1.6" transform="rotate(-8 9 13)"/><rect x="10" y="4" width="10" height="14" rx="1.6" transform="rotate(8 15 11)"/><path d="m15 8.5-1.6 2.3 1.6 2.3 1.6-2.3z"/></>,
  clock: <><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.8h5M12 2.8v2.7"/></>,
  grid: <><rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/></>,
  team: <><circle cx="8.5" cy="8" r="3"/><circle cx="16" cy="9" r="2.5"/><path d="M3 19.5c.5-3.2 2.6-5 5.5-5s5 1.8 5.5 5M14 14.6c.6-.2 1.3-.3 2-.3 2.5 0 4.2 1.6 4.6 4.6"/></>,
  ladder: <><path d="M4 5h3M4 12h3M4 19h3"/><path d="M10 5h10M10 12h7M10 19h4"/></>,
  bingo: <><rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><circle cx="8" cy="8" r="1.6"/><circle cx="16" cy="12" r="1.6"/><circle cx="12" cy="16" r="1.6"/><path d="M12 3.5v17M3.5 12h17" opacity=".45"/></>,
  circle: <><path d="M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10z"/><circle cx="12" cy="11" r="2.3"/><circle cx="12" cy="11" r="10" strokeDasharray="2 3" opacity=".5"/></>,
  city: <><path d="M3 20.5h18M5 20.5V10l4-2v12.5M9 20.5V5h6v15.5M15 20.5V9h4v11.5"/><path d="M11.3 8.5h1.4M11.3 12h1.4M11.3 15.5h1.4"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M8 10.5h5M10.5 8v5"/></>,
  halfway: <><circle cx="5" cy="17" r="2"/><circle cx="19" cy="7" r="2"/><path d="M6.8 16 17.2 8" strokeDasharray="2 2.4"/><circle cx="12" cy="12" r="2.6"/></>,
  sunrise: <><path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M12 3.5v3M5.3 7.3l2 2M18.7 7.3l-2 2M3 21h18" opacity=".7"/></>,
}

// Each list shows its first SHOWN games; a "N more" row expands the rest
const SHOWN = 4

const FOOTBALL: Game[] = [
  { name: 'Goal Map',        desc: 'Guess the club from its world map',        route: '/goal-map',         icon: I.goalmap, sheet: true },
  { name: 'Ultimate Club',   desc: 'Each club to its best stat',               route: '/minimise',         icon: I.minimise, sheet: true },
  { name: 'Perfect Player',  desc: 'Draft the perfect player, a stat a round', route: '/perfect10',        icon: I.ten, sheet: true },
  { name: 'FPL Draft',       desc: 'Draft the best FPL XI, a player a round',  route: '/fpl-draft',        icon: I.shirt },
  { name: 'Around the World in 80 Goals', desc: 'Cross the map with football knowledge', route: '/around-the-world', icon: I.globe },
  { name: 'Grid',            desc: 'A player for every row and column',       route: '/grid',             icon: I.grid,    done: gridDone },
  { name: 'Teammates',       desc: 'Guess the player from their teammates',    route: '/teammates',        icon: I.team },
  { name: 'Tenable',         desc: 'Build your own top 10 quiz',               route: '/tenables',         icon: I.ladder },
  { name: 'Bingo',           desc: 'Fill the achievement grid',                route: '/bingo',            icon: I.bingo },
  { name: 'Casino',          desc: 'Football trivia to build your stack',      route: '/blackjack',        icon: I.cards },
  { name: 'Footy Countdown', desc: 'Letters, numbers and the conundrum',       route: '/countdown',        icon: I.clock },
]

const GEOGRAPHY: Game[] = [
  { name: 'Population Circle',    desc: 'Estimate who lives inside the circle',  route: '/geo/circle',     icon: I.circle },
  { name: 'Halfway',              desc: 'The city halfway between two places',   route: '/geo/halfway',     icon: I.halfway, done: () => streakDone('halfway_streak') },
  { name: 'Population Challenge', desc: 'The city closest to the target',        route: '/geo/challenge',  icon: I.city },
  { name: 'First Light',          desc: 'Order five cities by sunrise',          route: '/geo/first-light', icon: I.sunrise, done: () => streakDone('first_light_streak') },
  { name: 'Population Guesser',   desc: 'Find the city from population clues',   route: '/geo/population', icon: I.search },
]

// Grid saves today's board under its local date; Halfway and First Light stamp their streak with today's UTC date when finished
function localDate() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function readJSON<T>(key: string): T | null {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : null } catch { return null }
}
function gridDone() {
  const d = localDate()
  return ['rarity', 'popularity'].some(m => readJSON<{ done?: boolean }>(`topbins_grid_${d}_${m}`)?.done === true)
}
function streakDone(key: string) {
  return readJSON<{ last?: string }>(key)?.last === new Date().toISOString().slice(0, 10)
}

// Football Golf dailies saved on this device today (FootballGolf keys them by the UTC date)
const GOLF_DAILIES = ['golf_daily_', 'golf_daily_drive_', 'golf_daily_putt_', 'golf_daily_chip_']
const DAILY_NAMES: [string, string][] = [['Closest to the pin', 'Closest to pin'], ['Longest drive', 'Longest drive'], ['Putting gauntlet', 'Putting'], ['Chip-on challenge', 'Chip-on']]
function golfDailiesPlayed() {
  const d = new Date().toISOString().slice(0, 10)
  return GOLF_DAILIES.filter(k => readJSON(k + d) != null)
}


function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
      strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

function Chevron() {
  return (
    <svg width="8" height="13" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1.5 1.5 5 5-5 5" /></svg>
  )
}

// The Daily 8 row: progress ring, what's next; a tap opens the popout (with the boards once all are done)
function DailyRow() {
  const { done, next, all } = useRunProgress()
  const label = next ? RUN_STEPS.find(st => st.id === next)!.label : ''
  const desc = all ? 'All 8 played. See the leaderboards' : done && done.size ? `Next: ${label}` : 'All 8 dailies, one after another'
  // Always tappable: once all 8 are played the popout lists them with a link to each leaderboard
  return (
    <button type="button" className={s.row + ' ' + s.rowBtn} aria-haspopup="dialog"
      onClick={openRunPopout}
      aria-label={all ? 'The Daily 8: all 8 played today, see the leaderboards' : `The Daily 8: ${done?.size ?? 0} of 8 played${next ? `, next ${label}` : ''}`}>
      <span className={s.ico}><RunRing played={done?.size ?? 0} all={all} /></span>
      <span className={s.rowBody}>
        <span className={s.rowName}>The Daily 8</span>
        <span className={s.rowDesc}>{desc}</span>
      </span>
      {all ? <span className={s.rowValue} data-done>Done ✓</span> : done && <span className={s.rowValue}>{done.size}/8</span>}
      <span className={s.chev}><Chevron /></span>
    </button>
  )
}

type OpenSheet = (route: string, from: SheetRect) => void
function Group({ title, games, done, onOpen }: { title: string; games: Game[]; done: Set<string>; onOpen: OpenSheet }) {
  const [open, setOpen] = useState(false)
  const hidden = games.length - SHOWN
  const shown = open || hidden <= 0 ? games : games.slice(0, SHOWN)
  return (
    <section aria-label={title}>
      <h2 className={s.groupTitle}>{title}</h2>
      <div className={s.list}>
        {shown.map(g => <Row key={g.route} game={g} done={done.has(g.route)} onOpen={onOpen} />)}
        {hidden > 0 && (
          <button type="button" className={s.row + ' ' + s.more} aria-expanded={open} onClick={() => setOpen(o => !o)}>
            <span className={s.moreLabel}>{open ? 'Show less' : `${hidden} more`}</span>
            <span className={s.chev + ' ' + s.moreChev} data-open={open || undefined}><Chevron /></span>
          </button>
        )}
      </div>
    </section>
  )
}

// Featured card demo: the same shot as the social image (Augusta 6; tee/green from AUGUSTA_POSITIONS in FootballGolf)
type Frac = [number, number]
const TEE: Frac = [0.484, 0.87], PIN: Frac = [0.448, 0.178]
const along = (k: number): Frac => [PIN[0] + (TEE[0] - PIN[0]) * k, PIN[1] + (TEE[1] - PIN[1]) * k]
const DEMO = {
  target: 177, tee: TEE, pin: PIN, land: along(0.05), rest: along(0.016),
  // Career PL goals from player_seasons (Dec 2026): 97 + 61 + 17 = 175, two short = on the green.
  // Target 177, not 180: 180 is the perfect score in football darts games.
  q: 'Goals by African players',
  picks: [['Adebayor', 97], ['Yaya Touré', 61], ['Michael Essien', 17]] as [string, number][],
}
const DEMO_TOTAL = DEMO.picks.reduce((a, [, v]) => a + v, 0)
const at = (f: Frac): CSSProperties => ({ left: `${f[0] * 100}%`, top: `${f[1] * 100}%` })

function Row({ game, done, onOpen }: { game: Game; done: boolean; onOpen: OpenSheet }) {
  const inner = <>
    <span className={s.ico}><Icon>{game.icon}</Icon></span>
    <span className={s.rowBody}>
      <span className={s.rowName}>{game.name}</span>
      <span className={s.rowDesc}>{game.desc}</span>
    </span>
    {done && <span className={s.rowValue} data-done>Done ✓</span>}
    <span className={s.chev}><Chevron /></span>
  </>
  if (game.sheet) return (
    <button type="button" className={s.row + ' ' + s.rowBtn} aria-haspopup="dialog"
      onClick={e => { const r = e.currentTarget.getBoundingClientRect(); onOpen(game.route, { top: r.top, left: r.left, width: r.width, height: r.height }) }}>
      {inner}
    </button>
  )
  return (
    <GameCard bare slug={game.route.slice(1)}>
      <Link className={s.row} href={game.route}>
        <span className={s.ico}><Icon>{game.icon}</Icon></span>
        <span className={s.rowBody}>
          <span className={s.rowName}>{game.name}</span>
          <span className={s.rowDesc}>{game.desc}</span>
        </span>
        {done && <span className={s.rowValue} data-done>Done ✓</span>}
        <span className={s.chev}><Chevron /></span>
      </Link>
    </GameCard>
  )
}

export default function LandingPage() {
  // Read on mount only: the server render can't see this device's saved games
  const [done, setDone] = useState<Set<string>>(new Set())
  const [sheet, setSheet] = useState<{ route: string; from: SheetRect } | null>(null)
  const router = useRouter()
  const openSheet: OpenSheet = (route, from) => setSheet({ route, from })
  const lobby = sheet ? LOBBIES[sheet.route] : null
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setDone(new Set([...[...FOOTBALL, ...GEOGRAPHY].filter(g => g.done?.()).map(g => g.route), ...golfDailiesPlayed()])) }, [])

  return (
    <>
      <div className={s.lp}>

        {/* ── Wordmark ──────────────────────────────────────────── */}
        <header className={s.top}>
          <div className={s.wordmark}><Wordmark size={26} /></div>
        </header>

        {/* ── Daily challenges: The Daily 8, all all 8 dailies ── */}
        <section className={s.band} aria-label="Daily challenges">
          <h2 className={s.groupTitle + ' ' + s.bandFirst}>Daily challenges</h2>
          <div className={s.list}><DailyRow /></div>
        </section>

        <div className={s.band}><h2 className={s.groupTitle + ' ' + s.bandTitle}>Featured game</h2></div>

        {/* ── Featured game: one link; hole + ball flight + a real question (same as the social image) ── */}
        <GameCard bare slug="football-golf">
        <Link href="/football-golf" className={s.feat} aria-label="Play Football Golf">
          <div className={s.featBody}>
            <h1 className={s.featName}>Football{' '}<br />Golf</h1>
            <p className={s.featDesc}>Golf, played with<br className={s.phoneBr} /> football stats.<span className={s.featDescMore}> Pick up to three players per shot, challenge your friends.</span></p>
            <ul className={s.featDaily} aria-label="Today's dailies">
              {DAILY_NAMES.map(([long, short], i) => (
                <li key={long} data-done={done.has(GOLF_DAILIES[i]) || undefined}>
                  <i aria-hidden="true" /><span className={s.dLong}>{long}</span><span className={s.dShort}>{short}</span>
                  <span className={s.srOnly}>{done.has(GOLF_DAILIES[i]) ? ', played' : ''}</span>
                </li>
              ))}
            </ul>
            <span className={s.btnPlay}>Tee off →</span>
          </div>

          <div className={s.featCourse} aria-hidden="true">
            <div className={s.hole}>
              <img src="/holes/augusta/hole_06.png?v=21" alt="" />
              <span className={s.pt} style={at(DEMO.pin)}>
                <svg className={s.pin} width="18" height="26" viewBox="0 0 15 22">
                  <circle cx={3} cy={19} r={2.8} fill="#0a0f1e" />
                  <line x1={3} y1={19} x2={3} y2={2} stroke="rgba(255,255,255,0.7)" strokeWidth={0.7} />
                  <polygon points="3,2 14,6 3,11" fill="#dc2626" />
                </svg>
              </span>
              <span className={s.flight} style={{
                '--tx': DEMO.tee[0], '--ty': DEMO.tee[1], '--lx': DEMO.land[0], '--ly': DEMO.land[1],
                '--rx': DEMO.rest[0], '--ry': DEMO.rest[1],
              } as CSSProperties}>
                <span className={s.pt}><span className={s.ballShadow} /><span className={s.ball} /></span>
              </span>
            </div>
          </div>

          <div className={s.preview} aria-hidden="true">
            <div className={s.pvHead}>
              <span className={s.pvTarget}><small>Target</small><b>{DEMO.target}</b></span>
              <span className={s.pvQ}>{DEMO.q}</span>
            </div>
            {DEMO.picks.map(([n, v]) => (
              <div key={n} className={s.pvPick}><span>{n}</span><b>{v}</b></div>
            ))}
            <div className={s.pvResult}>
              <span className={s.pvBar}><i style={{ width: `${Math.round(DEMO_TOTAL / DEMO.target * 100)}%` }} /></span>
              <span>{DEMO_TOTAL} yds · <em>on the green</em> ⛳</span>
            </div>
          </div>
        </Link>
        </GameCard>

        {/* ── Games: Football and Geography side by side on desktop, stacked on phones ── */}
        <div className={s.games}>
          <Group title="Football" games={FOOTBALL} done={done} onOpen={openSheet} />
          <Group title="Geography" games={GEOGRAPHY} done={done} onOpen={openSheet} />
        </div>

        {sheet && lobby && (
          <GrowSheet from={sheet.from} title={lobby.title} sub={lobby.sub} onClose={() => setSheet(null)}>
            <lobby.Lobby embedded={{ onPlay: (mode?: string) => router.push(`${sheet.route}?play=${typeof mode === "string" ? mode : 1}`) }} />
          </GrowSheet>
        )}

        {/* The Daily 8 popout, once a London day (kept off an open game card) */}
        {!sheet && <RunPopout />}

        {/* ── Footer ───────────────────────────────────────────── */}
        <footer>
          <div className={s.footer}>
            <Wordmark size={15} muted />
            <nav className={s.footerLinks} aria-label="Footer navigation">
              <a href="/football-golf">Football Golf</a>
              <a href="/around-the-world">Around the World</a>
              <a href="/geo/circle">Population Circle</a>
            </nav>
          </div>
        </footer>

      </div>
    </>
  )
}
