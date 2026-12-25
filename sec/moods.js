// moods.js : any light, any mood, any hour. Evening falls over the page, the light runs through all its colours, then one mood melts into the next,
// then a whole day passes. Whoever touches something has it: from then on nothing goes on by itself, until the scene is seen anew.
// One ring (kit/ring.js), one arc round its front: it carries the names of the moods, and afterwards the 24 hours.
import { scene, run, calm, clamp, ease, mix, part } from '../kit/play.js';
import { ring } from '../kit/ring.js';
import { PLACES, blend, css, effect, light, sweep } from '../kit/effects.js';

const TOP = { rain: 1.15, candle: 1.9 };      // no faster than this, however far the slider stands: the light never flickers more than twice a second
const N = 16, OWN = { steady: .575, breathing: .575, sunset: .05, aurora: .385, fire: .045, ocean: .57, lava: .03, rain: .62, storm: .665, stars: .60, candle: .07, rainbow: 0, wave: .555, comet: .52 };
const HOLD = 2.2, ROUND = 4, EVENING = 3.7, DAY = 6.4, REST = 4.2;    // seconds: one mood, moods in a round, the first beat, the day, the pause after it
// the colour strip: from amber through green, blue, violet and red to orange, and then into warm white
const COLOURS = .9, FROM = .09, WAY = .99, hueAt = x => FROM + WAY * Math.min(1, x / COLOURS), placeOf = h => { h -= Math.floor(h); if (h < FROM) h += 1; return (h - FROM) / WAY * COLOURS; };
const satAt = x => x <= COLOURS ? undefined : mix(.95, .04, (x - COLOURS) / (1 - COLOURS));
const paceAt = x => 2.5 ** (2 * x - 1), levelAt = x => .012 + 1.12 * x ** 2.2;
// the day, from six in the morning to six in the morning
const STARTS = 6, LONG = 24, PARTS = [
  { from: 6, to: 9, name: 'Morning', what: 'Warm white', more: 'Reminders on', line: ['#ffdfb8', '#fff1dc', '#d9efff'], paint: (t, o) => effect('steady', t, { hue: .078, sat: .56, level: .95 }, o) },
  { from: 9, to: 17, name: 'Work', what: 'Blue', more: 'Reminders on', line: ['#38cbff', '#1ac6fe', '#2ba8ff'], paint: (t, o) => effect('reminder', t * 1.5, { hue: .56, level: 1.05 }, o) },
  { from: 17, to: 22, name: 'Evening', what: 'Sunset', more: 'Chirp off', line: ['#ffa63d', '#ff5f57', '#a05cff'], paint: (t, o) => effect('sunset', t, {}, o) },
  { from: 22, to: 30, name: 'Night', what: 'A dim, warm lamp', more: 'Reminders off', line: ['#8a5522', '#a8692e', '#8a5522'], paint: (t, o) => effect('steady', t, { hue: .085, sat: .93, level: .17 }, o) }];
/** 0 day ... 1 night, as the eye goes through the dusk. */
const dusk = p => 1 - Math.max(0, 1 - p) ** 2.2, nightAt = h => dusk(1 - ease(part(h, 6.05, 7.4)) + ease(part(h, 18, 20.2)));
/** 0...1, even in the middle, with a soft start and a long landing. */
const glide = (t, long, a = .7, b = 1.9) => { t = clamp(t, 0, long); const soft = x => x ** 3 - x ** 4 / 2, p = Math.min(t / a, 1), q = clamp((t - long + b) / b); return (soft(p) * a + Math.max(0, Math.min(t, long - b) - a) + (q - soft(q)) * b) / (long - a / 2 - b / 2); };
const SIDE = PLACES.map(a => Math.min(a, 1 - a) * 2);

