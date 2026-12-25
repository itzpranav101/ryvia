// flow.js : the light of the first and of the last screen, for the 16 lights of the coaster (kit/ring.js).
import { PLACES, blend, light, sweep } from '../kit/effects.js';
import { clamp, ease, mix, part } from '../kit/play.js';

const TAU = Math.PI * 2, N = 16, { sin, cos, exp } = Math, A = new Float32Array(48), B = new Float32Array(48), K = new Float32Array(N);
const hump = x => .5 - .5 * cos(x * TAU), near = (x, wide) => { const q = (x - Math.round(x)) / wide; return exp(-q * q); };
const set = (o, i, c, v) => { o[i * 3] = c[0] * v; o[i * 3 + 1] = c[1] * v; o[i * 3 + 2] = c[2] * v; };

// Every light has one full colour; what moves is the place of each colour: turquoise, blue and violet drift against each other. gay 0...1: how far apart they are; warm: a breath of rose and orange beside the violet.
function veils(t, gay, warm, loud, out) {
  for (let i = 0; i < N; i++) {
    const a = PLACES[i], x = hump(a - .085 * t + .05 * sin(t * .6)), y = hump(2 * a + .06 * t + .35), hue = .572 + gay * (-.085 + .29 * x * (.5 + .5 * y)) + warm * .27 * near(a - .085 * t - .56, .17);
    set(out, i, light(hue), 1.12 * (1 + loud) * (1 + gay * .30 * (hump(3 * a - .16 * t) - .5)) + .06 * sin(t * 1.05));
  }
  return out;
}
/** The first screen. t = 0 is the picture that stands there while the page loads (blue); then the light draws a breath, opens bright from the button round both sides, runs as veils of colour for four seconds, and lives on softly. */
export function welcome(t, out = new Float32Array(48)) {
  veils(0, 0, 0, 0, A); if (t <= 0) { out.set(A); return out; }
  const calm = mix(1, .8, ease(part(t, 4.5, 8))), warm = exp(-(((t - 3.1) / 1.2) ** 2)) + .8 * exp(-((((t % 19) - 13) / 2.2) ** 2)) * part(t, 8, 10), loud = .75 * ease(part(t, .3, 1.2)) * (1 - ease(part(t, 3.6, 7)));
  // time runs faster in the show than afterwards
  const s = t < 4.4 ? t * 2 : 8.8 + (t - 4.4) + (1 - exp(-(t - 4.4))); veils(s, calm, clamp(warm), loud, B); sweep(part(t, .22, 1.3), 'both', K); blend(A, B, K, out);
  if (t < 2.2) { const dip = 1 - .6 * ease(part(t, 0, .24)), bloom = 1.9 * (1 - part(t, 1.1, 2)); for (let i = 0; i < N; i++) { const a = PLACES[i], side = Math.min(a, 1 - a) * 2, q = (side - part(t, .2, 1.35) * 1.2) / .24, v = mix(dip, 1, K[i]) * (1 + bloom * part(t, .16, .3) * exp(-q * q)); for (let j = i * 3; j < i * 3 + 3; j++) out[j] *= v; } }
  return out;
}
/** One colour, breathing a little and drifting to its neighbours. */
export function own(hue, t, out = new Float32Array(48)) {
  for (let i = 0; i < N; i++) { const c = light(hue + .035 * sin((PLACES[i] - t * .07) * TAU)), v = 1 + .10 * sin(t * 1.05) + .10 * sin((PLACES[i] * 2 + t * .16) * TAU); out[i * 3] = c[0] * v; out[i * 3 + 1] = c[1] * v; out[i * 3 + 2] = c[2] * v; }
  return out;
}
/** Somebody joined: a bright light runs once round the ring, from the button back to it, and the ring swells. t in seconds; changes leds. */
export const LAP = 1.15;
export function answer(leds, t) {
  const k = ease(clamp(t / LAP)) * 1.12, fade = 1 - part(t, LAP, LAP + .4), swell = 1 + .7 * exp(-(((t - LAP - .15) / .35) ** 2)), dip = 1 - .45 * part(t, 0, .2) * (1 - part(t, LAP - .15, LAP + .1));
  for (let i = 0; i < N; i++) { const d = k - (i + .5) / N, q = d < 0 ? exp(-((d / .03) ** 2)) : exp(-d / .16), h = 2.6 * q * fade * clamp(t / .12); for (let j = 0; j < 3; j++) { const x = leds[i * 3 + j]; leds[i * 3 + j] = x * dip * swell + (x * .8 + .35) * h; } }
  return leds;
}
