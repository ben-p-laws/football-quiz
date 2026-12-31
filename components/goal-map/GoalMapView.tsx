'use client'
// Goal Map: the world map shaded by one club-season's per-country totals (spec 2026-12-31).
// The four UK home nations are drawn from public/data/uk-nations.json over the world's single UK shape.
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { feature } from 'topojson-client'
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import type { Topology } from 'topojson-specification'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ComposableMap, ZoomableGroup, Geographies, Geography, Marker } = require('react-simple-maps')
import { WORLD_GEO_URL } from '@/lib/world-map'
import { ISO_TO_CODE, countryCentroid, countryName } from '@/lib/goal-map/countries'
import { markerCountries, shadeLevel } from '@/lib/goal-map/shade'
import { fitProjection } from '@/lib/goal-map/fit'
import s from './GoalMap.module.css'
import type { Clue } from '@/lib/goal-map/play'

const UK_GEO_URL = '/data/uk-nations.json'
const ANTARCTICA = '010'
export const HEAT = ['rgb(36 42 58)', 'rgb(255 196 140)', 'rgb(255 160 92)', 'rgb(250 118 56)', 'rgb(232 72 38)', 'rgb(190 30 30)']
const W = 800, H = 680

/** The drawing canvas follows the box's shape (phone: tall, desktop: a wide strip), keeping about
 *  the same area as 800 × 680 so stroke widths and dots read the same at every size. */
function useCanvas() {
  const ref = useRef<HTMLDivElement>(null)
  const [vb, setVb] = useState({ w: W, h: H })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const bw = el.clientWidth, bh = el.clientHeight
      if (!bw || !bh) return
      const k = Math.sqrt((bw * bh) / (W * H))
      setVb(v => { const w = Math.round(bw / k), h = Math.round(bh / k); return v.w === w && v.h === h ? v : { w, h } })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, vb] as const
}

type Shape = Feature<Polygon | MultiPolygon, { fifa?: string }> & { id?: string }
type Geo = { rsmKey: string; id?: string; properties: { fifa?: string } }
type Atlas = { world: Shape[]; uk: Shape[] }

// Both outline files load once per visit and are shared by every map (and handed to the map as objects,
// so it doesn't fetch them again).
let atlasLoad: Promise<Atlas> | null = null
function loadAtlas(): Promise<Atlas> {
  atlasLoad ??= Promise.all([fetch(WORLD_GEO_URL).then(r => r.json()), fetch(UK_GEO_URL).then(r => r.json())])
    .then(([topo, uk]: [Topology, FeatureCollection<Polygon | MultiPolygon, { fifa?: string }>]) => {
      const world = (feature(topo, topo.objects.countries) as unknown as FeatureCollection<Polygon | MultiPolygon>).features as Shape[]
      return { world: world.filter(f => f.id !== ANTARCTICA), uk: uk.features as Shape[] }
    })
    .catch(e => { atlasLoad = null; throw e })
  return atlasLoad
}
function useAtlas() {
  const [atlas, setAtlas] = useState<Atlas | null>(null)
  useEffect(() => { let live = true; loadAtlas().then(a => { if (live) setAtlas(a) }).catch(() => {}); return () => { live = false } }, [])
  return atlas
}

type Pos = { coordinates: [number, number]; zoom: number }
const MAX_ZOOM = 8

