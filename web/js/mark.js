// The drop of the name. It opens its eyes when somebody comes near, and hops when pressed.
import { BLACK, RED } from './look.js'
import { TAU, canvasOf, clamp, css, drop, still } from './draw.js'
import { alone } from './clock.js'
import { Guest, pointer } from './pointer.js'

const HOP = 700 // milliseconds

class Mark extends Guest {
  place = [0, 0, 0, 0]
  hopped = -1e9
  awake = false

  close(px, py) { const [x, y, w, h] = this.place; return Math.hypot(px - x - w / 2, py - y - h / 2) < 130 }
  near(px, py) { return this.awake || this.close(px, py) }
  press(px, py) {
    const [x, y, w, h] = this.place
    if (px > x - 6 && px < x + w + 6 && py > y && py < y + h) this.hopped = performance.now()
    return false
  }

  picture(place, scale) {
    this.comes()
    this.place = place
    const [px, py, w, h] = place, [canvas, c] = canvasOf(w, h, scale), k = 25, now = performance.now()
    const f = (now - this.hopped) / HOP, up = f < 1 && !still.matches
    this.awake = this.close(pointer.x, pointer.y) && now - pointer.at < 4000
    const squash = up ? (f < 0.15 ? 0.8 : f > 0.85 ? 0.86 : 1.06) : 1
    const y = h / 2 + 13 - (up ? Math.sin(clamp((f - 0.12) / 0.76) * Math.PI) * 12 : 0)
    c.save(); c.translate(w / 2, y); c.rotate(up ? Math.sin(f * TAU) * 0.35 : 0); c.scale(1 / Math.sqrt(squash), squash)
    drop(c, 0, 0, k); c.fillStyle = css(RED); c.fill()
    if (this.awake || up) {
      const dx = pointer.x - px - w / 2, dy = pointer.y - py - y + k * 0.4, d = Math.hypot(dx, dy) || 1
      for (const e of [-1, 1]) {
        c.fillStyle = '#fff'; c.beginPath(); c.arc(e * 3.7, -k * 0.4, 3.2, 0, TAU); c.fill()
        c.fillStyle = css(BLACK); c.beginPath(); c.arc(e * 3.7 + dx / d * 1.3, -k * 0.4 + dy / d * 1.3, 1.6, 0, TAU); c.fill()
      }
    }
    c.restore()
    if (up || this.awake) alone(up ? 16 : 120)
    return canvas
  }
}
export const mark = new Mark()
