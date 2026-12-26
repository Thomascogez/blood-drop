// Carries the Blood page's requests to the server and its replies back, loads cover images, and
// turns touch drags into scrolling. It holds no application logic.
import { watch } from './actor.js'
import { act } from './print.js'

const CHANGE = { 'X-Blood-Drop': '1' }
const MAX_COVERS = 200
const MAX_LOADING = 6

const covers = new Map() // image id -> { image: HTMLImageElement, ready: boolean }
let waiting = []
let loading = 0
let repaint = () => {}
let planned = 0, due = 0
// Draws the page again in `ms`, for pictures that move.
export function soon(ms) {
  const at = performance.now() + ms
  if (planned && due <= at) return
  clearTimeout(planned)
  due = at
  planned = setTimeout(() => { planned = 0; repaint() }, ms)
}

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
export function photo(id) {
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

// Puts `text` on the clipboard. The page has no certificate at home, and browsers give the modern
// way only to pages that have one.
function copy(text) {
  const area = document.createElement('textarea')
  area.value = text
  area.readOnly = true
  area.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'
  document.body.append(area)
  const before = document.activeElement
  area.select()
  area.setSelectionRange(0, text.length)
  let done = false
  try { done = document.execCommand('copy') } catch {}
  area.remove()
  before?.focus?.({ preventScroll: true })
  return done
}

// E-readers don't know names in `.local`; the router's own names for the same machine work there.
// This device asks the same router, so what it can reach, they can. Answers '' for no better name.
const ENDINGS = ['lan', 'home', 'fritz.box', 'home.arpa', 'localdomain', 'internal']
async function find(address) {
  const url = new URL(address)
  if (!url.hostname.endsWith('.local')) return ''
  const name = url.hostname.slice(0, -'.local'.length), port = url.port ? `:${url.port}` : ''
  const tries = ENDINGS.map(async end => {
    const at = `${url.protocol}//${name}.${end}${port}`
    await fetch(`${at}/health`, { mode: 'no-cors', signal: AbortSignal.timeout(4000) })
    return at
  })
  return Promise.any(tries).catch(() => '')
}

async function run(call) {
  if (call.method === 'COPY') return { id: call.id, status: copy(call.body) ? 200 : 403, body: '' }
  if (call.method === 'FIND') return { id: call.id, status: 200, body: await find(call.body) }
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

// `ui` is an open window, `step` draws a frame, `paint` redraws the last one and `say` has a screen
// reader read a text.
export function attach(ui, step, paint, say) {
  let queued = false
  repaint = () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; paint() })
  }
  watch(document.getElementById('surface'), page => page ? repaint() : act(0))
  document.getElementById('boot')?.remove()
  ui.deliver(JSON.stringify({ id: 0, status: 0, body: '' })) // the page is open
  return function pump() {
    for (let text = ui.poll(); text; text = ui.poll()) {
      const call = JSON.parse(text)
      if (call.method === 'SAY') { say(call.body); continue }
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
