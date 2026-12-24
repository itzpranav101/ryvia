// clock.js : the day line at the lower edge. 08:00 to 23:00, it runs with the scroll and keeps one fine line for every sip.
import {clamp} from './motion.js';
let box, head, time, sips, shown = '', marks = 0;
const FROM = 8, LONG = 15, two = n => String(n).padStart(2, '0');

export function init() {
  box = document.getElementById('day'); if (!box) return;
  const ticks = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i / 15 * 100).toFixed(3)}%;--i:${i}"></i>`).join('');
  box.innerHTML = ticks + '<span class="sips"></span><u></u><b></b>';
  head = box.querySelector('u'); time = box.querySelector('b'); sips = box.querySelector('.sips'); set(FROM);
}
export function set(hour) {
  if (!box) return;
  const k = clamp((hour - FROM) / LONG), m = Math.round(clamp(hour, FROM, FROM + LONG) * 60), text = two(Math.floor(m / 60)) + ':' + two(m % 60);
  box.style.setProperty('--k', k.toFixed(4));
  if (text !== shown) { shown = text; time.textContent = text; }
}
export function sip(hour) {                 // one more fine line, a minute or two beside the last
  if (!box || marks >= 8) return;
  const el = document.createElement('i'); el.style.left = `calc(${((hour - FROM) / LONG * 100).toFixed(3)}% + ${[0, 3, -3, 6, -6, 9, -9, 12][marks]}px)`; marks++; sips.append(el);
}
export const night = on => box?.classList.toggle('is-night', on);
export const show = on => box?.classList.toggle('gone', !on);
export const flow = on => box?.classList.toggle('flow', on);          // words scroll under it: it gets black paper of its own
