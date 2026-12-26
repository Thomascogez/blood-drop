// Where the mouse or finger is on the page, and which picture it holds.
//
// A picture that comes and goes is a `Guest`. It may answer to the pointer: `near(x, y)` is whether it
// has to be drawn again when the pointer is there; `press(x, y)` does what a press there does, and is
// true when that takes hold of the picture. It then gets `drag()` and `release()`.
import { alone } from './clock.js'

export const pointer = { x: 0, y: 0, at: -1e9 }
const guests = []
let held = null

export class Guest {
  on = false // the page as it is drawn has it
  before = false // and the page before that had it
  constructor() { guests.push(this) }
  // To be called when it is drawn. Whether it has just come to the page.
  comes() {
    const fresh = !this.on && !this.before
    this.on = true
    return fresh
  }
  near() { return false }
  press() { return false }
}

// The page is drawn anew: who isn't drawn again has left.
export function clear() { for (const q of guests) { q.before = q.on; q.on = false } }

export function watch(surface) {
  const place = e => {
    const r = surface.getBoundingClientRect()
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; pointer.at = performance.now()
  }
  const there = () => guests.filter(q => q.on)
  // A second finger changes nothing.
  const listen = (kind, f) => addEventListener(kind, e => { if (e.isPrimary) f(e) }, true)
  listen('pointermove', e => {
    place(e)
    if (held) { e.stopPropagation(); held.drag() }
    if (there().some(q => q.near(pointer.x, pointer.y))) alone(0)
  })
  listen('pointerdown', e => {
    place(e)
    held = there().find(q => q.press(pointer.x, pointer.y)) ?? null
    if (held) { e.stopPropagation(); e.preventDefault() }
    alone(0)
  })
  for (const kind of ['pointerup', 'pointercancel']) listen(kind, e => {
    if (!held) return
    e.stopPropagation()
    held.release(); held = null; alone(0)
  })
}