/** interactive: pinch / drag / wheel zoom plus +, − and reset buttons (off for the lobby's decorative map). */
function GoalMapViewInner({ shade, interactive = true }: { shade: Record<string, number>; interactive?: boolean }) {
  const codes = Object.keys(shade)
  const max = Math.max(...Object.values(shade), 1)
  const [box, vb] = useCanvas()
  const atlas = useAtlas()
  // Fitted to the lit countries' outlines (not their centres), edge to edge with a small margin
  const proj = useMemo(() => {
    if (!atlas) return null
    const lit = new Set(codes)
    const shapes = [
      ...atlas.world.filter(f => f.id !== '826' && lit.has(ISO_TO_CODE[f.id ?? ''])),
      ...atlas.uk.filter(f => lit.has(f.properties.fifa ?? '')),
    ]
    const dots = markerCountries(codes).map(countryCentroid).filter(Boolean) as [number, number][]
    return fitProjection(shapes, dots, vb.w, vb.h, Math.round(Math.min(vb.w, vb.h) * 0.05))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atlas, shade, vb.w, vb.h])
  const home: Pos = { coordinates: (proj?.invert?.([vb.w / 2, vb.h / 2]) ?? [0, 0]) as [number, number], zoom: 1 }
  const [pos, setPos] = useState<Pos>(home)
  // a new map (or a resized box, or the outlines arriving) starts back at its own frame
  const [framed, setFramed] = useState({ proj })
  if (framed.proj !== proj) { setFramed({ proj }); setPos(home) }
  const moved = pos.zoom !== 1 || Math.abs(pos.coordinates[0] - home.coordinates[0]) > 1e-6 || Math.abs(pos.coordinates[1] - home.coordinates[1]) > 1e-6
  const zoomBy = (f: number) => setPos(p => ({ ...p, zoom: Math.min(MAX_ZOOM, Math.max(1, p.zoom * f)) }))
  const fill = (code?: string) => HEAT[code ? shadeLevel(shade[code] ?? 0, max) : 0]
  const geoStyle = { default: { outline: 'none' }, hover: { outline: 'none' }, pressed: { outline: 'none' } }
  const layers = atlas && (
    <>
      <Geographies geography={{ type: 'FeatureCollection', features: atlas.world }}>
        {({ geographies }: { geographies: Geo[] }) => geographies.map(g => (
          <Geography key={g.rsmKey} geography={g} fill={g.id === '826' ? HEAT[0] : fill(ISO_TO_CODE[g.id ?? ''])}
            stroke="rgb(14 17 26)" strokeWidth={0.5} vectorEffect="non-scaling-stroke" style={geoStyle} />
        ))}
      </Geographies>
      <Geographies geography={{ type: 'FeatureCollection', features: atlas.uk }}>
        {({ geographies }: { geographies: Geo[] }) => geographies.map(g => (
          <Geography key={g.rsmKey} geography={g} fill={fill(g.properties.fifa)} stroke="rgb(14 17 26)" strokeWidth={0.5}
            vectorEffect="non-scaling-stroke" style={geoStyle} />
        ))}
      </Geographies>
      {markerCountries(codes).map(c => {
        const at = countryCentroid(c)
        return at ? <Marker key={c} coordinates={at}><circle r={4 / pos.zoom} fill={fill(c)} stroke="rgb(14 17 26)" strokeWidth={1 / pos.zoom} /></Marker> : null
      })}
    </>
  )
  return (
    <div ref={box} className={`${s.map} ${interactive ? s.mapWide : ''}`}>
      {proj && (
        <ComposableMap key={`${vb.w}x${vb.h}`} width={vb.w} height={vb.h} projection={proj} style={{ width: '100%', height: '100%' }}>
          {interactive ? (
            <ZoomableGroup center={pos.coordinates} zoom={pos.zoom} minZoom={1} maxZoom={MAX_ZOOM}
              onMoveEnd={(p: Pos) => setPos({ coordinates: p.coordinates, zoom: p.zoom })}>
              {layers}
            </ZoomableGroup>
          ) : layers}
        </ComposableMap>
      )}
      {interactive && proj && (
        <div className={s.zoom}>
          <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.6)} disabled={pos.zoom >= MAX_ZOOM}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.6)} disabled={pos.zoom <= 1}>−</button>
          {moved && <button type="button" aria-label="Reset map" onClick={() => setPos(home)}>⟲</button>}
        </div>
      )}
    </div>
  )
}
export const GoalMapView = memo(GoalMapViewInner)

/** After a wrong first guess: each lit country, its total and how many players made it. */
export function ClueList({ clue, statLabel }: { clue: Clue; statLabel: string }) {
  const rows = Object.entries(clue).sort((a, b) => b[1].total - a[1].total || countryName(a[0]).localeCompare(countryName(b[0])))
  const max = rows[0]?.[1].total ?? 1
  return (
    <ul className={s.clue} aria-label={`${statLabel} by country`}>
      <li className={s.clueHead} aria-hidden="true"><span>Country</span><span>{statLabel} · players</span></li>
      {rows.map(([code, c]) => (
        <li key={code}>
          <span className={s.swatch} style={{ background: HEAT[shadeLevel(c.total, max)] }} />
          <span className={s.clueName}>{countryName(code)}</span>
          <b>{c.total}</b>
          <span className={s.cluePlayers} aria-label={`${c.players} ${c.players === 1 ? 'player' : 'players'}`}>{c.players}</span>
        </li>
      ))}
    </ul>
  )
}
