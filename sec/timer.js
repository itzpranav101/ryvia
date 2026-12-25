// timer.js : the light is the hand of the clock. First a timer: it winds up to 25 minutes, clicks, runs down in five seconds, answers with two soft pulses, and waits for a hand.
// Then, by itself or by the switch, the alarms: the lights go out, three points of colour run to their hours, a white light goes through the day from 06:00 to 18:00 and each of them answers.
// Every picture follows from `st`, which step(dt) moves on; draw() only shows it. Turns are 0...1 clockwise from the button (below): one round is 60 minutes, or 12 hours.
import { ring } from '../kit/ring.js';
import { PLACES, css, light } from '../kit/effects.js';
import { atRest, calm, clamp, ease, mix, part, run, scene } from '../kit/play.js';

const { abs, cos, exp, floor, max, min, PI, round, sign, sin } = Math, TAU = PI * 2, N = 16, FIRST = 25, WIND = 1.75, TOLD = 1.25;
const mod = (x, n) => ((x % n) + n) % n, smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); }, bell = (d, w) => exp(-(d / w) * (d / w));
const apart = (a, b) => { const d = mod(a - b, 1); return d > .5 ? 1 - d : d; };
const wind = k => 1 - (1 - clamp(k) ** 1.35) ** 3.3;                             // softly off, a long landing
const FALL = (() => { const a = .07, b = .34, v = 1 / (1 - a / 2 - b * 2 / 3); return k => k < a ? 1 - v * k * k / (2 * a) : k > 1 - b ? v * b / 3 * ((1 - k) / b) ** 3 : 1 - v * (k - a / 2); })();   // 1...0: softly off, steady, and slow for the last seconds, so that they can be read
const HOUR = h => (h - 6) / 12, clockOf = h => String(floor(h + 1e-6)).padStart(2, '0') + ':' + String(round(mod(h, 1) * 60) % 60).padStart(2, '0');
const SKY = [[0, .575, .96], [.28, .66, .93], [.47, .755, .80], [.62, .93, .74], [.80, 1.015, .88], [1, 1.072, .97]];      // time, hue, fullness: blue, violet, rose, amber, the hour before sunset
const warm = w => { w = clamp(w); let i = 0; while (i < SKY.length - 2 && w > SKY[i + 1][0]) i++; const [a, h, s] = SKY[i], [b, g, z] = SKY[i + 1], k = smooth((w - a) / (b - a)) * .5 + (w - a) / (b - a) * .5; return light(mix(h, g, k), mix(s, z, k)); };
const EMBER = light(.066, .97), WHITE = light(.60, .22, 1);
const rgb = c => { const h = css(c); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(' '); };

