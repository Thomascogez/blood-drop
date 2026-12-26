// The moving pictures: a drop that digs a tunnel, waits with a book, or lands with a splash, and the
// marks of red ink. Drawn on the spot like a film shot frame by frame, twelve a second, and printed in
// dots as fine as the old newspapers' best. No application logic: `print.js` asks by number.

export const FPS = 12
const BONE = '#e8e4d9', RED = '#e8203e', INK = '#0c0c0b', DEEP = '#121211'
const TAU = Math.PI * 2
const still = matchMedia('(prefers-reduced-motion: reduce)')

const random = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = x => 1 - (1 - clamp(x)) ** 3
const mix = (a, b, t) => a + (b - a) * t

function canvasOf(w, h, k) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * k))
  canvas.height = Math.max(1, Math.round(h * k))
  const c = canvas.getContext('2d', { willReadFrequently: false })
  c.scale(k, k)
  return [canvas, c]
}

// Prints what `draw` paints as dots: red where it is red, `ink` elsewhere. On `paper` the dark places
// get the large dots. What is left clear stays clear.
const PITCH = 1.35
function dots(c, w, h, draw, { ink = BONE, paper = false } = {}) {
  const tall = PITCH * 0.866, cols = Math.ceil(w / PITCH) * 2, rows = Math.ceil(h / tall)
  const small = document.createElement('canvas')
  small.width = cols; small.height = rows
  const s = small.getContext('2d', { willReadFrequently: true })
  s.scale(cols / w, rows / h)
  draw(s)
  const d = s.getImageData(0, 0, cols, rows).data
  const plain = new Path2D(), red = new Path2D()
  for (let r = 0; r < rows; r++) for (let q = r & 1; q < cols; q += 2) {
    const p = (r * cols + q) * 4, a = d[p + 3] / 255
    if (a < 0.05) continue
    const isRed = d[p] - d[p + 2] > 45
    const light = (isRed ? d[p] / 232 : (d[p] + d[p + 1] + d[p + 2]) / 765)
    const t = clamp(paper && !isRed ? 1 - light : light) * a
    if (t < 0.03) continue
    const x = (q / 2 + 0.5) * PITCH, y = (r + 0.5) * tall, R = 0.62 * PITCH * Math.sqrt(t)
    const path = isRed ? red : plain
    path.moveTo(x + R, y)
    path.arc(x, y, R, 0, TAU)
  }
  c.fillStyle = ink; c.fill(plain)
  c.fillStyle = RED; c.fill(red)
}

// ---- The drop ----

// Its body, `k` points high, standing on `x`, `y`.
function body(c, x, y, k, lean = 0, squash = 1) {
  c.save()
  c.translate(x, y); c.rotate(lean); c.scale(1 / Math.sqrt(squash), squash)
  const r = k * 0.38, cy = -r
  const g = c.createRadialGradient(-r * 0.45, cy - r * 0.35, r * 0.1, 0, cy, r * 1.7)
  g.addColorStop(0, 'rgb(255,60,85)'); g.addColorStop(0.45, 'rgb(200,14,40)'); g.addColorStop(1, 'rgb(75,0,8)')
  c.fillStyle = g
  c.beginPath()
  const a = Math.asin(r / (k - r))
  c.moveTo(0, -k); c.arc(0, cy, r, -a, Math.PI + a); c.closePath(); c.fill()
  c.restore()
}

// Eyes, `look` from -1 to 1, shut while `blink`.
function eyes(c, x, y, k, lean, look, blink, down = 0) {
  c.save()
  c.translate(x, y); c.rotate(lean)
  for (const side of [-1, 1]) {
    const ex = side * k * 0.13 + look * k * 0.09, ey = -k * 0.42, r = k * 0.105
    if (blink) { c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(ex - r, ey); c.lineTo(ex + r, ey); c.stroke(); continue }
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, r, 0, TAU); c.fill()
    c.fillStyle = INK; c.beginPath(); c.arc(ex + look * r * 0.45, ey + down * r * 0.5, r * 0.5, 0, TAU); c.fill()
  }
  c.restore()
}

function line(c, color, width, ...points) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'
  c.beginPath()
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
  c.stroke()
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

function book(c, x, y, k, open, color = BONE, back = INK) {
  c.fillStyle = color
  if (!open) { c.fillRect(x - k * 0.16, y - k * 0.42, k * 0.32, k * 0.42); line(c, back, 1, [x - k * 0.09, y - k * 0.42], [x - k * 0.09, y]); return }
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * k * 0.36, y - k * 0.08); c.lineTo(x + s * k * 0.36, y - k * 0.36); c.lineTo(x, y - k * 0.27); c.closePath(); c.fill()
  }
  line(c, back, 1, [x, y], [x, y - k * 0.27])
}

