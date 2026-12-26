// Adapted from Blood v0.0.23, site/vendor/landing-base/src/landing/InkFieldBg.tsx (MIT).
// The dark ink water of blood-lang.org: it drifts slowly, a finger drags it and a press pushes it
// outward. Blood steps the fluid (blood_motion.wasm) and WebGL2 paints it. Without either, the page
// keeps its plain ground. Changes: no React, the whole page, and fewer frames while nobody touches it.

const FEEL = { gain: 0.08, radius: 0.1, kick: 0.16, press: 0.5 }
const GRID = 48
const PULSE_SLOTS = 6
const PULSE_SECONDS = 2.5
const EMERGE_DELAY = 0.4
const EMERGE_SECONDS = 14
const PIXEL_BUDGET = 1.1e6
const IDLE_STEP = 1 / 20 // seconds between frames when only drifting

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;      // canvas px
uniform float uScale;   // canvas px per CSS px
uniform float uTime, uEmerge, uStir;
uniform vec4 uPulses[6]; // xy = CSS px origin, z = age in seconds (< 0 inactive), w = strength
uniform vec2 uDrop;      // CSS px, where the hero drop sits
uniform sampler2D uNoise, uField;
out vec4 o;

const vec3 BG = vec3(10. / 255.);            // the sheet's ground, #0a0a0a
const vec3 WINE = vec3(28., 7., 11.) / 255.; // ink.js's wine: barely there until the eye adjusts
const float UNIT = 900.;                     // CSS px per noise unit: ink.js's scale on a desktop screen
const float PULSE = 2.5;                     // seconds each click pulse takes to roll through the ink clouds

float fbm(vec2 p) {
  return texture(uNoise, p).r * .5
    + texture(uNoise, p * 2.07 + vec2(.31, .67)).g * .3
    + texture(uNoise, p * 4.13 + vec2(.83, .19)).b * .2;
}

