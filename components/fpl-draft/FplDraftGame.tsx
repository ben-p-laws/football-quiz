'use client'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Page, Title, Group, Row, HowTo, Icon, k } from '@/components/ui/kit'
import d from './FplDraft.module.css'
import { supabase } from '@/lib/supabase'
import PitchView, { pitchName, type PitchSlot } from './PitchView'
import SquadPanel from './SquadPanel'
import type { FplPlayer } from './PlayerCard'

// ── Types ───────────────────────────────────────────────────────────────────

type Position = FplPlayer['position']
type Formation = readonly [number, number, number, number] // GKP, DEF, MID, FWD

const FORMATIONS: Formation[] = [
  [1, 3, 4, 3],
  [1, 3, 5, 2],
  [1, 4, 4, 2],
  [1, 4, 5, 1],
  [1, 4, 3, 3],
  [1, 5, 4, 1],
  [1, 5, 3, 2],
]

type TeamSeason = { team: string; season: string }
type GameState = 'loading' | 'name-entry' | 'no-data' | 'lobby' | 'spinning' | 'playing' | 'end'
type LeaderboardEntry = { device_id: string; name: string; best_score: number }

const LS_NAME = 'fpl_draft_name'
const LS_DEVICE_ID = 'fpl_draft_device_id'
const LS_BEST = 'fpl_draft_best'

// ── Utilities ───────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function makeDeviceId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function countByPosition(players: FplPlayer[]): Record<Position, number> {
  const c: Record<Position, number> = { GKP: 0, DEF: 0, MID: 0, FWD: 0 }
  for (const p of players) c[p.position]++
  return c
}

/**
 * Given the current picks, return which positions are still allowed for the
 * next pick. A position is allowed iff there exists a valid formation that
 * already matches the existing picks and lets us put another player in that
 * position without exceeding the formation's count for that position.
 *
 * Remaining slots after this pick = 10 - (current count). We also need enough
 * room left over for the other positions in some formation.
 */
function allowedPositions(picks: FplPlayer[]): Record<Position, boolean> {
  const counts = countByPosition(picks)
  const remainingTotal = 11 - picks.length
  const out: Record<Position, boolean> = { GKP: false, DEF: false, MID: false, FWD: false }
  if (remainingTotal <= 0) return out

  for (const pos of ['GKP', 'DEF', 'MID', 'FWD'] as Position[]) {
    const tentative: Record<Position, number> = { ...counts, [pos]: counts[pos] + 1 }
    // Need at least one formation where every position's count is still <= formation's
    // requirement, AND the total picks (including tentative) <= 11.
    const fits = FORMATIONS.some(([g, d, m, f]) =>
      tentative.GKP <= g &&
      tentative.DEF <= d &&
      tentative.MID <= m &&
      tentative.FWD <= f
    )
    if (fits) out[pos] = true
  }
  return out
}



// Always emit max possible slots — PitchView trims based on viable formations
const MAX_SLOTS: Record<Position, number> = { GKP: 1, DEF: 5, MID: 5, FWD: 3 }

function buildSlots(picks: FplPlayer[], revealAll = false): PitchSlot[] {
  const byPos: Record<Position, FplPlayer[]> = { GKP: [], DEF: [], MID: [], FWD: [] }
  for (const p of picks) byPos[p.position].push(p)
  const slots: PitchSlot[] = []
  for (const pos of ['GKP', 'DEF', 'MID', 'FWD'] as Position[]) {
    for (let i = 0; i < MAX_SLOTS[pos]; i++) {
      const player = byPos[pos][i] ?? null
      slots.push({ position: pos, player, revealed: revealAll && !!player })
    }
  }
  return slots
}

// ── Round selection ─────────────────────────────────────────────────────────

