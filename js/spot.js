// spot.js : where the coaster stands, for the parts that lie over it, and what they do when nothing may move.
import {calm} from './motion.js';
import * as scenes from './scenes.js';
import pics from './pics.js';
import {$, $$, mod, small} from './touch.js';

// Where the coaster stands in this section, in px of its .pin: from the scroll, or (reduced motion) from the still picture.
export function spot(section, row) {
  if (!calm.matches) return scenes.place;
  const img = $('.still img', section), f = pics.frame[pics.row[row]?.frame];
  if (!img || !f || !img.offsetWidth) return null;
  const a = img.getBoundingClientRect(), b = ($('.pin', section) || section).getBoundingClientRect(), u = a.width / f.mm;
  return { x: a.left - b.left + a.width * f.ax, y: a.top - b.top + a.height / 2 + f.h * u * (f.ay - .5), u };
}

// Reduced motion: the light follows the hand by changing the still of the scene, without movement.
export function still(section, row, i) {
  if (!calm.matches) return;
  const img = $('.still img', section); if (!img) return;
  const n = pics.row[row]?.n ?? 1, s = small(); let k = mod(Math.round(i), n);
  if (s && !pics.row[row]?.still) k -= k % 2;                       // the small rows hold only the even numbers
  const src = pics.size[s ? 's' : 'l'] + row + '/' + String(k).padStart(3, '0') + '.webp';
  if (img.getAttribute('src') === src) return;
  for (const x of $$('source', img.parentNode)) x.srcset = src;
  img.srcset = ''; img.src = src;
}
