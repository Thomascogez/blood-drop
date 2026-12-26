// When moving pictures are drawn again. Most are drawn with the whole page. Those with nothing over
// them are drawn alone, which costs less.
function clock() {
  let draw = () => {}, planned = 0, due = 0
  return {
    does(f) { draw = f },
    // Draws in `ms`, or before.
    soon(ms) {
      const at = performance.now() + ms
      if (planned && due <= at) return
      clearTimeout(planned)
      due = at
      planned = setTimeout(() => { planned = 0; requestAnimationFrame(draw) }, ms)
    },
  }
}
const page = clock(), few = clock()

export const onPage = page.does, soon = page.soon
export const onAlone = few.does, alone = few.soon
