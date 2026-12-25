// turn.js : the timeless piece. It turns once all the way round, the camera sinks and rises, a light runs over the ring, the glow comes on under it.
// Then it is yours: drag and it follows your finger, let go and it runs on; after a while it goes on turning by itself. Angle, speed and camera are the
// same numbers all the time, so nothing ever jumps from one kind of movement to the next.
import { scene, run, calm, clamp, ease, mix, part, moving, atRest } from '../kit/play.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180, HOME = -28 * RAD;
const LONG = 9.2, START = 1.5, LAND = 3.2;                        // the first turn: seconds, how long it gets going, how long it lands
const REST = .36, WIDE = 84, MOST = 1.6e6;                       // camera; half the picture in mm; pixels drawn at most
const BLUE = [.0008, .288, 1], GLOW = .09;
const wrap = a => a - TAU * Math.round(a / TAU), soft = x => x * x * x - x ** 4 / 2;
/** 0...1 over the first turn: slow start, even, a long landing. */
const gone = t => { t = clamp(t, 0, LONG); const a = Math.min(t / START, 1), b = clamp((t - LONG + LAND) / LAND); return (soft(a) * START + Math.max(0, Math.min(t, LONG - LAND) - START) + (b - soft(b)) * LAND) / (LONG - START / 2 - LAND / 2); };
/** The angle there: a little slower where there is something to see (the button, a corner, the socket, a corner). */
const path = t => { const x = gone(t) * TAU, f = y => y - .42 / 4 * Math.sin(4 * (y + HOME)); return HOME + f(x) - f(0); };
const tilt = t => REST - .115 * Math.sin(gone(t) * TAU);

// what can be seen where: the place on the coaster (mm), the angle at which it looks at us, and how far round that it is named
const NOTES = { button: [[0, -55, 4], 0, 24], usb: [[0, 55, 3.6], 180, 27], corner: [[-39, 39, 21.2], 90, 27], corner2: [[39, -39, 21.2], 270, 27] };
const say = d => { d = (Math.round(d / RAD) % 360 + 360) % 360; return d < 20 || d > 340 ? 'The button in front' : d > 160 && d < 200 ? 'The USB-C socket at the back' : d < 180 ? `Turned ${d} degrees to the left` : `Turned ${360 - d} degrees to the right`; };

