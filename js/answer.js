// answer.js : somebody joined, and the coaster answers, one time. Its light swells and runs once round the ring, from the button and
// back to it; behind the metal it goes out of sight, as it really would. When the ring is closed, the light leaves over the page (scenes.js).
import {clamp, ease, part} from './motion.js';
import * as scenes from './scenes.js';
import * as rows from './rows.js';
import * as light from './light.js';
import {hand} from './hand.js';
import {$, mod} from './touch.js';

const TAU = Math.PI * 2, EL = .48, FAR = 760, LAP = 1.15, SWELL = 1.5, A = { left: 138, up: 52, w: 276, h: 144 };      // the frame and the camera of the row "turn"

// The ring of lights under the body: a rounded square of 104 mm on the desk, seen by the same camera as the picture.
function ring(az, n = 720) {
  const a = 50.5, r = 34, s = a - r, side = 2 * s, arc = Math.PI / 2 * r, all = 4 * (side + arc), out = [];
  for (let k = 0; k <= n; k++) {
    let d = k / n * all + side / 2, x, y, q = 0;                                      // begins at the button, in the middle of the front
    d %= all; while (d >= side + arc) { d -= side + arc; q++; }
    if (d < side) { x = s - d; y = -a; } else { const w = (d - side) / r; x = -s - Math.sin(w) * r; y = -s - Math.cos(w) * r; }
    for (; q > 0; q--) [x, y] = [y, -x];                                              // the other three sides
    const right = x * Math.cos(az) + y * Math.sin(az), away = -x * Math.sin(az) + y * Math.cos(az), z = -9;
    const f = FAR / (FAR + away * Math.cos(EL) - z * Math.sin(EL));
    out.push([right * f, -(away * Math.sin(EL) + z * Math.cos(EL)) * f]);
  }
  return out;
}
function dot(core, c) {                    // one soft point of light; core: how white its middle is
  const s = document.createElement('canvas'); s.width = s.height = 128; const g = s.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64), v = c.map(Math.round);
  const at = (k, w, a) => q.addColorStop(k, `rgba(${v.map(x => Math.round(x + (255 - x) * w))},${a})`);
  at(0, core, .95); at(.10, core * .9, .9); at(.24, core * .3, .62); at(.45, 0, .30); at(.7, 0, .09); at(1, 0, 0);
  g.fillStyle = q; g.fillRect(0, 0, 128, 128); return s;
}

// Where the coaster under the last form stands: the same sum as last_() in scenes.js, for as long as that does not say it itself.
function foot(c) {
  const b = c.getBoundingClientRect(), p = part(innerHeight - b.top, 0, Math.min(b.height, innerHeight * .8)), u = b.height / 122;
  return { i: Math.round((scenes.own() - .575) * 120) - 60 * (1 - ease(p)), x: b.width / 2, y: 52 * u, u };
}

// where: 'top' or 'end'. Resolves when the ring is closed.
export function answer(where) {
  let host, i, x, y, u, hue;
  if (where === 'end') {
    const c = $('#stage-end'); if (!c?.clientWidth) return Promise.resolve();
    const f = scenes.foot || foot(c); host = c.parentElement; i = f.i; x = c.offsetLeft + f.x; y = c.offsetTop + f.y; u = f.u;
  } else {
    if (scenes.scene !== 'open' || scenes.s > .08) return Promise.resolve();
    host = $('#open .pin'); i = hand.turn / TAU * 120; ({ x, y, u } = scenes.place);
  }
  hue = .575 + i / 120;                                                                // the light of the ring has the colour that lies on the desk now
  const body = rows.outline('turn', mod(Math.round(i), 120)); if (!body) return Promise.resolve();
  const w = A.w * u, h = A.h * u, d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (w * h))), cv = document.createElement('canvas');
  cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.className = 'answer'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = `position:absolute;left:${x - A.left * u}px;top:${y - A.up * u}px;width:${w}px;height:${h}px;max-width:none;pointer-events:none;z-index:1`;
  const g = cv.getContext('2d'), way = ring(-.36 + i / 120 * TAU), n = way.length - 1, c = light.mixed ? light.mixed(hue) : [26, 198, 254];
  const head = dot(1, c), tail = dot(.4, c), wide = dot(0, c), clip = new Path2D(); clip.rect(0, 0, 1, 1); clip.addPath(body);
  host.append(cv); const t0 = performance.now();
  return new Promise(done => {
    let told = false; const tell = () => { if (!told) { told = true; done(); } };
    setTimeout(tell, LAP * 1000 + 400);                                               // a sleeping tab must not hold back the rest
    (function draw() {
      const t = (performance.now() - t0) / 1000; if (t >= LAP) tell();
      if (t > SWELL + .1) { cv.replaceWith(); return; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      g.save(); g.scale(cv.width, cv.height); g.clip(clip, 'evenodd');                 // only the desk is lit, never the metal
      g.setTransform(d * u, 0, 0, d * u, A.left * u * d, A.up * u * d);                // from here on in millimetres
      const put = (s, [px, py], r, a, flat = .62) => { if (a > .004) { g.globalAlpha = Math.min(1, a); g.drawImage(s, px - r, py - r * flat, 2 * r, 2 * r * flat); } };
      const up = Math.sin(Math.PI * clamp(t / SWELL)) ** 2; put(wide, [0, 14], 130 + 4 * up, up, .48);
      const k = ease(clamp(t / LAP)), long = .34, fade = 1 - clamp((t - LAP) / .35);
      const come = fade * clamp(t / .12), N = 17, stop = q => way[Math.min(n, Math.round(q * n))];
      for (let j = N; j >= 0; j--) { const back = j / N, q = k - back * long; if (q >= 0) put(tail, stop(q), 24 + 12 * back, (1 - back) ** 1.6 * come * .72); }     // the tail first
      for (let j = 8; j >= 0; j--) { const q = k - j / 8 * .11; if (q >= 0) put(head, stop(q), 25 - 11 * j / 8, (1 - j / 9) * come * .5); }                    // the head over it
      g.restore(); requestAnimationFrame(draw);
    })();
  });
}
