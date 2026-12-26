// Prints pictures the way old newspapers did: rows of dots, every other row shifted by half a dot,
// each dot as large as its place is light. No application logic: `picture` answers `render.js`.
import { photo, soon } from './bridge.js'
import { isLiving, isScene, scene } from './scene.js'

const BONE = [232, 228, 217], INK = [14, 14, 13]
const PITCH = 2 // CSS pixels between dots
const TEXTURE = 0xFFFFFF00 // as `web/view.blood` numbers its pictures
const MAX_PRINTS = 60

// `tone(u, v)` is how light the place is, 0 to 1, or below 0 where nothing is printed. With no
// `ground` the gaps stay clear.
function print(w, h, scale, tone, ink, ground, dot = PITCH, shape = null) {
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale))
  const pitch = Math.max(dot * scale, 2.5), tall = pitch * 0.866
  const cols = Math.ceil(W / pitch) + 2, rows = Math.ceil(H / tall) + 2
  const radius = new Float32Array(cols * rows)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const t = tone(((c + (r & 1) / 2) * pitch) / W, (r * tall) / H)
    radius[r * cols + c] = t < 0 ? -1 : 0.62 * pitch * Math.sqrt(Math.min(t, 1))
  }
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d'), out = ctx.createImageData(W, H), d = out.data
  for (let y = 0, p = 0; y < H; y++) {
    const r0 = Math.floor((y + 0.5) / tall)
    for (let x = 0; x < W; x++, p += 4) {
      let cover = 0, there = false
      for (let r = r0; r <= r0 + 1; r++) {
        const c = Math.round((x + 0.5) / pitch - (r & 1) / 2)
        if (c < 0 || r >= rows) continue
        const R = radius[r * cols + c]
        if (R < 0) continue
        there = true
        const dx = x + 0.5 - (c + (r & 1) / 2) * pitch, dy = y + 0.5 - r * tall
        cover = Math.max(cover, Math.min(1, R - Math.sqrt(dx * dx + dy * dy) + 0.5))
      }
      if (ground && there) {
        for (let k = 0; k < 3; k++) d[p + k] = ground[k] + (ink[k] - ground[k]) * cover
        d[p + 3] = 255
      } else { d[p] = ink[0]; d[p + 1] = ink[1]; d[p + 2] = ink[2]; d[p + 3] = 255 * cover }
    }
  }
  ctx.putImageData(out, 0, 0)
  if (shape) { // cut out along a smooth edge, through the dots
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fill(shape(W, H))
  }
  return canvas
}

const noise = (u, v) => { const n = Math.sin(u * 1271.7 + v * 3117.3) * 43758.5453; return n - Math.floor(n) }

// The drop's outline, in a box 76 wide and 100 high: a round belly and two straight sides up to the tip.
function dropShape(W, H) {
  const path = new Path2D(), k = Math.min(W / 76, H / 100), a = Math.asin(38 / 61)
  path.moveTo(38 * k, k)
  path.arc(38 * k, 62 * k, 38 * k, -a, Math.PI + a)
  path.closePath()
  return path
}

// Its light, from the upper left.
function drop(u, v) {
  const x = (u * 76 - 38) / 38, y = (v * 100 - 62) / 38
  const z = Math.sqrt(Math.max(0, 1 - x * x - Math.min(y * y, 1) * 0.8))
  return Math.min(1, 0.14 + 0.95 * Math.max(0, -0.5 * x - 0.45 * y + 0.75 * z))
}

// Textures by number. Each gets the box's width and height too, in CSS pixels.
const TEXTURES = {
  // The reader's body: lit from above, with a bright rim, and open where its screen is.
  2: (w, h) => {
    const rim = Math.round(w * 0.055), chin = Math.round(h * 0.13)
    return print1(w, h, (u, v) => {
      const x = u * w, y = v * h
      if (x > rim && x < w - rim && y > rim && y < h - chin) return -1
      const edge = Math.min(x, y, w - x, h - y)
      const hole = Math.max(rim - x, x - (w - rim), rim - y, y - (h - chin))
      if (edge < 2.2) return 1
      if (hole < 2.6) return 0.04
      const key = Math.abs(x - w / 2) < w * 0.075 && Math.abs(y - (h - chin / 2)) < Math.min(chin * 0.17, 7)
      if (key) return y < h - chin / 2 ? 0.95 : 0.7
      return 0.62 - 0.42 * v - 0.16 * u + (noise(u, v) - 0.5) * 0.12
    }, BONE, INK)
  },
  // The same body, running off the page below.
  3: (w, h) => {
    const rim = Math.round(w * 0.055)
    return print1(w, h, (u, v) => {
      const x = u * w, y = v * h
      if (x > rim && x < w - rim && y > rim) return -1
      if (Math.min(x, y, w - x) < 2.2) return 1
      if (Math.max(rim - x, x - (w - rim), rim - y) < 2.6) return 0.04
      return 0.6 - 0.35 * v - 0.16 * u + (noise(u, v) - 0.5) * 0.12
    }, BONE, INK)
  },
  // The drop, on the reader's paper.
  5: (w, h) => print1(w, h, (u, v) => 1.05 - 0.8 * drop(u, v), INK, null, w > 60 ? PITCH : 1.5, dropShape),
  // A shade rising from below: light on dark covers, dark on light ones.
  6: (w, h) => print1(w, h, (u, v) => Math.max(0, v - 0.35) * 0.75, BONE, null),
  7: (w, h) => print1(w, h, (u, v) => Math.max(0, v - 0.35) * 0.75, INK, null),
}
let scaleNow = 1
const print1 = (w, h, tone, ink, ground, dot, shape) => print(w, h, scaleNow, tone, ink, ground, dot, shape)

const prints = new Map() // "id:width:height" -> canvas, the least recently drawn first
function keep(key, canvas) {
  prints.delete(key)
  prints.set(key, canvas)
  if (prints.size > MAX_PRINTS) prints.delete(prints.keys().next().value)
  return canvas
}

// The drops that live here move thirty times a second, so they are drawn again by themselves, not
// with the whole page. `render.js` says how.
export const living = raw => raw >= TEXTURE && isLiving(raw - TEXTURE)
let redraw = () => {}, planned = 0
export function onAct(how) { redraw = how }
export function act(ms) { planned ||= setTimeout(() => requestAnimationFrame(() => { planned = 0; redraw() }), ms) }

// What to draw for picture `raw` in a box `w` by `h` at `x`, `y`: a book's cover, or null until it is loaded, or
// one of the textures.
export function picture(raw, x, y, w, h, scale) {
  if (raw < TEXTURE) return photo(raw)
  scaleNow = Math.min(scale, 2)
  if (isScene(raw - TEXTURE)) {
    const [canvas, wait] = scene(raw - TEXTURE, [x, y, w, h], scaleNow)
    if (wait) isLiving(raw - TEXTURE) ? act(wait) : soon(wait)
    return canvas
  }
  const key = `${raw}:${Math.round(w)}:${Math.round(h)}:${scaleNow}`
  return keep(key, prints.get(key) ?? TEXTURES[raw - TEXTURE](w, h))
}
