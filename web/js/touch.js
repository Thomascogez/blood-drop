// Turns touch drags into scrolling.
const SLOP = 8 // CSS pixels a finger may move before a tap becomes a scroll

// `scroll(event, dy)` moves the content under the finger; `cancel()` drops the press it began as.
export function touchScroll(scroll, cancel) {
  let id = null, startY = 0, lastY = 0, lastT = 0, speed = 0, active = false, glide = 0
  return {
    down(e) {
      if (e.pointerType !== 'touch' || !e.isPrimary) return false
      const stopped = glide !== 0
      cancelAnimationFrame(glide)
      glide = 0
      id = e.pointerId; startY = lastY = e.clientY; lastT = e.timeStamp; speed = 0; active = stopped
      return stopped // this touch only stops the glide
    },
    move(e) {
      if (e.pointerId !== id) return false
      if (!active) {
        if (Math.abs(e.clientY - startY) < SLOP) return true
        active = true
        cancel()
      }
      const dy = e.clientY - lastY
      const dt = Math.max(e.timeStamp - lastT, 1)
      speed = 0.7 * (dy / dt) + 0.3 * speed
      lastY = e.clientY; lastT = e.timeStamp
      if (dy) scroll(e, dy)
      return true
    },
    // True when the touch was a scroll, not a tap.
    up(e) {
      if (e.pointerId !== id) return false
      id = null
      if (!active) return false
      active = false
      if (e.timeStamp - lastT > 80) speed = 0
      let before = performance.now()
      const step = now => {
        const dt = now - before
        before = now
        speed *= Math.exp(-dt / 325)
        if (Math.abs(speed) < 0.02) { glide = 0; return }
        scroll(e, speed * dt)
        glide = requestAnimationFrame(step)
      }
      if (e.type === 'pointerup' && Math.abs(speed) > 0.05) glide = requestAnimationFrame(step)
      return true
    },
  }
}
