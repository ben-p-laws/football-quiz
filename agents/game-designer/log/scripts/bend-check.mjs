// Prints the seeded hole bend and how far the straight tee-to-pin line sits from the fairway centre (hud.html maths).
// Usage: /usr/local/bin/node bend-check.mjs [seed] [bendScale]
let seed = Number(process.argv[2] ?? 7); const scale = Number(process.argv[3] ?? 28)
function rng(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const B = (rng()*2-1)*scale, D = 352*0.9144; console.log('BEND', B.toFixed(2))
for (const y of [50,100,150,200,250,280,300,330]){ const z = y*0.9144; const cx = B*Math.sin(Math.PI*z/D), fw = 16+3*Math.sin(z*0.045)+2*Math.sin(z*0.013+1.3)
  console.log(y, 'yds: centre x', cx.toFixed(1), 'half width', fw.toFixed(1), Math.abs(cx) < fw-1 ? 'line on fairway' : 'LINE OFF FAIRWAY') }
