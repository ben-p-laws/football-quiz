export {}
// Goal Map framing: the map is fitted to the outlines of the lit countries, edge to edge
let pass = 0, fail = 0
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL ' + n) } }
const F = './fit.ts'
const { mainland, fitProjection } = (await import(F)) as typeof import('./fit')

type Ring = [number, number][]
const sq = (x: number, y: number, s: number): Ring => [[x, y], [x, y + s], [x + s, y + s], [x + s, y], [x, y]]
const poly = (r: Ring) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [r] } })
const multi = (...rs: Ring[]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'MultiPolygon' as const, coordinates: rs.map(r => [r]) } })

// A far-off small territory is dropped; a big second landmass is kept
const france = multi(sq(-2, 43, 8), sq(-54, 2, 2))
const m = mainland(france)
ok(m.geometry.type === 'MultiPolygon' && m.geometry.coordinates.length === 1, 'small overseas part dropped')
ok(mainland(multi(sq(0, 0, 10), sq(20, 0, 8))).geometry.coordinates.length === 2, 'a big second landmass is kept')
ok(mainland(poly(sq(0, 0, 5))).geometry.type === 'Polygon', 'a single polygon is untouched')

// The fitted frame reaches the box edges (minus padding) and holds every lit country
const W = 800, H = 600, PAD = 20
const lit = [poly(sq(-5, 40, 10)), poly(sq(30, 50, 10)), poly(sq(-50, -20, 10))]
const proj = fitProjection(lit, [], W, H, PAD)
const pts = lit.flatMap(f => (f.geometry.coordinates[0] as Ring).map(p => proj(p)!))
const xs = pts.map(p => p[0]), ys = pts.map(p => p[1])
const inside = Math.min(...xs) >= PAD - 1 && Math.max(...xs) <= W - PAD + 1 && Math.min(...ys) >= PAD - 1 && Math.max(...ys) <= H - PAD + 1
ok(inside, 'every lit country is inside the padded box')
const touchesX = Math.abs(Math.min(...xs) - PAD) < 2 && Math.abs(Math.max(...xs) - (W - PAD)) < 2
const touchesY = Math.abs(Math.min(...ys) - PAD) < 2 && Math.abs(Math.max(...ys) - (H - PAD)) < 2
ok(touchesX || touchesY, 'the lit countries reach the box edges, with no extra empty space')

// France with its overseas part: the frame stays on Europe
const pf = fitProjection([france, poly(sq(-9, 36, 6))], [], W, H, PAD)
const guiana = pf([-53, 3])!
ok(guiana[0] < 0 || guiana[1] > H, 'French Guiana is outside the frame')

// Marker-only countries (no shape) count towards the frame
const withDot = fitProjection([poly(sq(0, 50, 4))], [[-5.35, 36.14]], W, H, PAD)
const gib = withDot([-5.35, 36.14])!
ok(gib[0] >= PAD - 1 && gib[1] <= H - PAD + 1, 'a dot country (Gibraltar) is kept in frame')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
