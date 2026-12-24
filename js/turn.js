// turn.js : scene 1, the toy. The coaster is turned by hand and the light of the page turns with it.
// Drag: its surface follows the finger. Let go: it runs on and comes to rest on a whole picture. Arrow keys: 15 degrees.
import {hand, on, wake} from './hand.js';
import {clamp, calm} from './motion.js';
import * as light from './light.js';
import {$, mod, steps, put} from './touch.js';
import {spot, still} from './spot.js';
import * as rows from './rows.js';

const TAU = Math.PI * 2, PICTURE = TAU / 120, STEP = TAU / 24;
const RUN = -Math.log(.95) * 60;          // x0.95 in every sixtieth of a second
const FAST = 16;                          // radians a second, the hardest throw that counts
let show = calm.matches ? 9 : -1;         // the welcome: one slow turn through every colour, as soon as its pictures are there; the first touch ends it
let box, el, held = null, to = null, pace = RUN, turned = 0;

function tell(at = hand.turn) {           // to screen readers: the angle and the colour
  const name = light.colour(mod(.575 + at / TAU, 1)).name;
  put(el, 'aria-valuenow', String(Math.round(mod(-at, TAU) / TAU * 360) % 360));
  put(el, 'aria-valuetext', name[0].toUpperCase() + name.slice(1) + ' light');
}
function move(d) {
  hand.turn += d; turned += Math.abs(d);
  if (turned > .5) box.dataset.turned = '';          // the hint has done its work
  if (calm.matches) { still(box, 'turn', hand.turn / PICTURE); tell(); }
  wake();
}
function glide(target, speed) {           // towards a whole picture, never faster than it was thrown
  to = Math.round(target / PICTURE) * PICTURE; pace = speed;
  if (calm.matches) { const d = to - hand.turn; to = null; move(d); return; }
  hand.turning = true; wake();
}

function down(e) {
  if (held || e.button || !e.isPrimary) return;
  held = { id: e.pointerId, x: e.clientX, u: spot(box, 'turn')?.u || 5, seen: [[e.timeStamp, e.clientX]] };
  show = 9; to = null; hand.turning = true; el.setPointerCapture(e.pointerId); el.classList.add('held');
}
function drag(e) {
  if (held?.id !== e.pointerId) return;
  const dx = e.clientX - held.x; held.x = e.clientX;
  held.seen.push([e.timeStamp, e.clientX]); while (held.seen.length > 2 && e.timeStamp - held.seen[0][0] > 90) held.seen.shift();
  if (dx) move(-dx / (55.5 * held.u));
}
function up(e) {
  if (held?.id !== e.pointerId) return;
  const [t0, x0] = held.seen[0], [t1, x1] = held.seen.at(-1);
  // a finger that rested before it left does not throw; a swipe that became a scroll does not either
  let v = e.type === 'pointerup' && e.timeStamp - t1 < 60 && t1 - t0 > 8 ? -(x1 - x0) / (55.5 * held.u) / (t1 - t0) * 1000 : 0;
  v = clamp(v, -FAST, FAST); held = null; el.classList.remove('held');
  if (Math.abs(v) < .25) glide(hand.turn, 14); else glide(hand.turn + v / RUN, RUN);
}
function key(e) {
  const n = steps(e); if (n === null) return;
  e.preventDefault(); show = 9;
  const from = to ?? hand.turn;
  if (n === 'min') glide(Math.round(from / TAU) * TAU, 14);
  else if (n === 'max') glide(Math.round(from / TAU) * TAU + STEP, 14);
  else glide(Math.round((from - n * STEP) / STEP) * STEP, 14);           // right: the front goes right, as under a finger
  tell(to ?? hand.turn);
}

function lay() {
  const p = spot(box, 'turn'); if (!p) return;
  put(el, '--x', p.x.toFixed(1) + 'px'); put(el, '--y', p.y.toFixed(1) + 'px'); put(el, '--u', p.u.toFixed(3) + 'px');
}
export function init() {
  box = $('#open'); el = $('#turn'); if (!el) return;
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', drag);
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  el.addEventListener('keydown', key); el.addEventListener('dragstart', e => e.preventDefault());
  on('resize', lay); addEventListener('resize', lay); $('.still img', box)?.addEventListener('load', lay);
  lay(); tell();
}
export function frame(t, dt) {
  if (!el) return;
  lay();
  if (show < 1) {
    if (show < 0) { if (rows.ready('turn') < .98) { if (t < 15) { rows.aim('turn', 0, 1); wake(); } else show = 9; return; } show = 0; }
    const e = k => k * k * (3 - 2 * k), was = show; show = Math.min(1, show + Math.min(dt, .05) / 7); hand.turning = show < 1; move((e(show) - e(was)) * TAU);
    if (show >= 1) { hand.turn = Math.round(hand.turn / TAU) * TAU; show = 9; tell(); delete box.dataset.turned; }
    return;
  }
  if (held || to === null) return;
  const left = to - hand.turn;
  if (Math.abs(left) < .0015) { to = null; hand.turning = false; move(left); tell(); }
  else move(left * (1 - Math.exp(-Math.min(dt, .05) * pace)));
}
