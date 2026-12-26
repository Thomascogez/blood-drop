// When moving pictures are drawn again. Most are drawn with the whole page. Those with nothing over
// them are drawn alone, which costs less.
let page = () => {}, few = () => {}
let planned = 0, due = 0, plannedFew = 0

export function onPage(draw) { page = draw }
export function onAlone(draw) { few = draw }

// Draws the page again in `ms`, or before.
export function soon(ms) {
  const at = performance.now() + ms
  if (planned && due <= at) return
  clearTimeout(planned)
  due = at
  planned = setTimeout(() => { planned = 0; page() }, ms)
}

// Draws the pictures that go alone again in `ms`, or before.
export function alone(ms) { plannedFew ||= setTimeout(() => requestAnimationFrame(() => { plannedFew = 0; few() }), ms) }