// ---- The tunnel ----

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

// `dug` is how far the tunnel goes, 0 to 1. `out` is how far the drop has climbed out of its end.
function tunnel(c, w, h, t, dug, out) {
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
  const swing = t * 1.9 % 1, hit = swing > 0.62
  const bob = digging ? Math.sin(t * 12) * 0.7 : 0
  const jump = out >= 1 ? Math.abs(Math.sin(t * 5)) * 5 * clamp(1.9 - (t - outAt)) : 0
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
    body(s, dx, dy, k, lean)
  })
  // The worm looks in from the ceiling, and leaves in a hurry.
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
    const wave = Math.sin(t * 7) * 0.12 * clamp(2.4 - (t - outAt))
    c.save(); c.translate(dx - k * 0.52, dy - k * 0.36); c.rotate(-0.25 + wave)
    line(c, BONE, k * 0.055, [k * 0.2, k * 0.14], [0, 0]); book(c, 0, k * 0.02, k * 1.1, false); c.restore()
  }
}
let dugSoFar = 0, outAt = 0

// ---- Red ink ----

// A block of ink with edges as a worn stamp leaves them. The edge depends on the place only, so a
// block that grows doesn't boil.
function marker(c, w, h) {
  const edge = (i, n) => 0.4 + 1.5 * random(Math.floor(i) + n) * (random(Math.floor(i / 3) + n * 3) > 0.35 ? 1 : 0.35)
  c.fillStyle = RED
  c.beginPath(); c.moveTo(0.5, 1)
  for (let x = 2; x < w - 1; x += 3) c.lineTo(x, edge(x / 3, 7))
  c.lineTo(w - 0.4, 1.2)
  for (let y = 3; y < h - 1; y += 3) c.lineTo(w - edge(y / 3, 17), y)
  for (let x = w - 1; x > 1; x -= 3) c.lineTo(x, h - edge(x / 3, 29))
  for (let y = h - 1; y > 1; y -= 3) c.lineTo(edge(y / 3, 43), y)
  c.fill()
  c.globalCompositeOperation = 'destination-out' // where the ink didn't take
  for (let i = 0; i < w * h / 130; i++) { c.globalAlpha = 0.5; c.beginPath(); c.arc(random(i + 61) * 700 % w, random(i + 67) * h, 0.35 + random(i) * 0.35, 0, TAU); c.fill() }
}

function stroke(c, w, h) {
  c.fillStyle = RED
  c.beginPath(); c.moveTo(0, h * 0.35)
  for (let x = 0; x <= w; x += 4) c.lineTo(x, h * 0.18 + random(Math.floor(x / 4) + 3) * h * 0.22)
  for (let x = w; x >= 0; x -= 4) c.lineTo(x, h * 0.72 + random(Math.floor(x / 4) + 91) * h * 0.28)
  c.fill()
}

function hatch(c, w, h, gap, color) {
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip()
  c.strokeStyle = color; c.lineWidth = 1; c.beginPath()
  for (let x = -h; x < w; x += gap) { c.moveTo(x, h); c.lineTo(x + h, 0) }
  c.stroke(); c.restore()
}

// Red running over hatching, for as long as nobody knows how long it takes.
function busy(c, w, h, t) {
  hatch(c, w, h, 4, '#57534a')
  const at = (t * 0.9 % 1.5) - 0.25, half = 0.26
  const [canvas, s] = canvasOf(w, h, c.canvas.width / w)
  dots(s, w, h, q => {
    for (let x = 0; x < w; x += 2) {
      const f = clamp(1 - Math.abs(x / w - at) / half)
      if (f > 0) { q.fillStyle = `rgba(232,20,50,${clamp(f * 2.2 * (0.7 + 0.3 * Math.sin(x * 0.3 + t * 9)))})`; q.fillRect(x, 0, 2, h) }
    }
  })
  c.drawImage(canvas, 0, 0, w, h)
}

// The place of a cover that is on its way.
function blank(c, w, h, t) {
  c.fillStyle = '#151513'; c.fillRect(0, 0, w, h)
  hatch(c, w, h, 6, '#2a2925')
  const at = (t * 0.55 % 1.6) - 0.3
  const g = c.createLinearGradient(0, h, w, 0)
  g.addColorStop(clamp(at - 0.25), 'rgba(113,108,98,0)'); g.addColorStop(clamp(at), 'rgba(156,151,139,1)'); g.addColorStop(clamp(at + 0.25), 'rgba(113,108,98,0)')
  hatch(c, w, h, 6, g)
}

// ---- The drop at home ----

