// A moving picture, shot frame by frame like an old film, twelve a second.
import { Guest } from './pointer.js'
import { soon } from './clock.js'
import { canvasOf, still } from './draw.js'

const FPS = 12

export class Film extends Guest {
  // `draw(c, w, h, t)` draws the second `t`. It moves until `lasts`, and stands at `rests` with
  // reduced motion. `press(film)` is what a press on it does.
  constructor(draw, { lasts = Infinity, rests = 0, press } = {}) {
    super()
    Object.assign(this, { draw, lasts, rests, onPress: press, from: 0, frames: new Map() })
  }
  start(t) { this.from = performance.now() - t * 1000 }

  press(px, py) {
    if (!this.onPress) return false
    const [x, y, w, h] = this.place
    if (px >= x && px <= x + w && py >= y && py <= y + h) { this.onPress(this); soon(0) }
    return false
  }

  picture(place, scale) {
    const [, , w, h] = place, now = performance.now()
    if (this.comes()) this.from = now
    this.place = place
    const run = Math.floor((now - this.from) * FPS / 1000) / FPS, moves = !still.matches && run < this.lasts
    const t = still.matches ? this.rests : Math.min(run, this.lasts)
    const key = `${Math.round(w)}:${Math.round(h)}:${scale}`
    let frame = this.frames.get(key)
    if (frame?.t !== t) {
      const [canvas, c] = canvasOf(w, h, scale)
      this.draw(c, w, h, t)
      for (const [size, old] of this.frames) if (old.t !== t) this.frames.delete(size)
      if (this.frames.size > 40) this.frames.delete(this.frames.keys().next().value)
      this.frames.set(key, frame = { canvas, t })
    }
    if (moves) soon(1000 / FPS)
    return frame.canvas
  }
}
