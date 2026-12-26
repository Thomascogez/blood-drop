// What every picture is drawn with.
export const TAU = Math.PI * 2
export const still = matchMedia('(prefers-reduced-motion: reduce)')

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const ease = x => 1 - (1 - clamp(x)) ** 3
export const random = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) } // always the same for one `n`

// A colour of `look.js` for a canvas.
export const css = rgb => `#${rgb.toString(16).padStart(6, '0')}`
export const parts = rgb => [rgb >> 16, rgb >> 8 & 255, rgb & 255]

export function canvasOf(w, h, k, options) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * k))
  canvas.height = Math.max(1, Math.round(h * k))
  const c = canvas.getContext('2d', options)
  c.scale(k, k)
  return [canvas, c]
}

// The outline of a drop `k` high that stands on `x`, `y`.
export function drop(c, x, y, k) {
  const r = k * 0.38, a = Math.asin(r / (k - r))
  c.beginPath()
  c.moveTo(x + k * 0.025, y - k * 0.975)
  c.arc(x, y - r, r, -a, Math.PI + a)
  c.lineTo(x - k * 0.025, y - k * 0.975); c.quadraticCurveTo(x, y - k, x + k * 0.025, y - k * 0.975)
}

export function line(c, color, width, ...points) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'
  c.beginPath()
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y))
  c.stroke()
}
