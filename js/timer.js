// timer.js : scene 4. The visitor drags the light round the ring; letting go starts the timer, sped up.
// The dial begins at the bottom, at the button, and runs clockwise, as on the real coaster.
import {hand, say, on, wake} from './hand.js';
import {clamp, part, ease, follow, calm} from './motion.js';
import * as scenes from './scenes.js';
import {$, $$, mod, steps, put} from './touch.js';
import {spot, still} from './spot.js';

const FIRST = 25, NS = 'http://www.w3.org/2000/svg', R = 93, IN = [.45, .75], OUT = [1.35, 1.55];
let box, dial, knob, line, digits, ask, ticks = [], grown = -1, shown = -1, live = false;
let held = null;          // the finger: {id, off, before}
let raw = FIRST;          // where the finger is, also a little past 60 or under 0: the light waits at the end until it comes back
let to = null;            // minutes the light is on its way to
let then = '';            // what happens when it is there
let run = null, call = 0, home = null;

const set = state => { if (hand.timer !== state) { hand.timer = state; put(box, 'data-timer', state); say('timer', { state }); } wake(); };
const ask1 = 'Drag the light, then let go.', ask2 = 'Time’s up.';

/* ---------- the picture of it ---------- */
function build() {
  const svg = $('svg.ticks', dial) || dial.appendChild(document.createElementNS(NS, 'svg'));
  svg.setAttribute('class', 'ticks'); svg.setAttribute('viewBox', '-100 -100 200 200'); svg.setAttribute('aria-hidden', 'true');
  svg.replaceChildren();
  for (let m = 0; m < 60; m++) {
    const g = svg.appendChild(document.createElementNS(NS, 'g')); g.setAttribute('transform', `rotate(${m * 6})`);
    if (m % 5 === 0) g.setAttribute('class', 'five');
    const [a, b] = ['off', 'on'].map(c => { const l = g.appendChild(document.createElementNS(NS, 'line')); l.setAttribute('class', c); l.setAttribute('y1', 80); l.setAttribute('y2', 80); return l; });
    ticks.push({ a, b, end: m % 5 ? 90 : 96 });
  }
  line = $('.hit', dial) || dial.insertBefore(Object.assign(document.createElement('div'), { className: 'hit' }), knob);
  // only the ring itself can be pressed, 76 to 106 mm from the middle; the coaster in it stays free for the scroll
  const round = (r, n = 48) => Array.from({ length: n + 1 }, (_, i) => `${(50 + r * Math.sin(i / n * 2 * Math.PI)).toFixed(2)}% ${(50 - r * Math.cos(i / n * 2 * Math.PI)).toFixed(2)}%`);
  line.style.clipPath = `polygon(evenodd,${[...round(50), ...round(50 * 76 / 106)].join(',')})`;
  digits = [$('.min', box), $('.sec', box)].filter(Boolean).map(d => {
    d.replaceChildren(...[0, 1].map(() => { const c = document.createElement('span'), i = document.createElement('i'); c.className = 'dg'; c.append(i); return c; }));
    return $$('i', d);
  });
  const row = $('.digits', box); if (row) { row.setAttribute('aria-hidden', 'true');
    if (!$('.colon', row)) { const c = document.createElement('span'); c.className = 'colon'; c.innerHTML = '<i>:</i>'; $('.min', row).after(c); } }
}
function lay() {
  const p = spot(box, 'arc'); if (!p) return;
  put(box, '--x', p.x.toFixed(1) + 'px'); put(box, '--y', p.y.toFixed(1) + 'px'); put(box, '--u', p.u.toFixed(3) + 'px');
}
function grow(s) {                         // the ticks grow one after the other, and go in the same order
  const k = part(s, ...IN), q = part(s, ...OUT), now = Math.round((k + q) * 2000);
  if (now === grown) return; grown = now;
  ticks.forEach((t, m) => {
    const one = x => ease(clamp((x * 1.35 - m / 60) / .35)), y = (80 + (t.end - 80) * one(k) * (1 - one(q))).toFixed(2);
    put(t.a, 'y2', y); put(t.b, 'y2', y);
  });
}
function draw() {
  const m = hand.minutes; if (m === shown) return; shown = m;
  ticks.forEach((t, i) => put(t.b, 'stroke-opacity', String(+clamp(m - i + 1).toFixed(2))));
  put(knob, '--a', (m * 6).toFixed(2) + 'deg');
  const left = hand.timer === 'run' ? Math.ceil(m * 60 - 1e-6) : Math.round(m) * 60, two = n => String(n).padStart(2, '0');
  [two(Math.floor(left / 60)), two(left % 60)].forEach((d, k) => digits[k]?.forEach((c, i) => put(c, 'text', d[i])));
  if (calm.matches) still(box, 'arc', m / 60 * 32);
}
function tell(m) {
  const n = clamp(Math.round(m), 1, 60);
  put(knob, 'aria-valuenow', String(n)); put(knob, 'aria-valuetext', n === 1 ? '1 minute' : n + ' minutes');
}

