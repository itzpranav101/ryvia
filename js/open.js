// open.js : the first screen. The coaster stands there with its light on, and the light opens at once: it runs from the button round both sides, veils of colour flow over the desk, and it stays alive.
// Whoever takes the coaster in the hand turns it: it follows the finger, runs on when it is let go, and the light goes with it. Left alone for a while it turns home.
import { calm, clamp, ease, part, run } from '../kit/play.js';
import { ring } from '../kit/ring.js';
import { blend } from '../kit/effects.js';
import { N, mod, want, fetchAll } from './pictures.js';
import { LAP, answer, own, welcome } from './flow.js';
import { hand } from './hand.js';
import { $, put, steps, small } from './touch.js';
import * as light from './light.js';

const TAU = Math.PI * 2, PICTURE = TAU / N, STEP = TAU / 24, ALONE = 12;                // ALONE: seconds until it turns home
const RUN = -Math.log(.95) * 60, FAST = 16;                                             // x0.95 in every sixtieth of a second; the hardest throw that counts, in radians a second
const coarse = matchMedia('(pointer:coarse)').matches, leds = new Float32Array(48), blue = new Float32Array(48);
let box, el, live, coaster, over, at = {}, held = null, to = null, pace = RUN, turned = 0, t = -1, k = 0, idle = 0, home = null, asked = null, seen = true, stop = null, shown = '', half = false;

function tell(a = hand.turn) {                         // to screen readers: the angle and the colour
  const n = light.name(.575 + a / TAU); put(el, 'aria-valuenow', String(Math.round(mod(-a, TAU) / TAU * 360) % 360)); put(el, 'aria-valuetext', n[0].toUpperCase() + n.slice(1) + ' light');
}
function move(d) { hand.turn += d; turned += Math.abs(d); if (turned > .5) box.dataset.turned = ''; if (calm.matches) still(); }      // the hint has done its work
function still() {                                     // nothing may move by itself: the picture changes under the hand
  const src = `pics/${small() ? 's' : 'l'}/${String(mod(Math.round(hand.turn / PICTURE))).padStart(2, '0')}.webp`, img = $('.still img', box); tell(); box.classList.add('hand');
  if (img.getAttribute('src') !== src) { for (const s of box.querySelectorAll('.still source')) s.srcset = src; img.src = src; }
}
async function take() {                                // from now on the pictures of the angles are needed
  idle = 0; home = null; if (calm.matches || over) return; over = $('.turner', box);
  try { const { Coaster } = await import('./coaster.js'); coaster = new Coaster($('.far', over), $('.near', over)); coaster.wake = wake; lay(); } catch (e) { console.warn(e.message); }
  want(0); want(1); want(-1); setTimeout(() => fetchAll(0), 300);
}
function glide(target, speed) {                        // towards a whole picture, never faster than it was thrown
  to = Math.round(target / PICTURE) * PICTURE; pace = speed; if (calm.matches) { const d = to - hand.turn; to = null; move(d); } else wake();
}
function down(e) {
  if (held || e.button || !e.isPrimary) return; const finger = e.pointerType === 'touch'; if (!finger) take();      // a finger that only scrolls the page past it stops nothing: it is taken once the finger has gone sideways
  held = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, sure: !finger, seen: [[e.timeStamp, e.clientX]] }; to = null; el.setPointerCapture(e.pointerId); el.classList.add('held'); wake();
}
function drag(e) {
  if (held?.id !== e.pointerId) return; if (!held.sure) { const a = Math.abs(e.clientX - held.x0); if (a < 6 || a < Math.abs(e.clientY - held.y0)) return; held.sure = true; held.x = e.clientX; take(); }
  const dx = e.clientX - held.x; held.x = e.clientX; idle = 0;
  held.seen.push([e.timeStamp, e.clientX]); while (held.seen.length > 2 && e.timeStamp - held.seen[0][0] > 90) held.seen.shift(); if (dx) move(-dx / (55.5 * at.u));
}
function up(e) {
  if (held?.id !== e.pointerId) return; if (!held.sure) { held = null; el.classList.remove('held'); return; } const [t0, x0] = held.seen[0], [t1, x1] = held.seen.at(-1);
  // a finger that rested before it left does not throw; a swipe that became a scroll does not either
  const v = clamp(e.type === 'pointerup' && e.timeStamp - t1 < 60 && t1 - t0 > 8 ? -(x1 - x0) / (55.5 * at.u) / (t1 - t0) * 1000 : 0, -FAST, FAST); held = null; el.classList.remove('held');
  if (Math.abs(v) < .25) glide(hand.turn, 14); else glide(hand.turn + v / RUN, RUN);
}
function key(e) {
  const n = steps(e); if (n === null) return; e.preventDefault(); take(); const from = to ?? hand.turn;
  if (n === 'min') glide(Math.round(from / TAU) * TAU, 9); else if (n === 'max') glide(Math.round(from / TAU) * TAU + STEP, 9); else glide(Math.round((from - n * STEP) / STEP) * STEP, 9);
  tell(to ?? hand.turn);
}

