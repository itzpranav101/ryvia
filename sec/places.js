// places.js : several coasters, one app. Scrolling only starts it. A coaster glides in at home, a line of light runs from the phone to it, its ring closes and glows orange, its row lands in the app;
// the same at the office in turquoise; then it is evening at home, a finger switches the office off from there; a small lamp in the bedroom joins. The switches in the phone are the visitor's from the moment they are there: a tap ends the show, what is still missing comes in a second, and the switch does what it says.
//   mount(el) -> { at(t), t, end }      at(t) shows the picture of second t (for tests)
import { atRest, calm, clamp, mix, part, ease, out, scene, clock } from '../kit/play.js';
import { ring } from '../kit/ring.js';
import { effect, arc, blend, sweep, light } from '../kit/effects.js';

const TAU = Math.PI * 2, { sin, exp, min, max } = Math, PT = [201, 719], STEP = 67;                          // the lowest row of the list, in points of the app
const DUSK = 4.7, TAP = 7.05, END = 10.6;
// home, office, bedroom: when it glides in, when the line starts, when the ring closes, when its row lands
const WHO = [
  { hue: .072, come: .1, wire: .85, close: 1.25, row: 1.7, from: -1 },
  { hue: .505, come: 2.2, wire: 2.95, close: 3.35, row: 3.8, from: 1 },
  { hue: .775, come: 9, wire: 8.85, close: 99, row: 9.4, from: 0 }];
const RGB = ['255,140,30', '12,190,205', '184,132,255'];

