// Joins the Blood page to the browser: its requests and their replies, and the pictures that move.
import { make } from './calls.js'
import { onPage } from './clock.js'
import { watch } from './pointer.js'

// `ui` is an open window, `step` draws a frame, `paint` redraws the last one and `say` has a screen
// reader read a text.
export function attach(ui, step, paint, say) {
  let queued = false
  onPage(() => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => { queued = false; paint() })
  })
  watch(document.getElementById('surface'))
  document.getElementById('boot')?.remove()
  ui.deliver(JSON.stringify({ id: 0, status: 0, body: '' })) // the page is open
  return function pump() {
    for (let text = ui.poll(); text; text = ui.poll()) {
      const call = JSON.parse(text)
      if (call.method === 'SAY') say(call.body)
      else make(call).then(reply => { if (ui.deliver(JSON.stringify(reply))) step() })
    }
  }
}
