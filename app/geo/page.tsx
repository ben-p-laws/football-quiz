'use client'

import { useRouter } from 'next/navigation'

export default function GeoPage() {
  const router = useRouter()

  const s = {
    page: { background: '#0a0f1e', minHeight: '100vh', fontFamily: 'inherit' } as React.CSSProperties,
    inner: { maxWidth: 560, margin: '0 auto', padding: '0 20px' } as React.CSSProperties,
    header: { padding: '20px 0 16px', borderBottom: '1px solid #1e2d4a' } as React.CSSProperties,
    h1: { fontSize: 22, fontWeight: 900, color: 'white', margin: '0 0 4px', letterSpacing: '-0.5px' } as React.CSSProperties,
    sub: { fontSize: 12, color: '#4a5568', margin: 0 } as React.CSSProperties,
    card: { background: '#111827', border: '1px solid #1e2d4a', borderRadius: 14, overflow: 'hidden', cursor: 'pointer', transition: 'border-color 0.15s', marginTop: 16 } as React.CSSProperties,
  }

  return (
    <div style={s.page}>

      <div style={s.inner}>
        <div style={s.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 2 }}>
            <a href="/" style={{ color: '#4a5568', textDecoration: 'none', fontSize: 20, lineHeight: 1 }}>←</a>
            <h1 style={s.h1}>Geography Games</h1>
          </div>
          <p style={s.sub}>Test your knowledge of the world</p>
        </div>

        {/* Halfway card (daily) */}
        <div
          data-testid="geo-card-halfway"
          style={s.card}
          onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = '#dc2626'}
          onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = '#1e2d4a'}
          onClick={() => router.push('/geo/halfway')}
        >
          <div style={{ padding: '16px 18px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: 'white' }}>Halfway</div>
              <span style={{ fontSize: 10, fontWeight: 800, color: '#0a0f1e', background: '#22c55e', borderRadius: 999, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>New · Daily</span>
            </div>
            <div style={{ fontSize: 12, color: '#8899bb', marginBottom: 12 }}>
              Name the city halfway between two places. 5 pairs a day
            </div>

            {/* Preview */}
            <div style={{ background: '#0a0f1e', borderRadius: 10, padding: '12px 14px' }}>
              <svg width="100%" height="64" viewBox="0 0 300 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M20 52 Q150 -14 280 48" stroke="#60a5fa" strokeWidth="3" fill="none" strokeLinecap="round"/>
                <circle cx="20" cy="52" r="6" fill="#60a5fa" stroke="white" strokeWidth="2"/>
                <circle cx="280" cy="48" r="6" fill="#60a5fa" stroke="white" strokeWidth="2"/>
                <circle cx="150" cy="17" r="7" fill="#dc2626" stroke="white" strokeWidth="2"/>
                <text x="20" y="40" fill="white" fontSize="12" fontWeight="800" textAnchor="start">London</text>
                <text x="280" y="36" fill="white" fontSize="12" fontWeight="800" textAnchor="end">Tokyo</text>
                <text x="150" y="60" fill="#8899bb" fontSize="12" fontWeight="700" textAnchor="middle">halfway = ?</text>
              </svg>
            </div>
          </div>

          <div style={{ background: '#dc2626', padding: '11px 18px', textAlign: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: 'white' }}>Play today&apos;s Halfway →</span>
          </div>
        </div>

        {/* First Light card (daily) */}
        <div
          data-testid="geo-card-first-light"
          style={s.card}
          onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = '#dc2626'}
          onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = '#1e2d4a'}
          onClick={() => router.push('/geo/first-light')}
        >
          <div style={{ padding: '16px 18px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: 'white' }}>First Light</div>
              <span style={{ fontSize: 10, fontWeight: 800, color: '#0a0f1e', background: '#22c55e', borderRadius: 999, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>New · Daily</span>
            </div>
            <div style={{ fontSize: 12, color: '#8899bb', marginBottom: 12 }}>
              Put five cities in the order the sun rises today. 3 sets a day
            </div>

            {/* Preview */}
            <div style={{ background: '#0a0f1e', borderRadius: 10, padding: '12px 14px' }}>
              <svg width="100%" height="64" viewBox="0 0 300 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="0" y="0" width="150" height="64" fill="#020617" opacity="0.8"/>
                <line x1="150" y1="0" x2="150" y2="64" stroke="#fde68a" strokeWidth="2" opacity="0.7"/>
                <circle cx="40" cy="22" r="7" fill="#64748b" stroke="white" strokeWidth="2"/>
                <circle cx="105" cy="44" r="7" fill="#64748b" stroke="white" strokeWidth="2"/>
                <circle cx="185" cy="24" r="7" fill="#facc15" stroke="white" strokeWidth="2"/>
                <circle cx="235" cy="14" r="7" fill="#facc15" stroke="white" strokeWidth="2"/>
                <circle cx="275" cy="30" r="7" fill="#facc15" stroke="white" strokeWidth="2"/>
                <text x="228" y="58" fill="#8899bb" fontSize="11" fontWeight="700" textAnchor="middle">sunrise order = ?</text>
              </svg>
            </div>
          </div>

          <div style={{ background: '#dc2626', padding: '11px 18px', textAlign: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: 'white' }}>Play today&apos;s First Light →</span>
          </div>
        </div>

        {/* Population Guesser card */}
        <div
          style={s.card}
          onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = '#dc2626'}
          onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = '#1e2d4a'}
          onClick={() => router.push('/geo/population')}
        >
          <div style={{ padding: '16px 18px 14px' }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'white', marginBottom: 3 }}>Population Guesser</div>
            <div style={{ fontSize: 12, color: '#8899bb', marginBottom: 12 }}>
              Find the city with the closest population to the target
            </div>

            {/* Preview */}
            <div style={{ background: '#0a0f1e', borderRadius: 10, padding: '12px 14px', marginBottom: 10 }}>
              <div style={{ fontSize: 11, color: '#4a5568', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>Target city</div>
              <div style={{ fontSize: 20, fontWeight: 900, color: 'white' }}>Madrid</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#dc2626' }}>3,305,000</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {[
                { city: 'Buenos Aires', country: 'Argentina', pop: '2,890,151', rank: 2, pct: '-12.5%', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.4)' },
                { city: 'Rome',         country: 'Italy',     pop: '2,756,000', rank: 4, pct: '-16.6%', color: '#eab308', bg: 'rgba(234,179,8,0.1)',  border: 'rgba(234,179,8,0.4)'  },
                { city: 'Detroit',      country: 'USA',       pop: '670,031',   rank: 98, pct: '-79.7%', color: '#ef4444', bg: 'rgba(239,68,68,0.1)',  border: 'rgba(239,68,68,0.35)' },
              ].map(r => (
                <div key={r.city} style={{ background: r.bg, border: `1px solid ${r.border}`, borderRadius: 8, padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ minWidth: 32, textAlign: 'center' }}>
                    <div style={{ fontSize: 8, fontWeight: 700, color: r.color, textTransform: 'uppercase' }}>rank</div>
                    <div style={{ fontSize: 13, fontWeight: 900, color: r.color }}>#{r.rank}</div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'white' }}>{r.city}</div>
                    <div style={{ fontSize: 10, color: '#8899bb' }}>{r.country}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'white' }}>{r.pop}</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: r.color }}>{r.pct}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: '#dc2626', padding: '11px 18px', textAlign: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: 'white' }}>Play Population Guesser →</span>
          </div>
        </div>

        {/* Population Challenge card */}
        <div
          style={s.card}
          onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = '#dc2626'}
          onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = '#1e2d4a'}
          onClick={() => router.push('/geo/challenge')}
        >
          <div style={{ padding: '16px 18px 14px' }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'white', marginBottom: 3 }}>Population Challenge</div>
            <div style={{ fontSize: 12, color: '#8899bb', marginBottom: 12 }}>
              10 rounds, one guess each — lowest total rank wins
            </div>

            {/* Preview */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {/* Progress bar preview */}
              <div style={{ marginBottom: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 10, color: '#8899bb' }}>Round 4 / 10</span>
                  <span style={{ fontSize: 10, color: '#4a5568' }}>Score: <span style={{ color: 'white' }}>312</span></span>
                </div>
                <div style={{ height: 3, background: '#1e2d4a', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: '30%', background: '#dc2626', borderRadius: 4 }} />
                </div>
              </div>
              {[
                { round: 1, target: 'Berlin', guess: 'Munich', rank: 3, color: '#22c55e', bg: 'rgba(34,197,94,0.1)', border: 'rgba(34,197,94,0.3)' },
                { round: 2, target: 'Lagos',  guess: 'Cairo',  rank: 18, color: '#eab308', bg: 'rgba(234,179,8,0.08)', border: 'rgba(234,179,8,0.3)' },
                { round: 3, target: 'Denver', guess: 'Oslo',   rank: 142, color: '#ef4444', bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.25)' },
              ].map(r => (
                <div key={r.round} style={{ background: r.bg, border: `1px solid ${r.border}`, borderRadius: 7, padding: '7px 10px', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 10, color: '#4a5568', width: 18 }}>R{r.round}</span>
                  <span style={{ fontSize: 11, color: '#8899bb', flex: 1 }}>{r.target}</span>
                  <span style={{ fontSize: 11, color: 'white' }}>→ {r.guess}</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: r.color }}>#{r.rank}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: '#dc2626', padding: '11px 18px', textAlign: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: 'white' }}>Play Challenge →</span>
          </div>
        </div>

        {/* Population Circle card */}
        <div
          style={s.card}
          onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = '#dc2626'}
          onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = '#1e2d4a'}
          onClick={() => router.push('/geo/circle')}
        >
          <div style={{ padding: '16px 18px 14px' }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'white', marginBottom: 3 }}>Population Circle</div>
            <div style={{ fontSize: 12, color: '#8899bb', marginBottom: 12 }}>
              Daily puzzle · estimate the population inside the circle
            </div>

            {/* Preview */}
            <div style={{ background: '#0a0f1e', borderRadius: 10, height: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
              <svg width="120" height="80" viewBox="0 0 120 80" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ opacity: 0.7 }}>
                <rect width="120" height="80" fill="#0a0f1e"/>
                <line x1="0" y1="16" x2="120" y2="16" stroke="#1e2d4a" strokeWidth="0.8"/>
                <line x1="0" y1="32" x2="120" y2="32" stroke="#1e2d4a" strokeWidth="0.8"/>
                <line x1="0" y1="48" x2="120" y2="48" stroke="#1e2d4a" strokeWidth="0.8"/>
                <line x1="0" y1="64" x2="120" y2="64" stroke="#1e2d4a" strokeWidth="0.8"/>
                <line x1="24" y1="0" x2="24" y2="80" stroke="#1e2d4a" strokeWidth="0.8"/>
                <line x1="48" y1="0" x2="48" y2="80" stroke="#1e2d4a" strokeWidth="0.8"/>
                <line x1="72" y1="0" x2="72" y2="80" stroke="#1e2d4a" strokeWidth="0.8"/>
                <line x1="96" y1="0" x2="96" y2="80" stroke="#1e2d4a" strokeWidth="0.8"/>
                <circle cx="60" cy="40" r="28" stroke="#dc2626" strokeWidth="2" fill="#dc2626" fillOpacity="0.15"/>
              </svg>
              <div style={{ position: 'absolute', bottom: 8, right: 10, fontSize: 10, color: '#4a5568' }}>?</div>
            </div>
          </div>

          <div style={{ background: '#dc2626', padding: '11px 18px', textAlign: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: 'white' }}>Play Population Circle →</span>
          </div>
        </div>

        {/* Coming soon */}
        <div style={{ ...s.card, cursor: 'default', opacity: 0.5 }}>
          <div style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#8899bb' }}>More coming soon</div>
              <div style={{ fontSize: 11, color: '#4a5568', marginTop: 2 }}>Borders quiz, capital cities, area guesser…</div>
            </div>
            <span style={{ fontSize: 24 }}>🔒</span>
          </div>
        </div>
      </div>
    </div>
  )
}