export function mount(el) {
  const $ = q => el.querySelector(q), box = $('.tn-box'), canvas = $('.tn-live'), hand = $('.tn-hand'), hint = $('.tn-hint'), lines = [...el.querySelectorAll('.tn-line')];
  const notes = Object.fromEntries([...el.querySelectorAll('.tn-note')].map(p => [p.dataset.note, { p, line: p.querySelector('i'), text: p.querySelector('span'), k: 0 }]));
  if (!calm.matches) el.classList.add('tn');
  let S = null, see = null, seen = false, stop = null, mode = 'wait', t = 0, a = HOME, v = 0, tall = REST, want = REST, glow = 0, idle = 0, way = 1, still = 0, held = null, to = null, touched = false, W = 0, H = 0, share = 1, slow = [], last = '';

  const light = k => { const b = GLOW * k; return BLUE.map(x => x * b); };
  const fit = () => { W = box.clientWidth; H = W / 2; if (S && W) { S.ground = el.dataset.ground === 'grey' ? [.937, .941, .949] : [1, 1, 1]; const s = Math.min(Math.min(devicePixelRatio || 1, 2), Math.sqrt(MOST / (W * H))) * share; S.size(Math.round(W * s), Math.round(H * s)); still = 0; }
    const at = box.getBoundingClientRect().left; for (const o of Object.values(notes)) { const h = o.text.offsetWidth / 2 + 16; o.room = [h - at, innerWidth - at - h]; } };
  const words = n => lines.forEach((l, i) => { if (i < n) l.classList.add('on'); });

  function name(dt) {                                             // the short notes: one at a time, only while it is slow enough to read
    if (!see) return; let best = null, k = 0;
    if (Math.abs(v) < 1.5 && mode !== 'wait' && !(mode === 'first' && t > LONG - 1.6)) for (const [n, [p, at, far]] of Object.entries(NOTES)) { if (n === 'corner2' && mode === 'first' || p[2] > 20 && tall > .56) continue; const d = Math.abs(wrap(a - at * RAD)) / RAD; if (d < far) { best = n; k = 1; } }
    const own = best?.replace('2', '');
    hint.classList.toggle('aside', own === 'button' || own === 'usb' || tall > REST + .02);      // wide windows: the hint steps aside for a note, and for the coaster when it tips towards you
    for (const [n, o] of Object.entries(notes)) {
      const on = n === own, was = o.k; if (on) o.best = best; if (!on && !was) continue;
      o.k = clamp(o.k + (on ? dt / .55 : -dt / .3)); const [p] = NOTES[o.best], c = Math.cos(-a), s = Math.sin(-a), [x, y] = see([p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]), e = ease(o.k);
      o.p.style.transform = `translate3d(${(x * W).toFixed(2)}px,${(y * H).toFixed(2)}px,0)`; o.p.style.opacity = Math.min(1, o.k * 3) * (on ? 1 : e); o.line.style.transform = `scaleY(${on ? e : 1})`; o.text.style.transform = `translate3d(calc(-50% + ${(clamp(x * W, ...o.room) - x * W).toFixed(2)}px),0,0)`; o.text.style.opacity = on ? part(o.k, .45, 1) : 1;
    }
  }
  function show() {
    const sweep = mode === 'first' ? mix(-1.7, 2, part(t, LONG - 2.9, LONG + .1)) : -9, cam = { el: tall, wide: WIDE, lift: -.02 };
    const key = [a.toFixed(5), tall.toFixed(5), glow.toFixed(4), sweep.toFixed(3), S.w].join(); still = key === last ? still + 1 : 0; last = key;
    S.draw({ turn: a, light: light(glow), sweep: sweep > -1.65 && sweep < 1.95 ? sweep : -9, cam, still }); see = lookFrom(cam, .5).see;
  }
  const print = () => { for (let i = 0; i < (calm.matches ? 34 : 1); i++) show(); };      // standing still: many pictures of the same moment, added up
  let lookFrom = null;
  function frame(dt) {
    if (!S) return;
    if (mode === 'first') {
      const b = a; t += dt; a = path(t); v = dt ? (a - b) / dt : v; tall = want = tilt(t); glow = ease(part(t, LONG - .9, LONG + .7));
      if (t > .25) words(2); if (t > 2.6) words(3); if (t > 3.3) words(4);
      if (t >= LONG + .8) { mode = 'free'; v = 0; a = HOME; idle = 0; }
    } else {
      if (glow < 1) glow = Math.min(1, glow + dt / 2);
      if (mode === 'to') { const d = to - a, k = 1 - Math.exp(-dt * 9); v = d * k / Math.max(dt, .001); a += d * k; if (Math.abs(d) < .0006) { a = to; v = 0; mode = 'free'; idle = 0; } }
      else if (mode === 'free') { a += v * dt; v *= Math.exp(-dt / .8); if (Math.abs(v) < .012) { v = 0; idle += dt; } if (idle > 4.5 && !calm.matches) { mode = 'auto'; idle = 0; } }
      else if (mode === 'auto') { idle += dt; v = way * .17 * ease(clamp(idle / 3)); a += v * dt; want = REST + .07 * Math.sin(idle * .23) * ease(clamp(idle / 6)); }
      tall += (want - tall) * (1 - Math.exp(-dt * (mode === 'held' ? 16 : 1.6)));
      if (Math.abs(want - tall) < .0002) tall = want;
    }
    show(); name(dt); pace(dt);
  }
  /** A machine that cannot follow gets fewer pixels, not fewer pictures. */
  function pace(dt) { if (dt <= 0 || document.hidden || moving()) return; slow.push(dt); if (slow.length < 45) return; const m = slow.sort((x, y) => x - y)[30]; slow = []; if (m > .0215 && share > .9) { share *= .82; fit(); show(); } }
  const go = () => { if (!stop && seen && S) { slow = []; stop = run(frame, el); } }, halt = () => { stop?.(); stop = null; };
  const tell = () => { hand.setAttribute('aria-valuenow', (Math.round(a / RAD) % 360 + 360) % 360); hand.setAttribute('aria-valuetext', say(a)); };

  function begin() { mode = 'first'; t = 0; a = HOME; tall = want = REST; glow = 0; v = 0; }
  async function load() {
    try {
      const m = await import('./turn-stage.js'); lookFrom = m.camera; S = await m.stage(canvas, 'a/turn/shape.bin'); fit(); if (calm.matches) { glow = 1; mode = 'free'; hint.classList.add('on'); }
      print(); canvas.classList.add('on'); el.dataset.ready = '';
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); halt(); S = null; delete el.dataset.ready; canvas.classList.remove('on'); });
      if (seen) enter();
    } catch (e) { console.info('turn: the still picture stays.', e.message); hand.remove(); hint.remove(); words(4); }
  }
  function enter() { seen = true; if (!S) return; hint.classList.toggle('on', !touched); if (!calm.matches && mode === 'wait') begin(); if (!calm.matches || mode !== 'free') go(); }
  // when it comes back into view it plays again, from its first picture
  function leave() { seen = false; halt(); held = null; hand.classList.remove('held'); hint.classList.remove('on'); if (calm.matches) return; mode = 'wait'; a = HOME; tall = want = REST; glow = v = 0; for (const o of Object.values(notes)) { o.k = 0; o.p.style.opacity = 0; } atRest().then(() => { if (!seen && S) show(); }); }
  scene(el, { near: load, enter, leave, share: .5 }); scene(el, { share: .25, enter: () => words(2) }); if (calm.matches) words(4);
  new ResizeObserver(() => { if (box.clientWidth !== W) { fit(); if (S) print(); } }).observe(box);

  // ---- by hand
  const mm = () => W / (2 * WIDE), take = () => { touched = true; hint.classList.remove('on'); words(4); idle = 0; };
  // a finger that only scrolls the page past it stops nothing: it is taken once the finger has gone sideways
  const grip = () => { held.on = true; take(); mode = 'held'; v = 0; want = tall; go(); };
  hand.addEventListener('pointerdown', e => { if (held || e.button || !e.isPrimary || !S) return; held = { id: e.pointerId, x: e.clientX, y: e.clientY, log: [[e.timeStamp, a]] }; hand.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') { hand.classList.add('held'); grip(); } });
  hand.addEventListener('pointermove', e => {
    if (held?.id !== e.pointerId) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; if (!held.on) { if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return; held.x = e.clientX; held.log = [[e.timeStamp, a]]; grip(); return; } held.x = e.clientX; held.y = e.clientY;
    a -= dx / (55 * mm()); if (e.pointerType === 'mouse') want = clamp(want + dy * .0032, .17, .72);
    held.log.push([e.timeStamp, a]); while (held.log.length > 2 && e.timeStamp - held.log[0][0] > 90) held.log.shift();
  });
  const letGo = e => { if (held?.id !== e.pointerId) return; const { on, log: [[q, from]] } = held, s = (e.timeStamp - q) / 1000; held = null; hand.classList.remove('held'); if (!on) return; v = s > .008 && !calm.matches ? clamp((a - from) / s, -11, 11) : 0; if (Math.abs(v) > .3) way = Math.sign(v); mode = 'free'; idle = 0; tell(); };
  hand.addEventListener('pointerup', letGo); hand.addEventListener('pointercancel', letGo);
  hand.addEventListener('keydown', e => { const d = { ArrowLeft: 15, ArrowDown: 15, ArrowRight: -15, ArrowUp: -15, PageDown: 90, PageUp: -90 }[e.key], home = e.key === 'Home'; if (!d && !home || !S) return; e.preventDefault(); take(); to = home ? a + wrap(HOME - a) : (mode === 'to' ? to : a) + d * RAD; mode = 'to'; way = Math.sign(to - a) || 1; const b = a; a = to; tell(); a = b; if (calm.matches) { a = to; mode = 'free'; print(); name(1); } else go(); });
  // for looking at it: turn.at(degrees, el, glow)
  el.turn = { path, first(x) { halt(); mode = 'first'; t = x - .02; a = path(t); glow = 0; lines.forEach(l => l.classList.remove('on')); frame(.02); name(1); }, at(d, e = REST, g = 1) { halt(); mode = 'free'; a = d * RAD; tall = e; glow = g; v = 0; for (let i = 0; i < 34; i++) show(); name(1); }, get now() { return { a, v, mode, t, w: S?.w, share }; }, get stage() { return S; } };
}