export function mount(el) {
  const $ = q => el.querySelector(q), $$ = q => [...el.querySelectorAll(q)], quiet = calm.matches, spot = $('.md-spot'), stage = $('.md-stage'), canvas = $('.md-live'), wheel = $('.md-wheel'), drag = $('.md-drag'), mark = $('.md-mark'), clock = $('.md-clock');
  const heads = $$('.md-t button'), names = $$('.md-wheel button'), moods = names.map(b => b.dataset.id), first = moods.indexOf('sunset'), plain = moods.indexOf('steady');
  let R = null, seen = false, stop = null, beat = 'light', t = 0, round = first, stay = false, mine = false, night = quiet ? 1 : 0, dark = null, W = 0, H = 0, a = 1, arc = 1, ay = 0, dy = 0, pace = 1, hour = STARTS, quarters = false, part_ = -1, len = 1;
  const A = new Float32Array(48), B = new Float32Array(48), O = new Float32Array(48), K = new Float32Array(N), D = new Float32Array(48), E = new Float32Array(48), F = new Float32Array(48);

  // ---- the light. A source paints 16 lights; the new one melts over the old one, from the button round both sides
  let now = { kind: 'run', t: 0 }, was = null, melt = 1, melts = 1;
  const x = { colour: placeOf(.575), bright: .93, speed: .5 }, shown = { ...x };
  const opts = s => s.own === null ? { level: levelAt(shown.bright) } : { hue: hueAt(s.own), sat: satAt(s.own), level: levelAt(shown.bright) };
  function paint(s, o) {
    if (s.kind === 'mood') effect(s.id, s.t, opts(s), o);
    else if (s.kind === 'run') { const v = levelAt(shown.bright) * 1.08; for (let i = 0; i < N; i++) { const c = light(hueAt(path(s.t - .5 * SIDE[i]))); for (let j = 0; j < 3; j++) o[i * 3 + j] = c[j] * v; } }
    else day(s.t, o); return o;
  }
  /** Blue goes through violet and red to the orange of a sunset. */
  const path = q => mix(placeOf(.575), placeOf(.05), ease(part(q, .75, 3)));
  function day(q, o) {
    let i = PARTS.findIndex(p => hour < p.to); if (i < 0) i = 3; const p = PARTS[i], k = i ? part(hour, p.from - .1, p.from + .9) : 1; p.paint(q, o);
    if (k < 1) { PARTS[i - 1].paint(q, D); E.set(o); blend(D, E, sweep(ease(k), 'both', K), o); }
  }
  function turnTo(s, long) { if (melt < 1) { F.set(O); was = { kind: 'still' }; } else was = now; now = s; melt = 0; melts = long; }

  // ---- the arc: names and hours lie on a circle that runs round the front of the coaster
  const low = q => arc - Math.sqrt(Math.max(1, arc * arc - q * q)), sizes = names.map(() => ({ w: 0, h: 0, at: 0, lit: 0 }));
  let at = 0, to = 0, speedy = 0, drawnAt = NaN;
  const turn = d => d - len * Math.round(d / len);
  function measure() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W) return; const g = getComputedStyle(el), m = parseFloat(getComputedStyle(drag).left) || 20, s = spot.getBoundingClientRect(), c = canvas.getBoundingClientRect(), top = stage.getBoundingClientRect().top;
    a = W / 2 - m; const sag = Math.min(H * .085, W * .066); arc = (a * a + sag * sag) / (2 * sag);
    const w = wheel.getBoundingClientRect(); names.forEach((b, i) => { sizes[i].w = b.offsetWidth; sizes[i].h = b.offsetHeight; }); ay = w.height * .571; let p = 0; const f = parseFloat(getComputedStyle(names[0]).fontSize), gap = f * .62; for (const z of sizes) { z.at = p + z.w / 2; p += z.w + gap; } len = p;
    if (R && c.width) R.place({ size: s.width / c.width, tall: 9, at: [.5, (s.top - c.top) / c.height] });
    const d = document.createElement('i'); d.style.cssText = 'position:absolute;top:var(--dy);visibility:hidden'; stage.append(d); dy = d.getBoundingClientRect().top - top; d.remove();
    drawDay(); at = to = sizes[focus].at; drawnAt = NaN; show();
  }
  let focus = quiet ? moods.indexOf('aurora') : plain;
  function placeNames(dt) {
    let move = at !== drawnAt; for (let i = 0; i < names.length; i++) { const z = sizes[i], want = i === focus ? 1 : 0; if (z.lit !== want) { z.lit = quiet ? want : clamp(z.lit + Math.sign(want - z.lit) * dt / .22); move = true; } }
    if (!move) return; drawnAt = at;
    for (let i = 0; i < names.length; i++) {
      const z = sizes[i], d = turn(z.at - at), out = Math.abs(d) - z.w / 2 > W / 2; if (out) { if (z.off !== true) { z.off = true; names[i].style.opacity = 0; names[i].style.visibility = 'hidden'; } continue; }
      if (z.off !== false) { z.off = false; names[i].style.visibility = ''; }
      const q = d / arc, X = W / 2 + arc * Math.sin(q), Y = ay - low(arc * Math.sin(q));
      names[i].style.transform = `translate3d(${(X - z.w / 2).toFixed(2)}px,${(Y - z.h / 2).toFixed(2)}px,0) rotate(${(-q).toFixed(5)}rad)`; names[i].style.opacity = mix(.5, 1, ease(z.lit)).toFixed(3);
    }
  }
  /** Which mood. The wheel goes the short way round. */
  function choose(i, long) {
    if (i === focus && now.kind === 'mood') return; focus = i; to = at + turn(sizes[i].at - at); names.forEach((b, n) => { b.setAttribute('aria-checked', n === i); b.tabIndex = n === i ? 0 : -1; });
    turnTo({ kind: 'mood', id: moods[i], t: 0, own: null }, long); x.colour = placeOf(OWN[moods[i]]); if (quiet) { at = to; still(); }
  }

  // ---- the day
  const NS = 'http://www.w3.org/2000/svg', svg = $('.md-day svg'), labels = $('.md-names'), X = h => W / 2 - a + 2 * a * (h - STARTS) / LONG, Y = h => dy - low(X(h) - W / 2); let lines = [], words = [];
  const make = (n, o, into) => { const e = document.createElementNS(NS, n); for (const k in o) e.setAttribute(k, o[k]); into.append(e); return e; };
  function drawDay() {
    svg.replaceChildren(); labels.replaceChildren(); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); const defs = make('defs', {}, svg), gap = Math.min(7, W / 120), arcTo = (h, k) => `${X(h) + k} ${(dy - low(X(h) + k - W / 2)).toFixed(2)}`;
    lines = PARTS.map((p, i) => {
      const g = make('linearGradient', { id: 'md-g' + i, gradientUnits: 'userSpaceOnUse', x1: X(p.from), x2: X(p.to), y1: 0, y2: 0 }, defs); p.line.forEach((c, n) => make('stop', { offset: n / (p.line.length - 1), 'stop-color': c }, g));
      return make('path', { d: `M${arcTo(p.from, i ? gap : 2)}A${arc} ${arc} 0 0 0 ${arcTo(p.to, i < 3 ? -gap : -2)}`, stroke: `url(#md-g${i})` }, svg);
    });
    // a fine tick for every reminder
    for (let h = 7; h < 17; h++) if (h !== 9) { const q = (X(h) - W / 2) / arc, u = -Math.sin(q), v = -Math.cos(q), px = X(h), py = Y(h); make('line', { x1: px + u * -9, y1: py - v * 9, x2: px + u * -15, y2: py - v * 15 }, svg); }
    const put = (text, h, c) => { const s = document.createElement('span'), q = (X(h) - W / 2) / arc; s.textContent = text; if (c) s.className = c; labels.append(s); const w = s.offsetWidth, px = clamp(X(h), W / 2 - a + w / 2, W / 2 + a - w / 2); s.style.transform = `translate(${(px - w / 2).toFixed(1)}px,${(dy - low(px - W / 2) + 24).toFixed(1)}px) rotate(${(-q).toFixed(4)}rad)`; return s; };
    words = PARTS.map(p => put(p.name, (p.from + p.to) / 2)); for (const h of [6, 9, 17, 22, 30]) put(String(h % 24).padStart(2, '0'), h, 'md-h');
    if (X(9) - X(6) < words[0].offsetWidth + 46) for (const e of labels.querySelectorAll('.md-h')) e.remove(); gapUp = clamp(H * .022, 13, 20); const r = drag.style; r.top = dy - low(a) - 26 + 'px'; r.height = low(a) + 60 + 'px'; const c = clock.getBoundingClientRect(); clockW = c.width; clockH = c.height; part_ = -1;
  }
  let clockW = 0, clockH = 0, gapUp = 18, hoursAt = '', minsAt = '';
  const wheelOf = list => { const w = document.createElement('div'), s = document.createElement('span'); w.className = 'md-roll'; for (const n of list) { const i = document.createElement('i'); i.textContent = n; s.append(i); } w.append(s); $('.md-time').append(w); return s; }, two = n => String(n).padStart(2, '0');
  const hours = wheelOf(Array.from({ length: LONG + 1 }, (_, i) => two((STARTS + i) % 24))); $('.md-time').append(Object.assign(document.createElement('span'), { className: 'md-colon', textContent: ':' })); const mins = wheelOf(['00', '15', '30', '45', '00']);
  const notes = PARTS.map(p => { const s = document.createElement('span'), b = document.createElement('b'); b.textContent = p.what; s.append(b, p.more); $('.md-note').append(s); return s; });
  function placeDay() {
    const px = X(hour), py = Y(hour), x0 = W / 2 - a, side = clamp(px - clockW / 2, x0, W / 2 + a - clockW), base = dy - Math.max(low(side - W / 2), low(side + clockW - W / 2), low(px - W / 2)); mark.style.transform = `translate3d(${px.toFixed(2)}px,${py.toFixed(2)}px,0)`;
    clock.style.transform = `translate3d(${side.toFixed(2)}px,${(base - clockH - gapUp).toFixed(2)}px,0)`;
    const h = hour - STARTS, f = h - Math.floor(h), hp = Math.floor(h) + (quarters ? ease(part(f, .94, 1)) : ease(part(f, .55, 1))), q = quarters ? f * 4 : 0, mp = Math.floor(q) + ease(part(q - Math.floor(q), .7, 1));
    const hs = `translate3d(0,${(-hp).toFixed(3)}em,0)`, ms = `translate3d(0,${(-mp).toFixed(3)}em,0)`; if (hs !== hoursAt) hours.style.transform = hoursAt = hs; if (ms !== minsAt) mins.style.transform = minsAt = ms;
    let i = PARTS.findIndex(p => hour < p.to); if (i < 0) i = 3; if (i !== part_) { part_ = i; [lines, words, notes].forEach(l => l.forEach((e, n) => e.classList.toggle('is', n === i))); if (i === 3) el.classList.add('md-dark'); }
  }
  const tellDay = () => { const m = Math.round((hour % 1) * 4) * 15 % 60, p = PARTS.find(p => hour < p.to) || PARTS[3]; drag.setAttribute('aria-valuenow', hour.toFixed(2)); drag.setAttribute('aria-valuetext', `${two(Math.floor(hour + .01) % 24)}:${two(m)}, ${p.name}: ${p.what}, ${p.more}`); };

  // ---- the three fine controls
  const hands = Object.fromEntries($$('.md-hand').map(h => [h.dataset.of, { box: h.querySelector('[role=slider]'), dot: h.querySelector('b'), w: 0, x: NaN, c: '' }]));
  hands.colour.box.querySelector('i').style.background = `linear-gradient(90deg,${Array.from({ length: 29 }, (_, i) => { const q = i / 28; return css(light(hueAt(q), satAt(q))) + ' ' + (q * 100).toFixed(1) + '%'; })})`;
  const NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Green', 'Turquoise', 'Turquoise', 'Blue', 'Blue', 'Violet', 'Pink', 'Pink'], NAME = q => q > .95 ? 'White' : NAMES[Math.round(hueAt(q) * 12) % 12];
  function placeHands() {
    for (const k in hands) { const h = hands[k], q = shown[k]; if (q === h.x) continue; h.x = q; h.dot.style.transform = `translate3d(${(q * (h.w - 26)).toFixed(2)}px,0,0)`; }
    const c = css(light(hueAt(shown.colour), satAt(shown.colour))), h = hands.colour; if (c !== h.c) h.dot.style.backgroundColor = h.c = c;
  }
  const tell = k => { const b = hands[k].box, v = Math.round(x[k] * 100); b.setAttribute('aria-valuenow', v); b.setAttribute('aria-valuetext', k === 'colour' ? NAME(x.colour) : k === 'bright' ? v + ' percent' : paceAt(x.speed).toFixed(1) + ' times'); };
  function set(k, v) {
    take(); mean('light'); x[k] = shown[k] = clamp(v); if (k === 'colour') now.own = x.colour;
    tell(k); if (quiet) still();
  }

  /** A finger or a mouse on something that slides sideways. A finger that scrolls the page moves nothing. */
  function slides(box, { grip, move, tap, drop }) {
    let held = null; const go = e => { held.on = true; if (e.pointerType !== 'mouse' || held.far) { try { box.setPointerCapture(e.pointerId); } catch { } } box.classList.add('held'); grip?.(held.r, held); };
    box.addEventListener('pointerdown', e => { if (held || e.button || !e.isPrimary) return; held = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, r: box.getBoundingClientRect(), last: [] }; if (e.pointerType === 'mouse' && !tap) { held.far = true; go(e); move(e.clientX, held); } });
    addEventListener('pointermove', e => { if (held?.id !== e.pointerId) return; if (!held.on) { const a = Math.abs(e.clientX - held.x0); if (a < 5 || e.pointerType !== 'mouse' && a < Math.abs(e.clientY - held.y0)) return; held.far = true; go(e); } move(e.clientX, held); held.x = e.clientX; });
    const end = e => { if (held?.id !== e.pointerId) return; const h = held; held = null; box.classList.remove('held'); if (h.on) drop?.(h); else if (e.type === 'pointerup' && !tap) { grip?.(h.r, h); move(e.clientX, h); drop?.(h); } };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  for (const k in hands) {
    slides(hands[k].box, { move: (px, h) => set(k, (px - h.r.left - 13) / (h.r.width - 26)) });
    hands[k].box.addEventListener('keydown', e => { const d = { ArrowRight: .02, ArrowUp: .02, ArrowLeft: -.02, ArrowDown: -.02, PageUp: .1, PageDown: -.1 }[e.key], to = { Home: 0, End: 1 }[e.key]; if (d === undefined && to === undefined) return; e.preventDefault(); set(k, to ?? x[k] + d); });
  }
  let spun = false;
  slides(wheel, { tap: true, grip() { spun = true; take(); mean('mood'); }, move(px, h) { at -= px - h.x; to = at; near(); }, drop() { to = at + turn(sizes[focus].at - at); setTimeout(() => { spun = false; }, 0); } });
  const near = () => { let best = focus, d = Infinity; sizes.forEach((z, i) => { const q = Math.abs(turn(z.at - at)); if (q < d) { d = q; best = i; } }); if (best !== focus) { const keep = at; choose(best, .5); at = to = keep; } };
  names.forEach((b, i) => { b.setAttribute('role', 'radio'); b.addEventListener('click', () => { if (spun) return; take(); mean('mood'); choose(i, .5); }); });
  wheel.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); take(); mean('mood'); const i = (focus + d + names.length) % names.length; choose(i, .5); names[i].style.visibility = ''; names[i].focus({ preventScroll: true }); });
  const toHour = h => { take(); el.classList.add('md-dark'); quarters = true; hour = clamp(h, STARTS, STARTS + LONG); tellDay(); if (quiet) still(); };
  slides(drag, { move: (px, h) => toHour(STARTS + (px - h.r.left) / h.r.width * LONG) });
  drag.addEventListener('keydown', e => { const d = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5, PageUp: 3, PageDown: -3 }[e.key], q = { Home: 6, End: 30 }[e.key]; if (d === undefined && q === undefined) return; e.preventDefault(); toHour(q ?? hour + d); });

  // ---- the story
  const bars = heads.map(b => { const i = document.createElement('i'); b.append(i); return i; }), BEATS = ['light', 'mood', 'hour'];
  /** The word of the title that is meant. */
  const mean = name => heads.forEach((b, i) => b.setAttribute('aria-pressed', BEATS[i] === name));
  /** Somebody has touched it: it is his now. */
  function take() { if (mine) return; mine = true; heads.forEach(b => b.classList.remove('runs')); if (now.kind === 'run') turnTo({ kind: 'mood', id: 'steady', t: 0, own: x.colour }, .35); }
  el.addEventListener('focusin', e => { if (!heads.includes(e.target) && e.target.matches(':focus-visible')) take(); });
  function begin(name, long = .9) {
    beat = name; t = 0; el.dataset.beat = name; mean(name); heads.forEach((b, i) => b.classList.toggle('runs', !mine && BEATS[i] === name));
    if (name === 'light') { turnTo({ kind: 'run', t: 0 }, long); focus = plain; to = at + turn(sizes[plain].at - at); names.forEach((b, n) => { b.setAttribute('aria-checked', n === plain); b.tabIndex = n === plain ? 0 : -1; }); }
    if (name === 'mood') choose(round, long);
    if (name === 'hour') { el.classList.remove('md-dark'); hour = STARTS; quarters = false; turnTo({ kind: 'day', t: 0 }, long); }
  }
  heads.forEach((b, i) => b.addEventListener('click', () => { mine = false; stay = true; if (quiet) { mine = true; el.classList.add('md-dark'); el.dataset.beat = beat = BEATS[i]; mean(beat); if (beat === 'hour') { hour = 20.8; now = { kind: 'day', t: 2 }; } else choose(beat === 'light' ? plain : first, 0); still(); return; } begin(BEATS[i], .5); }));
  function story(dt) {
    t += dt; let k = 0;
    if (beat === 'light') { x.colour = shown.colour = path(now.kind === 'run' ? now.t - .2 : 9); k = part(t, 0, EVENING); if (t >= EVENING) { if (stay) { mine = true; heads[0].classList.remove('runs'); choose(plain, .4); now.own = x.colour = placeOf(.05); } else begin('mood'); } }
    else if (beat === 'mood') { const n = Math.floor(t / HOLD); k = part(t, 0, HOLD * ROUND); if (!stay && t >= HOLD * ROUND) { round = (round + ROUND) % moods.length; begin('hour'); return; } if (stay) k = 0; const i = (round + n) % moods.length; if (i !== focus) choose(i, .95); }
    else { k = part(t, 0, DAY); hour = STARTS + 17.4 * glide(t, DAY); if (t >= DAY + REST && !stay) begin('mood'); else if (t >= DAY && stay) { take(); tellDay(); } }
    const b = bars[BEATS.indexOf(beat)]; b.style.transform = `scaleX(${k.toFixed(4)})`;
  }

  function show(dt = 0) {
    if (!R || !W) return;
    if (now.kind === 'day') day(now.t, B); else paint(now, B);
    if (melt < 1 && was) { if (was.kind === 'still') A.set(F); else paint(was, A); blend(A, B, sweep(1 - (1 - melt) ** 1.8, 'both', K), O); } else O.set(B);
    if (!blind) R.draw(O, { night, fall: 1 }); placeNames(dt); placeHands(); if (beat === 'hour') placeDay();
    const d = night >= before ? !!dark || night > .48 : !!dark && night > .62; before = night; if (d !== dark) { dark = d; el.dataset.ground = d ? 'black' : 'white'; el.toggleAttribute('data-night', d); const n = el.nextElementSibling; if (n?.classList.contains('wait')) n.style.setProperty('--was', d ? '#000' : '#fff'); }
  }
  /** Reduced motion: every change is a new still picture. */
  function still() { melt = 1; Object.assign(shown, x); if (now.t < 1) now.t = 1.6; night = beat === 'hour' ? nightAt(hour) : 1; at = to; show(9); }
  let began = 0, blind = false, before = 0;
  function frame(dt) {
    began += dt; if (!mine) story(dt); const v = paceAt(shown.speed); now.t += now.kind === 'mood' ? dt * Math.min(v, TOP[now.id] ?? 9) : dt; if (was?.t !== undefined && melt < 1) was.t += was.kind === 'mood' ? dt * Math.min(v, TOP[was.id] ?? 9) : dt; if (melt < 1) { melt = Math.min(1, melt + dt / melts); if (melt === 1) was = null; }
    const q = 1 - Math.exp(-dt * 6.5); for (const k in x) { const d = x[k] - shown[k]; shown[k] = Math.abs(d) < .0004 ? x[k] : shown[k] + d * q; }
    // the wheel: a spring without swinging over
    if (!wheel.classList.contains('held')) { const w = mine ? 13 : 8.5, d = to - at; if (Math.abs(d) < .02 && Math.abs(speedy) < 1) { at = to; speedy = 0; } else { speedy += (w * w * d - 2 * w * speedy) * dt; at += speedy * dt; } } else speedy = 0;
    if (beat === 'hour') night += (nightAt(hour) - night) * (1 - Math.exp(-dt * (t < .8 && !mine ? 5 : 12))); else if (began < 2.1) night = Math.max(night, dusk(ease(part(began, .1, 1.5)))); else night += (1 - night) * (1 - Math.exp(-dt * 5)); if (night > .9995) night = 1; if (night < .0005) night = 0;
    show(dt);
  }
  const go = () => { if (!stop && seen && R && !R.lost && !quiet) stop = run(frame, el); }, halt = () => { stop?.(); stop = null; };
  function reset() { mine = stay = false; began = 0; night = 0; round = first; melt = 1; was = null; Object.assign(x, { colour: placeOf(.575), bright: .93, speed: .5 }); Object.assign(shown, x); begin('light'); melt = 1; was = null; at = to; el.classList.remove('go'); show(1); }
  function enter() { seen = true; if (!R) return; el.classList.add('go'); go(); }
  function leave() { seen = false; halt(); if (R && !quiet) reset(); }
  async function load() {
    el.classList.add('md-on'); begin('light'); const r = await ring(canvas, { view: 'front', night: 'both', most: 1.45e6 });
    if (r.lost) { r.destroy(); el.classList.remove('md-on'); canvas.remove(); for (const b of [...heads, ...names]) b.disabled = true; return; }
    R = r; hands.colour.w = 0; new ResizeObserver(size).observe(stage); size(); document.fonts?.ready.then(size);
    if (quiet) { mine = true; beat = el.dataset.beat = 'mood'; mean('mood'); focus = -1; choose(moods.indexOf('aurora'), 0); now.t = 3; el.classList.add('go'); still(); $('[data-of=speed]').hidden = true; } else reset();
    for (const k in x) tell(k); tellDay(); canvas.classList.add('on'); el.classList.add('md-live-on'); if (seen) enter();
  }
  const size = () => { for (const k in hands) { hands[k].w = hands[k].box.clientWidth; hands[k].x = NaN; } measure(); if (quiet && R) still(); };
  scene(el, { near: load });
  // two pixels less than the window: a chapter that only touches the edge is not seen
  new IntersectionObserver(([e]) => { const r = e.intersectionRect.height / innerHeight; if (!seen && r >= .34) enter(); else if (seen && !e.isIntersecting) leave(); }, { rootMargin: '-2px 0px', threshold: [0, .1, .2, .3, .34, .4, .5, .7, 1] }).observe(el);
  // for looking at it: moods.to(seconds) plays the story up to there and stands still
  el.moods = { to(s, d = 1 / 60) { halt(); reset(); el.classList.add('go'); blind = true; for (let i = 0; i < s; i += d) { if (i + d >= s) blind = false; frame(d); } if (stop) return; const n = performance.now(); stop = run(() => { show(); if (performance.now() - n > 60000) halt(); }); }, go() { seen = true; go(); }, halt, get now() { return { beat, t, mine, night, hour, mood: moods[focus], x: { ...x }, shown: { ...shown }, melt }; }, get ring() { return R; } };
  return el.moods;
}
