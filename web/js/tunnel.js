// The drop that digs the way in from outside, and comes out with a book.
import { BLACK, BONE as PAPER } from './look.js'
import { TAU, canvasOf, clamp, css, ease, line, mix, random } from './draw.js'
import { ball, dots } from './ink.js'

const BONE = css(PAPER), INK = css(BLACK)

// Eyes, `look` from -1 to 1, shut while `blink`.
function eyes(c, x, y, k, lean, look, blink) {
  c.save()
  c.translate(x, y); c.rotate(lean)
  for (const side of [-1, 1]) {
    const ex = side * k * 0.13 + look * k * 0.09, ey = -k * 0.42, r = k * 0.105
    if (blink) { c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(ex - r, ey); c.lineTo(ex + r, ey); c.stroke(); continue }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, r, 0, TAU); c.fill()
    c.fillStyle = INK; c.beginPath(); c.arc(ex + look * r * 0.45, ey, r * 0.5, 0, TAU); c.fill()
  }
  c.restore()
}

function legs(c, x, y, k, step, color) {
  for (const side of [-1, 1]) {
    const fx = x + side * k * 0.13 + Math.sin(step + (side > 0 ? Math.PI : 0)) * k * 0.13
    line(c, color, k * 0.055, [x + side * k * 0.11, y - k * 0.04], [fx, y + k * 0.16], [fx + k * 0.09, y + k * 0.16])
  }
}

function helmet(c, x, y, k, lean) {
  c.save()
  c.translate(x, y); c.rotate(lean)
  c.fillStyle = BONE; c.beginPath(); c.arc(0, -k * 0.6, k * 0.27, Math.PI, 0); c.closePath(); c.fill()
  c.fillRect(-k * 0.31, -k * 0.62, k * 0.7, k * 0.07)
  c.fillStyle = INK; c.fillRect(-k * 0.05, -k * 0.86, k * 0.1, k * 0.2)
  c.fillStyle = '#fff'; c.beginPath(); c.arc(k * 0.27, -k * 0.7, k * 0.085, 0, TAU); c.fill()
  c.restore()
}

function pick(c, hx, hy, angle, k) {
  c.save()
  c.translate(hx, hy); c.rotate(angle)
  line(c, BONE, k * 0.06, [0, k * 0.1], [0, -k * 0.55])
  c.strokeStyle = BONE; c.lineWidth = k * 0.1; c.beginPath(); c.arc(0, -k * 0.12, k * 0.45, -Math.PI * 0.76, -Math.PI * 0.24); c.stroke()
  c.restore()
}

function book(c, x, y, k) {
  c.fillStyle = BONE
  c.fillRect(x - k * 0.16, y - k * 0.42, k * 0.32, k * 0.42); line(c, INK, 1, [x - k * 0.09, y - k * 0.42], [x - k * 0.09, y])
}

const grounds = new Map()
function ground(w, h, top) {
  const key = `${w}:${h}`
  if (grounds.has(key)) return grounds.get(key)
  const [canvas, c] = canvasOf(w, h, 1)
  const g = c.createLinearGradient(0, top, 0, h)
  g.addColorStop(0, '#8a8a8a'); g.addColorStop(0.16, '#565656'); g.addColorStop(1, '#262626')
  c.fillStyle = g
  c.beginPath(); c.moveTo(0, h); c.lineTo(0, top)
  for (let x = 0; x <= w; x += 6) c.lineTo(x, top + Math.sin(x * 0.05) * 1.6 + random(x) * 1.6)
  c.lineTo(w, top); c.lineTo(w, h); c.fill()
  for (let i = 0; i < w * h / 260; i++) { // stones and grit
    const x = random(i) * w, y = top + 6 + random(i + 0.3) * (h - top), r = 0.6 + random(i + 0.7) ** 4 * 5
    c.fillStyle = random(i + 0.9) > 0.5 ? 'rgba(170,170,170,.55)' : 'rgba(0,0,0,.5)'
    c.beginPath(); c.ellipse(x, y, r * 1.4, r, random(i) * 3, 0, TAU); c.fill()
  }
  grounds.set(key, canvas)
  if (grounds.size > 4) grounds.delete(grounds.keys().next().value)
  return canvas
}

function moon(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.3, r * 0.1, x, y, r)
  g.addColorStop(0, '#fff'); g.addColorStop(0.7, '#a0a0a0'); g.addColorStop(1, '#383838')
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill()
  for (const [u, v, s] of [[-0.35, -0.2, 0.2], [0.25, 0.3, 0.26], [0.3, -0.4, 0.13], [-0.3, 0.45, 0.12]]) {
    c.fillStyle = 'rgba(40,40,40,.65)'; c.beginPath(); c.arc(x + u * r, y + v * r, s * r, 0, TAU); c.fill()
  }
}

