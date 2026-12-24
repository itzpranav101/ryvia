// pick.js : scene 6, the colour strip and the living lights; scene 7, the lamp that can be dimmed.
// The colour that is picked here stays: it is the lamp at night, and the light that answers when somebody joins.
import {hand, say, on, wake} from './hand.js';
import {clamp, ease, follow, calm} from './motion.js';
import * as scenes from './scenes.js';
import * as light from './light.js';
import pics from './pics.js';
import {$, $$, steps, put} from './touch.js';
import {spot, still} from './spot.js';

const LAST = 23 / 24, FIRST = .062;
let box, strip, thumb, names = [], held = null, to = null;
let night, lamp, dim = null;

/* ---------- the strip ---------- */
function draw() {
  const hue = hand.pick.hue, c = light.colour(hue);
  put(strip, '--k', (hue / LAST).toFixed(4)); put(strip, '--pick', c.css);
  for (const b of names) put(b, 'aria-pressed', String(b.dataset.living === hand.pick.living));
}
function tell(hue) {
  const { name } = light.colour(hue);
  put(thumb, 'aria-valuenow', String(Math.round(hue * 360))); put(thumb, 'aria-valuetext', name[0].toUpperCase() + name.slice(1));
}
function set(hue, living = null) {
  const p = hand.pick, news = p.living !== living;
  p.hue = clamp(hue, 0, LAST); p.living = living; p.touched = true;
  draw(); if (calm.matches) { still(box, 'hue', p.hue * 24); still(night, 'night', p.hue * 24); }
  if (news || to === null) say('pick', { living, hue: p.hue }); wake();
}
const hueAt = e => { const r = strip.getBoundingClientRect(); return clamp((e.clientX - r.left - 22) / (r.width - 44)) * LAST; };

function down(e) {
  if (held || e.button || !e.isPrimary) return;
  const r = thumb.getBoundingClientRect(), on = Math.abs(e.clientX - r.left - r.width / 2) < 26, w = strip.getBoundingClientRect().width - 44;
  held = { id: e.pointerId, off: on ? (e.clientX - r.left - r.width / 2) / w * LAST : 0, was: { ...hand.pick } };
  strip.setPointerCapture(e.pointerId); strip.classList.add('held'); thumb.focus({ preventScroll: true, focusVisible: false });
  const hue = clamp(hueAt(e) - held.off, 0, LAST);
  if (e.pointerType === 'touch' && !on) return void (held.wait = hue);               // a finger may only want to scroll: wait until it moves sideways or leaves
  go(hue, on); e.preventDefault();
}
function go(hue, near) {                                                             // pressed far away: the light glides there
  tell(hue); if (near || calm.matches) { to = null; set(hue); } else { to = hue; wake(); }
}
function drag(e) {
  if (held?.id !== e.pointerId) return;
  const hue = clamp(hueAt(e) - held.off, 0, LAST);
  if ('wait' in held) { delete held.wait; go(hue, false); } else if (to !== null) { tell(hue); to = hue; wake(); } else { tell(hue); set(hue); }
}
function up(e) {
  if (held?.id !== e.pointerId) return;
  const { was, wait } = held; held = null; strip.classList.remove('held');
  if (e.type === 'pointerup') { if (wait !== undefined) go(wait, false); }
  else if (wait === undefined && e.type === 'pointercancel') { to = null; set(was.hue, was.living); hand.pick.touched = was.touched; tell(was.hue); }     // it became a scroll
}
function key(e) {
  const n = steps(e); if (n === null) return;
  e.preventDefault();
  const from = to ?? hand.pick.hue, hue = n === 'min' ? 0 : n === 'max' ? LAST : clamp(Math.round(from * 24 + n) / 24, 0, LAST);
  tell(hue); if (calm.matches) set(hue); else { to = hue; if (hand.pick.living) set(hand.pick.hue); wake(); }
}
function name(e) {
  const b = e.currentTarget, l = b.dataset.living;
  to = null;
  if (hand.pick.living === l) return set(hand.pick.hue);                             // pressed again: the colour stands still
  const own = pics.living?.[l]?.hue ?? hand.pick.hue;                                 // breathing keeps the colour that was picked
  set(own, l); tell(own);
}

/* ---------- the lamp ---------- */
function press() {
  const less = lamp.getAttribute('aria-pressed') !== 'true';
  lamp.setAttribute('aria-pressed', String(less));
  if (calm.matches) { hand.dim = less ? .25 : 1; night.style.setProperty('--dim', hand.dim); return wake(); }
  dim = { from: hand.dim, to: less ? .25 : 1, t: 0 }; wake();
}
function lay() {
  const p = spot(night, 'night'); if (!p || !lamp) return;
  put(lamp, '--x', p.x.toFixed(1) + 'px'); put(lamp, '--y', p.y.toFixed(1) + 'px'); put(lamp, '--u', p.u.toFixed(3) + 'px');
}

export function init() {
  box = $('#light'); strip = $('#strip'); thumb = $('#hue'); night = $('#night'); lamp = $('#lamp');
  if (strip && thumb) {
    const stops = Array.from({ length: 24 }, (_, i) => `${light.colour(i / 24).css} calc(22px + (100% - 44px) * ${(i / 23).toFixed(4)})`);
    strip.style.setProperty('--strip', `linear-gradient(90deg,${stops.join(',')})`);
    for (const [k, v] of Object.entries({ 'aria-valuemin': 0, 'aria-valuemax': 345 })) thumb.setAttribute(k, v);
    names = $$('.living button', box); for (const b of names) b.addEventListener('click', name);
    strip.addEventListener('pointerdown', down); strip.addEventListener('pointermove', drag);
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) strip.addEventListener(n, up);
    thumb.addEventListener('keydown', key);
    draw(); tell(FIRST);
  }
  if (lamp) {
    lamp.setAttribute('aria-pressed', 'false'); lamp.addEventListener('click', press);
    on('resize', lay); addEventListener('resize', lay); $('.still img', night)?.addEventListener('load', lay); lay();
  }
}
export function frame(t, dt) {
  dt = Math.min(dt, .05);
  if (to !== null) {
    const hue = follow(hand.pick.hue, to, dt, held ? 18 : 12), there = Math.abs(hue - to) < 4e-4;
    if (there) { const h = to; to = held ? to : null; set(h); if (held) to = h; } else set(hue);
  }
  if (dim) {
    dim.t += dt / .9; hand.dim = dim.from + (dim.to - dim.from) * ease(dim.t); if (dim.t >= 1) { hand.dim = dim.to; dim = null; } wake();
  }
  if (scenes.scene === 'night') lay();
}
