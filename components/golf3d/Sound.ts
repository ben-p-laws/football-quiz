// Sound for 3D golf M3 (game-designer 016, audio-design skill). Every sound is synthesised here with the
// Web Audio API from noise and oscillators: no sample files, so nothing to license or download.
// Buses: sfx and ambience -> master -> limiter -> out. Off until the player turns it on (stored per device).
// iOS: navigator.audioSession.type = 'ambient' makes Safari follow the silent switch.

type Bus = { sfx: GainNode; amb: GainNode; master: GainNode }
const KEY = 'g3d-sound'

export function soundPref(): boolean { try { return localStorage.getItem(KEY) === '1' } catch { return false } }

export function createSound() {
  let ctx: AudioContext | null = null, bus: Bus | null = null, noise: AudioBuffer | null = null
  let on = false, ambStop: (() => void) | null = null

  function init() {
    if (ctx) return ctx
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    try { if (nav.audioSession) nav.audioSession.type = 'ambient' } catch { /* older Safari */ }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx = new AC()
    const lim = ctx.createDynamicsCompressor()   // safety limiter: summed one-shots never clip
    lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2
    const master = ctx.createGain(); master.gain.value = 0.8
    const sfx = ctx.createGain(); sfx.gain.value = 0.9
    const amb = ctx.createGain(); amb.gain.value = 0.35
    sfx.connect(master); amb.connect(master); master.connect(lim); lim.connect(ctx.destination)
    bus = { sfx, amb, master }
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    return ctx
  }

  const rnd = (a: number, b: number) => a + Math.random() * (b - a)
  /** noise through a filter with an attack/decay envelope; returns the filter so callers can sweep it */
  function burst(out: AudioNode, t: number, dur: number, type: BiquadFilterType, f: number, q: number, peak: number, atk = 0.004) {
    const c = ctx!, s = c.createBufferSource(); s.buffer = noise; s.loop = true
    s.playbackRate.value = rnd(0.9, 1.1)
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.connect(flt); flt.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05)
    return flt
  }
  function tone(out: AudioNode, t: number, dur: number, f0: number, f1: number, peak: number, type: OscillatorType = 'sine') {
    const c = ctx!, o = c.createOscillator(); o.type = type
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05)
  }

  function ambience() {
    const c = ctx!, out = bus!.amb
    // wind: low-passed noise with a slow swell
    const s = c.createBufferSource(); s.buffer = noise; s.loop = true
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.3
    const g = c.createGain(); g.gain.value = 0.22
    const lfo = c.createOscillator(); lfo.frequency.value = 0.11; const lg = c.createGain(); lg.gain.value = 0.12
    lfo.connect(lg); lg.connect(g.gain); s.connect(lp); lp.connect(g); g.connect(out); s.start(); lfo.start()
    // birds: a short chirp phrase every 3-9 s
    let timer = 0
    const chirp = () => {
      if (!ctx || !on) return
      const t = c.currentTime + 0.05, n = 2 + Math.floor(Math.random() * 4), base = rnd(2600, 4200)
      for (let i = 0; i < n; i++) tone(out, t + i * rnd(0.09, 0.16), rnd(0.05, 0.09), base * rnd(0.95, 1.15), base * rnd(1.2, 1.5), rnd(0.03, 0.06))
      timer = window.setTimeout(chirp, rnd(3000, 9000))
    }
    timer = window.setTimeout(chirp, 1200)
    return () => { clearTimeout(timer); try { s.stop(); lfo.stop() } catch { /* already stopped */ } }
  }

  const api = {
    get on() { return on },
    /** Turn sound on or off. Must be called from a tap the first time (browsers start audio on a gesture). */
    set(v: boolean) {
      on = v
      try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* private mode */ }
      if (v) {
        const c = init(); void c.resume()
        if (!ambStop) ambStop = ambience()
        bus!.master.gain.setTargetAtTime(0.8, c.currentTime, 0.05)
      } else if (ctx) {
        bus!.master.gain.setTargetAtTime(0, ctx.currentTime, 0.05)
        ambStop?.(); ambStop = null
        void ctx.suspend()
      }
    },
    /** Club strike, louder and sharper for longer shots; then the flight whoosh for `flight` seconds. */
    strike(yards: number, flight: number) {
      if (!on || !ctx) return
      const t = ctx.currentTime + 0.01, k = Math.min(1, 0.35 + yards / 300), out = bus!.sfx
      burst(out, t, 0.07, 'bandpass', 2600 + 1400 * k, 1.2, 0.55 * k, 0.001)
      tone(out, t, 0.09, 1250 * (0.85 + 0.3 * k), 700, 0.35 * k, 'triangle')
      if (yards > 40) tone(out, t, 0.12, 180, 60, 0.3 * k)
      // whoosh: band-passed noise that rises then falls, its centre sweeping down as the ball goes away
      const dur = Math.min(2.6, Math.max(0.6, flight * 0.75))
      const f = burst(out, t + 0.03, dur, 'bandpass', 1800, 2.2, 0.12 * k, dur * 0.25)
      f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(500, t + dur)
    },
    land(surface: 'grass' | 'sand' | 'water' | 'green', strength: number) {
      if (!on || !ctx) return
      const t = ctx.currentTime + 0.005, k = Math.max(0.3, Math.min(1, strength)), out = bus!.sfx
      if (surface === 'water') {
        burst(out, t, 0.45, 'bandpass', 900, 0.8, 0.5 * k, 0.005)
        burst(out, t + 0.02, 0.25, 'highpass', 3000, 0.7, 0.18 * k)
        for (let i = 0; i < 5; i++) tone(out, t + 0.08 + i * rnd(0.05, 0.11), 0.06, rnd(500, 900), rnd(900, 1500), 0.08 * k)
      } else if (surface === 'sand') {
        burst(out, t, 0.32, 'lowpass', 1600, 0.6, 0.45 * k, 0.006)
        tone(out, t, 0.08, 120, 60, 0.18 * k)
      } else {
        tone(out, t, 0.14, 110, 48, 0.45 * k)
        burst(out, t, 0.09, 'lowpass', 900, 0.7, 0.2 * k, 0.002)
      }
    },
    /** Ball drops in: a few rattles off the cup liner and a thunk. */
    cup() {
      if (!on || !ctx) return
      const t = ctx.currentTime + 0.01, out = bus!.sfx
      let dt = 0
      for (let i = 0; i < 4; i++) { tone(out, t + dt, 0.05, rnd(1900, 2600), 1500, 0.22 * (1 - i * 0.18), 'triangle'); dt += 0.07 - i * 0.012 }
      tone(out, t + dt + 0.02, 0.12, 160, 70, 0.4)
    },
    /** Light crowd for birdie or better: a swell of murmur plus scattered claps. */
    crowd(big: boolean) {
      if (!on || !ctx) return
      const t = ctx.currentTime + 0.25, out = bus!.sfx, dur = big ? 3.2 : 2.4
      const f = burst(out, t, dur, 'bandpass', 1100, 0.5, big ? 0.22 : 0.15, 0.5); f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1300, t + dur)
      const claps = big ? 40 : 24
      for (let i = 0; i < claps; i++) burst(out, t + 0.2 + Math.random() * dur * 0.75, 0.04, 'bandpass', rnd(1400, 2600), 1.5, rnd(0.04, 0.1), 0.001)
    },
    /** Quiet UI tick for the toggle so turning sound on is audible straight away. */
    tick() { if (on && ctx) tone(bus!.sfx, ctx.currentTime + 0.01, 0.05, 1500, 1100, 0.12, 'triangle') },
    dispose() { ambStop?.(); ambStop = null; void ctx?.close(); ctx = null },
  }
  return api
}
export type Sound = ReturnType<typeof createSound>
