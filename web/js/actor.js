// The drop that lives on the page. It waits, walks about, gets bored, falls asleep, and can be poked,
// picked up and thrown. It is decoration: nothing depends on it, and it knows nothing of the books.
const BONE = '#e8e4d9', RED = '#e8203e', SHADE = '#8c0f26', INK = '#121211', WHITE = '#fffdf5'
const TAU = Math.PI * 2
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const any = list => list[Math.floor(Math.random() * list.length)]
const between = (a, b) => a + Math.random() * (b - a)

// Where the mouse or finger is on the page, and what it holds.
export const pointer = { x: 0, y: 0, at: -1e9 }
const actors = new Set()
const spots = [] // other places that answer to the pointer
let held = null
let wake = () => {}

// The page is drawn anew: who isn't drawn again has left.
export function curtain() { for (const a of actors) a.on = false }

// Follows the pointer over `surface`. `again` has the drops drawn again, or with `true` the page.
export function watch(surface, again) {
  wake = again
  const place = e => {
    const r = surface.getBoundingClientRect()
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.at = performance.now()
  }
  const seen = () => {
    for (const q of spots) if (q.near(pointer.x, pointer.y)) return true
    for (const a of actors) if (a.on) return true }
  addEventListener('pointermove', e => {
    place(e)
    if (held) { e.stopPropagation(); held.drag() }
    if (seen()) wake()
  }, true)
  addEventListener('pointerdown', e => {
    place(e)
    for (const a of actors) {
      if (!a.under(pointer.x, pointer.y)) continue
      e.stopPropagation(); e.preventDefault()
      held = a; a.grab(); wake()
      return
    }
    for (const q of spots) if (q.press(pointer.x, pointer.y)) wake(true)
  }, true)
  for (const kind of ['pointerup', 'pointercancel']) addEventListener(kind, e => {
    if (!held) return
    e.stopPropagation()
    held.release(); held = null; wake()
  }, true)
}

// Has `near` asked on every move and `press` on every press, with the place on the page.
export function listen(near, press) { spots.push({ near, press }) }

// What each kind of drop does with its time, and says.
const PARTS = {
  waiting: { acts: ['look', 'walk', 'clock', 'juggle', 'walk', 'sneeze', 'wave', 'balance'], says: ['any books?', 'still here', 'I can read', 'no rush'], paper: true },
  reading: { acts: ['read', 'read', 'walk', 'look', 'read', 'juggle'], says: ['good one', 'no spoilers', 'one more'], paper: true },
  digger: { acts: ['look', 'clock', 'walk', 'juggle', 'wave', 'balance'], says: ['ready to dig', 'where to?', 'got a helmet'], helmet: true },
  seeker: { acts: ['seek'], says: ['not here', 'nor here', 'hm', 'only dust'], lens: true },
}
const POKES = ['hop', 'spin', 'burst', 'sneeze', 'hop', 'spin']
const LASTS = { look: [1.4, 2.6], walk: [9, 9], clock: [3.2, 3.8], juggle: [4.5, 6], sneeze: [2.3, 2.3], wave: [2, 2.4], read: [7, 10], balance: [4.5, 5.5], seek: [1e9, 1e9], hop: [0.9, 0.9], spin: [1.2, 1.2], burst: [1.9, 1.9], dizzy: [2.2, 2.2], wake: [1, 1], sleep: [1e9, 1e9] }
const BORED = 26, ASLEEP = 14 // seconds until it falls asleep, and then until the picture stands still