const spot = () => ({ size: 119.3 * at.u / at.w, tall: 9, at: [(at.x + .55 * at.u) / at.w, (at.y + .15 * at.u) / at.h] });
function lay() {                                       // the style sheet says where it stands
  const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(), u = r.width / 120;
  at = { x: r.left - b.left + 60 * u, y: r.top - b.top + 38 * u, u, w: b.width, h: b.height }; live?.place(spot()); coaster?.place(at.x, at.y, u, b.width, b.height); wake();
}

function frame(dt, now) {
  if (!seen) { stop = null; return false; }
  if (live && t >= 0) t += dt; idle += dt;
  if (to !== null && !held) { idle = 0; const left = to - hand.turn; if (Math.abs(left) < .0012) { move(left); to = null; tell(); hand.own = hand.turn; } else move(left * (1 - Math.exp(-dt * pace))); }
  // k: how far the turned coaster covers the living one
  const away = coaster && (held || to !== null || idle < ALONE || home) && (!asked || k > .5);
  if (coaster && !home && !held && to === null && idle >= ALONE && k > 0 && Math.abs(hand.turn - Math.round(hand.turn / TAU) * TAU) > 1e-4) home = { t: 0, from: hand.turn, to: Math.round(hand.turn / TAU) * TAU };
  if (home) { home.t += dt; const q = ease(part(home.t, 0, 3)); hand.turn = home.from + (home.to - home.from) * q; if (q >= 1) { hand.turn = home.to; home = null; } }
  const i = hand.turn / PICTURE, c = light.ofTurn(i), breath = 1 - .05 * (1 - Math.cos(TAU * now / 6));
  const drawn = coaster && (away || k > 0) && coaster.draw({ i, c, glow: breath, flood: .8, bottom: Math.min(at.h * .24, 230) });
  const was = k; if (over) k = clamp(k + (away && drawn ? dt / .4 : -dt / .7)); if (k !== was) { over.style.opacity = ease(k).toFixed(3); over.style.visibility = k ? 'visible' : 'hidden'; }
  if (live && !live.lost && k < 1) {
    if (t < 0) t = 0; half = !half; if (!(half && t > (coarse ? 5 : 8) && !asked && !k)) {      // once the show is over every second picture is enough: the light drifts slowly, the laptop stays cool
      welcome(t, leds); if (k > 0) blend(leds, own(.575, t, blue), ease(clamp(k * 2)), leds); if (asked) { asked.t += dt; answer(leds, asked.t); if (asked.t > LAP) { asked.done?.(); asked.done = null; } if (asked.t > LAP + 1.6) asked = null; }
      live.draw(leds);
    }
  }
  const h = k > .5 ? light.hex(c) : '#1ac6fe'; if (h !== shown && now - (frame.at || 0) > .16) { frame.at = now; shown = h; box.style.setProperty('--light', h); }
}
const wake = () => { if (!stop && seen && (live || coaster)) stop = run(frame, box); };

export async function init() {
  box = $('#open'); el = $('#hand');
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', drag); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  el.addEventListener('keydown', key); el.addEventListener('dragstart', e => e.preventDefault()); tell(); lay(); if (calm.matches) return;
  new ResizeObserver(lay).observe(box); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(box);
  const cv = $('.live-light', box), r = await ring(cv, { view: 'front', ...spot(), most: 1.7e6 });
  if (r.lost) { box.querySelectorAll('.live-light,.live-light + img').forEach(e => e.remove()); return; }      // the picture under it stays
  live = r; r.place(spot()); r.draw(welcome(0, leds)); cv.classList.add('on'); wake(); setTimeout(() => { want(0); want(1); want(-1); }, 2500);
}
/** Somebody joined up here: resolves when the light has run round the ring. */
export const reply = () => !live || live.lost || !seen ? Promise.resolve() : new Promise(done => { asked = { t: 0, done }; wake(); });