export function mount(el) {
  const $ = q => el.querySelector(q), $$ = q => [...el.querySelectorAll(q)], canvas = $('.tm-live'), stage = $('.tm-stage'), box = $('.tm-box'), dial = $('.tm-dial'), hit = $('.tm-hit'), grip = $('.tm-grip'), knob = $('.tm-knob'), room = $('.tm-room'), marks = $$('.tm-mark'), waves = $$('.tm-wave');
  const says = Object.fromEntries($$('.tm-say').map(e => [e.dataset.of, { el: e, p: [...e.querySelectorAll('.tm-p')] }])), hints = Object.fromEntries($$('.tm-hints p').map(e => [e.dataset.of, e])), keys = $$('.tm-switch button');
  const still = calm.matches; let r = null, loading = null, stop = null, seen = false;

  // ---- what is there to draw on
  const ticks = Array.from({ length: 60 }, (_, i) => { const b = document.createElement('b'), t = document.createElement('i'); b.style.setProperty('--a', i * 6 + 'deg'); b.append(t); $('.tm-ticks').append(b); return { s: t.style, k: 0, o: 0, lit: 0 }; });
  const wheels = [10, 10, 6, 10].map((n, i) => { const w = document.createElement('span'), u = document.createElement('u'); w.className = 'tm-w'; u.innerHTML = Array.from({ length: n + 1 }, (_, k) => `<s>${k % n}</s>`).join(''); w.append(u); $(i < 2 ? '.tm-big' : '.tm-fine').append(w); return { s: u.style, n, at: 0, to: 0, was: -1, top: [9, 14, 13, 21][i] }; });
  const alarms = [[7, .090, .97, .052], [13, .485, .93, .485], [17.5, .765, .84, .765]].map(([hour, hue, full, far], i) => ({ hour, turn: 0, up: 0, name: 0, colour: light(hue, full), wave: light(far, full), el: marks[i], told: '' }));      // far: the colour the light has where it is weak
  alarms.forEach(a => { a.el.style.setProperty('--c', rgb(a.wave)); });
  const geo = { u: 0, x: 0, y: 0, cw: 0, ch: 0 };

  const st = {};
  function reset() {
    Object.assign(st, { mode: 'timer', phase: 'wind', s: -.25, t: 0, set: FIRST, m: 0, S: null, warm: 0, kick: 0, bump: 0, fast: 0, up: 1, night: 0, hour: 6, hand: 0, answer: null, day: 0, touched: false, over: false, hover: 0, hoverAt: 0, sway: 0, off: 0, goal: 0, raw: 0, calls: [], held: null, key: 0 });
    for (const w of wheels) { w.at = w.to = 0; } for (const a of alarms) { a.turn = 0; a.up = a.name = 0; } alarms[0].hour = 7; alarms[1].hour = 13; alarms[2].hour = 17.5;
    word('timer', 0, false); word('alarms', 0, false); el.classList.remove('alarms', 'dark'); el.dataset.ground = 'white'; press(0);
  }
  const press = i => keys.forEach((k, j) => k.setAttribute('aria-pressed', i === j));
  /** How many of the sentences stand there (0: only the title). */
  function word(of, many, there = true) { const s = says[of]; if (there) s.el.dataset.is = 'in'; else if (s.el.dataset.is === 'in') s.el.dataset.is = 'out'; else delete s.el.dataset.is; s.p.forEach((p, i) => p.classList.toggle('in', there && i < many)); if (!there) hints[of].classList.remove('in'); }
  const hint = (of, on = true) => hints[of].classList.toggle('in', on);
  const go = (phase, s = 0) => { st.phase = phase; st.s = s; };
  const call = colour => { st.calls.push({ s: 0, c: rgb(colour) }); if (st.calls.length > 2) st.calls.shift(); };

  // ---- time
  function step(dt) {
    st.s += dt; st.t += dt; st.kick *= exp(-dt * 7); for (const c of st.calls) c.s += dt; st.calls = st.calls.filter(c => c.s < 2);
    const was = st.m; st.mode === 'timer' ? timer(dt) : day(dt);
    st.fast += (clamp(abs(st.m - was) / dt / 14) - st.fast) * (1 - exp(-dt * 9)); st.hover += ((st.over && !st.held ? 1 : 0) - st.hover) * (1 - exp(-dt * 8));
    // the digits: what they should show, and wheels that never turn faster than an eye can follow
    let a, b, c = 0, d = 0;
    if (st.S === null) { const f = floor(st.m + 1e-6), x = f + smooth((st.m - f - .5) / .5 + .5); b = x; a = carry(x / 10, .1); } else { d = st.S; c = carry(d / 10, .1); b = carry(d / 60, clamp(abs(st.rate || 0) / 60 * .15, 1 / 60, .8)); a = carry(b / 10, .1); }
    [a, b, c, d].forEach((x, i) => roll(wheels[i], x, dt));
  }
  const carry = (x, w) => floor(x + 1e-9) + max(0, (mod(x + 1e-9, 1) - 1 + w) / w);
  function roll(w, to, dt) {
    const by = to - w.to, v = by / dt, held = st.phase === 'hold', g = 1 - exp(-dt * (held ? 26 : 15)), top = w.top * (held ? 2.4 : 1); w.to = to; let e = mod(to - by - w.at, w.n); if (abs(v) > w.n * 40) { w.at = mod(w.at, w.n); e = mod(to - w.at, w.n); if (e > w.n / 2) e -= w.n; w.at += clamp(e * g, -top * dt, top * dt); return; }
    if (v > .5) { if (e > w.n - 1) e -= w.n; } else if (v < -.5) { if (e > 1) e -= w.n; } else if (e > w.n / 2) e -= w.n;
    w.at += clamp(by + e * g, -top * dt, top * dt); if (abs(v) < .01 && abs(e) < .002) w.at = to;
  }

  function timer(dt) {
    const s = st.s;
    if (st.phase === 'wind') {
      const k = part(s, 0, WIND); st.m = st.set * wind(k); st.warm = 0; st.S = null; st.bump = mix(st.bump, 1, 1 - exp(-dt * 9)); if (s >= -.1) word('timer', 1);
      if (k >= 1) { st.m = st.set; st.kick = 1; go('set'); }
    } else if (st.phase === 'set') { st.off *= exp(-dt * 18); st.m = st.set + st.off; st.S = null; if (s > .5) { st.off = 0; st.long = clamp(2 + st.set * .125, 2.2, 8.4); go('run'); } }
    else if (st.phase === 'run') {
      const k = part(s, 0, st.long), f = FALL(k), S = st.set * 60 * f; st.rate = ((st.S ?? S) - S) / dt; st.S = S; st.m = st.set * f; st.warm = max(st.warm, 1 - f);
      if (k >= 1) { st.S = 0; st.m = 0; st.warm = 1; go('ring'); word('timer', 2); call(EMBER); }
    } else if (st.phase === 'ring') {
      if (s - dt < TOLD && s >= TOLD) call(EMBER); if (s > 2 * TOLD + .15) { st.S = null; go('back'); }
    } else if (st.phase === 'back') {                 // it winds up once more, slower, and waits
      const k = part(s, 0, 1.6); st.m = st.set * wind(k); st.warm = 0; if (s > .9) hint('timer'); if (k >= 1) { st.m = st.set; go('rest'); st.kick = .5; }
    } else if (st.phase === 'rest') { st.m = st.set; st.S = null; if (!st.touched && !st.over && !grip.matches(':focus-visible') && s > 3.8) turnTo('alarms'); }
    else if (st.phase === 'hold') { st.off *= exp(-dt * 20); st.m = st.goal + st.off; st.S = null; st.warm += (0 - st.warm) * (1 - exp(-dt * 10)); }
    else if (st.phase === 'keys') { st.m += (st.set - st.m) * (1 - exp(-dt * 16)); st.warm *= exp(-dt * 10); st.S = null; if (s > 1.1) { st.off = st.m - st.set; st.kick = 1; go('set'); } }
    const lively = st.phase === 'hold' ? 1.25 : st.phase === 'ring' ? 0 : st.phase === 'rest' ? .75 + .25 * sin(st.t * 1.9) : 1; st.bump += (lively - st.bump) * (1 - exp(-dt * 7));
    const lean = st.phase === 'rest' && !st.held ? .8 * sin(s * 1.9) * smooth(s / 1.2) * (1 - st.hover) : 0; st.sway += (lean - st.sway) * (1 - exp(-dt * 8));        // it moves to and fro a little: come and take me
    st.up += (1 - st.up) * (1 - exp(-dt * 6)); st.night = max(0, st.night - dt / .75); if (st.night < .62) shade(false);
  }

  // the day: where the white light goes, and when it stands still because an alarm rings
  const WAY = [[6, 7, .62], [7, 13, 1.25], [13, 17.5, 1.1]], START = 2.35, RING = 1.35;
  function day(dt) {
    const s = st.s; st.up = max(0, st.up - dt / .32); if (st.phase !== 'tour' || s > .12) st.night = min(1, st.night + dt / .85); if (st.night > .54) shade(true); st.bump += (0 - st.bump) * (1 - exp(-dt * 8));
    if (st.phase === 'tour') {
      if (s > .75) word('alarms', s > 4.2 ? 2 : s > 1.5 ? 1 : 0);
      [...alarms].reverse().forEach((a, i) => { const k = part(s, .95 + i * .26, 2.0 + i * .26); a.turn = HOUR(a.hour) * wind(k); a.up = part(s, .95 + i * .26, 1.25 + i * .26); a.name = ease(part(k, .55, 1)); });
      let t = s - START; st.hand = clamp(part(s, START - .35, START));
      for (let i = 0; i < 3; i++) {
        const [a, b, long] = WAY[i]; if (t < long) { if (t >= 0) { const h = mix(a, b, ease(t / long) * .55 + smooth(t / long) * .45); st.rate = abs(h - st.hour) * 60 / dt; st.hour = h; } break; }
        t -= long; st.hour = b; st.rate = 0; if (t < RING) { if (st.answer?.a !== alarms[i]) tell(alarms[i]); if (i === 2) st.hand = max(0, st.hand - part(t, 0, .4)); break; } t -= RING; if (i === 2) { st.hand = 0; go('rest'); hint('alarms'); }
      }
      st.S = st.hour * 60;
    } else {
      for (const a of alarms) { a.up = min(1, a.up + dt * 3); a.name = min(1, a.name + dt * 3); if (st.held?.a !== a) a.turn += (HOUR(a.hour) - a.turn) * (1 - exp(-dt * 18)); } st.hand = max(0, st.hand - dt * 4);
      if (st.phase === 'hold') { st.off *= exp(-dt * 20); st.held.a.turn = st.goal + st.off; }
      if (st.phase === 'keys' && s > .8) { tell(st.last); go('rest'); }
      st.rate = abs(st.hour * 60 - st.S) / dt; st.S = st.hour * 60;
    }
    if (st.answer && (st.answer.s += dt) > 1.75) st.answer = null;
  }
  function tell(a) { st.answer = { a, s: 0 }; st.hour = a.hour; st.kick = 1; call(a.wave); }
  function shade(on) { if (on === el.classList.contains('dark')) return; el.classList.toggle('dark', on); el.dataset.ground = on ? 'black' : 'white'; }      // the letters turn when the room is as grey as they are
  function turnTo(mode, by) {
    if (mode === st.mode) return; if (by) st.touched = true; st.mode = mode; st.held = null; st.answer = null; st.calls = []; st.S = mode === 'alarms' ? 360 : null; st.rate = 0; hit.classList.remove('held'); el.classList.toggle('alarms', mode === 'alarms'); press(mode === 'alarms' ? 1 : 0);
    word(mode === 'alarms' ? 'timer' : 'alarms', 0, false);
    if (mode === 'alarms') { st.hour = 6; st.hand = 0; for (const a of alarms) a.turn = a.up = a.name = 0; go('tour'); }
    else { st.m = 0; st.warm = 0; st.up = 0; st.set = st.set || FIRST; go('wind', -.7); }
  }

  // ---- the light
  const leds = new Float32Array(48), add = (i, c, v) => { leds[i * 3] += c[0] * v; leds[i * 3 + 1] += c[1] * v; leds[i * 3 + 2] += c[2] * v; };
  /** From `at` round both sides and back to it: how bright a light at the distance d (0...5) is, s seconds after the call. */
  const bloom = (d, s, long = TOLD) => { const out = ease(part(s, 0, long * .42)) * .74, back = ease(part(s, long * .45, long * 1.15)); return smooth((out - d) / .22) * (1 - back * (.55 + .45 * smooth(d * 3.2))) * (1 - smooth((back - .72) / .28) * smooth(d * 9)); };
  function shine() {
    leds.fill(0); const t = st.t;
    if (st.up > .001) {
      const k = (st.m + st.sway) / 60, live = 1 + .07 * sin(t * 1.7), v = st.up * live * 1.04 * (1 + .75 * st.kick) * clamp(st.m / .7);
      for (let i = 0; i < N; i++) {
        const p = PLACES[i], on = smooth((k - p) / .085 + .5); if (on <= 0) continue; const rel = clamp(p / max(k, .02)), w = clamp(st.warm * 1.04 - .20 * (1 - rel) * st.warm * (1 - st.warm) * 4), head = (.95 * st.fast + .22) * bell(p - k + .02, .085);
        add(i, warm(w), v * on * (1 + head));
      }
      if (st.phase === 'ring') for (let n = 0; n < 2; n++) { const s = st.s - n * TOLD; if (s <= 0 || s > TOLD * 1.2) continue; for (let i = 0; i < N; i++) add(i, warm(1 - .05 * apart(PLACES[i], 0)), (n ? 1.25 : 1.55) * bloom(apart(PLACES[i], 0), s) * smooth(part(s, 0, .16)) * (1 - smooth(part(s, TOLD * .5, TOLD * 1.02)))); }
    }
    if (st.mode === 'alarms' || st.night > .01) {
      const q = st.answer, loud = q ? smooth(part(q.s, 0, .2)) * (1 - smooth(part(q.s, 1.0, 1.75))) : 0, left = st.mode === 'alarms' ? 1 : clamp(st.night * 1.6 - .6);
      alarms.forEach((a, j) => {
        const mine = q?.a === a, v = left * smooth(a.up) * (mine ? 1 + .4 * loud : 1 - .86 * loud) * (1.30 + .22 * sin(t * 1.5 - j * 2.1) + (st.held?.a === a ? .5 : 0));
        for (let i = 0; i < N; i++) { const d = apart(PLACES[i], a.turn); let x = v * bell(d, .052); if (mine) x = max(x, left * 1.55 * bloom(d, q.s, 1.5)); if (x > .002) add(i, a.colour, x); }
      });
      if (st.hand > 0) { const at = HOUR(st.hour), v = st.hand * (1 - .9 * loud), sweep = clamp((st.rate || 0) / 260); for (let i = 0; i < N; i++) { const d = mod(at - PLACES[i] + .5, 1) - .5, x = d < 0 ? bell(d, .045) : max(bell(d, .045), sweep * .8 * exp(-d / .055)); add(i, WHITE, v * 1.15 * x * (PLACES[i] < at + .08 || at > .1 ? 1 : 0)); } }
    }
    return leds;
  }

  // ---- the picture
  let quiet = 0; const shown = {}, pic = $('.tm-still');
  /** Without a graphics chip the light stands still, and the lines and the digits tell the time alone. */
  function plain() { const no = !r || r.lost; if (shown.no !== no) { shown.no = no; canvas.classList.toggle('on', !no); } if (!r?.lost) return; const name = st.night > .8 ? 'dark' : 'first'; if (pic.dataset.is !== name) { pic.dataset.is = name; pic.parentElement.querySelector('source')?.remove(); pic.src = `a/timer/${name}.webp`; } }
  const put = (key, style, name, v) => { if (shown[key] !== v) { shown[key] = v; style[name] = v; } };
  function draw() {
    if (!geo.u) return; plain(); const idle = st.phase === 'rest' && st.kick < .02 && !st.calls.length && !st.answer; quiet = idle ? quiet + 1 : 0;
    const gloom = smooth(st.night), rim = smooth(gloom * 2.05 - .1); if (r && !(idle && quiet % 2)) r.draw(shine(), { night: gloom, fall: 1 });      // the room gets dark from its edges; rim: how dark it is there
    put('room', room.style, 'opacity', String(+(1 - (1 - rim) ** (1 / 2.2)).toFixed(4)));
    // the lines: short and faint, full where the light has been; round its end, or the hand of the visitor, they stand up like grass
    const T = st.mode === 'timer', M = st.m + st.sway, q = st.answer, front = c => part(c.s, .10, .42) * (1 - part(c.s, .42, 1.3)), all = st.calls.reduce((a, c) => a + front(c), 0);
    for (let i = 0; i < 60; i++) {
      const at = i / 60, five = i % 5 === 0; let lit, k = 1;
      if (T) { lit = st.up * clamp(M - i + 1) * (st.m > .02 ? 1 : 0); if (i === 0) lit = st.up * clamp(st.m * 2); k += .95 * st.bump * st.up * bell(apart(at, M / 60) * 60, 2.1) * (five ? .6 : 1); lit = max(lit, all * .8); }
      else { lit = five ? .42 : .06; if (q) lit = max(lit, bloom(apart(at, q.a.turn), q.s, 1.5) * (five ? .95 : .7)); for (const a of alarms) k += .3 * a.up * bell(apart(at, a.turn) * 60, 1.4); if (st.hand > 0) { const b = st.hand * bell(apart(at, HOUR(st.hour)) * 60, 1.9); k += (1 - .8 * (q ? 1 : 0)) * .8 * b * (five ? .6 : 1); lit = max(lit, b); } lit *= smooth(part(st.night, .75, 1)); }
      k += .34 * all + .30 * st.kick * (T ? lit : 0); if (st.hover > .01) { const b = st.hover * bell(apart(at, st.hoverAt) * 60, 1.8); k += .7 * b; }
      const t = ticks[i], K = round(k * 250) / 250, O = round((.20 + .75 * lit) * 100) / 100; if (t.k !== K) { t.k = K; t.s.transform = `scaleY(${K})`; } if (t.o !== O) { t.o = O; t.s.opacity = O; }
    }
    for (let i = 0; i < 4; i++) { const w = wheels[i], at = round(mod(w.at, w.n) * 400) / 400; if (w.was !== at) { w.was = at; w.s.transform = `translateY(${-at}em)`; } }
    waves.forEach((e, i) => { const c = st.calls[i]; if (e.call === c) return; e.call = c; e.run?.cancel(); if (!c) return; e.style.setProperty('--c', c.c);      // the browser runs them by itself: thirteen steps of the same curve
      e.run = e.animate(Array.from({ length: 13 }, (_, n) => { const k = n / 12; return { opacity: smooth(k / .10) * (1 - k) ** (T ? 1.7 : 2.2) * .95, transform: `scale(${mix(.92, T ? 2.7 : 2.3, 1 - (1 - k) ** 2).toFixed(4)})` }; }), { duration: 1740, delay: 160 - c.s * 1000 }); });
    if (T) { const a = st.m / 60 * TAU; put('knob', knob.style, 'transform', `translate(${(-sin(a) * 74 * geo.u).toFixed(1)}px,${(cos(a) * 74 * geo.u).toFixed(1)}px)`); }
    if (!T || st.night > 0) alarms.forEach((a, j) => {
      const z = a.turn * TAU, x = -sin(z), y = cos(z), side = x > 0 ? 1 : -1; put('m' + j, a.el.style, 'transform', `translate(${(x * 77 * geo.u).toFixed(1)}px,${(y * 77 * geo.u).toFixed(1)}px)`); put('mo' + j, a.el.style, 'opacity', ((T ? 0 : a.name) * smooth(part(st.night, .8, 1))).toFixed(3));
      const deg = round(a.turn * 3600) / 10; if (a.deg !== deg) { a.deg = deg; a.el.style.setProperty('--a', deg + 'deg'); a.el.style.setProperty('--sx', side > 0 ? `calc(${(11 + 10 * abs(y) * (1 - abs(x))).toFixed(0)}px + ${(7 * abs(x)).toFixed(1)}*var(--u))` : `calc(-100% - ${(11 + 10 * abs(y) * (1 - abs(x))).toFixed(0)}px - ${(7 * abs(x)).toFixed(1)}*var(--u))`); }
      const h = st.held?.a === a ? round((6 + 12 * a.turn) * 2) / 2 : a.hour, text = clockOf(h); if (a.told !== text) { a.told = text; a.el.lastElementChild.textContent = text; a.el.setAttribute('aria-valuetext', text); a.el.setAttribute('aria-valuenow', round(h * 60)); }
    });
    const n = clamp(round(st.mode === 'timer' && (st.phase === 'hold' || st.phase === 'keys') ? st.m : st.set), 1, 60); if (shown.n !== n) { shown.n = n; grip.setAttribute('aria-valuenow', n); grip.setAttribute('aria-valuetext', n === 1 ? '1 minute' : n + ' minutes'); }
  }
  function measure() {
    const d = dial.getBoundingClientRect(), s = stage.getBoundingClientRect(); if (!d.width) return; const u = d.width / 100, x = d.left - s.left, y = d.top - s.top, W = s.width, H = s.height;
    // the canvas: as far as the light reaches, not further, so that the metal keeps its fine lines
    const half = W / 2 > max(150 * u, H * .62) * 1.35 ? max(150 * u, H * .62) * 1.35 : W / 2, left = max(0, floor(x - half)), cw = min(W, round(2 * half)), ch = round(H); Object.assign(geo, { u, x, y, cw, ch });
    canvas.style.left = left + 'px'; canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; for (const k in shown) delete shown[k]; for (const a of alarms) a.deg = null;
    if (r && !r.lost) { r.place({ size: 111.1 * u / cw, tall: 99, at: [(x - left) / cw, y / ch] }); r.resize(); } draw();
  }
  async function load() {
    if (loading) return loading; measure();
    return loading = ring(canvas, { view: 'top', night: 'both', size: 111.1 * geo.u / geo.cw, tall: 99, at: [(geo.x - parseFloat(canvas.style.left)) / geo.cw, geo.y / geo.ch] }).then(x => { r = x; measure(); el.dataset.ready = ''; });
  }

  // ---- the hand
  const polar = e => { const d = dial.getBoundingClientRect(), x = e.clientX - d.left, y = e.clientY - d.top; return { turn: mod(Math.atan2(-x, y) / TAU, 1), far: Math.hypot(x, y) / geo.u }; };
  const nearest = (x, to, n) => x + n * round((to - x) / n);
  function take(kind, a, at) {
    st.touched = true; st.answer = null; st.held = { ...st.held, a }; hit.classList.add('held');
    if (st.mode === 'timer') { st.raw = nearest(at * 60, st.m, 60); st.goal = clamp(st.raw, 0, 60); st.off = st.m - st.goal; if (st.phase === 'wind' || st.phase === 'run') word('timer', 1); st.calls = []; st.S = null; go('hold'); }
    else { if (st.phase === 'tour') { st.hand = 0; word('alarms', 2); hint('alarms'); } st.last = a; st.raw = nearest(at, a.turn, 1); st.goal = clamp(st.raw); st.off = a.turn - st.goal; go('hold'); st.hour = round((6 + 12 * st.goal) * 2) / 2; }
    wake();
  }
  function follow(at) {
    if (st.mode === 'timer') { st.raw = nearest(at * 60, st.raw, 60); const g = clamp(st.raw, 0, 60); if (st.raw < -30) st.raw += 60; if (st.raw > 90) st.raw -= 60; st.goal = g; } else { st.raw = nearest(at, st.raw, 1); if (st.raw < -.5) st.raw += 1; if (st.raw > 1.5) st.raw -= 1; st.goal = clamp(st.raw); st.hour = round((6 + 12 * st.goal) * 2) / 2; }
    if (still) calmly();
  }
  function letGo() {
    if (!st.held) return; const a = st.held.a; st.held = null; hit.classList.remove('held');
    if (st.mode === 'timer') { st.set = max(1, round(st.goal)); st.off = st.goal + st.off - st.set; st.kick = 1; hint('timer', false); go('set'); } else { a.hour = st.hour; tell(a); go('rest'); }
    if (still) calmly();
  }
  let wait = null;
  hit.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || st.held || st.night > 0 && st.night < 1) return; const p = polar(e), on = e.target.closest?.('.tm-knob,.tm-mark'); if (!on && (p.far < 34 || p.far > 100)) return;
    let a = null; if (st.mode === 'alarms') { a = alarms.find(x => x.el === on) ?? alarms.reduce((x, y) => apart(y.turn, p.turn) < apart(x.turn, p.turn) ? y : x); if (!on && apart(a.turn, p.turn) > .06) return; }
    wait = { id: e.pointerId, x: e.clientX, y: e.clientY, a, turn: p.turn }; try { hit.setPointerCapture(e.pointerId); } catch { }
    if (e.pointerType === 'mouse' || on) { take('', a, p.turn); st.held.id = e.pointerId; } if (e.pointerType === 'mouse') { e.preventDefault(); (a ? a.el : grip).focus({ preventScroll: true, focusVisible: false }); }
  });
  hit.addEventListener('pointermove', e => {
    const p = polar(e); if (e.pointerType === 'mouse') { st.over = p.far > 40 && p.far < 98 && (st.mode === 'timer' || !!st.held); st.hoverAt = p.turn; }
    if (!wait || wait.id !== e.pointerId) return; if (!st.held) { const dx = abs(e.clientX - wait.x); if (dx < 6 || dx < abs(e.clientY - wait.y)) return; take('', wait.a, wait.turn); st.held.id = e.pointerId; } follow(p.turn);
  });
  hit.addEventListener('touchmove', e => { if (st.held && e.cancelable) e.preventDefault(); }, { passive: false });      // once it is in the hand, a finger that goes round does not scroll the page as well
  const end = (e, tap) => { if (!wait || wait.id !== e.pointerId) return; const w = wait; wait = null; if (tap && !st.held && st.mode === 'timer') { take('', null, w.turn); } letGo(); };
  hit.addEventListener('pointerup', e => end(e, true)); hit.addEventListener('pointercancel', e => end(e, false)); hit.addEventListener('pointerleave', () => { st.over = false; });
  const stepOf = e => e.altKey || e.ctrlKey || e.metaKey ? null : { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -99, End: 99 }[e.key] ?? null;
  grip.addEventListener('keydown', e => { const n = stepOf(e); if (n === null || st.mode !== 'timer') return; e.preventDefault(); if (st.phase !== 'keys') st.set = max(1, round(st.phase === 'run' ? st.m : st.set)); st.touched = true; st.calls = []; st.S = null; st.set = clamp(st.set + n, 1, 60); word('timer', 1); go('keys'); still ? calmly() : wake(); });
  alarms.forEach(a => a.el.addEventListener('keydown', e => { const n = stepOf(e); if (n === null || st.mode !== 'alarms') return; e.preventDefault(); if (st.phase === 'tour') { word('alarms', 2); hint('alarms'); } st.touched = true; st.answer = null; a.hour = clamp(a.hour + (abs(n) === 5 ? sign(n) * 2 : n) * .5, 6, 18); st.hour = a.hour; st.last = a; go('keys'); still ? calmly() : wake(); }));
  keys.forEach((k, i) => k.addEventListener('click', () => { const mode = i ? 'alarms' : 'timer'; if (mode === st.mode) return; turnTo(mode, true); still ? calmly() : wake(); }));

  // ---- when
  const wake = () => { if (!still && !stop && seen) stop = run(dt => { if (dt > 0) step(dt); draw(); }, el); };
  /** Without movement: the finished picture of whatever has been chosen. */
  function calmly() {
    const T = st.mode === 'timer'; st.calls = []; st.answer = null; st.kick = 0; st.off = 0; st.hand = 0; st.warm = 0; st.up = T ? 1 : 0; st.night = T ? 0 : 1; shade(!T); word(st.mode, 2); hint(st.mode); word(T ? 'alarms' : 'timer', 0, false);
    if (T) { st.m = st.held ? st.goal : st.set; st.S = null; st.bump = .8; } else { if (st.phase === 'tour') st.hour = alarms[0].hour; for (const a of alarms) { a.up = a.name = 1; a.turn = st.held?.a === a ? st.goal : HOUR(a.hour); } st.S = st.hour * 60; } st.phase = st.held ? 'hold' : 'rest';
    const x = T ? [floor(round(st.m) / 10), round(st.m) % 10, 0, 0] : [floor(st.S / 600), floor(st.S / 60) % 10, floor(st.S % 60 / 10), st.S % 10]; wheels.forEach((w, i) => { w.at = w.to = x[i]; }); quiet = 1; draw();
  }
  reset(); new ResizeObserver(measure).observe(box); measure(); if (still) calmly();
  const enter = () => { seen = true; if (still) { load().then(calmly); return; } reset(); if (el.matches('.wait,.opening')) st.s = -.8; word('timer', 1); load().then(() => { if (seen) wake(); }); wake(); };
  const leave = () => { seen = false; if (still) return; stop?.(); stop = null; wait = null; st.held = null; hit.classList.remove('held'); atRest().then(() => { if (!seen) { reset(); draw(); } }); };
  scene(el, { near: () => { load().then(() => { if (still) calmly(); }); } });
  // (own eyes for coming and going: a window that stands exactly on the next chapter still touches this one, and that is not being seen)
  new IntersectionObserver(([e]) => { const r = max(e.intersectionRatio, e.intersectionRect.height / innerHeight); if (!seen && r >= .45) enter(); else if (seen && r < .008) leave(); }, { threshold: [0, .008, .1, .2, .3, .4, .45, .5, .6, .7, .8, .9, 1] }).observe(el);

  return { st, step, draw, wake, reset, geo, alarms, wheels, get ring() { return r; },
    /** For photographs: everything as it stands t seconds after the beginning. */
    at(t, from) { stop?.(); stop = null; seen = false; reset(); if (from) { turnTo(from, true); st.up = 0; } for (let i = 0; i < round(t * 60); i++) step(1 / 60); quiet = 1; draw(); quiet = 1; draw(); } };
}
