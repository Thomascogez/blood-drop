// Prints still pictures the way old newspapers did: rows of dots, every other row shifted by half a
// dot, each dot as large as its place is light.
import { BLACK, BODY, BODY_CUT, BONE, CHIN, DROP_ON_PAPER, RIM, RIM_MOST, SHADE_DARK, SHADE_LIGHT } from './look.js'
import { canvasOf, drop, parts } from './draw.js'

const PAPER = parts(BONE), NIGHT = parts(BLACK)
const PITCH = 2 // CSS pixels between dots

// `tone(u, v)` is how light the place is, 0 to 1, or below 0 where nothing is printed. With no
// `ground` the gaps stay clear.
function print(w, h, scale, tone, ink, ground, dot = PITCH, dropped = false) {
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale))
  const pitch = Math.max(dot * scale, 2.5), tall = pitch * 0.866
  const cols = Math.ceil(W / pitch) + 2, rows = Math.ceil(H / tall) + 2
  const radius = new Float32Array(cols * rows)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const t = tone(((c + (r & 1) / 2) * pitch) / W, (r * tall) / H)
    radius[r * cols + c] = t < 0 ? -1 : 0.62 * pitch * Math.sqrt(Math.min(t, 1))
  }
  const [canvas, ctx] = canvasOf(W, H, 1), out = ctx.createImageData(W, H), d = out.data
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
  if (dropped) { // cut out along a smooth edge, through the dots
    const k = Math.min(W / 0.76, H)
    ctx.globalCompositeOperation = 'destination-in'
    drop(ctx, 0.38 * k, k, k)
    ctx.fill()
  }
  return canvas
}

const noise = (u, v) => { const n = Math.sin(u * 1271.7 + v * 3117.3) * 43758.5453; return n - Math.floor(n) }

// The light on a drop that fills its box, from the upper left.
function dropLight(u, v) {
  const x = (u * 76 - 38) / 38, y = (v * 100 - 62) / 38
  const z = Math.sqrt(Math.max(0, 1 - x * x - Math.min(y * y, 1) * 0.8))
  return Math.min(1, 0.14 + 0.95 * Math.max(0, -0.5 * x - 0.45 * y + 0.75 * z))
}

// The reader's body: lit from above, with a bright edge, and open where its screen is. `cut` lets it
// run off the page below.
function body(w, h, scale, cut) {
  const rim = Math.min(Math.round(w * RIM), RIM_MOST), chin = Math.round(h * CHIN)
  return print(w, h, scale, (u, v) => {
    const x = u * w, y = v * h, below = cut ? Infinity : h - y
    if (x > rim && x < w - rim && y > rim && (cut || y < h - chin)) return -1
    if (Math.min(x, y, w - x, below) < 2.2) return 1
    if (Math.max(rim - x, x - (w - rim), rim - y, cut ? -Infinity : y - (h - chin)) < 2.6) return 0.04
    const key = !cut && Math.abs(x - w / 2) < w * 0.075 && Math.abs(y - (h - chin / 2)) < Math.min(chin * 0.17, 7)
    if (key) return y < h - chin / 2 ? 0.95 : 0.7
    return 0.61 - 0.39 * v - 0.16 * u + (noise(u, v) - 0.5) * 0.12
  }, PAPER, NIGHT)
}

// Rises from below.
const shade = (u, v) => Math.max(0, v - 0.35) * 0.75

const TEXTURES = {
  [BODY]: (w, h, scale) => body(w, h, scale, false),
  [BODY_CUT]: (w, h, scale) => body(w, h, scale, true),
  [DROP_ON_PAPER]: (w, h, scale) => print(w, h, scale, (u, v) => 1.05 - 0.8 * dropLight(u, v), NIGHT, null, w > 60 ? PITCH : 1.5, true),
  [SHADE_LIGHT]: (w, h, scale) => print(w, h, scale, shade, PAPER, null),
  [SHADE_DARK]: (w, h, scale) => print(w, h, scale, shade, NIGHT, null),
}

const MAX_PRINTS = 60
const prints = new Map() // "id:width:height:scale" -> canvas, the least recently drawn first

export function texture(id, w, h, scale) {
  const key = `${id}:${Math.round(w)}:${Math.round(h)}:${scale}`
  const canvas = prints.get(key) ?? TEXTURES[id](w, h, scale)
  prints.delete(key)
  prints.set(key, canvas)
  if (prints.size > MAX_PRINTS) prints.delete(prints.keys().next().value)
  return canvas
}
