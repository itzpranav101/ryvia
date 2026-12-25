// end.js : the last screen. The light comes round the ring when the form is there, in the colour the visitor left it in, and answers when somebody joins.
import { calm, clamp, part, run, scene } from '../kit/play.js';
import { ring } from '../kit/ring.js';
import { blend, sweep } from '../kit/effects.js';
import { LAP, answer, own } from './flow.js';
import { hand } from './hand.js';
import { $ } from './touch.js';

const TAU = Math.PI * 2, leds = new Float32Array(48), dark = new Float32Array(48), K = new Float32Array(16);
let box, live, t = -1, stop = null, seen = false, asked = null, half = false;

const spot = () => { const w = box.clientWidth, h = box.clientHeight, u = Math.min(h / 84, w / 128, 7); return { size: 119.3 * u / w, tall: 9, at: [.5, 1 - 42 * u / h] }; };
function frame(dt) {
  if (!seen) { stop = null; return false; } t += dt; half = !half; if (half && t > 3 && !asked) return;                                    // it only breathes: every second picture is enough
  own(.575 + (hand.own ?? hand.turn) / TAU, t, leds); if (t < 1.9) blend(dark, leds, sweep(part(t, .25, 1.8), 'both', K), leds);
  if (asked) { asked.t += dt; answer(leds, asked.t); if (asked.t > LAP) { asked.done?.(); asked.done = null; } if (asked.t > LAP + 1.6) asked = null; }
  live.draw(leds);
}
const wake = () => { if (!stop && seen && live) stop = run(frame, box); };

export function init() {
  box = $('#join .foot'); if (calm.matches || !box) return;
  scene(box, { share: .5,
    async near() { const cv = $('canvas', box), r = await ring(cv, { view: 'front', ...spot() }); if (r.lost) return; live = r; new ResizeObserver(() => r.place(spot())).observe(box); r.draw(seen ? leds : dark); cv.classList.add('on'); wake(); },
    enter() { seen = true; t = 0; wake(); }, leave() { seen = false; } });
}
/** Somebody joined down here. */
export const reply = () => !live || live.lost || !seen ? Promise.resolve() : new Promise(done => { asked = { t: 0, done }; wake(); });
