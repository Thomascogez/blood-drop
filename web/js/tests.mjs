// Tries the parts of the built page's scripts that mind time and fingers: scripts/build-web.sh, then
// node --test web/js/tests.mjs
import assert from 'node:assert/strict'
import { test, mock } from 'node:test'

const on = {}
globalThis.addEventListener = (kind, f) => { on[kind] = f }
let frames = []
globalThis.requestAnimationFrame = f => frames.push(f)
const frame = () => { for (const f of frames.splice(0)) f() }
globalThis.matchMedia = () => ({ matches: true })
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (o, k) => o[k] ?? (() => ({ addColorStop() {}, width: 9 })), set: (o, k, v) => (o[k] = v, true) }) }) }
globalThis.Path2D = class { moveTo() {} arc() {} }
const from = name => import(`../../dist/web/${name}.js`)
const { Guest, clear, pointer, watch } = await from('pointer')
const { alone, onAlone } = await from('clock')
const { Actor } = await from('actor')
watch({ getBoundingClientRect: () => ({ left: 0, top: 0 }) })
const finger = (kind, x, y, isPrimary = true) => on[kind]({ isPrimary, clientX: x, clientY: y, stopPropagation() {}, preventDefault() {} })

test('the earliest wish to draw wins, and a frame draws once', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  let drawn = 0
  onAlone(() => drawn++)
  alone(120); alone(30)
  mock.timers.tick(31)
  alone(0); mock.timers.tick(1); frame(); assert.equal(drawn, 1)
  mock.timers.tick(200); frame(); assert.equal(drawn, 1)
  mock.timers.reset()
})

test('a second finger changes nothing', () => {
  class Toy extends Guest { held = false; press(x) { return this.held = x < 10 } drag() {} release() { this.held = false } }
  const toy = new Toy()
  toy.comes()
  finger('pointerdown', 5, 5)
  finger('pointerdown', 50, 50, false); finger('pointerup', 50, 50, false)
  assert.ok(toy.held)
  finger('pointerup', 5, 5)
  assert.ok(!toy.held)
})

test('a picture that left starts anew when it comes back', () => {
  const guest = new Guest()
  assert.ok(guest.comes())
  clear(); assert.ok(!guest.comes())
  clear(); clear(); assert.ok(guest.comes())
})

test('with reduced motion the drop stands in the middle again after it was away', () => {
  const drop = new Actor('waiting'), show = () => drop.picture('waiting', false, [0, 0, 300, 200], 1)
  show(); const x = drop.x
  clear(); clear(); show()
  assert.ok(x > 50 && drop.x === x, `${x} ${drop.x}`)
  clear(); drop.picture('waiting', false, [0, 0, 200, 100], 1)
  assert.ok(drop.floor <= 100 && drop.x < 200, 'it keeps to a smaller place')
})