function pickRounds(allPlayers: FplPlayer[]): TeamSeason[] {
  const seen = new Set<string>()
  const combos: TeamSeason[] = []
  for (const p of allPlayers) {
    const key = `${p.team}|${p.season}`
    if (seen.has(key)) continue
    seen.add(key)
    combos.push({ team: p.team, season: p.season })
  }
  // Pick 11 with no team appearing twice (different seasons of same club excluded)
  const shuffled = shuffle(combos)
  const seenTeam = new Set<string>()
  const result: TeamSeason[] = []
  for (const combo of shuffled) {
    if (seenTeam.has(combo.team)) continue
    seenTeam.add(combo.team)
    result.push(combo)
    if (result.length >= 11) break
  }
  return result
}

// ── Component ───────────────────────────────────────────────────────────────

export default function FplDraftGame() {
  const router = useRouter()
  const [state, setState] = useState<GameState>('loading')
  const [howOpen, setHowOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [allPlayers, setAllPlayers] = useState<FplPlayer[]>([])
  const [rounds, setRounds] = useState<TeamSeason[]>([])
  const [picks, setPicks] = useState<FplPlayer[]>([])
  const [pickedNames, setPickedNames] = useState<Set<string>>(new Set())
  const [roundIdx, setRoundIdx] = useState(0)
  const [name, setName] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [deviceId, setDeviceId] = useState<string>('')
  const [best, setBest] = useState<number | null>(null)
  const [newBest, setNewBest] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [spinDisplay, setSpinDisplay] = useState<TeamSeason | null>(null)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null)
  const allCombosRef = React.useRef<TeamSeason[]>([])

  // ── Initial load: data + name/device ──
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch('/data/fpl-players.json', { cache: 'no-cache' })
        const json = await res.json() as { players: FplPlayer[] }
        if (cancelled) return
        setAllPlayers(json.players ?? [])

        // localStorage
        const storedName = localStorage.getItem(LS_NAME) ?? ''
        let storedDevice = localStorage.getItem(LS_DEVICE_ID)
        if (!storedDevice) {
          storedDevice = makeDeviceId()
          localStorage.setItem(LS_DEVICE_ID, storedDevice)
        }
        const storedBest = Number(localStorage.getItem(LS_BEST) ?? '0') || 0
        setDeviceId(storedDevice)
        setBest(storedBest || null)

        if ((json.players ?? []).length === 0) {
          setState('no-data')
          return
        }
        // pre-build all combos for slot machine
        const seen = new Set<string>()
        const combos: TeamSeason[] = []
        for (const p of json.players) {
          const key = `${p.team}|${p.season}`
          if (!seen.has(key)) { seen.add(key); combos.push({ team: p.team, season: p.season }) }
        }
        allCombosRef.current = combos

        if (!storedName) {
          setState('name-entry')
        } else {
          setName(storedName)
          // pass players directly — allPlayers state update hasn't flushed yet
          const newRounds = pickRounds(json.players)
          setRounds(newRounds)
          setState('lobby')
        }
      } catch (err) {
        console.error(err)
        if (!cancelled) setState('no-data')
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  // Fetch leaderboard whenever lobby is shown
  useEffect(() => {
    if (state !== 'lobby' && state !== 'name-entry') return
    supabase
      .from('fpl_draft_leaderboard')
      .select('device_id, name, best_score')
      .order('best_score', { ascending: false })
      .limit(10)
      .then(({ data }) => { setLeaderboard((data ?? []) as LeaderboardEntry[]) })
  }, [state])

  const startGame = useCallback((players?: FplPlayer[]) => {
    const pool = players ?? allPlayers
    const newRounds = pickRounds(pool)
    setRounds(newRounds)
    setPicks([])
    setPickedNames(new Set())
    setRoundIdx(0)
    setNewBest(false)
    setRevealedCount(0)
    setState('lobby')
  }, [allPlayers])

  const beginRound = useCallback((roundIndex: number, roundList: TeamSeason[]) => {
    const target = roundList[roundIndex]
    if (!target) return
    const combos = allCombosRef.current
    setState('spinning')
    setSpinDisplay(combos[0] ?? target)
    let ticks = 0
    const totalTicks = 11
    const spin = () => {
      ticks++
      if (ticks < totalTicks) {
        const random = combos[Math.floor(Math.random() * combos.length)]
        setSpinDisplay(random)
        const delay = ticks < 7 ? 40 : ticks < 10 ? 70 : 130
        setTimeout(spin, delay)
      } else {
        setSpinDisplay(target)
        setTimeout(() => setState('playing'), 250)
      }
    }
    setTimeout(spin, 40)
  }, [])


  function restartNow() {
    const r = pickRounds(allPlayers)
    setRounds(r); setPicks([]); setPickedNames(new Set()); setRoundIdx(0); setNewBest(false); setRevealedCount(0); setMenuOpen(false)
    beginRound(0, r)
  }

  // ── Current round data ──
  const currentRound = rounds[roundIdx]
  const pickedIds = useMemo(() => new Set(picks.map(p => p.id)), [picks])
  const allowed = useMemo(() => allowedPositions(picks), [picks])

  const currentSquad = useMemo(() => {
    if (!currentRound) return []
    return allPlayers.filter(p => p.team === currentRound.team && p.season === currentRound.season)
  }, [allPlayers, currentRound])

  function handlePick(player: FplPlayer) {
    if (state !== 'playing') return
    if (pickedIds.has(player.id)) return
    if (pickedNames.has(player.name.toLowerCase())) return
    if (!allowed[player.position]) return
    const nextPicks = [...picks, player]
    setPicks(nextPicks)
    setPickedNames(prev => new Set([...prev, player.name.toLowerCase()]))
    if (nextPicks.length >= 11) {
      finishGame(nextPicks)
    } else {
      const nextIdx = roundIdx + 1
      setRoundIdx(nextIdx)
      beginRound(nextIdx, rounds)
    }
  }

  // ── End game ──
  const totalScore = useMemo(() => picks.reduce((s, p) => s + p.fpl_points, 0), [picks])

  function finishGame(finalPicks: FplPlayer[]) {
    const total = finalPicks.reduce((s, p) => s + p.fpl_points, 0)
    const prevBest = Number(localStorage.getItem(LS_BEST) ?? '0') || 0
    const isNewBest = total > prevBest
    if (isNewBest) {
      localStorage.setItem(LS_BEST, String(total))
      setBest(total)
    }
    setNewBest(isNewBest)
    setMenuOpen(false)
    setState('end')

    // Animate reveal
    setRevealedCount(0)
    let i = 0
    // Lowest scorer first, biggest haul last: a beat longer before the final one
    const tick = () => {
      i++
      setRevealedCount(i)
      if (i < finalPicks.length) setTimeout(tick, i === finalPicks.length - 1 ? 900 : 420)
    }
    setTimeout(tick, 600)

    // Fetch leaderboard early (before upsert so it shows quickly)
    supabase
      .from('fpl_draft_leaderboard')
      .select('device_id, name, best_score')
      .order('best_score', { ascending: false })
      .limit(10)
      .then(({ data }) => { setLeaderboard((data ?? []) as LeaderboardEntry[]) })

    // Persist to leaderboard (best only)
    void persistScore(total, isNewBest, prevBest)
  }

  async function persistScore(score: number, isNewBest: boolean, prevBest: number) {
    if (!name || !deviceId) return
    setSubmitting(true)
    try {
      // Read existing row to avoid overwriting a higher score for this device.
      const { data: existing } = await supabase
        .from('fpl_draft_leaderboard')
        .select('best_score')
        .eq('device_id', deviceId)
        .maybeSingle()
      const existingBest = (existing && typeof existing.best_score === 'number') ? existing.best_score : prevBest
      if (score <= existingBest && !isNewBest) {
        return
      }
      const bestToStore = Math.max(score, existingBest)
      await supabase
        .from('fpl_draft_leaderboard')
        .upsert(
          {
            device_id: deviceId,
            name,
            best_score: bestToStore,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'device_id' }
        )
      // Refresh leaderboard after upsert so user's new score appears
      const { data } = await supabase
        .from('fpl_draft_leaderboard')
        .select('device_id, name, best_score')
        .order('best_score', { ascending: false })
        .limit(10)
      setLeaderboard((data ?? []) as LeaderboardEntry[])
    } catch (err) {
      console.error('leaderboard upsert', err)
    } finally {
      setSubmitting(false)
    }
  }

  // ── Share ──
  // Replace with the URL of the pinned @topbinsfooty tweet once live
  const TOPBINS_TWEET_URL = 'https://x.com/TopBins_Footy/status/2067538417735578062?s=20'

  function buildShareText() {
    return `Ultimate FPL draft, ${totalScore} total.\nChallenge me at topbinsfooty.com/fpl-draft\n#football #worldcup2026 #soccer`
  }
  function handleWhatsApp() {
    const text = buildShareText()
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`
    window.open(url, '_blank', 'noopener')
  }
  function handleRetweet() {
    window.open(TOPBINS_TWEET_URL, '_blank', 'noopener')
  }

  // ── Render ──
  if (state === 'loading') {
    return <Page><Title title="FPL Draft" sub="Loading the squads…" /></Page>
  }

  if (state === 'no-data') {
    return <Page><Title title="FPL Draft" sub="We're still loading the squads. Pop back shortly and you'll be drafting your ultimate XI." /></Page>
  }

  // Lobby (and first-time name entry): Minimise design language
  if (state === 'name-entry' || state === 'lobby') {
    const needName = state === 'name-entry' || !name
    const play = () => {
      if (needName) {
        const n = nameInput.trim()
        if (!n) return
        localStorage.setItem(LS_NAME, n); setName(n)
      }
      const r = rounds.length && state === 'lobby' ? rounds : pickRounds(allPlayers)
      if (r !== rounds) { setRounds(r); setPicks([]); setPickedNames(new Set()); setRoundIdx(0); setNewBest(false); setRevealedCount(0) }
      beginRound(0, r)
    }
    const myIdx = leaderboard ? leaderboard.findIndex(e => e.device_id === deviceId) : -1
    return (
      <Page>
        <Title title="FPL Draft" sub="Eleven rounds, a random team and season each time. Pick one player per round and build the highest-scoring XI." />
        <section className={k.hero} aria-label="New draft">
          <div className={d.slot} aria-hidden="true">
            <span className={k.eyebrow}>Round 1 of 11</span>
            <span className={d.slotTeam}>Arsenal</span>
            <span className={d.slotSeason}>2003/04</span>
          </div>
          <div className={k.heroFoot}>
            {needName
              ? <input className={k.input} value={nameInput} onChange={e => setNameInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && play()} maxLength={20} placeholder="Your name, e.g. Big Sam" aria-label="Your name" style={{ flex: 1, minWidth: 0 }} />
              : <div className={k.heroText}>Playing as <b style={{ color: '#fff' }}>{name}</b>{best ? ` · best ${best}` : ''}</div>}
            <button type="button" className={k.btn} onClick={play} disabled={needName && !nameInput.trim()}>Draft</button>
          </div>
        </section>
        <Group label="Rules">
          <HowTo open={howOpen} onToggle={() => setHowOpen(v => !v)}>
            <p>Each round a slot machine lands on a Premier League team and season. Pick one player from that squad.</p>
            <p>Formation rules apply: you must finish with a valid XI, so positions close as you fill them.</p>
            <p>Points stay hidden until the end, then your XI is revealed one by one. Highest total wins.</p>
          </HowTo>
          {best ? <Row icon="trophy" label="Your best" value={best} /> : null}
        </Group>
        <h2 className={k.sec}>Leaderboard{myIdx >= 0 ? ` · you're #${myIdx + 1}` : ''}</h2>
        <div className={k.group + ' ' + k.lbCompact}>
          {leaderboard === null && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>Loading…</span></div>}
          {leaderboard?.length === 0 && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>No entries yet. You could be first.</span></div>}
          {leaderboard?.slice(0, 10).map((e, i) => {
            const me = e.device_id === deviceId
            return <div key={e.device_id} className={k.row + (me ? ' ' + k.me : '')}>
              <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
              <span className={k.rowT}>{e.name}</span>
              <span className={k.rowV} data-me={me || undefined}>{e.best_score}</span>
            </div>
          })}
        </div>
      </Page>
    )
  }

  // ── Full time ───────────────────────────────────────────────────────────
  if (state === 'end') {
    const endSlots = buildSlots(picks, true)
    // Reveal order: ascending points, so the XI builds to its best pick
    const order = picks.map((p, i) => ({ id: p.id, pts: p.fpl_points, i })).sort((a, b) => a.pts - b.pts || b.i - a.i)
    const rank = new Map(order.map((o, r) => [o.id, r]))
    const revealComplete = revealedCount >= picks.length
    const starId = order.length ? order[order.length - 1].id : null
    let shownTotal = 0
    const slotsForDisplay = endSlots.map((s) => {
      if (!s.player) return s
      const revealed = (rank.get(s.player.id) ?? 0) < revealedCount
      if (revealed) shownTotal += s.player.fpl_points
      return { ...s, revealed, star: revealComplete && s.player.id === starId }
    })
    const c = countByPosition(picks)
    const shape = `${c.DEF}-${c.MID}-${c.FWD}`
    // Pick by pick: what you took, and the best player you could have taken that round
    const review = picks.map((p, i) => {
      const r = rounds[i]
      const before = picks.slice(0, i)
      const ok = allowedPositions(before)
      const takenNames = new Set(before.map(x => x.name.toLowerCase()))
      const options = r ? allPlayers.filter(x => x.team === r.team && x.season === r.season && ok[x.position] && !takenNames.has(x.name.toLowerCase())) : []
      const top = options.reduce<FplPlayer | null>((m, x) => (!m || x.fpl_points > m.fpl_points ? x : m), null)
      return { p, top }
    })
    const bestPick = picks.reduce<FplPlayer | null>((m, p) => (!m || p.fpl_points > m.fpl_points ? p : m), null)
    const perfect = review.filter(r => r.top && r.top.id === r.p.id).length
    const left = review.reduce((sum, r) => sum + (r.top ? r.top.fpl_points - r.p.fpl_points : 0), 0)
    const myIdx = leaderboard ? leaderboard.findIndex(e => e.device_id === deviceId) : -1

    return (
      <Page>
        <div className={k.hud}>
          <div className={k.hudMain}>
            <div className={k.hudStep}>Full time · FPL Draft</div>
            <div className={k.hudLine} aria-live="polite">
              <span className={k.hudScore}><span key={shownTotal} className={revealedCount > 0 ? d.tick : undefined}>{shownTotal}</span><span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,.35)' }}> pts</span></span>
              <span className={k.hudPb} style={newBest && revealComplete ? { color: '#4ade80' } : undefined}>
                {!revealComplete ? 'counting…' : newBest ? 'new best' : best ? `best ${best}` : ''}{submitting ? ' · saving' : ''}
              </span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 8 }}><PitchView slots={slotsForDisplay} showPoints pill={shape} /></div>

        {revealComplete && <>
          <div className={d.pair}>
            <div className={d.card + ' ' + d.tile}>
              <div className={d.tileT}>Best pick</div>
              <div className={d.tileBig}>{bestPick?.fpl_points ?? 0}</div>
              <div className={d.tileSub}>{bestPick?.name}</div>
            </div>
            <div className={d.card + ' ' + d.tile}>
              <div className={d.tileT}>Left on the table</div>
              <div className={d.tileBig}>{left}</div>
              <div className={d.tileSub}>{perfect} of 11 were the best</div>
            </div>
          </div>

          <div className={d.actions}>
            <button type="button" className={k.btn} onClick={restartNow}>Draft again</button>
            <button type="button" className={k.btn + ' ' + k.btnGhost} onClick={handleWhatsApp}>Share</button>
          </div>

          <h2 className={d.sec}>Pick by pick</h2>
          <div className={d.group}>
            {review.map(({ p, top }) => (
              <div key={p.id} className={d.row + ' ' + d.reviewRow}>
                <span className={d.rowT}>
                  {p.name}
                  <span className={d.rowSub}>
                    {p.team} {p.season} · {top && top.id !== p.id ? <>missed <b>{pitchName(top.name)} {top.fpl_points}</b></> : 'the best on offer'}
                  </span>
                </span>
                <span className={d.rowPts}>{p.fpl_points}</span>
              </div>
            ))}
          </div>

          <h2 className={d.sec}>Leaderboard{myIdx >= 0 ? ` · you're #${myIdx + 1}` : ''}</h2>
          <div className={k.group + ' ' + k.lbCompact}>
            {leaderboard === null && <div className={k.row}><span className={k.rowT} style={{ color: 'rgba(255,255,255,.5)' }}>Loading…</span></div>}
            {leaderboard?.slice(0, 10).map((e, i) => {
              const me = e.device_id === deviceId
              return <div key={e.device_id} className={k.row + (me ? ' ' + k.me : '')}>
                <span className={k.pos} data-top={i < 3 || undefined}>{i + 1}</span>
                <span className={k.rowT}>{e.name}</span>
                <span className={k.rowV} data-me={me || undefined}>{e.best_score}</span>
              </div>
            })}
            {leaderboard && myIdx < 0 && <div className={k.row + ' ' + k.me}>
              <span className={k.pos}>20+</span><span className={k.rowT}>{name || 'You'}</span><span className={k.rowV} data-me>{totalScore}</span>
            </div>}
          </div>
          <Group>
            <Row icon="trophy" label="Full leaderboard" chevron onClick={() => router.push('/fpl-draft/leaderboard')} />
            <Row icon="share" label="Post on X" chevron onClick={handleRetweet} />
          </Group>
        </>}
      </Page>
    )
  }

  // ── Drafting ────────────────────────────────────────────────────────────
  const slots = buildSlots(picks, false)
  const spinning = state === 'spinning'
  const shown = spinning ? spinDisplay : currentRound

  return (
    <Page>
      <div className={k.hud}>
        <div className={k.hudMain}>
          <div className={k.hudStep}>{name ? `${name} · ` : ''}FPL Draft</div>
          <div className={k.hudLine}><span className={k.hudScore}>Pick {Math.min(roundIdx + 1, 11)}<span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,.35)' }}> of 11</span></span>{best ? <span className={k.hudPb}>best {best}</span> : null}</div>
        </div>
        <button type="button" className={k.restartBtn} onClick={restartNow} aria-label="Restart"><span className={k.restartIco}><Icon name="restart" size={17} /></span>Restart</button>
        <div className={k.menuWrap}>
          <button type="button" className={k.menuBtn} aria-label="More" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><Icon name="dots" /></button>
          {menuOpen && <div className={k.menu}>
            <Row icon="trophy" label="Leaderboard" onClick={() => router.push('/fpl-draft/leaderboard')} />
            <Row icon="list" label="Back to lobby" onClick={() => { setMenuOpen(false); startGame() }} />
          </div>}
        </div>
      </div>

      <div className={d.pitchWrap}>
        <PitchView slots={slots} newId={picks[picks.length - 1]?.id} pill={`${picks.length} of 11`} />
      </div>

      <SquadPanel
        key={roundIdx}
        team={shown?.team ?? ''}
        season={shown?.season ?? ''}
        round={roundIdx + 1}
        spinning={spinning || !currentRound}
        squad={currentSquad}
        pickedIds={pickedIds}
        pickedNames={pickedNames}
        allowedPositions={allowed}
        onPick={handlePick}
      />
    </Page>
  )
}