export function mount(el) {
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)], stage = $('.pl-stage'), phone = $('.pl-phone'), gl = $('.pl-gl'), wire = $('.pl-wire'), finger = $('.pl-finger'), dusk = $('.pl-dusk'), warm = $('.pl-warm');
  const day = $$('.pl-co:not(.night)'), eve = $$('.pl-co.night'), rows = $$('.pl-row'), names = $$('.pl-name'), tell = $$('.pl-tell .mo-lead'), sum = $$('.pl-sum span'), title = $('.pl-words .mo-t'), says = rows.map(r => [...r.querySelectorAll('.pl-say span')]), keys = rows.map(r => r.querySelector('button'));
  const suns = $$('.pl-sun:not(.low)'), shades = $$('.pl-shade'), lows = $$('.pl-sun.low'), moons = $$('.pl-moon'), bounce = $$('.pl-bounce'), nightPage = $('.pl-page.night'), tags = $$('.pl-tags b'), miniDay = $$('.pl-app:not(.night) .pl-mini'), miniEve = $$('.pl-app.night .pl-mini');
  const ctx = c => c.getContext('2d'), D = day.map(e => ctx(e.querySelector('canvas'))), E = eve.map(e => ctx(e.querySelector('canvas'))), MD = miniDay.map(e => ctx(e.querySelector('canvas'))), ME = miniEve.map(e => ctx(e.querySelector('canvas'))), W = ctx(wire);
  const leds = WHO.map(() => new Float32Array(48)), A = new Float32Array(48), B = new Float32Array(48), DARK = new Float32Array(48), S = new Float32Array(16);
  // what a hand has switched since the story ended: from which strength to which, and when
  const hand = [null, null, null], strength = [0, 0, 0];
  let two = false, r = null, still = null, t = 0, geo = null, turn = 0, skip = 0, mine = false, shown = '', drawn = false, wired = true;
  el.classList.add('on');

  // ---- where things are: read once, and again when the window changes
  function measure() {
    const upright = getComputedStyle(el).getPropertyValue('--faded').trim() === '1', high = stage.clientHeight; el.classList.toggle('two', two = upright && high < 790);
    const s = stage.getBoundingClientRect(), box = e => { const b = e.getBoundingClientRect(); return { x: b.left - s.left + b.width / 2, y: b.top - s.top + b.height / 2, w: b.width, h: b.height }; }, hold = day.map(e => e.style.transform); day.forEach(e => e.style.transform = '');
    const e = parseFloat(getComputedStyle(phone).fontSize), p = phone.getBoundingClientRect(), left = p.left - s.left, top = p.top - s.top, co = eve.map(box); day.forEach((d, i) => d.style.transform = hold[i]);
    const low = getComputedStyle(el).getPropertyValue('--faded').trim() === '1', dpr = min(devicePixelRatio || 1, 2);
    geo = { e, left, top, co, low, wide: s.width, high: s.height, rowDown: low ? parseFloat(getComputedStyle(el).getPropertyValue('--down')) || 0 : 0, dpr };
    // how far a row may step out of the phone
    geo.out = max(1.06, min(clamp(9.6 / e, 1.28, 1.72), (s.width - 20) / (38 * e)));
    const size = (c, w, h, d = dpr) => { const x = Math.round(w * d), y = Math.round(h * d); if (c.width !== x || c.height !== y) { c.width = x; c.height = y; } };
    const fit = min(dpr, Math.sqrt(1.15e6 / (co[0].w * co[0].h)));
    [...D, ...E].forEach(c => { const b = c.canvas.parentNode; size(c.canvas, b.offsetWidth, b.offsetHeight, fit); }); [...MD, ...ME].forEach(c => size(c.canvas, 35.8 * e, 26.85 * e, low ? .1 : dpr * .8));
    // the lines: from the edge of the phone to the button of each coaster
    const k = co[0].w, near = co.map((c, i) => { const q = c.w / k, b = i === 2 ? { x: k * .26, y: k * .75 * .53 } : r && !r.lost ? r.point(0, 58) : { x: k * .57, y: k * .75 * .66 }; return { x: c.x + (b.x - k / 2) * q, y: c.y + (b.y - k * .375) * q }; });
    geo.wire = near.map((n, i) => {
      if (low) { const from = { x: left + [23, 25.5, 28][i] * e, y: top + ((two ? 63 : 56.5) + geo.rowDown) * e }, up = (from.y - n.y) * .6; return [from, { x: from.x, y: from.y - up }, { x: n.x, y: n.y + up * .9 }, n]; }
      const side = i ? 1 : -1, from = { x: left + (i ? 42.5 : -.3) * e, y: i < 2 ? min(top + 72.9 * e, n.y + co[0].w * .05) : top + 26 * e }, dx = n.x - from.x;
      return i < 2 ? [from, { x: from.x + dx * .45, y: from.y }, { x: n.x + side * co[0].w * .035, y: n.y + co[0].w * .055 }, n] : [from, { x: from.x + dx * .4, y: from.y }, { x: from.x + dx * .55, y: n.y + k * .03 }, n];
    }).map(p => { const at = []; for (let i = 0; i <= 64; i++) { const u = i / 64, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u; at.push(a * p[0].x + b * p[1].x + c * p[2].x + d * p[3].x, a * p[0].y + b * p[1].y + c * p[2].y + d * p[3].y); } return at; });
    const xs = geo.wire.flatMap(w => w.filter((_, i) => !(i % 2))), ys = geo.wire.flatMap(w => w.filter((_, i) => i % 2)), x0 = Math.floor(min(...xs) - 30), y0 = Math.floor(min(...ys) - 30), w = Math.ceil(max(...xs) + 30) - x0, h = Math.ceil(max(...ys) + 30) - y0;
    geo.net = { x: x0, y: y0, w, h }; wire.style.cssText = `width:${w}px;height:${h}px;transform:translate(${x0}px,${y0}px)`; size(wire, w, h, dpr); drawn = wired = false;
  }

  // ---- light
  /** How strong the light of coaster i is, 0 to 1, and in which way it changes: the story until somebody touches a switch. */
  function power(i) {
    const h = hand[i]; if (h) return mix(h.from, h.to, ease(part(t, h.at, h.at + 1)));
    if (i === 0) return t >= WHO[0].close ? 1 : 0; if (i === 1) return t < WHO[1].close ? 0 : mine ? 1 : 1 - ease(part(t, TAP + .5, TAP + 1.75)); return ease(part(t, WHO[2].come, WHO[2].come + 1.5));
  }
  const isOn = i => hand[i] ? hand[i].to === 1 : i === 0 ? true : i === 1 ? mine || t < TAP : true;
  function lights(i) {
    const w = WHO[i], into = leds[i], p = power(i); strength[i] = p; if (p <= 0) return into.fill(0);
    const own = i === 2 ? effect('breathing', t * .8, { hue: w.hue, level: .62 }, B) : effect('steady', t, { hue: w.hue, level: 1.04 + .10 * sin(t * 1.3 + i) }, B);
    if (i < 2 && t < w.close + 1.5) { const k = ease(part(t, w.close, w.close + .7)), c = light(w.hue); arc(k, c, A); const settle = ease(part(t, w.close + .55, w.close + 1.3)); blend(A, own, settle, into); const swell = 1 + .75 * exp(-(((t - w.close - .78) / .26) ** 2)); for (let j = 0; j < 48; j++) into[j] *= swell; }
    else into.set(own);
    if (p < 1) { const off = !isOn(i); for (let j = 0; j < 48; j++) A[j] = into[j]; sweep(off ? 1 - p : p, off ? 'back' : 'both', S); off ? blend(A, DARK, S, into) : blend(DARK, A, S, into); }
    return into;
  }
  const paste = (c, from) => { c.globalCompositeOperation = 'copy'; c.imageSmoothingQuality = 'high'; c.drawImage(from, 0, 0, c.canvas.width, c.canvas.height); c.globalCompositeOperation = 'source-over'; };
  function draw(i, k, all) {                         // k: how much evening. While it gets dark the day picture stays as it is: only the evening one is drawn
    lights(i);
    if (r && !r.lost) {
      if (i < 2 && (all ? k < 1 : k <= 0)) { r.draw(leds[i], { night: 0 }); paste(D[i], gl); if (!geo.low) paste(MD[i], D[i].canvas); }
      if (k > 0) { r.draw(leds[i], { night: 1 }); paste(E[i], gl); if (!geo.low) paste(ME[i], E[i].canvas); }
    } else if (still) {                              // no WebGL: stills, the lit one over the dark one
      const one = (c, off, on) => { c.globalAlpha = 1; c.drawImage(off, 0, 0, c.canvas.width, c.canvas.height); c.globalAlpha = strength[i]; c.drawImage(on, 0, 0, c.canvas.width, c.canvas.height); c.globalAlpha = 1; };
      if (i < 2) { one(D[i], still[2], still[i]); paste(MD[i], D[i].canvas); } one(E[i], still[6], still[3 + i]); paste(ME[i], E[i].canvas);
    }
  }

  // ---- lines of light
  function line(at, rgb, from, to, wide, alpha, tail) {
    const n = 64, a = clamp(from) * n, b = clamp(to) * n; if (b - a < .02) return; W.lineCap = 'round'; W.lineWidth = wide;
    const point = u => { const i = min(63, Math.floor(u)), f = u - i; return [mix(at[i * 2], at[i * 2 + 2], f), mix(at[i * 2 + 1], at[i * 2 + 3], f)]; };
    if (!tail) { W.strokeStyle = `rgba(${rgb},${alpha})`; W.beginPath(); W.moveTo(...point(a)); for (let i = Math.floor(a) + 1; i < b; i++) W.lineTo(at[i * 2], at[i * 2 + 1]); W.lineTo(...point(b)); W.stroke(); return; }
    W.lineCap = 'butt'; for (let u = a; u < b; u++) { const v = min(b, u + 1.04); W.strokeStyle = `rgba(${rgb},${(alpha * ((v - a) / (b - a)) ** 1.6).toFixed(3)})`; W.beginPath(); W.moveTo(...point(u)); W.lineTo(...point(v)); W.stroke(); }
  }
  function lines(k) {
    const n = geo.net, d = geo.dpr, run = [0, 1, 2].map(i => i === 2 && geo.low ? 0 : part(t, WHO[i].wire, WHO[i].wire + .55)), pulse = mine ? 0 : part(t, TAP + .06, TAP + .66), any = run.some(x => x > 0) || pulse > 0, busy = run.some(x => x > 0 && x < 1) || pulse > 0 && pulse < 1 || strength.some((s, i) => s > 0 && s < 1) || t < END;
    if (!busy && !hand.some(h => h && t < h.at + 1.2) && wired) return; wired = !busy;
    W.setTransform(d, 0, 0, d, -n.x * d, -n.y * d); W.clearRect(n.x, n.y, n.w, n.h); if (!any) return;
    run.forEach((x, i) => {
      if (x <= 0) return; const q = ease(x), rest = .16 + .34 * (t < WHO[i].close + 1 && i < 2 ? 1 : strength[i]); line(geo.wire[i], RGB[i], 0, q, 1.25, rest);
      if (x < 1) spark(i, q, .5, k);
    });
    if (pulse > 0 && pulse < 1) spark(1, ease(pulse), .5, k);
    hand.forEach((h, i) => { const x = h ? part(t, h.at - .45, h.at + .1) : 0; if (x > 0 && x < 1) spark(i, ease(x), .5, k); });
  }
  function spark(i, q, long, k) {
    const at = geo.wire[i], from = max(0, q - long * (1 - q * .55)); line(at, RGB[i], from, q, 5, .22, true); line(at, k > .5 ? '255,255,255' : RGB[i], from, q, 2, .95, true);
    const j = min(63, Math.floor(q * 64)), f = q * 64 - j, x = mix(at[j * 2], at[j * 2 + 2], f), y = mix(at[j * 2 + 1], at[j * 2 + 3], f), g = W.createRadialGradient(x, y, 0, x, y, 13); g.addColorStop(0, `rgba(${RGB[i]},.85)`); g.addColorStop(.25, `rgba(${RGB[i]},.35)`); g.addColorStop(1, `rgba(${RGB[i]},0)`);
    W.fillStyle = g; W.fillRect(x - 13, y - 13, 26, 26); W.fillStyle = '#fff'; W.beginPath(); W.arc(x, y, 1.9, 0, TAU); W.fill();
  }

  // ---- the picture of second t
  /** Opacity, and out of the picture when there is nothing to see. */
  const seen = (e, v, also = true) => { e.style.opacity = v.toFixed(3); const s = v > .001 && also ? 'visible' : 'hidden'; if (e.style.visibility !== s) e.style.visibility = s; };
  const flag = (e, name, on) => { if (e.classList.contains(name) !== on) e.classList.toggle(name, on); }, pick = (list, n) => list.forEach((e, i) => flag(e, 'is', i === n));
  function at(now, all = true) {
    t = now; if (!geo) measure(); const e = geo.e, k = ease(part(t, DUSK + .1, DUSK + 1.75)), dark = t >= DUSK + .9;
    // the day: the light of the windows wanders, gets low and golden, and is gone
    const low = part(t, DUSK - .2, DUSK + 1.75), wander = t * .35 + 26 * ease(low); [0, 1].forEach(i => { const m = `translate3d(${((i ? -1 : 1) * wander * e * .16).toFixed(2)}px,${(-ease(low) * 2.6 * e).toFixed(2)}px,0)`; suns[i].style.transform = lows[i].style.transform = m; seen(suns[i], 1 - ease(part(low, .1, .6)), k < 1); seen(lows[i], .88 * ease(part(low, .05, .42)) * (1 - ease(part(low, .42, .86)))); seen(moons[i], .115 * k * (i ? mix(.45, 1, power(1)) : 1)); seen(shades[i], 1, k < 1); });
    seen(warm, .85 * ease(part(low, .06, .5)) * (1 - ease(part(low, .62, 1)))); seen(dusk, k); seen(nightPage, k); if (dark !== (shown === 'night')) { shown = dark ? 'night' : 'day'; flag(el, 'eve', dark); el.dataset.ground = dark ? 'black' : 'grey'; }
    // the coasters glide in; the third one is simply there, as a small light in the dark
    WHO.forEach((w, i) => {
      const x = i < 2 ? out(part(t, w.come, w.come + 1.15)) : 1, off = i < 2 ? (1 - x) * w.from * (geo.co[i].w * .5 + (w.from < 0 ? geo.co[i].x : geo.wide - geo.co[i].x)) : 0, m = off ? `translate3d(${off.toFixed(1)}px,0,0)` : 'none'; if (i < 2) { day[i].style.transform = m; day[i].style.visibility = x > 0 && k < 1 ? 'visible' : 'hidden'; } eve[i].style.opacity = i < 2 ? k.toFixed(3) : ease(part(t, w.come - .25, w.come + 1)).toFixed(3);
      eve[i].style.visibility = k > 0 && (i < 2 || t > w.come - .25) ? 'visible' : 'hidden'; flag(names[i], 'in', t > w.row - .05);
    });
    // the app: a row lands large and settles, the others make room
    const step = [0, 1, 2].map(i => i === 2 && two ? 0 : ease(part(t, WHO[i].row - .4, WHO[i].row + .1))), plate = mine ? 0 : ease(part(t, DUSK + 1.4, DUSK + 1.95)) * (1 - ease(part(t, TAP + 1.25, TAP + 1.75)));
    // where a large row stands, the ones above it step back
    const land = WHO.map(w => mix(1 + (geo.out - 1) * .8, 1, ease(part(t, w.row + .22, w.row + .75)))), back = i => { let m = 0; for (let j = i + 1; j < 3; j++) { const s = max(j === 1 ? mix(1, geo.out, plate) : 1, mix(1, land[j], step[j])); m = max(m, 3.9 * s - 3.6 * min(1, s)); } return m; };
    rows.forEach((row, i) => {
      const above = i === 0 ? step[1] + step[2] : i === 1 ? step[2] : 0, p = part(t, WHO[i].row, WHO[i].row + .75), big = i === 1 ? plate : 0, s = .5 * (p < 1 ? land[i] : 1) * mix(1, geo.out, big), y = -above * STEP / 10 - back(i) + geo.rowDown;
      row.style.transform = `translate3d(0,${(y * e).toFixed(2)}px,0) scale(${s.toFixed(4)})`; row.style.opacity = ease(part(p, 0, .3)).toFixed(3); row.style.zIndex = big > 0 || p < 1 && p > 0 ? 2 : 1; row.style.visibility = p > 0 ? 'visible' : 'hidden'; row.style.setProperty('--plate', max(big, p > 0 && p < 1 ? 1 - ease(part(p, .55, 1)) : 0).toFixed(3));
      const on = isOn(i); flag(row, 'off', !on); if (keys[i].getAttribute('aria-checked') !== String(on)) keys[i].setAttribute('aria-checked', on); pick(says[i], on ? dark ? 1 : 0 : 2);
    });
    const there = t > WHO[2].row && !two ? 3 : t > WHO[1].row ? 2 : t > WHO[0].row ? 1 : 0, lit = [0, 1, 2].slice(0, there).filter(isOn).length; pick(sum, !there ? 0 : lit === there ? there === 1 ? 1 : 2 : !lit ? 6 : there === 2 ? 3 : lit === 2 ? 4 : 5);
    if (!geo.low) {                                  // the small coasters in the app, as its own page puts them
      const one = [201, 318, 1.12], two = [[115, 277, .92], [311, 384, .96]], three = [[110, 256, .80], [292, 256, .80], [201, 388, .84]];
      [miniDay, miniEve].forEach(set => set.forEach((m, i) => { const a = i === 0 ? mix3(one, two[0], step[1]) : two[1] ?? one, b = i < 2 ? mix3(a, three[i], step[2]) : three[2], o = ease(part(t, WHO[i].row - .1, WHO[i].row + .5)); m.style.transform = `translate3d(${(b[0] / 10 * e).toFixed(2)}px,${(b[1] / 10 * e).toFixed(2)}px,0) scale(${(b[2] * (.86 + .14 * o)).toFixed(4)})`; set === miniEve ? seen(m, o * k) : seen(m, o, k < 1); if (set === miniEve) { tags[i].style.transform = `translate3d(${(b[0] / 10 * e).toFixed(2)}px,${(b[1] / 10 * e).toFixed(2)}px,0) rotate(-2deg) scale(${b[2].toFixed(3)},${(b[2] * .66).toFixed(3)})`; tags[i].style.opacity = (.94 * o).toFixed(3); } }));
    }
    // the finger
    const go = ease(part(t, DUSK + 1.5, TAP - .12)), away = ease(part(t, TAP + .3, TAP + .9)), press = ease(part(t, TAP - .12, TAP)) * (1 - ease(part(t, TAP + .1, TAP + .3))), fx = 21.1 + 14.6 * mix(1, geo.out, plate), fy = 72.9 + geo.rowDown;
    flag(names[1], 'off', !isOn(1)); flag(names[0], 'off', !isOn(0)); flag(names[2], 'off', !isOn(2)); finger.style.opacity = mine ? 0 : (ease(part(go, .1, .6)) * (1 - away)).toFixed(3); finger.style.transform = `translate3d(${((fx + (1 - go) * 9 + away * 5) * e).toFixed(1)}px,${((fy + (1 - go) * 13 + away * 7) * e).toFixed(1)}px,0) scale(${((1 - .2 * press) * mix(1, geo.out, .55)).toFixed(3)})`;
    // the words
    flag(title, 'in', true); const s = mine ? 3 : t < 2.1 ? 0 : t < DUSK + .25 ? 1 : t < WHO[2].come + .1 ? 2 : 3; tell.forEach((p, i) => flag(p, 'in', i === s && t > .15));
    // the light: at rest one coaster in every frame, in turns
    const need = [0, 1, 2].filter(i => i < 2 || !two && k > 0 && t > WHO[2].come - .3); if (all || !drawn) { need.forEach(i => draw(i, k, true)); drawn = true; } else { const idle = t > END + 1.5 && !hand.some(h => h && t < h.at + 1.5), list = idle && skip++ % 2 ? [] : need.filter(i => busy(i)); if (list.length) draw(list[turn++ % list.length], k); }
    bounce.forEach((b, i) => { seen(b, k * power(i) * [.62, t > WHO[2].come ? .16 : .55, .3][i] * (1 + .06 * sin(t * 1.3 + i))); }); lines(k);
    keys.forEach((b, i) => { const v = t > WHO[i].row + .3 ? 0 : -1; if (b.tabIndex !== v) b.tabIndex = v; });
  }
  const mix3 = (a, b, k) => [0, 1, 2].map(j => mix(a[j], b[j], k)), last = [-1, -1, -1];
  /** Does this coaster look any different from the last time? One that is off stands still. */
  function busy(i) { const p = power(i), on = p > 0, dusky = t > DUSK - .1 && t < DUSK + 1.6; if (on || dusky || last[i] !== p) { last[i] = p; return true; } return false; }

  keys.forEach((b, i) => { b.tabIndex = -1; b.addEventListener('click', () => {
    if (t < END && !mine) { mine = true; if (!calm.matches) [0, 1, 2].forEach(j => { if (j !== i && t >= WHO[j].come) hand[j] = { from: power(j), to: isOn(j) ? 1 : 0, at: t }; }); }
    hand[i] = { from: power(i), to: isOn(i) ? 0 : 1, at: t + (t < END ? 0 : .45) }; wired = false; if (!time.running) at(t + 2); }); });
  // after a tap the rest of the show runs by five times as fast
  let rush = false; const time = clock(v => {
    if (mine && !rush && v > t && v < END) { const more = (v - t) * 4; for (const h of hand) if (h && t < h.at + 1) h.at += more; rush = true; time.t = v + more; rush = false; } else at(v, false);
  }, { el });
  async function load() {
    const stage3 = await ring(gl, { view: 'front', night: 'both', most: 1.15e6 }); r = stage3;
    if (r.lost) await stills();
    gl.addEventListener('webglcontextlost', () => stills().then(() => at(t))); gl.addEventListener('webglcontextrestored', () => setTimeout(() => { if (!r.lost) at(t); }, 900));
    measure(); at(t);
  }
  /** Without WebGL, or when the graphics chip takes it away: pictures of the same coasters. */
  async function stills() { if (still) return; const base = new URL('../a/places/', import.meta.url).href, pic = n => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = base + n + '.webp'; }); const n = ['home', 'office', 'off', 'home-night', 'office-night', 'bed-night', 'off-night'], p = await Promise.all(n.map(pic)); if (p.every(Boolean)) still = p; }
  let loading = null; const ready = () => loading ??= load();
  let wait = 0; new ResizeObserver(() => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => { r?.resize(); measure(); at(t); }); }).observe(stage);
  if (calm.matches) { at(END + 1); scene(el, { near: ready }); return { at, end: END, get t() { return t; } }; }
  at(0);
  let here = false, held = false;
  scene(el, { near: ready,
    enter() { here = true; mine = false; hand.fill(null); ready().then(() => { if (here && !held) time.play(el.matches('.wait,.opening') ? -.6 : 0); }); },
    leave() { here = false; time.pause(); mine = false; hand.fill(null); atRest().then(() => { if (!here && !held) { at(0); title.classList.remove('in'); } }); } });
  title.classList.remove('in');
  return el.places = { at(v) { held = true; time.pause(); at(v); }, go() { held = false; time.play(0); }, ready, end: END, get t() { return t; }, get ring() { return r; }, time };
}