void main() {
  vec2 view = uRes / uScale;
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale;
  float U = min(view.x, view.y);
  float t = uTime;

  // The viscous field: zw is how far the ink here has been carried (U), xy how fast it moves.
  vec4 f = texture(uField, p / view);
  vec2 D = f.zw * U / (1. + length(f.zw) / .11);
  float crest = clamp(length(f.xy) / .28, 0., 1.) * .34;
  vec2 s = p / UNIT;
  // Printed: the murk's edges wobble a pixel or two, fixed to the page like #bs-ink on the type.
  vec2 wob = (vec2(texture(uNoise, s * 2.4).r, texture(uNoise, s * 2.4 + .5).g) - .5) * 3.8;

  // Stacking click & copy pulses anywhere in the hero: each wave physically warps/swirls the ink
  // plumes outward AND opens a lush organic fbm-fringed wine bloom right where the ink lands.
  vec2 pulseDisp = vec2(0.);
  float rawSwell = 0.;
  float dropBloom = 0.;
  for (int i = 0; i < 6; i++) {
    float age = uPulses[i].z;
    if (age < 0. || age >= PULSE) continue;
    float k = age / PULSE;
    vec2 dp = p - uPulses[i].xy;
    float dist = length(dp);
    vec2 dir = dp / max(dist, 1.0);
    float reach = (.015 + .66 * (1. - pow(1. - k, 2.0))) * UNIT;
    float band = (.09 + .18 * k) * UNIT;
    float warpN = (fbm(s * .85 + vec2(float(i) * .19, t * .018)) - .5) * 92.;
    float off = (dist + warpN - reach) / band;
    float w = exp(-off * off) * pow(1. - k, 1.35) * smoothstep(0., .08, k) * uPulses[i].w;
    vec2 tang = vec2(-dir.y, dir.x);
    pulseDisp += (dir * 54.0 + tang * (warpN * 0.24)) * w;
    rawSwell += w;
    // Localized organic ink-in-water drop right at the origin (strongest for COPIED strikes, w > 1).
    float bloomStr = max(0., uPulses[i].w - 0.95);
    if (bloomStr > 0.) {
      float rad = 36. + 175. * (1. - pow(1. - k, 2.4));
      float fringe = (fbm(s * 2.1 + vec2(float(i) * .37, -t * .025)) - .5) * 68.;
      float core = exp(-pow(max(0., dist + fringe) / rad, 2.0));
      dropBloom += core * smoothstep(0., .05, k) * pow(1. - k, 1.45) * bloomStr;
    }
  }
  // Soft saturation so rapid stacked clicks build luminous depth cleanly without clipping.
  float swell = 1. - exp(-rawSwell * 1.15);
  float bloom = 1. - exp(-dropBloom * 1.9);

  vec2 sq = (p - D - pulseDisp + wob) / UNIT;

  // Each region arrives on its own time (ink.js), then everything drifts on one slow flow.
  float a = clamp((texture(uNoise, s * .3 + vec2(.17, .53)).a * .75 + texture(uNoise, s * .7 + vec2(.6, .2)).r * .25 - .25) / .5, 0., 1.);
  float lc = smoothstep(a * .6, a * .6 + .4, uEmerge);
  vec2 flow = vec2(fbm(sq * .45 + vec2(t * .011, 0.)), fbm(sq * .45 + vec2(.5, .9) - vec2(0., t * .009))) - .5;

  // A few tall, soft plumes, the way ink sinks through still water, and silt in the water
  // between them. Large slow forms with swirled shores, never marbling.
  vec2 sp = sq * vec2(.3, .16);
  float m = texture(uNoise, sp + flow * .16 + vec2(t * .0009, -t * .0013)).r * .66
    + texture(uNoise, sp * 2.07 + flow * .22 + vec2(.31, .67 - t * .0021)).g * .26
    + texture(uNoise, sp * 4.13 + flow * .2 + vec2(.83, .19)).b * .08;
  // The drop is where the ink comes from: the water under and beside it is the most stained.
  vec2 sd = (p - uDrop - vec2(150., 190.)) / vec2(520., 430.);
  m += .17 * exp(-dot(sd, sd));
  float pool = smoothstep(.45, .75, m);
  float body = .8 + .2 * fbm(sq * 1.1 + flow * .4 + vec2(0., t * .004));
  float silt = .035 + .085 * smoothstep(.35, .8, fbm(sq * .35 + flow * .6 + vec2(-t * .003, t * .002)));
  float dens = (pool * body + silt) * pow(lc, .7);

  // The drop is the only light in the room; stirring the water or pulsing it lifts the clouds.
  vec2 rd = p - uDrop;
  float near = exp(-dot(rd, rd) / (.11 * UNIT * UNIT));
  float stir = clamp(length(D + pulseDisp * .5) / (.025 * U), 0., 1.);

  dens *= .62 + .58 * near + .34 * stir + crest * .5 + .2 * uStir * near + .68 * swell;
  dens = clamp(dens + crest * .05 + bloom * .58, 0., 1.);
  vec3 col = mix(BG, WINE, dens);
  // Subtle crimson warmth inside the fluid plumes and the organic COPIED ink bloom.
  col += vec3(28., 4., 8.) / 255. * swell * smoothstep(.05, .48, dens);
  col += vec3(72., 10., 20.) / 255. * bloom * (.35 + .65 * smoothstep(.08, .62, dens));

  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  col += (ign - .5) / 255. * smoothstep(0., .04, dens);
  o = vec4(col, 1.);
}`

// ink.js's seeded tileable value noise: four channels, every visit identical.
function noise(size, cells) {
  const out = new Uint8Array(size * size * 4)
  let seed = 0x9e3779b9
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10)
  for (let c = 0; c < 4; c++) {
    const lattice = Array.from({ length: cells * cells }, random)
    const at = (x, y) => lattice[(y % cells) * cells + (x % cells)]
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells, gy = (y / size) * cells
        const ix = Math.floor(gx), iy = Math.floor(gy)
        const fx = ease(gx - ix), fy = ease(gy - iy)
        const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx
        const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx
        out[(y * size + x) * 4 + c] = Math.round((top + (bottom - top) * fy) * 255)
      }
    }
  }
  return out
}

let emit = () => {}
// Pushes the ink outward from a point on the page. A `strength` above 1 also blooms wine red there.
export const pulse = (x, y, strength, push = 2.4) => emit(x, y, strength, push)

// `drop()` gives the page position of the logo's drop, the only light in the water.
export async function start(canvas, drop) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
  if (!gl) return
  const { instance: { exports: blood } } = await WebAssembly.instantiate(await (await fetch('blood_motion.wasm')).arrayBuffer(), {})
  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const sh = gl.createShader(type)
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh) ?? 'ink shader')
    gl.attachShader(prog, sh)
  }
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog) ?? 'ink link')
  gl.useProgram(prog)
  const u = n => gl.getUniformLocation(prog, n)
  const loc = { res: u('uRes'), scale: u('uScale'), time: u('uTime'), emerge: u('uEmerge'), drop: u('uDrop'), pulses: u('uPulses[0]') }
  const texture = (unit, wrap) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  }
  texture(0, gl.REPEAT)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise(128, 8))
  texture(1, gl.CLAMP_TO_EDGE)
  gl.uniform1i(u('uNoise'), 0)
  gl.uniform1i(u('uField'), 1)

  const floats = GRID * GRID * 4
  const state = blood.blood_alloc(floats * 4, 16), texels = blood.blood_alloc(floats, 16)
  const field = () => new Float32Array(blood.memory.buffer, state, floats)
  field().fill(0)
  const upload = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, GRID, GRID, 0, gl.RGBA, gl.FLOAT, field())
  upload()

  let w = 1, h = 1, scale = 1, clock = 0
  const fit = () => {
    w = Math.max(1, canvas.clientWidth)
    h = Math.max(1, canvas.clientHeight)
    scale = Math.min(Math.min(devicePixelRatio || 1, 2) * 0.5, Math.sqrt(PIXEL_BUDGET / (w * h)))
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
  }
  const pulses = Array.from({ length: PULSE_SLOTS }, () => ({ x: 0, y: 0, at: -99, strength: 0 }))
  const packed = new Float32Array(PULSE_SLOTS * 4)
  let slot = 0, press = null
  const draw = still => {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(loc.res, canvas.width, canvas.height)
    gl.uniform1f(loc.scale, scale)
    gl.uniform1f(loc.time, clock)
    const x = still ? 1 : Math.min(Math.max((clock - EMERGE_DELAY) / EMERGE_SECONDS, 0), 1)
    gl.uniform1f(loc.emerge, 1 - (1 - x) ** 2.4)
    gl.uniform2f(loc.drop, ...drop())
    pulses.forEach((p, i) => {
      const age = clock - p.at, on = p.at >= 0 && age < PULSE_SECONDS
      packed.set([p.x, p.y, on ? age : -1, on ? p.strength : 0], i * 4)
    })
    gl.uniform4fv(loc.pulses, packed)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  fit()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    clock = 40
    draw(true)
    new ResizeObserver(() => { fit(); draw(true) }).observe(canvas)
    return
  }

  emit = (x, y, strength, push) => {
    pulses[slot] = { x, y, at: clock, strength }
    slot = (slot + 1) % PULSE_SLOTS
    press = { x, y, at: clock, rate: FEEL.kick * push * Math.PI / (2 * FEEL.press) }
  }
  const finger = { x: 0, y: 0, live: false, fresh: false, presence: 0 }
  const hand = { x: 0, y: 0, vx: 0, vy: 0 }
  const follow = e => {
    if (!finger.live) finger.fresh = true
    Object.assign(finger, { x: e.clientX, y: e.clientY, live: true })
  }
  const lift = e => { if (e.pointerType !== 'mouse') finger.live = false }
  addEventListener('pointermove', follow, { passive: true, capture: true })
  addEventListener('pointerdown', follow, { passive: true, capture: true })
  addEventListener('pointerup', lift, { passive: true, capture: true })
  addEventListener('pointercancel', lift, { passive: true, capture: true })
  document.documentElement.addEventListener('pointerleave', () => { finger.live = false })

  const stir = dt => {
    finger.presence += ((finger.live ? 1 : 0) - finger.presence) * (1 - Math.exp(-dt * 2.5))
    if (finger.fresh) { Object.assign(hand, { x: finger.x, y: finger.y, vx: 0, vy: 0 }); finger.fresh = false }
    const U = Math.min(w, h), k = 1 - Math.exp(-dt / 0.06)
    hand.vx += ((finger.x - hand.x) / dt / U - hand.vx) * k
    hand.vy += ((finger.y - hand.y) / dt / U - hand.vy) * k
    hand.x = finger.x
    hand.y = finger.y
    const cap = Math.min(1, 3 / Math.max(Math.hypot(hand.vx, hand.vy), 1e-6))
    const on = finger.presence > 0.01
    if (press && clock - press.at > FEEL.press) press = null
    const kick = press ? press.rate * Math.sin(Math.PI * (clock - press.at) / FEEL.press) / FEEL.kick : 0
    blood.blood_ink_field_step(state, floats, texels, floats, GRID, dt,
      on ? hand.x / w : -1, on ? hand.y / h : -1, hand.vx * cap, hand.vy * cap,
      press ? press.x / w : -1, press ? press.y / h : -1, kick)
    upload()
  }
  let raf = 0, last = 0
  const frame = now => {
    raf = requestAnimationFrame(frame)
    const passed = last ? (now - last) / 1000 : 0
    const busy = finger.presence > 0.02 || finger.live || clock - Math.max(...pulses.map(p => p.at)) < PULSE_SECONDS
    if (last && !busy && passed < IDLE_STEP) return
    last = now
    const dt = Math.min(Math.max(passed, 0), 1 / 20)
    clock += dt
    if (dt > 0) stir(dt)
    draw(false)
  }
  const run = () => {
    cancelAnimationFrame(raf)
    last = 0
    if (!document.hidden) raf = requestAnimationFrame(frame)
  }
  new ResizeObserver(() => { fit(); draw(false) }).observe(canvas)
  document.addEventListener('visibilitychange', run)
  canvas.dataset.shown = ''
  run()
}
