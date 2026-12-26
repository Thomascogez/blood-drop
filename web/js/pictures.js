// What to draw for each picture of the page, by its number in `look.js`.
import { BLANK, BUSY, DIG, DIGGER, EAGER, LANDING, LINE, MARKER, NAME, OUT, PICTURES, READING, SEEKER, WAITING } from './look.js'
import { Actor } from './actor.js'
import { photo } from './covers.js'
import { Film } from './film.js'
import { blank, busy, marker, splash, stroke } from './ink.js'
import { mark } from './mark.js'
import { texture } from './textures.js'
import { comeOut, dig, hurry, jumpAgain } from './tunnel.js'

const FILMS = {
  [DIG]: new Film(dig, { rests: 6, press: hurry }),
  [OUT]: new Film(comeOut, { lasts: 3.4, rests: 9, press: jumpAgain }),
  [BUSY]: new Film(busy, { rests: 0.45 }),
  [BLANK]: new Film(blank),
  [MARKER]: new Film(marker, { lasts: 0 }),
  [LINE]: new Film(stroke, { lasts: 0 }),
  [LANDING]: new Film(splash, { lasts: 1, rests: 1 }),
}

// The one on the reader waits, or reads what is there.
const home = new Actor('waiting'), digger = new Actor('digger'), seeker = new Actor('seeker')
const ACTORS = { [WAITING]: [home, 'waiting'], [READING]: [home, 'reading'], [DIGGER]: [digger, 'digger'], [SEEKER]: [seeker, 'seeker'] }
const calm = id => (id & ~EAGER) >>> 0

// Whether `id` is drawn again by itself, not with the page.
export const goesAlone = id => id >= PICTURES && (id === NAME || calm(id) in ACTORS)

// The canvas or image for picture `id` at `place`, its box on the page, or null while it isn't there.
export function picture(id, place, pixels) {
  if (id < PICTURES) return photo(id)
  const scale = Math.min(pixels, 2), [, , w, h] = place
  if (id === NAME) return mark.picture(place, scale)
  if (calm(id) in ACTORS) { const [actor, kind] = ACTORS[calm(id)]; return actor.picture(kind, id !== calm(id), place, scale) }
  return id in FILMS ? FILMS[id].picture(place, scale) : texture(id, w, h, scale)
}
