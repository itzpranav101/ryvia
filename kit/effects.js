// effects.js : what the 16 lights show. The movements are those of the app and the coaster (LightEngine.swift: curtains, flames, swells, blobs, drops),
// about two to three times as fast, so that a page shows them at once. Everything is a function of the time: the same t gives the same picture.
//   effect(id, t, { hue, sat, speed, level }) -> Float32Array(48): linear red, green, blue of 16 lights, clockwise from the button at the front. t in seconds.
//     hue 0...1: the colour of the effect (those with two colours turn as a whole), sat 0...1, speed 1 = made for the page, level 1 = full.
//   arc(k, colour)     a timer: k 0...1 of the ring, clockwise from the button, with a soft end       colour = light(hue) or [r, g, b] linear
//   all(colour, v)     every light the same
//   sweep(k, way)      16 numbers 0...1 for blend: how far a new light has come. 'both' (from the button round both sides), 'round' (once round, clockwise), 'back' (from the back to the front)
//   blend(a, b, k)     from one light to the next as the eye mixes; far colours never meet in white; k one number or a sweep. With a sweep it is a light that runs round and brings the new colour
//   light(hue, sat, v) -> [r, g, b] linear       css(colour) -> '#rrggbb' of what the light looks like on white paper
// Each of them takes a last argument `into` (a Float32Array(48)) if nothing new shall be made every frame.
const N = 16, TAU = Math.PI * 2, { sin, cos, exp, min, max, floor, abs, pow, cbrt, round, imul } = Math;
const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x, smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, frac = x => x - floor(x), mix = (a, b, k) => a + (b - a) * k;

// where the 16 lights are, in rounds clockwise from the button (the real board: a gap on both sides of the socket)
const AT = [[-8.91, -42.34], [-26.2, -38.56], [-38.56, -26.2], [-42.34, -8.91], [-42.34, 8.91], [-40.3, 18], [-18, 40.3], [-8.91, 42.34], [8.91, 42.34], [26.2, 38.56], [38.56, 26.2], [42.34, 8.91], [42.34, -8.91], [38.56, -26.2], [26.2, -38.56], [8.91, -42.34]];
export const PLACES = AT.map(([x, y]) => frac(Math.atan2(-x, -y) / TAU)), LEDS = AT;

// ---- colours
export function light(hue, sat = .96, v = 1) {
  const h = frac(hue) * 6, part = k => { const x = abs((h + k) % 6 - 3) - 1; return pow(1 - sat * (1 - clamp(x)), 2.2) * v; };
  return [part(0), part(4), part(2)];
}
// Oklab, where a colour in the middle between two is the one the eye expects
const tone = ([r, g, b]) => {
  const l = cbrt(.4122215 * r + .5363325 * g + .051446 * b), m = cbrt(.2119035 * r + .6806995 * g + .107397 * b), s = cbrt(.0883025 * r + .2817188 * g + .6299787 * b);
  return [.2104543 * l + .7936178 * m - .004072 * s, 1.9779985 * l - 2.4285922 * m + .4505937 * s, .025904 * l + .7827718 * m - .8086758 * s];
};
const back = ([L, a, b], k = 1) => {
  let l = L + .3963378 * a + .2158038 * b, m = L - .1055613 * a - .0638542 * b, s = L - .0894842 * a - 1.2914855 * b; l *= l * l; m *= m * m; s *= s * s;
  return [max(0, 4.0767417 * l - 3.3077116 * m + .2309699 * s) * k, max(0, -1.268438 * l + 2.6097574 * m - .3413194 * s) * k, max(0, -.0041961 * l - .7034186 * m + 1.7076147 * s) * k];
};
const chroma = t => Math.hypot(t[1], t[2]);
/** Between two tones. On the way through the grey of far colours it keeps some of their fullness. */
const between = (x, y, p) => {
  if (p <= 0) return x; if (p >= 1) return y;
  const t = [mix(x[0], y[0], p), mix(x[1], y[1], p), mix(x[2], y[2], p)], want = mix(chroma(x), chroma(y), p), has = chroma(t);
  if (has > 1e-4) { const k = min(1.6, mix(1, want / has, .75)); t[1] *= k; t[2] *= k; }
  return t;
};
/** A scale of colours, `x` 0...1 along it. */
const scale = list => { const way = list.map(tone); return x => { const at = clamp(x) * (way.length - 1), i = min(floor(at), way.length - 2); return back(between(way[i], way[i + 1], at - i)); }; };
const kept = new Map(), once = (key, make) => { let v = kept.get(key); if (!v) { if (kept.size > 200) kept.clear(); kept.set(key, v = make()); } return v; };
const film = x => clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14));
export function css(c) { const m = max(c[0], c[1], c[2], 1e-4), f = c.map(x => film(pow(x / m, .85) + .01)), t = max(...f); return '#' + f.map(x => round(255 * pow(x / t * .955, 1 / 2.2)).toString(16).padStart(2, '0')).join(''); }

