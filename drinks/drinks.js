// drinks.js : any drink counts. Photographed vessels on a silent carousel, a live drink in them, the real coaster under them.
//   import { drinks } from '../drinks/drinks.js';  drinks(document.querySelector('#drinks'), kit);
// The home page (sec/drinks.js) and the page App (pages/js/app.js) both use this one. kit: what every page of the site has anyway, taken from its own play.js, effects.js, ring.js and touch.js,
//   { run, scene, calm, clamp, mix, ease, landed, moving, ring, all, light, blend, sweep, PLACES, $, $$, put, mod }, so nothing is loaded twice.
// Everything that can change stands in one place, S. Hands and the show only change S; loop() moves what they see towards it and draws. Nothing runs out of view.
import { glass, VESSELS, heights, project } from './glass.js';

const GOAL = 16, SEEN = 10, MOST = 60, SIP = 50, GAP = 9, TOP = 236, QUIET = .24;
const GROUND = [.866, .880, .897];                          // the page behind the middle of the stage, linear
export function drinks(box, kit, { show = true } = {}) {
  const { run, scene, calm, clamp, mix, ease, landed, moving, ring, all, light, blend, sweep, PLACES, $, $$, put, mod } = kit, SKY = light(.572);
  /* tint: the drink, linear (what a clear one lets through, what a thick one shows); full: ml at which two thirds are full; zoom: how near the camera goes */
  const DRINKS = [
    { id: 'glass', name: 'Glass', ml: 200, most: 1000, full: 400, zoom: 1, tint: [.88, .955, .985], lamp: SKY, runs: [.20, .60, .95], veil: 1 },
    { id: 'bottle', name: 'Bottle', ml: 750, most: 2000, full: 880, zoom: .79, tint: [.88, .955, .985], lamp: SKY, runs: [.20, .60, .95], veil: 1 },
    { id: 'coffee', name: 'Coffee', ml: 250, most: 1000, full: 330, zoom: 1.08, tint: [.105, .032, .008], lamp: light(.062, .93), runs: [.34, .135, .036], foam: [.50, .262, .098], froth: [3.4, .97, .4] },
    { id: 'tea', name: 'Tea', ml: 250, most: 1000, full: 330, zoom: 1.07, tint: [.84, .30, .045], lamp: light(.075, .93), runs: [.84, .36, .04], veil: .45 },
    { id: 'juice', name: 'Juice', ml: 150, most: 1000, full: 330, zoom: .98, tint: [1, .39, .02], lamp: light(.07), runs: [1, .46, .02] },
    { id: 'milk', name: 'Milk', ml: 200, most: 1000, full: 380, zoom: .93, tint: [.93, .92, .89], lamp: light(.09, .34), runs: [.86, .84, .80] },
    { id: 'soft', name: 'Soft drink', ml: 330, most: 1000, full: 460, zoom: 1, tint: [.30, .055, .014], lamp: light(.985, .93), runs: [.56, .12, .05], foam: [.70, .48, .29], froth: [2, .05, .42], fizz: .62 },
  ];
  const N = DRINKS.length;
  let canvas = $('.po-live', box), base = $('.po-ring', box), flat = false;      // flat: no WebGL here. The picture stands, everything else works at once, as with less motion
  const stage = $('.po-stage', box), num = $('.po-ml b', box), what = $('.po-what', box), sips = $('.po-day b', box), note = $('.po-note', box), marks = $$('.po-marks i', box), rule = $('.po-rule', box), tapes = $$('.po-tape i', box), less = $('.po-less', box), more = $('.po-more', box), put_ = $('.po-add', box), one = $('.po-sip', box), undo = $('.po-undo', box), row = $('.po-names', box), names = $$('.po-names button', box);
  const live = () => S.ready && !calm.matches && !flat;      // false: nothing moves by itself (less motion, no WebGL, or the drawing is still on its way): number, ruler and day jump to where they belong
  const S = {
    i: 0, goal: 0, lead: 0, pos: 0, go: 0, hold: null,               // the carousel: chosen, where it wants to stand (whole turns count on), what draws it there, where it stands, its speed, a finger on it
    x: 200, aim: 200, rate: 14, slide: null, pull: null,    // the ruler, in ml: where it stands and where it goes
    tape: 200, off: 0, run: false,                          // what ruler and number show. run: they follow what is in the vessel (it is changed, poured, added), else the hand
    mode: 'rest', at: 0, from: 0,                           // rest | drain (it runs into the coaster) | wait
    jet: null, wet: 0, splash: [], lean: [0, 0], leanV: [0, 0], sink: 0, sinkV: 0, away: false, ripple: 0, rough: 0, phase: 0, spin: 0, dip: 0, push: 0,
    pools: [], falls: [],
    added: [], shown: SEEN, owed: 0,                        // the day
    lamp: [], t: 0, awake: 0, plan: null, planned: 0, ours: false, ready: false,
  };
  for (const d of DRINKS) { d.V = VESSELS[d.id]; d.high = heights(d.V); d.show = d === DRINKS[0] ? d.ml : d.ml * .42; d.speed = 0; }
  const cur = () => DRINKS[S.i], total = () => S.added.reduce((n, a) => n + a.n, SEEN);
  const share = (d, ml) => (1 - Math.exp(-ml / d.full)) / (1 - Math.exp(-d.most / d.full)), level = (d, ml) => ml <= 0 ? d.V.base : d.high(share(d, ml));
  let sky = 0, G = null, R = null, k = 1, ox = 0, oy = 0, wide = 0, half = 0, stop = null, first = false;

  /* ---------- what is written ---------- */
  const say = (t, upright) => { if (innerHeight > innerWidth) t = upright || (t.length > 14 && t.includes(', ') ? t.split(', ')[1] : t);      /* an upright window has little room beside the sips */ put(note, 'text', t); note.classList.toggle('big', t === 'Your turn' || t === 'Goal reached'); note.classList.toggle('long', t.length > 20); };
  function tell() {
    const d = cur(), ml = d.ml; put(rule, 'aria-valuemax', d.most); put(rule, 'aria-valuenow', ml); put(rule, 'aria-valuetext', `${ml} ml`); put(put_, 'aria-label', `Add ${ml} ml, ${d.name}`); less.toggleAttribute('data-end', ml <= 10); more.toggleAttribute('data-end', ml >= d.most); put(what, 'text', d.name); if (!flat) put(stage, 'aria-label', `${d.name} on the glowing coaster, ${ml} ml.`);
    names.forEach((b, i) => { put(b, 'aria-pressed', String(i === S.i)); put(b, 'aria-label', `${DRINKS[i].name}, ${DRINKS[i].ml} ml`); put($('small', b), 'text', DRINKS[i].ml + ' ml'); });
  }
  const number = v => { put(num, 'text', String(v)); if (S.wide !== v > 999) num.parentNode.classList.toggle('long', S.wide = v > 999); };
  function day() { const n = S.shown; put(sips, 'text', String(n)); marks.forEach((m, i) => put(m, 'class', i >= n ? '' : i < SEEN ? 'on' : 'on hand')); undo.disabled = !S.added.length; }

  /* ---------- the ruler ---------- */
  const top = () => cur().most, near10 = v => clamp(Math.round(v / 10) * 10, 10, top());
  function lay() {                                          // it catches softly at every line
    const q = S.tape / 10, x = (q - Math.sin(q * Math.PI * 2) * .085) * GAP; tapes[0].style.transform = `translate3d(${(-x).toFixed(2)}px,0,0)`; tapes[1].style.transform = `translate3d(${(half - x).toFixed(2)}px,0,0)`;
  }
  const roll = () => { S.tape = S.x + S.off; lay(); };
  const take = v => { v = near10(v); if (v === cur().ml) return; cur().ml = v; if (S.mode !== 'rest') { S.mode = 'rest'; S.owed = 0; } tell(); };
  function dress() { const w = top() / 10 * GAP + 1; for (const t of tapes) { t.style.width = w + 'px'; const n = top() / 100; while (t.childElementCount > n) t.lastChild.remove(); while (t.childElementCount < n) { const s = document.createElement('span'); s.textContent = (t.childElementCount + 1) * 100; s.style.left = `${(t.childElementCount + 1) * 10 * GAP}px`; t.append(s); } } }
  const aim = (to, rate = 14) => { S.slide = null; S.run = false; S.aim = near10(to); S.rate = rate; if (!live()) { S.x = S.aim; take(S.x); S.off = 0; roll(); } wake(); };

  /* ---------- the carousel ---------- */
  function choose(i, way) {
    i = mod(i, N); if (i === S.i && !S.hold) return; let d = mod(i - S.i, N); if (d > N / 2) d -= N; if (way) d = way; S.goal = Math.round(S.goal) + (i === S.i ? 0 : d); settle(i);
  }
  function settle(i) { const old = cur(); if (i !== S.i) { S.i = i; S.splash = []; S.jet = null; if (S.mode !== 'rest') { S.mode = 'rest'; old.show = Math.min(old.show, 1); } S.x = S.aim = cur().ml; S.slide = null; S.pull = null; S.run = S.away = true; S.tape = Math.min(S.tape, top()); S.off = S.tape - S.x; dress(); lay(); tell(); bring(); G?.load(cur().id, big()).then(wake, () => { }); } wake(); }
  function bring() { if (row.scrollWidth <= row.clientWidth + 2) return; const b = names[S.i]; row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: live() ? 'smooth' : 'auto' }); }

  /* ---------- the day ---------- */
  const lamp = (...steps) => { S.lamp = steps; S.lampT = 0; from.set(leds); };
  function add() {
    const d = cur(), n = Math.max(1, Math.round(d.ml / SIP)); if (total() + n > MOST) return say('A lot for one day', 'That is a lot for one day');
    const was = total(); S.added.push({ n, name: d.name }); const done = was < GOAL && total() >= GOAL; S.reached = done; say(done && !live() ? 'Goal reached' : `${d.name}, ${d.ml} ml`); undo.disabled = false;
    if (!live()) { S.shown = total(); return day(), paint(); }
    S.mode = 'drain'; S.run = true; S.at = 0; S.from = Math.max(d.show, d.ml * .35); S.owed = .34; S.jet = null; S.splash = []; S.slide = null; S.pools.push({ t: -.10, tone: d.runs, much: .95 });
    lamp({ wait: .30 }, { to: all(d.lamp, 1.05), long: 1.05, way: 'round' }, ...(done ? [{ to: all(SKY, 1.2), long: .75, way: 'both' }, { wait: .55 }] : [{ wait: .18 }]), { to: calmLight, long: .95, way: done ? 'back' : 'round' }); wake();
  }
  function sip() {
    if (total() + 1 > MOST) return say('A lot for one day', 'That is a lot for one day'); const was = total(); S.added.push({ n: 1, name: 'Extra sip' }); say(was < GOAL && total() >= GOAL ? 'Goal reached' : 'One sip more'); undo.disabled = false;
    if (!live()) { S.shown = total(); return day(), paint(); } S.falls.push({ t: 0, x: (S.falls.length % 3 - 1) * 9 }); wake();
  }
  function back() {
    const a = S.added.pop(); if (!a) return; S.reached = false; say(`${a.name} taken out`, 'Taken out'); undo.disabled = !S.added.length; if (undo.disabled && document.activeElement === undo) names[S.i].focus({ preventScroll: true, focusVisible: false }); S.owed = 0;
    if (!live()) { S.shown = total(); return day(), paint(); } S.ripple = Math.max(S.ripple, .7); S.rough = Math.max(S.rough, .7); lamp({ to: all(SKY, .75), long: .5, way: 'back' }, { to: calmLight, long: .7, way: 'back' }); wake();
  }

  /* ---------- the light of the coaster ---------- */
  const calmLight = all(SKY, QUIET), leds = new Float32Array(calmLight), from = new Float32Array(leds), drawn = new Float32Array(48).fill(-1), run16 = new Float32Array(16);
  // where a light stands, seen by the camera: left, right, behind or in front
  const side = PLACES.map(p => { const a = p * Math.PI * 2 - .36, x = -Math.sin(a); return [Math.max(0, -x) / 5, Math.max(0, x) / 5, Math.abs(Math.cos(a)) / 9]; });
  // far colours never meet: where the new light comes round, the old one goes out first
  function turn(a, b, p, o) {
    const ma = Math.max(a[0], a[1], a[2], 1e-3), mb = Math.max(b[0], b[1], b[2], 1e-3); if (p === 1 || Math.hypot(a[0] / ma - b[0] / mb, a[1] / ma - b[1] / mb, a[2] / ma - b[2] / mb) < .6) return blend(a, b, p, o);
    for (let i = 0; i < 16; i++) { const q = p[i], u = clamp(1 - q * 2.1), v = clamp(q * 2.1 - 1.1), x = u * u * (3 - 2 * u), y = v * v * (3 - 2 * v); for (let c = 0; c < 3; c++) o[i * 3 + c] = a[i * 3 + c] * x + b[i * 3 + c] * y; }
  }
  function shine(dt) {
    let s = S.lamp[0]; if (s) { S.lampT += dt; if (s.wait !== undefined) { if (S.lampT >= s.wait) { S.lamp.shift(); S.lampT = 0; from.set(leds); } } else { const q = Math.min(1, S.lampT / s.long); turn(from, s.to, q >= 1 ? 1 : sweep(ease(q) * .6 + q * .4, s.way, run16), leds); if (q >= 1) { S.lamp.shift(); S.lampT = 0; from.set(leds); } } }
    let far = 0; for (let i = 0; i < 48; i++) far = Math.max(far, Math.abs(leds[i] - drawn[i])); if (R && !R.lost && far > .002) { drawn.set(leds); R.draw(leds); } return far > .002 || S.lamp.length;
  }

  /* ---------- the drink ---------- */
  function flow(dt) {
    const d = cur(), there = Math.abs(S.goal - S.pos) < .07 && Math.abs(S.go) < 1.2, want = S.mode === 'rest' && there ? d.ml : d.show; DRINKS.forEach((o, i) => { if (o !== d && Math.abs(mod(i - S.pos + N / 2, N) - N / 2) > .8) o.show += (o.ml * .42 - o.show) * (1 - Math.exp(-dt * 2.4)); });
    if (S.mode === 'drain') {
      S.at += dt; const q = clamp(S.at / .78), e = q * q * (3 - 2 * q); d.show = S.from * (1 - e); d.speed = 0; S.dip = 19 * Math.sin(Math.PI * Math.min(1, q * 1.12)) ** .8 * (q < .92 ? 1 : 0); S.spin += dt * 9 * q; S.rough = Math.max(S.rough, .7 * (1 - q)); S.ripple = Math.max(S.ripple, .8 * (1 - q)); if (q >= 1) { S.mode = 'wait'; S.at = 0; d.show = 0; }
    } else { S.dip *= Math.exp(-dt * 9); if (S.mode === 'wait' && (S.at += dt) > (S.plan ? .75 : .45)) S.mode = 'rest'; }
    if (S.mode === 'rest' && there) {
      const gap = want - d.show, hand = S.pull || S.slide || Math.abs(S.x - S.aim) > 1, most = hand ? 9e3 : Math.max(d.ml * 1.28, 190), v = clamp(gap * (hand ? 10 : 8), -9e3, most); d.speed += (v - d.speed) * (1 - Math.exp(-dt * (hand ? 26 : 13)));
      // it comes down as a rope: first its lower end falls, then the vessel fills, and at last the upper end falls
      if (gap > 6 && d.speed > 0) { if (!S.jet || S.jet.end === undefined) S.jet = { low: TOP, high: TOP, v: 700, thick: 0 }; S.jet.off = 0; } else if (S.jet && gap < 3) S.jet.off += dt;
      const z = level(d, d.show); if (S.jet?.low > z + 1 || !S.jet && d.speed > 0 && gap > 6) { if (d.speed > 0) d.speed = 0; } const was = d.show; d.show = clamp(d.show + d.speed * dt, 0, d.most); if (d.speed > 0 && d.show > want) d.show = want; if (d.speed < 0 && d.show < want) d.show = want; if (Math.abs(want - d.show) < .4) { d.show = want; d.speed = 0; }
      S.push = (d.show - was) / Math.max(dt, .001);
    } else { S.push = 0; if (S.jet) S.jet.off = 1; }
    // it is set down: the coaster gives way a little, its light answers, the drink swings
    if (S.away && there) { S.away = false; S.sinkV = 34; S.ripple = Math.max(S.ripple, .8); if (!S.lamp.length) lamp({ to: all(SKY, .62), long: .24, way: 'both' }, { to: calmLight, long: .8, way: 'both' }); } S.sinkV += (-S.sink * 620 - S.sinkV * 30) * dt; S.sink += S.sinkV * dt; if (Math.abs(S.sink) < .004 && Math.abs(S.sinkV) < .1) S.sink = S.sinkV = 0;
    const z = level(d, d.show), j = S.jet; if (j) {
      j.end = 1; if (j.low > z) { j.v += 5200 * dt; j.low = Math.max(z, j.low - j.v * dt); if (j.low <= z) { S.ripple = 1.4; S.rough = Math.max(S.rough, .9); } } else { j.low = z; if (!j.off) { S.ripple += (1.25 - S.ripple) * (1 - Math.exp(-dt * 10)); S.rough += ((d.foam || !d.V.clear ? .75 : 1.05) - S.rough) * (1 - Math.exp(-dt * 6)); drip(dt, d, z); } }
      const w = j.off ? 2.1 : 2.3 + 1.9 * Math.min(1, Math.sqrt(Math.max(0, S.push) / 420)); j.thick += (w - j.thick) * (1 - Math.exp(-dt * 12)); if (j.off > .05) { j.w = (j.w || 300) + 5200 * dt; j.high -= j.w * dt; if (j.high <= z + 2) S.jet = null; } else { j.high = TOP; j.w = 0; }
    }
    // the surface: it leans against every push, swings and comes to rest, but never quite
    const acc = clamp(S.shove || 0, -1, 1), idle = [.015 * Math.sin(S.t * 1.55) + .006 * Math.sin(S.t * 2.7 + 1), .011 * Math.sin(S.t * 1.2 + 2)], w2 = 118; for (let a = 0; a < 2; a++) { const to = idle[a] + (a ? .2 : 1) * -acc * .27; S.leanV[a] += ((to - S.lean[a]) * w2 - S.leanV[a] * 2.6) * dt; S.lean[a] += S.leanV[a] * dt; }
    S.rough = Math.max(.26, S.rough * Math.exp(-dt * 1.5)); S.ripple = Math.max(.10, S.ripple * Math.exp(-dt * 1.7)); S.phase += dt * 9.5; S.spin += dt * (1.1 + S.rough * 1.3); if (d.foam) { d.head ??= d.froth[1]; d.head += ((S.jet || S.mode === 'drain' ? 1 : d.froth[1]) - d.head) * (1 - Math.exp(-dt * (S.jet ? 5 : .55))); }
  }
  let due = 0; const drip = (dt, d, z) => { due += dt * 30; while (due > 1) { due--; if (S.splash.length > 22) return; const a = Math.random() * 6.28, v = 40 + Math.random() * 120; S.splash.push({ p: [Math.cos(a) * 3, Math.sin(a) * 3, z + 1], v: [Math.cos(a) * v * .55, Math.sin(a) * v * .55, 70 + Math.random() * 190], r: .45 + Math.random() * .85, tone: d.tint }); } };

  // one amount: the level, the number and the ruler always run together
  function follow(dt) {
    const d = cur(), was = S.tape; if (S.run) { if (S.mode === 'rest' && !S.away && Math.abs(d.show - d.ml) < .5) S.run = false; S.tape += (d.show - S.tape) * (1 - Math.exp(-dt * 17)); S.off = S.tape - S.x; }
    else { S.off = Math.abs(S.off) < .4 ? 0 : S.off * Math.exp(-dt * 15); S.tape = S.x + S.off; } if (S.tape !== was) lay(); number(S.run || S.off ? Math.max(0, Math.round(S.tape / 10) * 10) : d.ml);
  }

  /* ---------- everything together ---------- */
  // a weak phone: when the pictures come late for long, fewer dots, twice at most. If that does not help, the screen itself is that slow (a phone that saves power): then all dots again
  let beat = .016, cuts = 0, since = 0, was = 0;
  function pace(dt) {
    if (!G || cuts > 2 || moving()) return; beat = mix(beat, dt, .04); if (++since < 70) return;
    if (was && beat > was * .86) { cuts = 3; return G.fully(); } was = 0; if (beat > .0245 && cuts < 2) { was = beat; cuts++; since = 0; G.less(); }
  }
  function loop(dt) {
    pace(dt); S.t += dt; if (S.plan) act(dt);
    if (S.slide) { const s = S.slide; s.t += dt; const q = clamp(s.t / s.long); S.x = S.aim = mix(s.a, s.b, q < .5 ? 4 * q * q * q : 1 - (2 - 2 * q) ** 3 / 2); if (q >= 1) S.slide = null; take(S.x); }
    else if (!S.pull && S.x !== S.aim) { S.x += (S.aim - S.x) * (1 - Math.exp(-dt * S.rate)); if (Math.abs(S.x - S.aim) < .12) S.x = S.aim; take(S.x); }
    const v0 = S.go; if (S.hold) { const p = S.hold.pos; S.go = mix(S.go, (p - S.pos) / Math.max(dt, .008), .5); S.pos = S.lead = p; } else { S.lead += (S.goal - S.lead) * (1 - Math.exp(-dt * 11)); S.go += ((S.lead - S.pos) * 84 - S.go * 15.2) * dt; S.pos += S.go * dt; if (Math.abs(S.goal - S.pos) < .0006 && Math.abs(S.go) < .004) { S.pos = S.lead = S.goal; S.go = 0; } }
    S.shove = clamp((S.go - v0) / Math.max(dt, .008) / 46, -1, 1); flow(dt); follow(dt); const lit = shine(dt);
    // the sips come one after the other
    if (S.shown !== total()) { S.owed -= dt; if (S.owed <= 0) { S.shown += Math.sign(total() - S.shown); S.owed = clamp(.62 / Math.max(3, Math.abs(total() - S.shown) + 1), .05, .16); day(); if (S.reached && S.shown >= GOAL) { S.reached = false; say('Goal reached'); } } }
    const d = cur(); for (const p of S.pools) p.t += dt; S.pools = S.pools.filter(p => p.t < .95); for (const s of S.splash) { s.v[2] -= 1500 * dt; for (let a = 0; a < 3; a++) s.p[a] += s.v[a] * dt; } const zz = level(d, d.show); S.splash = S.splash.filter(s => s.p[2] > zz && Math.hypot(s.p[0], s.p[1]) < 29);
    for (const f of S.falls) { f.t += dt; if (f.t > .40 && !f.hit) { f.hit = 1; S.pools.push({ t: 0, tone: [.25, .72, 1], much: 1.7, quick: 1 }); S.owed = 0; if (!S.lamp.length || S.lampT > .5) lamp({ to: all(SKY, .95), long: .62, way: 'round' }, { wait: .1 }, { to: calmLight, long: .8, way: 'round' }); } } S.falls = S.falls.filter(f => f.t < .62);
    const moves = S.jet || S.pull || S.slide || S.hold || S.go || S.mode !== 'rest' || S.pools.length || S.falls.length || S.splash.length || S.x !== S.aim || S.off || S.run || S.sink || lit || Math.abs(d.show - d.ml) > .5; S.awake = moves ? 1.6 : S.awake - dt;
    if (S.mute || S.awake < 0 && (S.odd = !S.odd)) return; paint();                                                // at rest only the surface sways: every second picture is enough
  }
  function paint() {
    if (!live()) { const d = cur(); S.pos = S.lead = S.goal; d.show = d.ml; S.run = S.away = false; S.off = 0; if (S.tape !== S.x) roll(); number(d.ml); for (const o of DRINKS) if (o !== d) o.show = o.ml * .42; S.rough = .26; S.ripple = .1; if (R && drawn[0] < 0) { drawn.set(leds); R.draw(leds); } }
    if (!G || G.lost || !k) return; const q = G.ratio, i0 = Math.floor(S.pos), zoom = mix(DRINKS[mod(i0, N)].zoom, DRINKS[mod(i0 + 1, N)].zoom, S.pos - i0), l = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 16; i++) for (let s = 0; s < 3; s++) for (let c = 0; c < 3; c++) l[s][c] += leds[i * 3 + c] * side[i][s];
    const sink = S.sink * k * zoom, put_ = `translate3d(0,${sink.toFixed(2)}px,0) scale(${zoom.toFixed(4)})`; if (S.zoomed !== put_) base.style.transform = S.zoomed = put_;
    // beside the mug a narrow window needs more room: its handle would stand in the next vessel
    let mug = mod(2 - S.pos + N / 2, N) - N / 2; mug = Math.max(0, 1 - Math.abs(mug)); const room = Math.max(0, (71 * zoom + 27) * k - wide) * mug;
    const lean = S.lean.map(v => .22 * Math.tanh(v / .22)), list = []; for (let i = 0; i < N; i++) { let s = mod(i - S.pos + N / 2, N) - N / 2; if (Math.abs(s) < 1.75) list.push([Math.abs(s), s, DRINKS[i]]); } list.sort((a, b) => b[0] - a[0]); G.begin();
    for (const [a, s, d] of list) {
      if (!G.has(d.id)) continue; const e = clamp(a), tall = d.id === 'bottle', e1 = clamp(a * (tall ? 1.6 : 1.28)), f = e1 * e1 * (3 - 2 * e1), size = k * mix(zoom, d.zoom * (tall ? .48 : .54), f), hop = Math.sin(Math.PI * Math.min(1, e * 1.25)) * (tall ? 0 : 15) * k * (e < .8 ? 1 : 0), mine = d === cur() && a < .5, x = ox + (s > 0 ? room * Math.min(1, s * 1.4) : 0) + Math.sign(s) * wide * (a < 1 ? 1 - (1 - e) ** 1.35 : 1 + (a - 1) * .6), y = oy - 40 * k * f - hop /* the tall bottle is small early, so it passes between the sentence and the number */ + (mine ? sink : 0), z = level(d, d.show);
      G.vessel({ name: d.id, x: x * q, y: G.height - y * q, k: size * q, level: d.show <= .5 ? d.V.base : z, lean: mine ? lean : [lean[0] * .8, lean[1]], ripple: mine ? S.ripple : .07, phase: S.phase + i0, dip: mine ? Math.min(S.dip, (z - d.V.base) * .8) : 0, dipWide: 13, spin: S.spin + d.zoom * 9, rough: mine ? S.rough : .2, ground: GROUND, light: l.map(c => c.map(v => v * (1 - f) ** 2)), time: S.t, soft: f * 1.9, fade: mix(1, .74, f) * (1 - clamp((a - 1.2) / .5)), shade: f,
        jet: mine && S.jet ? { wide: S.jet.thick, top: S.jet.high, end: Math.max(S.jet.low, z), fade: sky ? sky / size : 0 } : null, tint: d.tint, foam: d.foam, froth: d.froth ? [d.froth[0] * (.6 + .4 * Math.min(1, d.show / 120)) * mix(1, 1.7, clamp(((d.head ?? d.froth[1]) - d.froth[1]) / (1.001 - d.froth[1]))), (d.head ?? d.froth[1]) * (.12 + .88 * ease(clamp(d.show / (d.ml * .5 + 20)))), d.froth[2] * clamp(d.show / 60)] : null, fizz: d.fizz ? d.fizz + (S.jet && mine ? .3 : 0) : S.jet && mine && d.V.clear && d.id !== 'coffee' ? .35 * Math.min(1, S.rough) : 0, wet: mine ? 1 : 0, veil: d.veil || 0, pool: mine ? pool(d) : null });
    }
    // loose drops
    const D = [], K = k * zoom * q, X = ox * q, Y = G.height - oy * q; for (const s of S.splash) { const [x, y] = project(...s.p); D.push([X + x * K, Y + y * K, s.r * K, s.r * K * 1.15, ...s.tone.map(c => Math.min(1, c * .9 + .06)), .9]); }
    for (const f of S.falls) { const [x, y] = project(f.x, -33, 0), h = f.t < .40 ? (1 - (f.t / .40) ** 2) * 205 : 0; if (h > 0) { const r = 3.5, fast = 1 + .5 * f.t / .4; D.push([X + x * K, Y + (y + h) * K, r * K / Math.sqrt(fast), r * K * fast, .30, .62, .86, Math.min(1, f.t * 14)]); } else for (let i = 0; i < 6; i++) { const a = i * 1.05 + f.x, t = f.t - .40; D.push([X + (x + Math.cos(a) * 62 * t) * K, Y + (y + Math.sin(a) * 26 * t + 120 * t - 700 * t * t) * K, .9 * K, .9 * K, .35, .68, .9, clamp(1 - t / .2)]); } }
    G.drops(D); if (!first && G.has(cur().id)) { first = true; box.classList.add('po-on'); }
  }
  function pool(d) { let best = null; for (const p of S.pools) if (p.t > 0 && !best) { const q = clamp(p.t / (p.quick ? .5 : .95)); best = { at: mix(p.quick ? d.V.foot - 2 : d.V.foot - 4, 43, 1 - (1 - q) ** 1.6), wide: mix(3, 8, q), much: p.much * 1.5 * Math.min(1, q * 6) * (1 - q ** 5), tone: p.tone }; } return best; }

  /* ---------- the show: once, by itself ---------- */
  const tap = b => { b.classList.add('tap'); setTimeout(() => b.classList.remove('tap'), 460); };
  const finger = on => rule.classList.toggle('tap', on), slide = (b, long) => { S.run = false; S.slide = { a: S.x, b, t: 0, long }; };
  const SHOW = [
    [0.15, () => tap(names[2])], [0.35, () => choose(2), 'coffee'], [1.62, () => finger(true)], [1.85, () => slide(100, .72)], [2.56, () => finger(false)],
    [2.60, () => tap(put_)], [2.80, add], [3.82, () => tap(names[4])], [4.02, () => choose(4), 'juice'], [5.16, () => finger(true)], [5.38, () => slide(200, .62)], [6.04, () => finger(false)],
    [6.16, () => tap(put_)], [6.36, add], [8.78, () => { say('Your turn'); finger(true); }], [9.02, () => slide(260, .55)], [9.67, () => slide(200, .55)], [10.27, () => finger(false)],
  ];
  function act(dt) { const next = SHOW[S.planned]; if (!next) { S.plan = null; return; } if (box.classList.contains('wait') || box.classList.contains('opening')) return;      // the page still opens this chapter
    if (next[2] && !G?.has(next[2]) && (S.late = (S.late || 0) + dt) < 4) return; S.plan.t += dt; while (S.planned < SHOW.length && S.plan.t >= SHOW[S.planned][0]) { if (SHOW[S.planned][2] && !G?.has(SHOW[S.planned][2]) && S.late < 4) return; SHOW[S.planned++][1](); } }
  /** The first touch ends the show: everything stays as it stands and belongs to the visitor. */
  function mine() { S.ours = true; if (!S.plan) return; S.plan = null; S.slide = null; S.x = S.aim = cur().ml; rule.classList.remove('tap'); if (note.textContent !== 'Goal reached') say('Your turn'); }

  /* ---------- hands ---------- */
  // a finger that only moves the page on is no hand at the drinks: on the buttons and the ruler it counts at once, elsewhere when it has tapped or pulled; and if the page takes it for scrolling, the show may still begin
  let early = false; const finger_ = e => e.pointerType === 'touch';
  box.addEventListener('pointerdown', e => { if (finger_(e) && !e.target.closest('button,a,.po-rule')) return; early = !S.ours && !S.plan && !S.planned; mine(); }, true); box.addEventListener('pointerup', e => { early = false; if (finger_(e)) mine(); }, true);
  box.addEventListener('pointercancel', () => { if (early) { early = S.ours = false; begin(); } }, true); box.addEventListener('keydown', e => { if (e.key !== 'Tab') mine(); }, true);
  box.addEventListener('click', mine, true);      // some helpers (reading aloud, voice) send only the click
  names.forEach((b, i) => { b.addEventListener('click', () => { choose(i); });
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = mod(i + d, N); names[n].focus({ preventScroll: true }); choose(n, d); }); });
  put_.addEventListener('click', add); one.addEventListener('click', sip); undo.addEventListener('click', back);
  for (const [b, by] of [[less, -10], [more, 10]]) {       // held: it goes on, and faster
    let t = 0, n = 0, did = -1e9; const off = () => { clearTimeout(t); t = 0; }, on = () => { aim(S.aim + by, 18); n++; t = setTimeout(on, n === 1 ? 400 : Math.max(34, 110 - n * 5)); };
    // a finger may want to move the page: its first step comes when it lifts, or after a moment
    b.addEventListener('pointerdown', e => { did = e.timeStamp; if (e.button) return; n = 0; try { b.setPointerCapture(e.pointerId); } catch { } finger_(e) ? t = setTimeout(on, 300) : on(); }); b.addEventListener('pointerup', e => { did = e.timeStamp; const tapped = t && !n && finger_(e); off(); if (tapped) aim(S.aim + by, 18); }); for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(q, off); b.addEventListener('click', e => { if (!e.detail || e.timeStamp - did > 800) aim(S.aim + by, 18); }); b.addEventListener('contextmenu', e => e.preventDefault());
  }
  // only one finger holds something: two of them want to enlarge the page
  rule.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary) return; try { rule.setPointerCapture(e.pointerId); } catch { } S.slide = null; S.run = false; S.aim = S.x; S.pull = { x: e.clientX, y: e.clientY, at: S.x, lx: e.clientX, lt: e.timeStamp, t0: e.timeStamp, v: 0, on: !finger_(e) }; wake(); });
  rule.addEventListener('pointermove', e => { const p = S.pull; if (!p || !e.isPrimary) return; if (!p.on) { const dx = Math.abs(e.clientX - p.x); if (dx < 6 || dx < Math.abs(e.clientY - p.y)) return; p.on = true; }      // a finger that moves the page at a slant leaves the amount alone
    const dt = e.timeStamp - p.lt; if (dt > 0) { p.v = p.v * .45 + (e.clientX - p.lx) / dt * .55; p.lx = e.clientX; p.lt = e.timeStamp; } let x = p.at - (e.clientX - p.x) / GAP * 10; const m = top(); if (x < 10) x = 10 - (10 - x) / (1 + (10 - x) / 40) * .5; if (x > m) x = m + (x - m) / (1 + (x - m) / 40) * .5; S.x = S.aim = x; take(x); if (!live()) S.off = 0; roll(); if (!live()) paint(); });
  const loose = e => { const p = S.pull; if (!p || !e.isPrimary) return; S.pull = null; if (!p.on && e.type !== 'pointerup') return aim(p.at); if (e.type === 'pointerup' && Math.abs(e.clientX - p.x) < 5 && e.timeStamp - p.t0 < 400) { const b = rule.getBoundingClientRect(); return aim(S.x + (e.clientX - b.left - b.width / 2) / GAP * 10, 9); } const v = e.timeStamp - p.lt > 90 ? 0 : -p.v * 1000 / GAP * 10, to = near10(S.x + clamp(v * .26, -900, 900)), gap = to - S.x; aim(to, Math.abs(gap) > 12 ? clamp(v / gap, 3.6, 12) : 13); };      // it rolls on with the speed of the hand
  rule.addEventListener('pointerup', loose); rule.addEventListener('pointercancel', loose);
  let rest = 0; rule.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); mine(); S.slide = null; S.run = false; S.x = S.aim = clamp(S.x + e.deltaX / GAP * 10, 10, top()); take(S.x); wake(); if (!live()) { roll(); paint(); } clearTimeout(rest); rest = setTimeout(() => { if (!S.pull) aim(S.x, 13); }, 120); }, { passive: false });      // two fingers on a trackpad
  rule.addEventListener('keydown', e => { const by = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 100, PageDown: -100, Home: -1e4, End: 1e4 }[e.key]; if (by && !(e.altKey || e.ctrlKey || e.metaKey)) { e.preventDefault(); aim(S.aim + by, Math.abs(by) > 1e3 ? 6 : 18); } else if (e.key === 'Enter') { e.preventDefault(); add(); } });
  // the carousel is for the hand as well: pull it, or tap a neighbour
  stage.addEventListener('pointerdown', e => { if (!e.isPrimary) { S.grip = S.hold = null; return wake(); } if (e.button) return; try { stage.setPointerCapture(e.pointerId); } catch { } S.grip = { x: e.clientX, y: e.clientY, pos: S.pos, lx: e.clientX, lt: e.timeStamp, v: 0 }; });
  stage.addEventListener('pointermove', e => { const g = S.grip; if (!g || !e.isPrimary || !live()) return; const dx = e.clientX - g.x; if (!S.hold) { if (Math.abs(dx) < 7 || finger_(e) && Math.abs(dx) < Math.abs(e.clientY - g.y)) return; mine(); } const dt = e.timeStamp - g.lt; if (dt > 0) { g.v = g.v * .5 + (e.clientX - g.lx) / dt * .5; g.lx = e.clientX; g.lt = e.timeStamp; } S.hold = { pos: g.pos - dx / wide * .8 }; wake(); });
  const drop = e => { const g = S.grip; if (!g || !e.isPrimary) return; S.grip = null; const dx = e.clientX - g.x, was = S.hold; S.hold = null; if (was) { let to = Math.round(was.pos - (e.timeStamp - g.lt > 90 ? 0 : g.v) * 170 / wide * .8); to = clamp(to, Math.round(g.pos) - 2, Math.round(g.pos) + 2); S.goal = to; settle(mod(to, N)); } else if (e.type === 'pointerup' && Math.hypot(dx, e.clientY - g.y) < 8) { const b = stage.getBoundingClientRect(), x = e.clientX - b.left - ox; if (Math.abs(x) > Math.min(wide * .55, 70 * k)) choose(S.i + Math.sign(x), Math.sign(x)); else { S.rough = Math.max(S.rough, 1); S.ripple = Math.max(S.ripple, .9); S.leanV[0] += x > 0 ? -.8 : .8; wake(); } } else if (!live() && Math.abs(dx) > 32) choose(S.i - Math.sign(dx), -Math.sign(dx)); };
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop);

  /* ---------- size, beginning, end ---------- */
  const big = () => 170 * k * Math.min(devicePixelRatio || 1, 2) > 720;
  function size() {
    const c = getComputedStyle(stage), w = stage.clientWidth, h = canvas.clientHeight; if (!w || !h) return; k = parseFloat($('.po-mm', box).getBoundingClientRect().width) / 100; const o = $('.po-mm', box).getBoundingClientRect(), s = canvas.getBoundingClientRect(); ox = o.left - s.left; oy = o.top - s.top; wide = Math.min(w * (+c.getPropertyValue('--far') || .3), 190 * k); half = rule.clientWidth / 2; DRINKS[1].zoom = innerHeight > innerWidth ? .735 : .79; /* upright the bottle must stay under the words */ const words = $('.po-tell', box).getBoundingClientRect(); sky = words.right - s.left > ox && innerHeight > innerWidth ? oy - (words.bottom - s.top) - 2 : 0; G?.size(); lay(); if (S.ready) paint();
  }
  function wake() { S.awake = 1.6; if (!live()) paint(); }
  /** Near the window the drawing surfaces are made: the coaster and the first vessel at once, the others one after the other. Far away they are given back, for a phone has room for only a few. */
  let close = false, busy = false, losses = 0, scrolled = -1e4; addEventListener('scroll', () => { scrolled = performance.now(); }, { passive: true });
  const pause = async () => { for (let i = 0; i < 40 && performance.now() - scrolled < 320; i++) await new Promise(r => setTimeout(r, 60)); };      // a real one, not the moment between two swipes
  async function get() {
    if (busy || G || flat) return; busy = true; const before = losses;
    try {
      await pause(); size(); const [r, g] = await Promise.allSettled([ring(base, { view: 'front', size: .46, tall: 9 }), glass(canvas, { rest: pause })]); if (r.status === 'fulfilled') R = r.value; if (g.status === 'fulfilled') G = g.value;
      if (!G || !R || R.lost) throw g.reason || new Error('drinks: no WebGL'); G.onlost = lost; base.addEventListener('webglcontextlost', lost); drawn.fill(-1); const g_ = G, i = S.i;
      await G.load(DRINKS[i].id, big()); if (G !== g_) return; S.ready = true; setTimeout(() => { if (losses === before) losses = 0; }, 8000); shine(0); if (!live()) paint();
      for (const d of [2, 1, 6, 4, 3, 5, 0]) { if (G !== g_ || !close) break; try { await G.load(DRINKS[d].id, big()); } catch { } if (!live() && G === g_) paint(); await new Promise(r => setTimeout(r, 60)); }
    } catch (e) { if (losses === before) { if (losses) lost(); else { console.warn(e.message || e); give(); plain(); } } } finally { busy = false; if (!close) give(); }
  }
  function give() {
    if (!G && !R) return; const g = G, r = R; G = R = null; S.ready = first = false; box.classList.remove('po-on'); if (!S.plan) { S.slide = S.pull = S.hold = S.jet = null; S.mode = 'rest'; S.pools = []; S.falls = []; S.splash = []; S.x = S.aim = cur().ml; S.shown = total(); day(); paint(); }      // what was on its way has arrived
    if (g) g.onlost = null; base.removeEventListener('webglcontextlost', lost); r?.destroy(); g?.destroy();
    const fresh = c => { const n = c.cloneNode(); for (const a of ['width', 'height', 'style']) n.removeAttribute(a); c.replaceWith(n); return n; }; canvas = fresh(canvas); base = fresh(base); S.zoomed = '';
  }
  function lost() { losses++; give(); setTimeout(() => { if (losses > 3) plain(); else if (close) get(); }, 900); }
  /** No WebGL here: the picture of the first vessel stays, numbers, ruler and buttons work at once. */
  function plain() { flat = true; stop?.(); stop = null; S.plan = S.pull = S.hold = null; S.mode = 'rest'; S.x = S.aim = cur().ml; S.shown = total(); put(stage, 'aria-label', 'A glass of water on the glowing coaster.'); day(); paint(); }
  if (!marks.length) { const m = $('.po-marks', box); for (let i = 0; i < GOAL; i++) m.append(document.createElement('i')); marks.push(...m.children); }
  dress(); tell(); day(); number(200); lay(); new ResizeObserver(() => size()).observe(stage); size(); bring(); box.classList.add('po-up');
  const begin = () => { if (show && !flat) landed(1200).then(() => { if (stop && !S.ours && !S.plan && !S.planned) S.plan = { t: 0 }; }); };
  const far = (margin, f) => new IntersectionObserver(l => f(l.at(-1).isIntersecting), { rootMargin: `${margin}% 0px` }).observe(box);
  far(130, is => { if (is) { close = true; get(); } }); far(260, is => { if (!is) { close = false; if (!busy) give(); } });
  if (!calm.matches) scene(box, { share: .5, enter() { if (flat) return; stop?.(); stop = run(dt => { if (S.ready) loop(dt); }, box); begin(); }, leave() { stop?.(); stop = null; S.pull = S.hold = S.grip = null; } });
  return { S, DRINKS, loop, paint, size, get ready() { return S.ready; }, get flat() { return flat; }, get glass() { return G; }, get all() { return DRINKS.every(d => G?.has(d.id)); } };
}
