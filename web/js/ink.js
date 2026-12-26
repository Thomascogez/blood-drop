// Red ink, hatching, and pictures printed in dots as fine as the old newspapers' best.
import { BONE, DIM, EDGE, LIT, PANEL, RED, SOFT } from './look.js'
import { TAU, canvasOf, clamp, css, drop, ease, mix, parts, random } from './draw.js'

// Prints what `draw` paints as dots: red where it is red, bone elsewhere. What is left clear stays clear.
const PITCH = 1.35
export function dots(c, w, h, draw) {
  const tall = PITCH * 0.866, cols = Math.ceil(w / PITCH) * 2, rows = Math.ceil(h / tall)
  const [, s] = canvasOf(cols, rows, 1, { willReadFrequently: true })
  s.scale(cols / w, rows / h)
  draw(s)
  const d = s.getImageData(0, 0, cols, rows).data
  const plain = new Path2D(), red = new Path2D()
  for (let r = 0; r < rows; r++) for (let q = r & 1; q < cols; q += 2) {
    const p = (r * cols + q) * 4, a = d[p + 3] / 255
    if (a < 0.05) continue
    const isRed = d[p] - d[p + 2] > 45
    const light = (isRed ? d[p] / 232 : (d[p] + d[p + 1] + d[p + 2]) / 765)
    const t = clamp(light) * a
    if (t < 0.03) continue
    const x = (q / 2 + 0.5) * PITCH, y = (r + 0.5) * tall, R = 0.62 * PITCH * Math.sqrt(t)
    const path = isRed ? red : plain
    path.moveTo(x + R, y)
    path.arc(x, y, R, 0, TAU)
  }
  c.fillStyle = css(BONE); c.fill(plain)
  c.fillStyle = css(RED); c.fill(red)
}

// A drop with light on it, to be printed in dots, `k` points high, standing on `x`, `y`.
export function ball(c, x, y, k, lean = 0, squash = 1) {
  c.save()
  c.translate(x, y); c.rotate(lean); c.scale(1 / Math.sqrt(squash), squash)
  const r = k * 0.38, cy = -r
  const g = c.createRadialGradient(-r * 0.45, cy - r * 0.35, r * 0.1, 0, cy, r * 1.7)
  g.addColorStop(0, 'rgb(255,60,85)'); g.addColorStop(0.45, 'rgb(200,14,40)'); g.addColorStop(1, 'rgb(75,0,8)')
  c.fillStyle = g
  drop(c, 0, 0, k); c.fill()
  c.restore()
}

// A block of ink with edges as a worn stamp leaves them. The edge depends on the place only, so a
// block that grows doesn't boil.
export function marker(c, w, h) {
  const edge = (i, n) => 0.4 + 1.5 * random(Math.floor(i) + n) * (random(Math.floor(i / 3) + n * 3) > 0.35 ? 1 : 0.35)
  c.fillStyle = css(RED)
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

export function stroke(c, w, h) {
  c.fillStyle = css(RED)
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
export function busy(c, w, h, t) {
  hatch(c, w, h, 4, css(SOFT))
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
export function blank(c, w, h, t) {
  c.fillStyle = css(PANEL); c.fillRect(0, 0, w, h)
  hatch(c, w, h, 6, css(LIT))
  const at = (t * 0.55 % 1.6) - 0.3
  const g = c.createLinearGradient(0, h, w, 0)
  const clear = `rgba(${parts(EDGE)},0)`
  g.addColorStop(clamp(at - 0.25), clear); g.addColorStop(clamp(at), css(DIM)); g.addColorStop(clamp(at + 0.25), clear)
  hatch(c, w, h, 6, g)
}

// A book lands: a drop falls and splashes.
export function splash(c, w, h, t) {
  const x = 16, ground = h - 13, fall = 0.26
  if (t < fall) { const f = t / fall; c.save(); dots(c, w, h, s => ball(s, x, mix(-4, ground, f * f), 26, 0, 1.15)); c.restore(); return }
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