// `dug` is how far the tunnel goes, 0 to 1. `out` is how far the drop has climbed out of its end, and
// it is there `proud` seconds. `hurry` is 1 just after somebody pressed it.
function scene(c, w, h, t, { dug, out, proud, hurry }) {
  const top = h * 0.36, deep = h * 0.84, k = h * 0.3, wide = k * 1.28
  const from = 34, end = w - 82
  const x = mix(from + 24, end, dug)
  const digging = out === 0
  const hole = s => {
    s.save(); s.beginPath(); s.rect(0, top - 1, w, h); s.clip() // nothing is dug above the ground
    s.lineCap = 'round'; s.lineJoin = 'round'
    s.beginPath(); s.moveTo(from - 12, top - 20); s.lineTo(from + 4, deep - wide * 0.3); s.lineTo(x, deep - wide * 0.3)
    if (out > 0) s.lineTo(mix(x, w - 74, Math.min(1, out * 2)), mix(deep - wide * 0.3, top - 20, clamp(out * 2 - 0.2)))
    s.stroke(); s.restore()
  }
  const swing = t * (hurry ? 3.4 : 1.9) % 1, hit = swing > 0.62
  const bob = digging ? Math.sin(t * 12) * 0.7 : 0
  const jump = out >= 1 ? Math.abs(Math.sin(t * 5)) * 5 * clamp(1.9 - proud) : 0
  const dx = digging ? x - k * 0.12 : mix(x, w - 30, out), dy = digging ? deep + bob : mix(deep, top - k * 0.14, ease(out)) - jump - Math.sin(out * Math.PI) * 14
  const lean = digging ? (hit ? 0.2 : 0.04) : 0
  dots(c, w, h, s => {
    for (let i = 0; i < 26; i++) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + i * 1.7))
      s.fillStyle = `rgba(255,255,255,${tw})`; s.fillRect(random(i + 5) * w, random(i + 5.5) * (top - 8), 1.5, 1.5)
    }
    moon(s, w - 86, 17, h * 0.13)
    s.drawImage(ground(w, h, top), 0, 0, w, h)
    s.strokeStyle = '#a8a8a8'; s.lineWidth = wide + 3; hole(s)
    s.globalCompositeOperation = 'destination-out'; s.lineWidth = wide; hole(s); s.globalCompositeOperation = 'source-over'
    if (digging) { // the lamp's light
      const g = s.createRadialGradient(x + k * 0.2, dy - k * 0.6, 2, x + k * 0.3, dy - k * 0.6, k * 1.5)
      g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)')
      s.fillStyle = g; s.beginPath(); s.moveTo(x + k * 0.16, dy - k * 0.66); s.lineTo(x + k * 1.7, dy - k * 1.35); s.lineTo(x + k * 1.7, dy - k * 0.05); s.closePath(); s.fill()
    }
    // home
    s.fillStyle = '#cfcfcf'; s.fillRect(6, top - 17, 21, 18)
    s.fillStyle = '#8a8a8a'; s.beginPath(); s.moveTo(2, top - 16); s.lineTo(16.5, top - 29); s.lineTo(31, top - 16); s.fill()
    s.fillStyle = '#111'; s.fillRect(11, top - 12, 6, 6)
    ball(s, dx, dy, k, lean)
  })
  // The worm looks in from the ceiling, and leaves in a hurry.
  if (hurry) { c.font = '11px ui-monospace, Menlo, monospace'; c.fillStyle = BONE; c.fillText('on it!', dx - k * 0.5, dy - k * 1.05) }
  const wt = (t % 7) - 2.2, up = digging && wt > 0 ? clamp(Math.min(wt * 1.6, (3.4 - wt) * 4)) : 0
  if (up > 0 && dug > 0.25) {
    const wx = mix(from + 24, x, 0.45), wy = deep - wide * 0.8
    const sway = Math.sin(t * 5) * 2.4
    line(c, BONE, 5, [wx, wy], [wx + sway, wy + up * 7], [wx + sway * 1.5 + up * 4, wy + up * 13])
    c.fillStyle = INK; c.beginPath(); c.arc(wx + sway * 1.5 + up * 4 + 1, wy + up * 13, 1.1, 0, TAU); c.fill()
  }
  legs(c, dx, dy, k, digging ? t * 9 : 0, BONE)
  helmet(c, dx, dy, k, lean)
  eyes(c, dx, dy, k, lean, digging ? 1 : -0.7, t % 3.1 < 0.14)
  if (digging) {
    const hx = dx + k * 0.3, hy = dy - k * 0.24, angle = hit ? 0.95 : mix(0.7, -0.5, clamp(swing * 2.2))
    line(c, BONE, k * 0.055, [dx + k * 0.12, dy - k * 0.26], [hx, hy])
    pick(c, hx, hy, angle, k)
    if (hit) for (let i = 0; i < 6; i++) { // chips
      const f = (swing - 0.62) / 0.38, a = -2.4 + i * 0.4
      c.fillStyle = BONE; c.beginPath(); c.arc(x + k * 0.75 + Math.cos(a) * f * 18, dy - k * 0.35 + Math.sin(a) * f * 12 + f * f * 15, 1.3 * (1 - f) + 0.3, 0, TAU); c.fill()
    }
  } else if (out >= 1) { // the book, held up for whoever it is for
    const wave = Math.sin(t * 7) * 0.12 * clamp(2.4 - proud)
    c.save(); c.translate(dx - k * 0.52, dy - k * 0.36); c.rotate(-0.25 + wave)
    line(c, BONE, k * 0.055, [k * 0.2, k * 0.14], [0, 0]); book(c, 0, k * 0.02, k * 1.1); c.restore()
  }
}
const CLIMB = 0.9 // seconds
let dug = 0, hurried = -1e9

// One tunnel: it is opened where it was dug to.
export function dig(c, w, h, t) {
  dug = Math.max(0.05, 0.92 * (1 - Math.exp(-t / 5)))
  scene(c, w, h, t, { dug, out: 0, proud: 0, hurry: clamp((hurried + 1500 - performance.now()) / 300) })
}
export function hurry() { hurried = performance.now() }

export function comeOut(c, w, h, t) {
  scene(c, w, h, t, { dug: mix(dug || 1, 1, clamp(t * 4)), out: clamp(t / CLIMB, 0.01), proud: t - CLIMB, hurry: 0 })
}
export const jumpAgain = film => film.start(CLIMB)