/* ---------- the hand ---------- */
function minuteAt(e) {
  const p = spot(box, 'arc'), b = ($('.pin', box) || box).getBoundingClientRect();
  return mod(Math.atan2(-(e.clientX - b.left - p.x), e.clientY - b.top - p.y) / Math.PI * 30, 60);
}
function towards(m) {                      // the turn that is nearest to where the light is: it never jumps from 60 to 0
  raw = [m - 60, m, m + 60, m + 120].reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a);
  raw = clamp(raw, -29, 89); to = clamp(raw, 1, 60);
}
function take() { run = null; home = null; call = 0; then = ''; put(ask, 'text', ask1); set('drag'); }

function down(e) {
  if (held || !live || e.button || !e.isPrimary) return;
  const m = minuteAt(e), on = e.currentTarget === knob, was = to ?? hand.minutes;
  const off = on ? mod(m - hand.minutes + 30, 60) - 30 : 0;           // taken at its edge, the light does not jump under the finger
  raw = hand.minutes; held = { id: e.pointerId, off, before: hand.timer === 'set' || hand.timer === 'drag' ? was : FIRST };
  e.currentTarget.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && !on) return void (held.wait = m);  // a finger on the ring may only want to scroll
  begin(on ? null : m);
}
function begin(m) {
  delete held.wait; take(); if (m !== null) raw = m < .5 && raw > 30 ? 60 : m; to = clamp(raw, 1, 60);
  dial.classList.add('held'); if (calm.matches) jump(); wake();
}
function drag(e) {
  if (held?.id !== e.pointerId) return;
  if ('wait' in held) begin(held.wait);
  towards(mod(minuteAt(e) - held.off, 60)); tell(to); if (calm.matches) jump(); wake();
}
function up(e) {
  if (held?.id !== e.pointerId) return;
  const gone = e.type !== 'pointerup';     // the swipe became a scroll: as if nothing had been
  if ('wait' in held) { if (gone) return void (held = null); begin(held.wait); }
  to = gone ? clamp(Math.round(held.before), 1, 60) : clamp(Math.round(to ?? hand.minutes), 1, 60);
  held = null; dial.classList.remove('held'); tell(to);
  if (calm.matches) { jump(); set('set'); return; }
  then = gone ? 'rest' : 'start'; wake();
}
function jump() { hand.minutes = to; draw(); }
function key(e) {
  if (!live) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault(); if (e.repeat || hand.timer === 'run' || calm.matches) return;
    take(); to = clamp(Math.round(to ?? hand.minutes), 1, 60); then = 'start'; tell(to); wake(); return;
  }
  const n = steps(e); if (n === null) return;
  e.preventDefault();
  const from = Math.round(to ?? hand.minutes); take();
  to = n === 'min' ? 1 : n === 'max' ? 60 : clamp(from + n, 1, 60); raw = to; tell(to);
  if (calm.matches) jump(); wake();
}

/* ---------- the clock ---------- */
function reset() {                         // it always waits at 25 for the next one
  held = null; to = null; then = ''; run = null; call = 0; home = null; raw = FIRST; hand.minutes = FIRST; dial.classList.remove('held');
  put(ask, 'text', ask1); set('set'); tell(FIRST); draw();
}
function tick(dt) {
  if (home) {                              // softly back to 25
    home.t += dt; hand.minutes = FIRST * ease(home.t / 1.1);
    if (home.t >= 1.1) { home = null; hand.minutes = raw = FIRST; tell(FIRST); set('set'); }
    wake();
  } else if (call) {
    call -= dt; if (call <= 0) { call = 0; put(ask, 'text', ask1); home = { t: 0 }; } wake();
  } else if (run) {
    run.t += dt; hand.minutes = run.from * Math.max(0, 1 - run.t / run.long);
    if (run.t >= run.long) { run = null; hand.minutes = 0; call = 2.4; put(ask, 'text', ask2); set('call'); }
    wake();
  } else if (to !== null) {
    hand.minutes = follow(hand.minutes, to, dt, held ? 30 : 16);
    if (Math.abs(hand.minutes - to) < .02 && !held) {
      hand.minutes = raw = to; const go = then; to = null; then = '';
      if (go === 'start') { run = { from: hand.minutes, t: 0, long: 2.2 + .05 * hand.minutes }; set('run'); } else if (go === 'rest') set('set');
    }
    wake();
  }
}

export function init() {
  box = $('#timer'); dial = $('#dial'); knob = $('#minutes'); ask = $('#timer-say'); if (!dial || !knob) return;
  build();
  for (const el of [line, knob]) {
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', drag);
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  }
  knob.addEventListener('keydown', key);
  on('resize', lay); addEventListener('resize', lay);
  on('scene', ({ name }) => { if (name !== 'timer' && (hand.timer !== 'set' || hand.minutes !== FIRST)) reset(); });
  if (calm.matches) { live = true; grow(1); put(box, 'data-on', ''); $('.still img', box)?.addEventListener('load', lay); }
  else { knob.inert = true; grow(0); }
  lay(); tell(FIRST); draw();
}
export function frame(t, dt) {
  if (!dial) return;
  const s = scenes.s, now = s > .62 && s < OUT[0];
  if (now !== live) { live = now; knob.inert = !now; line.style.pointerEvents = now ? '' : 'none'; if (!now && hand.timer !== 'set') reset(); }
  box.toggleAttribute('data-on', s > .5 && s < OUT[0]); box.toggleAttribute('data-past', s >= OUT[0]); box.toggleAttribute('data-knob', now);
  lay(); grow(s); tick(Math.min(dt, .05)); draw();
}
