// Makes the requests of the page: to the server, or to the browser itself. `shared/api.blood` says what
// each method means.
const CHANGE = { 'X-Blood-Drop': '1' }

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

function pickFile(kinds) {
  return new Promise(resolve => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = kinds
    input.onchange = () => resolve(input.files[0] ?? null)
    input.oncancel = () => resolve(null)
    input.click()
  })
}

async function send(path, method, headers, body) {
  const res = await fetch(path, { method, headers: { ...CHANGE, ...headers }, body })
  return { status: res.status, body: await res.text() }
}

const BROWSER = {
  COPY: async call => ({ status: copy(call.body) ? 200 : 403, body: '' }),
  FIND: async call => ({ status: 200, body: await find(call.body) }),
  PICK_FILE: async call => {
    const file = await pickFile(call.body)
    return file ? send(call.path, 'POST', { 'X-File-Name': encodeURIComponent(file.name) }, file) : { status: 204, body: '' }
  },
}

// The reply to `call`. Its status is 0 when the server can't be reached.
export async function make(call) {
  const how = BROWSER[call.method] ?? (() => send(call.path, call.method, call.body ? { 'Content-Type': 'application/json' } : {}, call.body || undefined))
  const reply = await how(call).catch(() => ({ status: 0, body: '' }))
  return { id: call.id, ...reply }
}
