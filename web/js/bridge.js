// Carries the Blood page's requests to the server and its replies back, loads cover images, and
// turns touch drags into scrolling. It also plays the page's cues: a sound and a push in the ink.
// It holds no application logic.

import { isMuted, play, setMuted } from './sound.js'
import { pulse } from './ink.js'

const CHANGE = { 'X-Blood-Drop': '1' }
const MAX_COVERS = 200
const MAX_LOADING = 6

const covers = new Map() // image id -> { image: HTMLImageElement, ready: boolean }
let waiting = []
let loading = 0
let repaint = () => {}

function loadNext() {
  while (loading < MAX_LOADING && waiting.length) {
    const id = waiting.pop() // newest first: what is on screen now
    const entry = covers.get(id)
    if (!entry) continue
    loading++
    const done = ready => {
      loading--
      entry.ready = ready
      if (ready) repaint()
      loadNext()
    }
    entry.image.onload = () => done(true)
    entry.image.onerror = () => done(false)
    entry.image.src = `/new/api/covers/${id}`
  }
}

// The image to draw for `id`, or null while it loads or when there is none.
export function cover(id) {
  let entry = covers.get(id)
  if (entry) {
    covers.delete(id) // keep recently drawn covers last, so the oldest go first
  } else {
    entry = { image: new Image(), ready: false }
    waiting.push(id)
  }
  covers.set(id, entry)
  if (covers.size > MAX_COVERS) {
    const oldest = covers.keys().next().value
    covers.delete(oldest)
    waiting = waiting.filter(x => x !== oldest)
  }
  loadNext()
  return entry.ready ? entry.image : null
}

// How hard each cue pushes the ink, from where the finger last was.
const INK = { copy: 1.45, drop: 1.35, tick: 0.5, check: 1.6 }
let touched = [0, 0]
addEventListener('pointerdown', e => { touched = [e.clientX, e.clientY] }, { passive: true, capture: true })

function cue(name) {
  if (name === 'mute') return setMuted(true)
  if (name === 'unmute') { setMuted(false); name = 'tab' }
  play(name)
  if (INK[name]) pulse(...touched, INK[name])
}

async function run(call) {
  try {
    const res = await fetch(call.path, {
      method: call.method,
      headers: call.body ? { ...CHANGE, 'Content-Type': 'application/json' } : CHANGE,
      body: call.body || undefined,
    })
    return { id: call.id, status: res.status, body: await res.text() }
  } catch {
    return { id: call.id, status: 0, body: '' }
  }
}

function pickFile() {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.epub,.mobi,.azw3,.pdf,.cbz,.cbr,.txt'
    input.onchange = () => resolve(input.files[0] ?? null)
    input.oncancel = () => resolve(null)
    input.click()
  })
}

async function upload(call) {
  const file = await pickFile()
  if (!file) return { id: call.id, status: 204, body: '' }
  try {
    const res = await fetch(call.path, {
      method: 'POST',
      headers: { ...CHANGE, 'X-File-Name': encodeURIComponent(file.name) },
      body: file,
    })
    return { id: call.id, status: res.status, body: await res.text() }
  } catch {
    return { id: call.id, status: 0, body: '' }
  }
}

// `ui` is an open window, `step` draws a frame and `paint` redraws the last one.
export function attach(ui, step, paint) {
  let queued = false
  repaint = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; paint() })
  }
  if (isMuted()) ui.deliver(JSON.stringify({ id: 0, status: 0, body: 'muted' }))
  return function pump() {
    for (let text = ui.poll(); text; text = ui.poll()) {
      const call = JSON.parse(text)
      if (call.method === 'CUE') { cue(call.path); continue }
      const reply = call.method === 'PICK_FILE' ? upload(call) : run(call)
      reply.then(r => { if (ui.deliver(JSON.stringify(r))) step() })
    }
  }
}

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