function reading(c, w, h, t) {
  const k = h * 0.66, x = w / 2, y = h * 0.8
  const page = t % 6, nod = Math.sin(t * 1.4) * 0.025
  dots(c, w, h, s => {
    s.fillStyle = 'rgba(0,0,0,.4)'; s.beginPath(); s.ellipse(x, y + k * 0.17, k * 0.5, k * 0.07, 0, 0, TAU); s.fill()
    body(s, x, y, k, nod, 1 + Math.sin(t * 2.2) * 0.012)
  }, { ink: DEEP, paper: true })
  legs(c, x, y, k, 0, DEEP)
  // It looks up now and then, to see whether something is coming.
  const up = page > 4.4 && page < 5.6
  eyes(c, x, y, k, nod, up ? 0.8 : Math.sin(t * 1.5) * 0.4, t % 3.7 < 0.17, up ? -0.9 : 1)
  c.lineWidth = 1.2; c.strokeStyle = DEEP
  book(c, x, y - k * 0.02, k, true, '#fffdf5', DEEP)
  for (const s of [-1, 1]) line(c, DEEP, 1.2, [x, y - k * 0.02], [x + s * k * 0.36, y - k * 0.1], [x + s * k * 0.36, y - k * 0.38], [x, y - k * 0.29])
  if (page < 0.5) { const f = 1 - page * 4; line(c, DEEP, 1.2, [x, y - k * 0.02], [x + f * k * 0.34, y - k * 0.2], [x + f * k * 0.34, y - k * 0.46], [x, y - k * 0.29]) }
}

function splash(c, w, h, t) {
  const x = 16, ground = h - 13, fall = 0.26
  if (t < fall) { const f = t / fall; c.save(); dots(c, w, h, s => body(s, x, mix(-4, ground, f * f), 26, 0, 1.15)); c.restore(); return }
  const f = (t - fall) / 0.6
  if (f >= 1) return
  dots(c, w, h, s => {
    s.fillStyle = 'rgb(225,20,50)'
    s.beginPath(); s.ellipse(x, ground, 16 + 26 * ease(f), 8 * (1 - f), 0, 0, TAU); s.fill()
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI * (0.03 + 0.94 * i / 12), v = 34 + random(i) * 46
      const px = x + Math.cos(a) * v * f, py = ground + Math.sin(a) * v * f + 62 * f * f
      s.beginPath(); s.arc(px, py, (1.5 + random(i + 2) * 3) * (1 - f), 0, TAU); s.fill()
    }
  })
}

// ---- By number ----

// `lasts` is after how many seconds a picture stops moving, `rests` where it stands with reduced motion.
const SCENES = {
  0x10: { draw(c, w, h, t) { dugSoFar = Math.max(0.05, 0.92 * (1 - Math.exp(-t / 5))); tunnel(c, w, h, t, dugSoFar, 0) }, rests: 6 },
  0x11: { draw(c, w, h, t) { const o = clamp(t / 0.9); outAt = 0.9; tunnel(c, w, h, t, mix(dugSoFar || 1, 1, clamp(t * 4)), Math.max(o, 0.01)) }, lasts: 3.4, rests: 9 },
  0x12: { draw: busy, rests: 0.45 },
  0x13: { draw: blank, rests: 0 },
  0x14: { draw: marker, lasts: 0 },
  0x15: { draw: stroke, lasts: 0 },
  0x16: { draw: reading, lasts: 32, rests: 2 }, // then it is absorbed, and the page costs nothing,
  0x17: { draw: splash, lasts: 1, rests: 1 },
}

const began = new Map() // number -> when it came into view, and when it was last drawn
let made = new Map() // the drawings of this moment, by number and size
let moment = -1

export const isScene = n => n in SCENES

// The picture `n` as it is now, and whether it will look different soon.
export function scene(n, w, h, scale, now = performance.now()) {
  const it = SCENES[n], step = Math.floor(now * FPS / 1000)
  if (step !== moment) {
    moment = step
    for (const [key, x] of made) if (x.step >= 0) made.delete(key)
    if (made.size > 80) made = new Map()
  }
  let life = began.get(n)
  if (!life || now - life.seen > 700) began.set(n, life = { from: now, seen: now })
  life.seen = now
  let t = still.matches ? it.rests ?? 0 : Math.floor((now - life.from) * FPS / 1000) / FPS
  const moves = !still.matches && (it.lasts === undefined || t < it.lasts)
  if (!moves && !still.matches) t = it.lasts
  const key = `${n}:${Math.round(w)}:${Math.round(h)}:${scale}`
  let x = made.get(key)
  if (!x) {
    const [canvas, c] = canvasOf(w, h, scale)
    it.draw(c, w, h, t)
    made.set(key, x = { canvas, step: moves ? step : -1 })
  }
  return [x.canvas, moves]
}