export class Actor {
  constructor(kind) {
    Object.assign(this, { kind, part: PARTS[kind], x: null, y: 0, vx: 0, vy: 0, stretch: 1, stretchV: 0, turn: 1, mode: 'look', since: 1, until: 2.6, t: 1, act: 0, pokes: 0, words: '', wordsTill: 0, bits: [], calm: 0, eager: false, box: [0, 0, 0, 0], trail: [], drawn: -1e9, resting: false, on: false, goal: 0, seen: -1 })
    this.pose = { lx: -0.46, ly: -0.16, rx: 0.46, ry: -0.16, lookX: 0, lookY: 0, lid: 0, mouth: 0.3, open: 0, lean: 0, sit: 0 }
    actors.add(this)
  }
  // Points on the page.
  under(px, py) {
    if (!this.on) return false
    const [bx, by, w, h] = this.box, k = this.k
    if (px < bx || px > bx + w || py < by || py > by + h || !k || this.mode === 'burst') return false
    return Math.hypot(px - bx - this.x, py - by - (this.floor - this.y - k * 0.4)) < Math.max(k * 0.55, 22)
  }
  say(words, seconds = 1.8) { this.words = words; this.wordsTill = this.t + seconds; this.wordsFrom = this.t }
  cast(kind) { this.kind = kind; this.part = PARTS[kind]; this.act = 0 }
  asleep() { return this.mode === 'sleep' && this.t - this.since > ASLEEP }
  // Takes up another part where it stands.
  play(kind) {
    if (kind === this.kind) return
    this.cast(kind); this.calm = 0
    if (this.mode === 'held' || this.mode === 'thrown') return
    this.go('hop'); this.vy = 210; this.say(kind === 'reading' ? 'a book!' : 'hey, my book', 1.6)
  }
  go(mode) {
    this.mode = mode; this.since = this.t
    this.until = this.t + between(...LASTS[mode])
    this.did = 0
    if (mode === 'walk') this.goal = between(this.k * 0.6, this.w - this.k * 0.6)
    if (mode === 'clock') this.say(any(this.part.says), 2.6)
    if (mode === 'wave') this.say('hello', 1.8)
  }
  grab() { this.calm = 0; this.trail = []; this.from = [pointer.x, pointer.y]; this.dragged = false }
  drag() {
    if (!this.dragged && Math.hypot(pointer.x - this.from[0], pointer.y - this.from[1]) < 6) return
    if (!this.dragged) { this.dragged = true; this.mode = 'held'; this.since = this.t; this.say(any(['whoa', 'put me down', 'nice view']), 2) }
    this.trail.push([pointer.x, pointer.y, performance.now()])
    if (this.trail.length > 6) this.trail.shift()
  }
  release() {
    if (!this.dragged) return this.poke()
    const a = this.trail[0], b = this.trail[this.trail.length - 1], dt = Math.max(16, b[2] - a[2]) / 1000
    const fresh = performance.now() - b[2] < 120
    this.vx = fresh ? clamp((b[0] - a[0]) / dt, -900, 900) : 0
    this.vy = fresh ? clamp(-(b[1] - a[1]) / dt, -900, 700) : 0
    this.mode = 'thrown'; this.since = this.t; this.bounces = 0; this.hardest = 0
    if (Math.hypot(this.vx, this.vy) > 350) this.say('wheee', 1.2)
  }
  poke() {
    const how = this.mode === 'sleep' ? 'wake' : POKES[this.pokes++ % POKES.length]
    this.go(how)
    this.stretchV = -9
    if (how === 'hop') { this.vy = 230; this.say(any(['hey!', 'that tickles', 'boop', 'I felt that']), 1.4) }
    if (how === 'wake') { this.vy = 260; this.say("wasn't asleep", 1.6) }
    if (how === 'spin') { this.vy = 160; this.say('wheee', 1.1) }
    if (how === 'burst') this.scatter()
  }
  scatter() {
    this.pieces = Array.from({ length: 9 }, (_, i) => ({ a: -Math.PI * (i + 0.5) / 9, v: between(0.8, 1.5), r: between(0.09, 0.17), hop: between(3, 7) }))
  }
  spray(n, x, y, vx, vy) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: vx * between(0.5, 1.3) + between(-25, 25), vy: vy + between(-20, 70), r: between(0.8, 2.6), life: between(0.4, 0.9) }) }

  step(dt, w, h) {
    this.t += dt; this.calm += dt
    this.k = clamp(h * 0.6, 34, 88)
    this.w = w; this.h = h
    this.floor = h - this.k * 0.24
    if (this.x === null) this.x = w * 0.5
    const k = this.k, p = this.pose, t = this.t, s = t - this.since
    const near = performance.now() - pointer.at < 2500
    if (pointer.at !== this.seen) { this.seen = pointer.at; if (this.mode === 'sleep') { this.go('wake'); this.vy = 200; this.say('!', 1) } this.calm = Math.min(this.calm, 4) }

    // What comes next.
    const busy = ['held', 'thrown'].includes(this.mode)
    if (!busy && t > this.until) {
      if (this.calm > BORED && !this.part.lens) this.go('sleep')
      else if (this.mode === 'burst') { this.stretchV = 10; this.go('look'); this.say('ta-da', 1.2) }
      else this.go(this.part.acts[this.act++ % this.part.acts.length])
    }
    const mode = this.eager && this.calm < 8 && !busy && !['hop', 'spin', 'burst', 'wake', 'dizzy'].includes(this.mode) ? 'hoping' : this.mode

    // The pose it is going for.
    const g = { lx: -0.46, ly: -0.16, rx: 0.46, ry: -0.16, lookX: Math.sin(t * 0.9) * 0.5, lookY: 0, lid: 0.08, mouth: 0.35, open: 0, lean: 0, sit: 0 }
    if (near) {
      const dx = pointer.x - this.box[0] - this.x, dy = pointer.y - this.box[1] - (this.floor - this.y - k * 0.45), d = Math.hypot(dx, dy) || 1
      g.lookX = clamp(dx / d * Math.min(1, d / 40), -1, 1); g.lookY = clamp(dy / d * Math.min(1, d / 40), -1, 1)
    }
    this.stride = 0
    if (mode === 'walk' || mode === 'seek') {
      if (mode === 'seek' && (!this.goal || Math.abs(this.goal - this.x) < 3)) {
        this.pause ??= t + between(0.9, 1.6)
        if (t > this.pause) { this.pause = undefined; this.goal = this.x < w / 2 ? between(w * 0.6, w - k * 0.7) : between(k * 0.7, w * 0.4); if (Math.random() < 0.6) this.say(any(this.part.says), 1.7) }
      }
      const way = this.goal - this.x
      if (Math.abs(way) > 2) {
        const v = Math.sign(way) * Math.min(k * 0.95, Math.abs(way) * 4 + 8)
        this.x += v * dt; this.stride = 1; this.steps = (this.steps ?? 0) + Math.abs(v) * dt / k * 11
        g.lean = Math.sign(way) * 0.07; if (!near || mode === 'seek') { g.lookX = Math.sign(way) * 0.9; g.lookY = mode === 'seek' ? 0.5 : 0 }
        g.lx = -0.42 + Math.sin(this.steps) * 0.12; g.rx = 0.42 + Math.sin(this.steps) * 0.12
        this.dir = Math.sign(way)
      } else if (mode === 'walk') this.until = Math.min(this.until, t)
    }
    if (mode === 'clock') { Object.assign(g, { rx: 0.2, ry: -0.3, lookX: 0.5, lookY: s < 2 ? 0.8 : -0.1, mouth: -0.3, lid: 0.3 }); this.tap = Math.max(0, Math.sin(t * 13)) }
    else this.tap = 0
    if (mode === 'wave') Object.assign(g, { rx: 0.5 + Math.sin(t * 13) * 0.12, ry: -0.86, mouth: 1, open: 0.35 })
    if (mode === 'hoping') { Object.assign(g, { lx: -0.45, ly: -0.92 + Math.sin(t * 16) * 0.05, rx: 0.45, ry: -0.92 - Math.sin(t * 16) * 0.05, mouth: 1, open: 0.8 }); if (this.y === 0) { this.vy = 95; this.stretchV = 3 } }
    if (mode === 'juggle') Object.assign(g, { lx: -0.4, ly: -0.42 + Math.sin(t * 9) * 0.1, rx: 0.4, ry: -0.42 - Math.sin(t * 9) * 0.1, lookX: Math.sin(t * 4.5) * 0.7, lookY: -0.9, mouth: 0.1, open: 0.2 })
    if (mode === 'balance') { // a book on its tip
      const wobble = Math.sin(t * 3.1) * 0.5 + Math.sin(t * 7.3) * 0.25
      Object.assign(g, { lx: -0.6, ly: -0.45 + wobble * 0.2, rx: 0.6, ry: -0.45 - wobble * 0.2, lookX: wobble, lookY: -1, lean: wobble * 0.1, mouth: -0.1, open: 0.15 })
      this.wobble = wobble
      if (this.until - t < 0.7 && !this.did) { this.did = 1; this.say('oops', 1.2) }
    }
    if (mode === 'read') {
      const laugh = s % 4.4 > 3.3
      Object.assign(g, { lx: -0.36, ly: -0.1, rx: 0.36, ry: -0.1, lookX: laugh ? 0 : ((s * 0.8) % 1) * 1.4 - 0.7, lookY: laugh ? 0 : 0.95, lid: laugh ? 0.75 : 0.3, mouth: laugh ? 1 : 0.4, open: laugh ? 0.7 : 0 })
      if (laugh) { this.stretch += Math.sin(t * 38) * 0.012; if (!this.did) { this.did = 1; this.say(any(['ha', 'ha ha', ...this.part.says]), 1.2) } } else this.did = 0
    }
    if (mode === 'sneeze') {
      const up = clamp(s / 1.25)
      if (s < 1.3) Object.assign(g, { lean: -0.2 * up, lid: 0.9 * up, mouth: -0.2, open: 0.4 * up + 0.2, ly: -0.5, lx: -0.28, ry: -0.5, rx: 0.28, lookY: -1 })
      else { Object.assign(g, { lean: 0.32, lid: 1, open: 1 }); if (!this.did) { this.did = 1; this.say('tchoo', 0.9); this.stretchV = -8; this.spray(22, this.x + k * 0.2, this.floor - this.y - k * 0.3, 190, 25) } }
      if (s > 1.7) Object.assign(g, { lean: 0, lid: 0, mouth: 0.2, open: 0, lookX: 0.9 })
    }
    if (mode === 'sleep') { Object.assign(g, { lx: -0.36, ly: -0.05, rx: 0.36, ry: -0.05, lid: 1, mouth: 0.1, open: 0.12 + 0.1 * Math.sin(t * 1.7), sit: 1, lean: Math.sin(t * 0.85) * 0.05, lookX: 0 }) }
    if (mode === 'held') {
      const nx = pointer.x - this.box[0], ny = this.floor - (pointer.y - this.box[1]) - k * 0.95
      this.swing = mix(this.swing ?? 0, clamp((nx - this.x) / Math.max(dt, 0.01) / 900, -0.7, 0.7), 1 - Math.exp(-dt * 9))
      this.x = clamp(nx, k * 0.3, w - k * 0.3); this.y = clamp(ny, 0, h - k * 0.5); this.vy = 0
      Object.assign(g, { lx: -0.42, ly: -0.95, rx: 0.42, ry: -0.95, lean: this.swing, mouth: -0.5, open: 0.5, lookY: 0.7 })
      this.stretch = mix(this.stretch, 1.12, 0.2)
    }
    if (mode === 'dizzy') Object.assign(g, { lean: Math.sin(t * 6) * 0.16, mouth: -0.2, open: 0.2, lx: -0.55, ly: -0.35, rx: 0.55, ry: -0.35 })
    if (mode === 'wake') Object.assign(g, { lx: -0.6, ly: -0.7, rx: 0.6, ry: -0.7, open: 0.8, mouth: 0, lid: -0.1 })
    if (mode === 'thrown') Object.assign(g, { lx: -0.6, ly: -0.8 + Math.sin(t * 30) * 0.1, rx: 0.6, ry: -0.8 - Math.sin(t * 30) * 0.1, open: 0.9, mouth: 0 })
    if (this.part.lens && mode === 'seek') Object.assign(g, { rx: 0.4 * (this.dir ?? 1), ry: -0.42 })
    const f = 1 - Math.exp(-dt * 13)
    for (const key in p) p[key] = mix(p[key], g[key], key.startsWith('look') ? 1 - Math.exp(-dt * 18) : f)

    // Falling, bouncing, wobbling. A jump stays under the ceiling.
    if (!busy) this.vy = Math.min(this.vy, Math.sqrt(1520 * Math.max(2, h - k * 1.45 - this.y)))
    if (mode !== 'held') {
      if (this.y > 0 || this.vy > 0) {
        this.vy -= 760 * dt; this.y += this.vy * dt
        if (this.y <= 0) {
          this.y = 0
          const hit = -this.vy
          this.stretchV -= hit / 45
          if (this.mode === 'thrown') {
            this.hardest = Math.max(this.hardest, hit); this.vx *= 0.65
            this.spray(Math.min(14, hit / 45), this.x, this.floor, 0, 70)
            this.vy = hit > 110 ? hit * 0.5 : 0
            if (this.vy === 0) { this.vx = 0; this.go(this.hardest > 330 ? 'dizzy' : 'look'); this.say(this.hardest > 330 ? any(['again!', 'ow', '10/10']) : 'thanks', 1.7) }
          } else this.vy = 0
        }
      } else if (this.mode === 'thrown') { this.vx = 0; this.go('look') }
      if (this.mode === 'thrown') {
        this.x += this.vx * dt
        const lo = k * 0.36, hi = w - k * 0.36
        if (this.x < lo || this.x > hi) { this.spray(5, this.x, this.floor - this.y - k * 0.4, -Math.sign(this.vx) * 60, 10); this.vx *= -0.7; this.x = clamp(this.x, lo, hi) }
        if (this.y > h - k * 0.5) { this.y = h - k * 0.5; this.vy = -Math.abs(this.vy) * 0.6 }
      }
    }
    this.stretchV += ((1 + Math.sin(t * 2.3) * 0.012 - this.stretch) * 260 - this.stretchV * 13) * dt
    this.stretch = clamp(this.stretch + this.stretchV * dt, 0.55, 1.35)
    for (const b of this.bits) { b.vy -= 420 * dt; b.x += b.vx * dt; b.y -= b.vy * dt; b.life -= dt }
    this.bits = this.bits.filter(b => b.life > 0 && b.y < this.floor + 6)
  }

  draw(c) {
    const { k, w, t, pose: p, mode } = this, line = this.part.paper ? INK : BONE
    const x = this.x, y = this.floor - this.y, s = t - this.since
    c.lineCap = 'round'; c.lineJoin = 'round'
    // The floor, and a shadow of hatching.
    c.strokeStyle = line; c.globalAlpha = 0.5; c.lineWidth = 1
    c.beginPath()
    const far = 1 / (1 + this.y / k * 1.3), half = k * 0.44 * far
    for (let q = -half; q < half; q += 3) { const d = Math.sqrt(Math.max(0, 1 - (q / half) ** 2)) * k * 0.07; c.moveTo(x + q + d, this.floor + k * 0.17 - d * 0.5); c.lineTo(x + q - d, this.floor + k * 0.17 + d * 0.5) }
    c.stroke(); c.globalAlpha = 1
    for (const b of this.bits) { c.fillStyle = RED; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill() }
    if (mode === 'burst' && s < 1.75) this.drawPieces(c, s, x)
    else this.drawBody(c, x, y, k, p, line)
    if (mode === 'juggle') for (let i = 0; i < 3; i++) {
      const f = (t * 1.35 + i / 3) % 1, side = Math.floor(t * 1.35 + i / 3) % 2 ? 1 : -1
      const bx = x + side * mix(-0.42, 0.42, f) * k, by = y - k * (0.5 + Math.sin(f * Math.PI) * 0.78)
      drop(c, bx, by + k * 0.1, k * 0.19); c.fillStyle = RED; c.fill()
    }
    if (mode === 'sleep') {
      for (let i = 0; i < 3; i++) { const f = (t * 0.35 + i / 3) % 1; c.globalAlpha = Math.sin(f * Math.PI); c.fillStyle = line; c.font = `${8 + f * 7}px ui-monospace, Menlo, monospace`; c.fillText('z', x + k * (0.36 + f * 0.35) + Math.sin(f * 7) * 3, y - k * (0.6 + f * 0.6)) }
      c.globalAlpha = 1
      const r = k * (0.07 + 0.055 * Math.sin(t * 1.7)); c.strokeStyle = line; c.lineWidth = 1; c.fillStyle = 'rgba(255,253,245,.75)'; c.beginPath(); c.arc(x + k * 0.1 + r, y - k * 0.2, r, 0, TAU); c.fill(); c.stroke()
    }
    if (t < this.wordsTill) this.bubble(c, x, y, line)
  }

  bubble(c, x, y, line) {
    const size = clamp(this.k * 0.17, 11, 13), pop = clamp((this.t - this.wordsFrom) * 9), h = size + 9
    c.font = `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`
    const wide = c.measureText(this.words).width + 14
    const right = x + this.k * 0.3 + wide < this.w - 2
    const bx = right ? x + this.k * 0.3 : Math.max(2, x - this.k * 0.3 - wide), by = Math.max(1, y - this.k * 1.02 - h * 0.3)
    c.save(); c.translate(right ? bx : bx + wide, by + h); c.scale(pop, pop); c.translate(right ? 0 : -wide, -h)
    c.fillStyle = line; c.fillRect(0, 0, wide, h)
    c.beginPath(); right ? (c.moveTo(0, h - 1), c.lineTo(-5, h + 5), c.lineTo(9, h - 1)) : (c.moveTo(wide, h - 1), c.lineTo(wide + 5, h + 5), c.lineTo(wide - 9, h - 1)); c.fill()
    c.fillStyle = this.part.paper ? BONE : INK; c.textBaseline = 'middle'; c.fillText(this.words, 7, h / 2 + 0.5)
    c.restore(); c.textBaseline = 'alphabetic'
  }

  // Nine small ones run off, think better of it, and come back.
  drawPieces(c, s, x) {
    const k = this.k
    const out = s < 0.55 ? 1 - (1 - s / 0.55) ** 2 : 1 - clamp((s - 0.95) / 0.75) ** 2
    this.pieces.forEach((q, i) => {
      const px = clamp(x + Math.cos(q.a) * q.v * k * 1.25 * out, 5, this.w - 5)
      const air = s < 0.55 ? Math.sin(s / 0.55 * Math.PI) * -Math.sin(q.a) * k * 0.8 : Math.abs(Math.sin(s * q.hop * 2.2)) * 5
      const r = k * q.r * 2.1
      drop(c, px, this.floor - air + k * 0.1, r); c.fillStyle = RED; c.fill()
      for (const e of [-1, 1]) { c.fillStyle = WHITE; c.beginPath(); c.arc(px + e * r * 0.17, this.floor - air + k * 0.1 - r * 0.42, r * 0.14, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(px + e * r * 0.17 + (s > 0.55 ? -Math.sign(Math.cos(q.a)) : Math.sign(Math.cos(q.a))) * r * 0.06, this.floor - air + k * 0.1 - r * 0.42, r * 0.07, 0, TAU); c.fill() }
    })
  }

  drawBody(c, x, y, k, p, line) {
    const { t, mode } = this, s = t - this.since, limb = Math.max(1.8, k * 0.05)
    const walk = this.stride ? this.steps : 0, sit = p.sit
    const bob = this.stride ? Math.abs(Math.sin(walk)) * k * 0.05 : 0
    const base = y - k * 0.14 * (1 - sit) + k * 0.1 * sit - bob
    const spin = mode === 'spin' ? Math.cos(s * 15.7) : 1
    const air = this.y > 3
    // Legs.
    c.strokeStyle = line; c.lineWidth = limb
    for (const e of [-1, 1]) {
      const hx = x + e * k * 0.13 * spin, foot = this.floor - this.y + k * 0.15
      let fx = hx, fy = foot
      if (air) { fx = hx + e * k * 0.07 - p.lean * k * 0.4; fy = foot + Math.sin(t * 20 + e) * k * 0.04 }
      else if (this.stride) { fx = hx + Math.cos(walk + (e > 0 ? Math.PI : 0)) * k * 0.15; fy = foot - Math.max(0, Math.sin(walk + (e > 0 ? Math.PI : 0))) * k * 0.09 }
      fx = mix(fx, x + e * k * 0.42, sit); fy = mix(fy, foot, sit)
      const toe = this.stride ? this.dir ?? 1 : e, lift = e > 0 ? this.tap * k * 0.06 : 0
      c.beginPath(); c.moveTo(hx, base - k * 0.05); c.lineTo(fx, fy); c.lineTo(fx + toe * k * 0.09, fy - lift - sit * k * 0.07); c.stroke()
    }
    const wide = 1 / Math.sqrt(this.stretch), tall = this.stretch
    c.save(); c.translate(x, base); c.rotate(p.lean); c.scale(wide * (Math.abs(spin) < 0.12 ? 0.12 : spin), tall)
    const arm = (e, hx, hy) => { // from its shoulder, with an elbow that hangs
      const sx = e * k * 0.33, sy = -k * 0.33
      c.strokeStyle = line; c.lineWidth = limb; c.beginPath(); c.moveTo(sx, sy)
      c.quadraticCurveTo((sx + hx * k) / 2 + e * k * 0.1, Math.max(sy, hy * k) + k * 0.05, hx * k, hy * k); c.stroke()
      c.fillStyle = line; c.beginPath(); c.arc(hx * k, hy * k, limb * 0.85, 0, TAU); c.fill()
    }
    const front = mode === 'clock' || mode === 'read' || mode === 'sneeze'
    if (!front) { arm(-1, p.lx, p.ly); arm(1, p.rx, p.ry) }
    // The body: flat red, its shaded side printed in dots, and a hard shine.
    drop(c, 0, 0, k); c.fillStyle = RED; c.fill()
    c.save(); drop(c, 0, 0, k); c.clip()
    c.fillStyle = SHADE; c.beginPath()
    const pitch = Math.max(2.1, k * 0.034)
    for (let r = 0, dy = -k * 0.72; dy < 0; dy += pitch * 0.866, r++) for (let dx = -k * 0.4 + (r & 1) * pitch / 2; dx < k * 0.4; dx += pitch) {
      const f = clamp((dx / k * 1.15 + (dy / k + 0.38) * 0.95 - 0.12) * 1.9), q = pitch * 0.6 * Math.sqrt(f)
      if (q > 0.25) { c.moveTo(dx + q, dy); c.arc(dx, dy, q, 0, TAU) }
    }
    c.fill(); c.restore()
    c.strokeStyle = 'rgba(255,253,245,.9)'; c.lineWidth = k * 0.045; c.beginPath(); c.arc(0, -k * 0.38, k * 0.29, Math.PI * 1.02, Math.PI * 1.24); c.stroke()
    if (spin > -0.2) this.face(c, k, p)
    if (this.part.helmet) {
      c.fillStyle = BONE; c.beginPath(); c.arc(0, -k * 0.63, k * 0.25, Math.PI, 0); c.closePath(); c.fill(); c.fillRect(-k * 0.31, -k * 0.65, k * 0.62, k * 0.055)
      c.fillStyle = INK; c.fillRect(-k * 0.035, -k * 0.87, k * 0.07, k * 0.2); c.fillStyle = WHITE; c.beginPath(); c.arc(0, -k * 0.71, k * 0.07, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke()
    }
    if (mode === 'read') this.book(c, k, s)
    if (front) { arm(-1, p.lx, p.ly); arm(1, p.rx, p.ry) }
    if (mode === 'clock') { c.fillStyle = this.part.paper ? BONE : INK; c.strokeStyle = line; c.lineWidth = 1.2; c.beginPath(); c.arc(p.rx * k, p.ry * k, k * 0.09, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(p.rx * k, p.ry * k); c.lineTo(p.rx * k + Math.cos(t * 5) * k * 0.055, p.ry * k + Math.sin(t * 5) * k * 0.055); c.stroke() }
    if (mode === 'balance') {
      const drop = clamp((0.7 - (this.until - t)) / 0.7) // and in the end it falls
      c.save(); c.translate(this.wobble * k * 0.05 + drop * k * 0.7, -k * 1.0 + drop * drop * k * 1.1); c.rotate(this.wobble * 0.3 + drop * 3.4)
      c.fillStyle = this.part.paper ? WHITE : BONE; c.strokeStyle = INK; c.lineWidth = 1.2
      c.fillRect(-k * 0.27, -k * 0.11, k * 0.54, k * 0.11); c.strokeRect(-k * 0.27, -k * 0.11, k * 0.54, k * 0.11); c.fillStyle = RED; c.fillRect(-k * 0.27, -k * 0.11, k * 0.08, k * 0.11)
      c.restore()
    }
    if (this.part.lens) {
      const hx = p.rx * k, hy = p.ry * k
      c.strokeStyle = BONE; c.lineWidth = k * 0.05; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + (this.dir ?? 1) * k * 0.05, hy - k * 0.13); c.stroke()
      const lx = hx + (this.dir ?? 1) * k * 0.09, ly = hy - k * 0.32
      c.fillStyle = 'rgba(232,228,217,.16)'; c.beginPath(); c.arc(lx, ly, k * 0.2, 0, TAU); c.fill(); c.stroke()
      c.strokeStyle = 'rgba(255,253,245,.9)'; c.lineWidth = k * 0.025; c.beginPath(); c.arc(lx, ly, k * 0.14, Math.PI * 1.1, Math.PI * 1.45); c.stroke()
    }
    c.restore()
  }

  face(c, k, p) {
    const { t, mode } = this, ey = -k * 0.42, r = k * 0.118
    const blink = p.lid < 0.7 && t % 3.3 < 0.12 ? 1 : 0
    for (const e of [-1, 1]) {
      const ex = e * k * 0.145 + p.lookX * k * 0.045
      if (mode === 'dizzy') { c.strokeStyle = WHITE; c.lineWidth = k * 0.028; c.beginPath(); for (let a = 0; a < 13; a += 0.4) { const q = a / 13 * r * 1.05; c.lineTo(ex + Math.cos(a + t * 9 * e) * q, ey + Math.sin(a + t * 9 * e) * q) } c.stroke(); continue }
      const lid = clamp(Math.max(p.lid, blink)), size = r * (p.lid < 0 ? 1.2 : 1)
      if (lid > 0.88) { c.strokeStyle = INK; c.lineWidth = k * 0.032; c.beginPath(); c.arc(ex, ey - r * 0.3, r * 0.75, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); continue }
      c.fillStyle = WHITE; c.beginPath(); c.arc(ex, ey, size, 0, TAU); c.fill()
      c.save(); c.beginPath(); c.arc(ex, ey, size, 0, TAU); c.clip()
      c.fillStyle = INK; c.beginPath(); c.arc(ex + p.lookX * r * 0.45, ey + p.lookY * r * 0.45, r * 0.5, 0, TAU); c.fill()
      c.fillStyle = WHITE; c.beginPath(); c.arc(ex + p.lookX * r * 0.45 - r * 0.17, ey + p.lookY * r * 0.45 - r * 0.17, r * 0.15, 0, TAU); c.fill()
      if (lid > 0.02) { c.fillStyle = SHADE; c.fillRect(ex - size, ey - size, size * 2, size * 2 * lid) }
      c.restore()
    }
    const mx = p.lookX * k * 0.05, my = -k * 0.225, mw = k * 0.1
    if (p.open > 0.08) { // a mouth, with a tongue when it is wide
      const mh = k * 0.13 * p.open
      c.fillStyle = INK; c.beginPath()
      if (p.mouth > 0.6) { c.moveTo(mx - mw, my - mh * 0.3); c.lineTo(mx + mw, my - mh * 0.3); c.quadraticCurveTo(mx + mw, my + mh * 1.1, mx, my + mh * 1.1); c.quadraticCurveTo(mx - mw, my + mh * 1.1, mx - mw, my - mh * 0.3) } else c.ellipse(mx, my, k * 0.055, Math.max(1, mh * 0.6), 0, 0, TAU)
      c.fill()
    } else { c.strokeStyle = INK; c.lineWidth = k * 0.032; c.beginPath(); c.moveTo(mx - mw * 0.8, my - p.mouth * k * 0.02); c.quadraticCurveTo(mx, my + p.mouth * k * 0.09, mx + mw * 0.8, my - p.mouth * k * 0.02); c.stroke() }
  }

  // Held low, so that its face can be seen. A page turns over in an arc.
  book(c, k, s) {
    const y = k * 0.15, bw = k * 0.4, bh = k * 0.27
    c.lineWidth = 1.3; c.strokeStyle = INK
    for (const e of [-1, 1]) {
      c.fillStyle = WHITE; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(e * bw * 0.5, y - k * 0.08, e * bw, y - k * 0.03); c.lineTo(e * bw, y - k * 0.03 - bh); c.quadraticCurveTo(e * bw * 0.5, y - k * 0.08 - bh, 0, y - bh); c.closePath(); c.fill(); c.stroke()
      c.globalAlpha = 0.45; c.lineWidth = 1; c.beginPath()
      for (let i = 1; i < 4; i++) { const ly = y - bh * i / 4 - k * 0.045; c.moveTo(e * bw * 0.16, ly); c.lineTo(e * bw * (i === 1 ? 0.6 : 0.84), ly) }
      c.stroke(); c.globalAlpha = 1; c.lineWidth = 1.3
    }
    const f = (s % 2.2) / 0.45
    if (f < 1) {
      const a = Math.PI * (f * f * (3 - 2 * f)), px = Math.cos(a) * bw, up = Math.sin(a) * k * 0.2
      c.fillStyle = BONE; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(px * 0.6, y - up * 0.9, px, y - up - k * 0.03); c.lineTo(px, y - up - k * 0.03 - bh); c.quadraticCurveTo(px * 0.6, y - up * 0.9 - bh, 0, y - bh); c.closePath(); c.fill(); c.stroke()
    }
  }
}

// A drop `k` high that stands on `x`, `y`.
export function drop(c, x, y, k) {
  const r = k * 0.38, a = Math.asin(r / (k - r))
  c.beginPath()
  c.moveTo(x + k * 0.025, y - k * 0.975)
  c.arc(x, y - r, r, -a, Math.PI + a)
  c.lineTo(x - k * 0.025, y - k * 0.975); c.quadraticCurveTo(x, y - k, x + k * 0.025, y - k * 0.975)
}
