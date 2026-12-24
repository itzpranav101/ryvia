// stage.js : draws the canvas behind the page. It knows nothing of scenes: it gets a "shot" and paints it.
// By day the picture is multiplied on to the paper, so its white disappears and its light lies on the page; by night it is added.
import {mix, clamp} from './motion.js';
import * as rows from './rows.js';
import {rgb, hex, blend, WHITE, colour} from './light.js';

const SOFT = document.createElement('canvas'), soft = SOFT.getContext('2d', { alpha: false });
let cv, g, W = 0, H = 0, dpr = 1, last = '', rings = [], lastRing = -1e9;
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(4)})`;

export function init(canvas) { cv = canvas; g = cv.getContext('2d', { alpha: false }); return !!g; }
export function size(w, h) {
  // the pictures hold about 900 px of coaster: more points than this would only cost, not show
  const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.4e6 / (w * h)));
  if (w === W && h === H && d === dpr) return;
  W = w; H = h; dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); g.imageSmoothingQuality = 'high'; last = '';
}
export const again = () => { last = ''; };

// ---- one picture (or the blend of up to four) at its place
const box = (row, p, nudge) => { const f = rows.frameOf(row), w = f.mm * p.u, h = f.h * p.u; return { x: p.x - f.ax * w, y: p.y - f.ay * h + nudge, w, h }; };
function parts(item) {               // -> [{bitmap, alpha, box}], painted over each other
  const list = [], add = (row, i, m) => {
    const p = rows.pair(row, i); if (!p) return false; const b = box(row, item.place, item.nudge || 0);
    if (!p.b) { list.push({ t: p.a, a: m, b, id: row + p.i }); return p; }
    const k = item.crisp ? clamp((p.k - .5) / .5 + .5) : p.k;          // see scenes.js: moving bodies change over quickly, pure light softly
    if (k >= 1) list.push({ t: p.b, a: m, b, id: row + p.j });
    else { list.push({ t: p.a, a: m >= 1 ? 1 : m * (1 - k) / (1 - m * k), b, id: row + p.i }); if (k > 0) list.push({ t: p.b, a: m * k, b, id: row + p.j + '~' + k.toFixed(3) }); }
    return p;
  };
  const first = add(item.row, item.i, 1); if (!first) return null;
  if (item.mix && item.mix.k > .004) add(item.mix.row, item.mix.i, Math.min(1, item.mix.k));
  const second = first.k > .5 && first.j !== undefined;
  return { list, near: second ? first.j : first.i, one: second ? first.b : first.a };
}
// Two pictures of a moving bottle over each other look like two bottles. So over the line where the coaster begins only the nearest
// picture is taken, and moved by the few millimetres that are missing (item.slide: how high the bottle is in each picture); its walls
// are straight, nobody sees the seam. Under the line the two pictures change over as everywhere.
function lifted(item, p, b) {
  const c = item.slide ? rows.cut(item.row, p.near) : null; if (c === null) return null;
  const dy = (item.slide(p.near) - item.slide(item.i)) * Math.cos(el(item)) * item.place.u; if (p.list.length < 2 && Math.abs(dy) < .05) return null;
  return { cut: b.y + c * b.h + Math.min(0, dy), dy, list: [{ t: p.one, a: 1, b: { ...b, y: b.y + dy } }] };
}
function twice(c, d, w, h, sl, list, f) {              // f draws everything; once below the line, once above it and moved
  if (!sl) return f(0, list); const y = Math.round(sl.cut * d);
  for (const [a, z, dy, l] of [[y, h, 0, list], [0, y, sl.dy, sl.list]]) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(0, a, w, Math.max(0, z - a)); c.clip(); f(dy, l); c.restore(); }
}
function paint(c, d, list, how, w, h, paper) {       // c: context, d: its points per px
  if (list.length === 1 && list[0].a >= 1) { const q = list[0]; c.globalCompositeOperation = how; c.drawImage(q.t, q.b.x * d, q.b.y * d, q.b.w * d, q.b.h * d); c.globalCompositeOperation = 'source-over'; return; }
  const x0 = Math.max(0, Math.floor(Math.min(...list.map(q => q.b.x)) * d)), y0 = Math.max(0, Math.floor(Math.min(...list.map(q => q.b.y)) * d));
  const x1 = Math.min(w, Math.ceil(Math.max(...list.map(q => q.b.x + q.b.w)) * d)), y1 = Math.min(h, Math.ceil(Math.max(...list.map(q => q.b.y + q.b.h)) * d));
  const pw = x1 - x0, ph = y1 - y0; if (pw <= 0 || ph <= 0) return;
  if (SOFT.width < pw || SOFT.height < ph) { SOFT.width = Math.max(SOFT.width, pw); SOFT.height = Math.max(SOFT.height, ph); }
  soft.imageSmoothingQuality = 'high'; soft.globalAlpha = 1; soft.fillStyle = paper; soft.fillRect(0, 0, pw, ph);
  for (const q of list) { soft.globalAlpha = Math.min(1, q.a); soft.drawImage(q.t, q.b.x * d - x0, q.b.y * d - y0, q.b.w * d, q.b.h * d); }
  soft.globalAlpha = 1; c.globalCompositeOperation = how; c.drawImage(SOFT, 0, 0, pw, ph, x0, y0, pw, ph); c.globalCompositeOperation = 'source-over';
}

// ---- light the pictures do not reach: soft ellipses on the desk round the coaster
const EASE = [[0, 1], [.12, .94], [.25, .79], [.4, .54], [.55, .31], [.7, .14], [.85, .04], [1, 0]];
function pool(c, x, y, rx, ry, col, a) {             // a wide soft light
  if (a <= .002) return; c.save(); c.translate(x, y); c.scale(rx, ry);
  const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [s, v] of EASE) q.addColorStop(s, rgba(col, a * v));
  c.fillStyle = q; c.fillRect(-1, -1, 2, 2); c.restore();
}
function front(c, x, y, r, flat, back, ahead, col, a) {  // one front of light: soft in front, long and softer behind
  if (a <= .002) return; const out = r + ahead, inn = Math.max(0, r - back); c.save(); c.translate(x, y); c.scale(1, flat);
  const q = c.createRadialGradient(0, 0, inn, 0, 0, out), top = (r - inn) / (out - inn || 1);
  q.addColorStop(0, rgba(col, 0)); q.addColorStop(top * .35, rgba(col, a * .1)); q.addColorStop(top * .7, rgba(col, a * .5)); q.addColorStop(top * .92, rgba(col, a * .95)); q.addColorStop(top, rgba(col, a)); q.addColorStop(top + (1 - top) * .4, rgba(col, a * .55)); q.addColorStop(1, rgba(col, 0));
  c.fillStyle = q; c.beginPath(); c.arc(0, 0, out, 0, 7); if (inn > 0) c.arc(0, 0, inn, 7, 0, true); c.fill(); c.restore();
}

// One ring of light over the page: after a landing, when the timer calls, when somebody joins. At most one in 2 s.
export function ring(hue) {
  const t = performance.now(); if (t - lastRing < 2000) return false;
  lastRing = t; rings.push({ t, c: rgb(colour(hue).css) }); return true;
}
export const ringing = () => rings.length > 0;

function el(item) { const e = rows.info(item.row).el; return e.length === 1 ? e[0] : e[clamp(Math.round(item.i), 0, e.length - 1)]; }

export function draw(shot) {
  if (!g || !W) return false;
  const now = performance.now(); rings = rings.filter(r => now - r.t < 1900);
  const edge = clamp(shot.edge, 0, H), L = rgb(shot.light), wash = rgb(shot.wash);
  const day = edge > 0 ? shot.day.map(q => [q, parts(q)]) : [], night = edge < H ? shot.night.map(q => [q, parts(q)]) : [];
  const key = [edge.toFixed(1), shot.light, shot.flood.toFixed(3), shot.reach.toFixed(3), shot.glow.toFixed(3), shot.waves.map(w => w.k.toFixed(3) + w.a.toFixed(3)).join(), rings.length ? now : '',
    ...[...day, ...night].map(([q, p]) => p ? `${p.list.map(l => l.id + l.a.toFixed(3)).join()}@${q.place.x.toFixed(2)},${q.place.y.toFixed(2)},${q.place.u.toFixed(4)},${(q.nudge || 0).toFixed(2)},${q.slide ? q.slide(q.i).toFixed(2) : ''}` : 0)].join('|');
  if (key === last) return true; last = key;

  const at = (shot.day[0] || shot.night[0])?.place || { x: W / 2, y: H / 2, u: 1 }, lead = shot.day[0] || shot.night[0];
  const e = lead ? el(lead) : .3, flat = Math.sin(e), fy = at.y + 9 * Math.cos(e) * at.u;
  if (edge > 0) {
    g.save(); g.beginPath(); g.rect(0, 0, W * dpr, edge * dpr); g.clip(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, edge);
    if (shot.flood > .002) {                          // the page is lit from the coaster to its far corner
      const far = Math.hypot(Math.max(at.x, W - at.x), Math.max(at.y, H - at.y)), R = Math.max(1, far * 1.02), F = shot.flood, c = shot.reach;
      if (c >= .999) { const q = g.createRadialGradient(at.x, fy, 0, at.x, fy, R); for (let i = 0; i <= 6; i++) q.addColorStop(i / 6, rgba(L, F * mix(.40, .18, 1 - (1 - i / 6) ** 1.6))); g.fillStyle = q; }
      else {                                          // on its way: a wide soft edge
        const r = R * mix(.02, 1.45, c), q = g.createRadialGradient(at.x, fy, 0, at.x, fy, r);
        for (let i = 0; i <= 10; i++) { const x = i / 10, a = mix(.40, .18, 1 - (1 - Math.min(1, x * r / R)) ** 1.6), fall = 1 - clamp((x - .42) / .58); q.addColorStop(x, rgba(L, F * a * fall * fall * (3 - 2 * fall))); }
        g.fillStyle = q;
      }
      g.fillRect(0, 0, W, edge);
    }
    const wide = Math.min(185 * at.u, Math.max(W * .62, 120 * at.u)); pool(g, at.x, fy, wide, wide * mix(flat, 1, .30), L, .26 * shot.glow);
    if (shot.waves.length || rings.length) {
      const sl = mix(flat, 1, .12), far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - at.x, (y - fy) / sl))) * 1.1;
      for (const w of shot.waves) front(g, at.x, fy, far * w.k, sl, far * .34, far * .10, L, w.a * (1 - w.k) ** .6);
      for (const r of rings) { const t = (now - r.t) / 1000, k = 1 - Math.exp(-2.1 * t), b = mix(14, 60, k) * at.u; front(g, at.x, fy, 40 * at.u + (far - 40 * at.u) * k, sl, b * 1.6, b * .5, r.c, .85 * Math.exp(-1.6 * t)); }
    }
    for (const [q, p] of day) {
      if (!p) continue; const b = box(q.row, q.place, q.nudge || 0), o = rows.outline(q.row, p.near);
      twice(g, dpr, cv.width, Math.ceil(edge * dpr), lifted(q, p, b), p.list, (dy, list) => {
        if (o && (shot.flood > .01 || shot.glow > .02)) { g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.translate(b.x, b.y + dy); g.scale(b.w, b.h); g.fillStyle = hex(blend(WHITE, wash, .22 * Math.min(1, shot.flood))); g.fill(o); g.restore(); }
        g.setTransform(1, 0, 0, 1, 0, 0); paint(g, dpr, list, 'multiply', cv.width, cv.height, '#fff'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      });
    }
    g.restore();
  }
  if (edge < H) {
    g.save(); g.beginPath(); g.rect(0, edge * dpr, W * dpr, (H - edge) * dpr + 1); g.clip(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, edge, W, H - edge); g.globalCompositeOperation = 'lighter';
    if (shot.lamp) pool(g, at.x, at.y + 14 * at.u, 300 * at.u, 165 * at.u, L, .10 * shot.lamp);
    g.globalCompositeOperation = 'source-over';
    const body = shot.lamp && shot.night.length && rows.outline('hue', 0);      // the coaster stands in front of that light, in the same pose as by day
    if (body) { const b = box('hue', at, 0); g.save(); g.translate(b.x, b.y); g.scale(b.w, b.h); g.fillStyle = '#000'; g.fill(body); g.restore(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const [, p] of night) if (p) paint(g, dpr, p.list, 'lighter', cv.width, cv.height, '#000');
    g.restore();
  }
  return day.length + night.length === 0 || [...day, ...night].some(([, p]) => p);
}

// The coaster under the last form: its own canvas that scrolls with the page.
const ends = new WeakMap();
export function drawEnd(canvas, shot) {
  let q = ends.get(canvas); if (!q) ends.set(canvas, q = { c: canvas.getContext('2d', { alpha: false }), key: '' });
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h))), pw = Math.round(w * d), ph = Math.round(h * d);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; q.key = ''; }
  const item = shot.day[0], p = item && parts(item), key = p ? p.list.map(l => l.id + l.a.toFixed(3)).join() + shot.glow.toFixed(3) + shot.light + item.place.u.toFixed(3) : 'x';
  if (key === q.key) return; q.key = key;
  const c = q.c; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, pw, ph); if (!p) return;
  c.imageSmoothingQuality = 'high'; const a = item.place, e = el(item); c.setTransform(d, 0, 0, d, 0, 0);
  pool(c, a.x, a.y + 9 * Math.cos(e) * a.u, Math.min(250 * a.u, w * .75), 88 * a.u, rgb(shot.light), .30 * shot.glow);
  const t = c.createLinearGradient(0, 0, 0, 30 * a.u); t.addColorStop(0, '#fff'); t.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = t; c.fillRect(0, 0, w, 30 * a.u);      // nor does it begin at its edge
  const b = box(item.row, a, 0), o = rows.outline(item.row, p.near); if (o) { c.save(); c.translate(b.x, b.y); c.scale(b.w, b.h); c.fillStyle = '#fff'; c.fill(o); c.restore(); }
  c.setTransform(1, 0, 0, 1, 0, 0); paint(c, d, p.list, 'multiply', pw, ph, '#fff');
  const f = c.createLinearGradient(0, ph - 34 * a.u * d, 0, ph); f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(1, '#fff');      // the light ends before the canvas does
  c.fillStyle = f; c.fillRect(0, ph - 34 * a.u * d, pw, 34 * a.u * d + 1);
}