// ---- noise, as in the firmware
const noise = (i, k) => { let h = imul(i | 0, 0x9E3779B1) ^ imul(k | 0, 0x85EBCA77); h ^= h >>> 15; h = imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 8) / 16777216; };
/** Takes a new value every `long` seconds and glides from one to the next. */
const wander = (t, long, k) => { const x = t / long, i = floor(x), a = noise(i, k); return a + (noise(i + 1, k) - a) * smooth(x - i); };
const hump = x => .5 - .5 * cos(x * TAU), breath = x => { x = frac(x); return hump(x < .42 ? x * .5 / .42 : .5 + (x - .42) * .5 / .58); };
/** Behind the head of a comet: how far, in rounds. */
const tail = (d, long, edge) => { if (d > 1 - edge) return smooth((d - 1 + edge) / edge); const q = 1 - d / long; return q <= 0 ? 0 : q * (.5 + .5 * q); };
const set = (o, i, c, k = 1) => { o[i * 3] = c[0] * k; o[i * 3 + 1] = c[1] * k; o[i * 3 + 2] = c[2] * k; };

// ---- the effects: (out, t, h = turn of the hue, s = saturation, v = level)
const one = (base, f, full = 1.15) => (o, t, h, s, v) => { const c = light(base + h, s ?? .96); for (let i = 0; i < N; i++) set(o, i, c, v * full * f(PLACES[i], t, i)); };
const CURTAINS = [2, -1, 3, -2, 1], GOLD = .6180339887;
const veil = [0, 0, 0, 0, 0].map(() => ({ edge: 0, up: 0, ray: 0 })), heat = new Float32Array(N);

