// Adapted from Blood v0.0.23, site/vendor/landing-base/src/landing/bloodSfx.ts (MIT).
// The cues of blood-lang.org, rendered by its own Blood program, blood_sfx.wasm.

const KEY = 'blood-drop:muted'
const BANK = 4 // the site's one voice, "reese sub"
const CUES = {
  tab: { id: 0, seconds: 0.078, peak: 0.29 },
  copy: { id: 1, seconds: 0.142, peak: 0.42 },
  drop: { id: 2, seconds: 0.142, peak: 0.34 },
  tick: { id: 3, seconds: 0.056, peak: 0.22 },
}
const PITCHES = [0.8909, 1, 1.1225, 1.1892, 1.3348, 1.4983, 1, 1.1892]
const SEEDS = [0.4173, 0.2917, 0.6341, 0.7823, 0.3519, 0.5629, 0.8191, 0.2387]

let muted = false
try { muted = localStorage.getItem(KEY) === '1' } catch {}
export const isMuted = () => muted
export function setMuted(on) {
  muted = on
  try { localStorage.setItem(KEY, on ? '1' : '0') } catch {}
}

let ctx = null
const buffers = new Map()
const loaded = fetch('blood_sfx.wasm').then(r => r.arrayBuffer())
  .then(b => WebAssembly.instantiate(b, {})).then(m => m.instance.exports).catch(() => null)

// Browsers start audio only inside a tap or key press, so this runs from one.
function context() {
  const Context = window.AudioContext ?? window.webkitAudioContext
  if (!ctx && Context) { try { ctx = new Context() } catch {} }
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
  return ctx
}
for (const type of ['touchend', 'click', 'keydown']) {
  addEventListener(type, () => { if (!muted) context() }, { passive: true, capture: true })
}

function render(sfx, ac, cue, variant) {
  const key = `${cue}:${variant}`
  const hit = buffers.get(key)
  if (hit) return hit
  const { id, seconds, peak } = CUES[cue]
  const frames = Math.max(256, Math.round(ac.sampleRate * seconds))
  const ptr = sfx.blood_alloc(frames * 4, 4)
  sfx.blood_sfx_render(ptr, frames, ac.sampleRate, (BANK << 3) | id, PITCHES[variant], SEEDS[variant])
  const pcm = new Float32Array(sfx.memory.buffer, ptr, frames).slice()
  sfx.blood_free(ptr, frames * 4)
  let max = 1e-5
  for (const x of pcm) max = Math.max(max, Math.abs(x))
  const buffer = ac.createBuffer(1, frames, ac.sampleRate)
  buffer.copyToChannel(pcm.map(x => x * peak / max), 0)
  buffers.set(key, buffer)
  return buffer
}

// Two notes that settle ("check"), or one short low refusal ("reject").
function resolve(ac, good) {
  const now = ac.currentTime, end = good ? 0.26 : 0.095
  const filter = ac.createBiquadFilter(), gain = ac.createGain()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(good ? 680 : 340, now)
  filter.frequency.exponentialRampToValueAtTime(good ? 240 : 110, now + end)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(good ? 0.16 : 0.19, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + end)
  filter.connect(gain).connect(ac.destination)
  const voices = good ? [['triangle', 146.83, 146.83], ['sine', 220, 220]] : [['triangle', 92, 64], ['sawtooth', 130, 90]]
  for (const [type, from, to] of voices) {
    const o = ac.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(from, now)
    o.frequency.exponentialRampToValueAtTime(to, now + end)
    o.connect(filter)
    o.start(now)
    o.stop(now + end + 0.02)
  }
}

let turn = 0
export async function play(cue, variant = ++turn) {
  if (muted) return
  const ac = context()
  const sfx = await loaded
  if (!ac || !sfx || muted) return
  if (ac.state !== 'running') await ac.resume().catch(() => {})
  if (ac.state !== 'running') return
  if (!CUES[cue]) return resolve(ac, cue === 'check')
  const source = ac.createBufferSource()
  source.buffer = render(sfx, ac, cue, variant & 7)
  source.connect(ac.destination)
  source.start()
}
