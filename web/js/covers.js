// Loads the covers of books, those on screen first.
import { soon } from './clock.js'

const MAX_COVERS = 200
const MAX_LOADING = 6

const covers = new Map() // book -> { image: HTMLImageElement, ready: boolean }
let waiting = []
let loading = 0

function loadNext() {
  while (loading < MAX_LOADING && waiting.length) {
    const id = waiting.pop() // newest first: what is on screen now
    const entry = covers.get(id)
    if (!entry) continue
    loading++
    const done = ready => {
      loading--
      entry.ready = ready
      if (ready) soon(0)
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