function aurora(o, t, h, s, v) {                  // five curtains, clear in front and with a long veil behind, wander against each other, come up and fade
  const S = s ?? .95, way = once(`a${h.toFixed(4)},${S}`, () => scale([light(.375 + h, S), light(.415 + h, S), light(.52 + h, S), light(.70 + h, S), light(.745 + h, S), light(.775 + h, S)]));
  const a = wander(t, 3.4, 232), b = wander(t, 3.4, 233);
  for (let i = 0; i < 5; i++) {
    const c = veil[i], pace = CURTAINS[i];
    c.edge = pace * t / 21 + i * GOLD + .28 * wander(t, 3.1, 224 + i);
    c.up = i < 4 ? smooth(1.6 * (i < 2 ? (i ? b : a) : 1 - (i > 2 ? b : a)) - .05) : smooth(1.9 * wander(t, 3.4, 234) - .55);
    c.ray = .5 * smooth(3 * wander(t, 1.4, 240 + i) - 1.3);
  }
  for (let n = 0; n < N; n++) {
    let dark = 1, g = .05, w = .05;
    for (let i = 0; i < 5; i++) {
      const c = veil[i], d = frac(CURTAINS[i] > 0 ? c.edge - PLACES[n] : PLACES[n] - c.edge); let x = c.up * tail(d, .46, .13); if (x <= 0) continue;
      x *= 1 - c.ray * x * hump(5 * d + t / 2.1) * hump(3 * d - t / 5); dark *= 1 - x; if (i % 2) w += x * 1.4; else g += x;
    }
    // where a green and a violet curtain cross, one of them wins: the edge between them is what one sees drifting
    const q = smooth((w / (g + w) - .5) * 1.5 + .5), up = 1 - dark; set(o, n, way(q), v * (.46 + .22 * q + (1.20 + .55 * q) * pow(up, 1.15)));
  }
}
function sunset(o, t, h, s, v) {                  // orange on one side flows over rose into violet on the other, and the whole sky turns
  const S = s ?? .97, way = once(`s${h.toFixed(4)},${S}`, () => scale([light(1.10 + h, S), light(1.065 + h, S), light(1.03 + h, S), light(.975 + h, S * .95), light(.925 + h, S * .92), light(.745 + h, S * .95)]));
  for (let i = 0; i < N; i++) { const a = PLACES[i], side = hump(a - .86 - t / 9 + .035 * sin(t * .9)); set(o, i, way(side), v * (1.02 + .45 * side) * (.90 + .13 * sin((a * 2 + t * .33) * TAU))); }
}
function fire(o, t, h, s, v) {                    // coals, five tall flames and four small ones, a draught that leans on all of them
  const S = s ?? 1, way = once(`f${h.toFixed(4)},${S}`, () => scale([light(1.0 + h, S), light(1.012 + h, S), light(1.045 + h, S), light(1.085 + h, S * .97), light(1.125 + h, S * .80)]));
  const lean = .10 * (wander(t, 1.3, 90) - .5), fierce = .85 + .45 * wander(t, 3.7, 91);
  for (let k = 0; k < N; k++) heat[k] = .10 + .22 * wander(t, 1.2, k >> 1) + .10 * wander(t, .5, 128 + k);
  for (let j = 0; j < 9; j++) {
    const tall = j < 5, x = t / (tall ? 2.3 : 1.25) + j * GOLD, i = floor(x), u = x - i;
    const up = (u < .4 ? smooth(u / .4) : 1 - smooth((u - .4) / .6)) * (tall ? fierce * (.45 + .6 * noise(i, 64 + j)) : .18 + .24 * noise(i, 64 + j));
    const wide = tall ? .10 + .07 * noise(i, 80 + j) : .08, at = noise(i, 72 + j) + lean + (tall ? .14 * (noise(i, 96 + j) - .5) * u : 0);
    for (let k = 0; k < N; k++) { const q = (frac(PLACES[k] - at + .5) - .5) / wide; if (abs(q) < 1) heat[k] += up * (1 - q * q) * (1 - q * q); }
  }
  for (let k = 0; k < N; k++) { const x = heat[k] < .6 ? heat[k] : 1 - .16 / (heat[k] - .2); set(o, k, way(x * 1.02), v * (.16 + 1.45 * pow(x, 1.35))); }
}
function ocean(o, t, h, s, v) {                   // two long swells that meet, pale where they break
  const S = s ?? .97, way = once(`o${h.toFixed(4)},${S}`, () => scale([light(.645 + h, S), light(.60 + h, S), light(.555 + h, S), light(.50 + h, S * .95), light(.475 + h, S * .52)]));
  for (let i = 0; i < N; i++) {
    const a = PLACES[i], lift = .82 + .18 * wander(t, 2.2, 61), k = .50 * hump(a - t / 4.2 + .05 * sin(t * .7)) + .34 * hump(2 * a + t / 5.3 + .2) + .16 * hump(3 * a - t / 2.6 + .6), x = clamp(k * lift * 1.12);
    set(o, i, way(pow(x, 1.25)), v * (.22 + 1.30 * x * x));
  }
}
function lava(o, t, h, s, v) {                    // three soft bodies wander to and fro in a violet liquid and melt together where they meet
  const S = s ?? .97, way = once(`l${h.toFixed(4)},${S}`, () => scale([light(.75 + h, S), light(.80 + h, S), light(.95 + h, S), light(1.025 + h, S), light(1.075 + h, S)]));
  for (let i = 0; i < N; i++) {
    let body = 0; for (let j = 0; j < 3; j++) { const at = t / 24 + j / 3 + .30 * sin(t / (2.3 + .5 * j) + j * 2.1), wide = .115 + .04 * sin(t / (1.7 + .4 * j) + j), q = (frac(PLACES[i] - at + .5) - .5) / wide; body += exp(-q * q); }
    const x = smooth((body - .10) * 1.05); set(o, i, way(x), v * (.55 + .85 * x));
  }
}
function rain(o, t, h, s, v) {                    // drops that land and send out rings to both sides
  const S = s ?? .85, way = once(`r${h.toFixed(4)},${S}`, () => scale([light(.70 + h, S), light(.62 + h, S), light(.555 + h, S), light(.52 + h, S * .78)]));
  for (let i = 0; i < N; i++) {
    let x = .10 + .06 * hump(PLACES[i] * 2 - t / 6);
    for (let j = 0; j < 4; j++) { const u0 = t / 2.4 + j * .25 + .1 * j * j, n = floor(u0), u = u0 - n, d = abs(frac(PLACES[i] - noise(n, 40 + j) + .5) - .5), front = u * .42, q = (d - front) / (.045 + .05 * u); x += (.75 + .4 * noise(n, 50 + j)) * exp(-q * q) * pow(1 - u, 1.6) * smooth(u / .10); }
    set(o, i, way(x), v * (.14 + 1.45 * x));
  }
}
const cloud = (a, t, k, m) => { const x = frac(a) * m, i = floor(x), p = wander(t, 2.6, k + i); return p + (wander(t, 2.6, k + (i + 1) % m) - p) * smooth(x - i); };
function storm(o, t, h, s, v) {                   // big and small clouds roll round, far golden lightning lights them from within: one soft flash, never two in a second
  const S = s ?? .95, way = once(`t${h.toFixed(4)},${S}`, () => scale([light(.655 + h, S), light(.655 + h, S), light(.64 + h, S * .9), light(.60 + h, S * .62), light(1.105 + h, S * .92), light(1.095 + h, S), light(1.085 + h, S)]));
  const u0 = t / 2.2 + .618, n = floor(u0), ms = (u0 - n) * 2.2, at = noise(n, 243), left = noise(n, 244) < .5 ? -1 : 1, power = .7 + .3 * noise(n, 242);
  for (let i = 0; i < N; i++) {
    const a = PLACES[i], c = smooth(.5 + 2.2 * (.55 * cloud(a - t / 13, t, 300, 3) + .45 * cloud(a + t / 9, t, 320, 5) - .5));
    let d = left * (frac(a - at + .5) - .5), far = d > 0 ? 2 * d : -4 * d, f = 0; if (far < 1) { const q = ms - far * .34, rise = .24 + .2 * far; f = q <= 0 ? 0 : q < rise ? smooth(q / rise) : pow(max(0, 1 - (q - rise) / 1.35), 2.4); f *= power * smooth(1.15 * (1 - far)); }
    f *= f + (1 - f) * (.4 + .6 * c); set(o, i, way(.10 * c + f), v * (.14 + .55 * c + 1.35 * f));
  }
}
function rainbow(o, t, h, s, v) { for (let i = 0; i < N; i++) set(o, i, light(PLACES[i] - t / 7 + h, s ?? .93), v * 1.1); }
function stars(o, t, h, s, v) {                   // on a faint ring single lights swell up and fade, each in its own time, paler the brighter they are
  const S = s ?? .85, way = once(`x${h.toFixed(4)},${S}`, () => scale([light(.62 + h, S), light(.60 + h, S * .85), light(.56 + h, S * .62)]));
  for (let i = 0; i < N; i++) { const x = t / 2.8 + i * GOLD, n = floor(x), q = noise(n, 128 + i), u = (x - n) / (.65 + .35 * noise(n, 192 + i)), up = q > .55 || u >= 1 ? 0 : (.65 + .35 * q / .55) * breath(u); set(o, i, way(up), v * (.10 + 1.6 * up)); }
}
function candle(o, t, h, s, v) {                  // one small flame: all lights together, a little uneven, now and then a breath of air
  const S = s ?? .95, way = once(`c${h.toFixed(4)},${S}`, () => scale([light(1.035 + h, S), light(1.07 + h, S), light(1.10 + h, S * .85)])), air = smooth(2.4 * wander(t, 1.1, 91) - 1.3), all_ = wander(t, .62, 99);
  for (let i = 0; i < N; i++) { const x = clamp(.30 + .42 * all_ + .22 * wander(t, .8, 32 + (i >> 1)) + .22 * hump(PLACES[i] - t / 5) - .34 * air); set(o, i, way(x), v * (.34 + .90 * x)); }
}
const draw = {
  steady: (o, t, h, s, v) => { for (let i = 0; i < N; i++) set(o, i, light(.575 + h + .018 * sin((PLACES[i] - t * .21) * TAU), s ?? .96), v * (.90 + .14 * hump(PLACES[i] * 2 + t * .4))); },          // stands still, but is alive
  breathing: one(.575, (a, t) => .13 + .97 * breath(t / 3.2 + .16)),
  sunset, aurora, fire, ocean, lava, rain, storm, stars, rainbow, candle,
  wave: one(.555, (a, t) => .03 + 1.4 * pow(breath(t / 2.6 - a), 2.1)),
  comet: one(.52, (a, t) => .03 + 1.5 * tail(frac(t / 2.3 - a), .62, .12)),
  reminder: one(.5, (a, t) => .28 + 1.05 * hump(t / 3.1416 + .15)),
};
/** All the app has, with its names there. */
export const EFFECTS = [
  { id: 'steady', name: 'Steady' }, { id: 'breathing', name: 'Breathing' }, { id: 'sunset', name: 'Sunset' }, { id: 'aurora', name: 'Northern lights' }, { id: 'fire', name: 'Fireplace' }, { id: 'ocean', name: 'Ocean' },
  { id: 'lava', name: 'Lava lamp' }, { id: 'rain', name: 'Night rain' }, { id: 'storm', name: 'Summer storm' }, { id: 'wave', name: 'Wave' }, { id: 'comet', name: 'Comet' }, { id: 'stars', name: 'Stars' }, { id: 'candle', name: 'Candle' }, { id: 'rainbow', name: 'Rainbow' }];
const OWN = { steady: .575, breathing: .575, sunset: .05, aurora: .385, fire: .045, ocean: .57, lava: .03, rain: .62, storm: .665, stars: .60, candle: .07, rainbow: 0, wave: .555, comet: .52, reminder: .5 };
export function effect(id, t, { hue, sat, speed = 1, level = 1 } = {}, into = new Float32Array(48)) {
  if (id === 'dark' || !draw[id]) return into.fill(0);
  draw[id](into, 40 + t * speed, hue === undefined ? 0 : hue - OWN[id], sat, level); return into;
}

// ---- timer, arrival, and from one light to the next
export function all(colour, v = 1, into = new Float32Array(48)) { for (let i = 0; i < N; i++) set(into, i, colour, v); return into; }
export function arc(k, colour = light(.575), into = new Float32Array(48)) { const soft = 1.1, x = clamp(k) * (N + soft); for (let i = 0; i < N; i++) set(into, i, colour, smooth((x - i) / (1 + soft))); return into; }
export function sweep(k, way = 'both', into = new Float32Array(N)) {
  const soft = way === 'round' ? .16 : .38, x = clamp(k) * (1 + soft);
  for (let i = 0; i < N; i++) { const a = (i + .5) / N, side = min(a, 1 - a) * 2, at = way === 'round' ? a : way === 'back' ? 1 - side : side; into[i] = smooth((x - at) / soft); } return into;
}
const A = [0, 0, 0], B = [0, 0, 0];
export function blend(a, b, k, into = new Float32Array(48)) {
  for (let i = 0; i < N; i++) {
    const q = clamp(typeof k === 'number' ? k : k[i]), j = i * 3; if (q <= 0 || q >= 1) { const s = q ? b : a; into[j] = s[j]; into[j + 1] = s[j + 1]; into[j + 2] = s[j + 2]; continue; }
    for (let c = 0; c < 3; c++) { A[c] = a[j + c]; B[c] = b[j + c]; }
    const x = max(...A), y = max(...B), v = mix(x, y, q); if (v < 1e-5) { into[j] = into[j + 1] = into[j + 2] = 0; continue; }
    // near colours: the one between them, as strong as both together. Far ones (blue and orange) would meet in white, which is nothing on white paper: the old one goes out before the new one comes in
    const m = A.map(n => n / max(x, 1e-6)), n = B.map(n => n / max(y, 1e-6)), t = tone(m), u = tone(n), far = x < .02 || y < .02 ? 0 : smooth((Math.hypot(t[1] - u[1], t[2] - u[2]) - .16) / .12);
    const c = x < 1e-4 ? n : y < 1e-4 ? m : back(between(t, u, clamp(q * y / mix(x, y, q)))), top = max(c[0], c[1], c[2], 1e-6), out = q < .5 ? m : n, much = q < .5 ? x * (1 - smooth(q * 2)) : y * smooth(q * 2 - 1);
    for (let l = 0; l < 3; l++) into[j + l] = mix(c[l] / top * v, out[l] * much, far);
  }
  return into;
}
