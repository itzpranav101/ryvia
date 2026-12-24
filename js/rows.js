// rows.js : loads the rows of pictures, coarse first, and keeps the ones near by decoded.
import {say, wake} from './hand.js';
import pics from './pics.js';

export const size = innerWidth * Math.min(devicePixelRatio || 1, 2) < 1100 || navigator.connection?.saveData ? 's' : 'l';
const phone = innerWidth < 900, KEEP = (phone ? 110 : 320) * 1e6, AHEAD = phone ? 7 : 9, BEHIND = 3;
const rows = new Map(), outlines = new Map();
export const info = name => pics.row[name];
export const frameOf = name => pics.frame[info(name).frame];

function row(name) {
  let r = rows.get(name); if (r) return r;
  const f = info(name); if (!f) return null;
  const step = size === 's' && !f.still ? 2 : 1, last = f.loop ? f.n - step : f.n - 1, all = [];
  for (let i = 0; i <= last; i += step) all.push(i);
  // every 8th picture, then every 4th, every 2nd, all; the last one belongs to the first round
  const level = all.map((i, k) => k % 8 === 0 || (k === all.length - 1 && !f.loop) || f.still ? 0 : k % 4 === 0 ? 1 : k % 2 === 0 ? 2 : 3);
  const jobs = all.map((i, k) => ({ i, level: level[k] })).sort((a, b) => a.level - b.level);
  r = { name, f, step, last, all, jobs, blobs: new Map(), pics: new Map(), rank: Infinity, i: 0, dir: 1, aimed: -1e9, failed: 0 };
  rows.set(name, r); return r;
}

// ---- loading: at most 6 files at a time, the nearest scene and the coarsest round first
let flying = 0;
export function need(name, rank = 0, upto = 3) {          // rank 0: now, 1: next, 2: after that. upto: how fine
  const r = row(name); if (!r) return;
  rank = rank === true ? 0 : +rank;
  if (r.rank === rank && r.upto >= upto) return;
  r.rank = rank; r.upto = Math.max(upto, r.upto ?? 0); if (r.f.outline) line(r.f.outline);
  load();
}
export function rest() { for (const r of rows.values()) r.rank = Infinity; }     // nobody waits any more: a new list follows
function load() {
  while (flying < 6) {
    let best = null, cost = Infinity;
    for (const r of rows.values()) { const j = r.jobs[0]; if (!j || r.rank === Infinity || j.level > r.upto) continue; const c = r.rank * 3 + j.level; if (c < cost) { cost = c; best = r; } }
    if (!best) return;
    const job = best.jobs.shift(), r = best; flying++;
    fetch(`${pics.size[size]}${r.name}/${String(job.i).padStart(3, '0')}.webp`, { priority: cost < 3 ? 'high' : 'low' })
      .then(a => { if (!a.ok) throw 0; return a.blob(); })
      .then(b => { r.blobs.set(job.i, b); if (performance.now() - r.aimed < 600) decode(); if (!r.jobs.length) say('ready', { row: r.name }); })
      .catch(() => { if (++r.failed < 12) setTimeout(() => { r.jobs.push(job); load(); }, 1500 * r.failed); })
      .finally(() => { flying--; load(); });
  }
}
export const whole = (name, i) => { const r = row(name), k = r ? r.step : 1; return Math.round(i / k) * k; };      // the nearest picture that exists
export const ready = name => { const r = rows.get(name); return r ? r.blobs.size / r.all.length : 0; };
export const coarse = name => { const r = rows.get(name); return !!r && r.blobs.size > 0 && (!r.jobs.length || r.jobs[0].level > 0); };

// ---- decoding: in workers, round the place where we are, ahead first; the store forgets what was not used for longest
const makers = []; let turnOf = 0, ticket = 0; const waiting = new Map();
try { for (let k = 0; k < (phone ? 2 : 3); k++) { const w = new Worker(new URL('./decode.js', import.meta.url)); w.onmessage = e => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f?.(e.data.bitmap); }; w.onerror = () => { makers.length = 0; for (const f of waiting.values()) f(null); waiting.clear(); }; makers.push(w); } } catch { /* then on the page itself */ }
const make = blob => !makers.length ? createImageBitmap(blob).catch(() => null) : new Promise(done => { waiting.set(++ticket, done); makers[turnOf++ % makers.length].postMessage({ id: ticket, blob }); });

const store = new Map(); let bytes = 0; const busy = new Set();        // key -> {r, i, bitmap, size}, oldest first
const index = (r, i) => r.f.loop ? ((i % r.f.n) + r.f.n) % r.f.n : Math.min(Math.max(i, 0), r.last);
function nearest(r, i, map) {                                          // the picture of the row nearest to i that map has
  if (!map.size) return -1;
  const s = r.step, c = Math.round(i / s) * s;
  for (let d = 0; d <= r.f.n; d += s) { const a = index(r, c + d), b = index(r, c - d); if (map.has(a)) return a; if (map.has(b)) return b; }
  return -1;
}
function decode() {
  const at = performance.now(), hot = [...rows.values()].filter(r => at - r.aimed < 600 && r.blobs.size).sort((a, b) => a.order - b.order);
  let free = (makers.length || 2) * 2 - busy.size; if (free <= 0) return;
  for (let d = 0; d <= AHEAD; d++) for (const r of hot) for (const way of d > r.far ? [] : d === 0 ? [0] : d <= BEHIND ? [1, -1] : [1]) {
    const raw = r.i + way * d * r.dir * r.step; if (!r.f.loop && (raw < -r.step || raw > r.last + r.step)) continue;
    const i = nearest(r, raw, r.blobs), key = r.name + i; if (i < 0 || r.pics.has(i) || busy.has(key)) continue;
    busy.add(key);
    make(r.blobs.get(i)).then(bitmap => {
      busy.delete(key); if (!bitmap) { if (!r.pics.has(i)) r.blobs.delete(i); } else { const size = bitmap.width * bitmap.height * 4; r.pics.set(i, bitmap); store.set(key, { r, i, bitmap, size }); bytes += size; tidy(); if (r.shown) wake(); }
      decode();
    });
    if (--free <= 0) return;
  }
}
function tidy() { for (const [key, e] of store) { if (bytes <= KEEP) return; store.delete(key); e.r.pics.delete(e.i); e.bitmap.close?.(); bytes -= e.size; } }
function used(r, i) { const key = r.name + i, e = store.get(key); if (e) { store.delete(key); store.set(key, e); } }

let count = 0;
export function aim(name, i, dir = 1, far = AHEAD) {                   // where we are in this row, which way we go, how many pictures ahead
  const r = row(name); if (!r) return;
  const at = performance.now(), c = Math.round(i / r.step) * r.step;
  r.order = count++; r.dir = dir < 0 ? -1 : 1; r.far = far;
  if (c === r.i && at - r.aimed < 300) return;
  r.i = c; r.aimed = at; decode();
}
export function get(name, i) {
  const r = rows.get(name); if (!r) return null;
  const n = nearest(r, i, r.pics); r.shown = true; if (n < 0) return null;
  used(r, n); return { bitmap: r.pics.get(n), i: n };
}
// The two pictures on both sides of i and how far we are between them. If one is missing: the nearest one alone.
export function pair(name, i) {
  const r = rows.get(name); if (!r) return null; r.shown = true;
  const s = r.step, x = r.f.loop ? index(r, i) : Math.min(Math.max(i, 0), r.last), lo = Math.floor(x / s) * s, k = (x - lo) / s;
  const a = index(r, lo), b = index(r, lo + s);
  if (k < .004 && r.pics.has(a)) { used(r, a); return { a: r.pics.get(a), i: a, k: 0 }; }
  if (k > .996 && r.pics.has(b)) { used(r, b); return { a: r.pics.get(b), i: b, k: 0 }; }
  if (a !== b && r.pics.has(a) && r.pics.has(b)) { used(r, a); used(r, b); return { a: r.pics.get(a), b: r.pics.get(b), i: a, j: b, k }; }
  const g = get(name, x); return g && { a: g.bitmap, i: g.i, k: 0 };
}

// ---- the outline of the body, so that silver stays silver on a coloured page
function line(url) { if (outlines.has(url)) return; outlines.set(url, null); fetch(url).then(a => a.json()).then(d => { outlines.set(url, d.outline.map(p => ({ points: p }))); wake(); }).catch(() => {}); }
export function outline(name, i) {
  const f = info(name), l = f?.outline && outlines.get(f.outline); if (!l) return null;
  const o = l.length === 1 ? l[0] : l[Math.min(Math.max(Math.round(i), 0), l.length - 1)]; if (!o) return null;
  if (!o.path) { const p = o.path = new Path2D(); for (const c of o.points) { for (let k = 0; k < c.length; k += 2) k ? p.lineTo(c[k] / 4096, c[k + 1] / 4096) : p.moveTo(c[0] / 4096, c[1] / 4096); p.closePath(); } }
  return o.path;
}
// How far down in the picture (0..1) the coaster begins, a little above it: over that line there is only the bottle.
export function cut(name, i) {
  const f = info(name), l = f?.outline && outlines.get(f.outline); if (!l) return null;
  const c = Math.min(Math.max(Math.round(i), 0), l.length - 1);
  const of = o => { if (o.cut === undefined) { const b = o.points.map(c => { let a = 1e9, z = -1e9; for (let k = 1; k < c.length; k += 2) { a = Math.min(a, c[k]); z = Math.max(z, c[k]); } return { a, z }; }).sort((p, q) => q.z - p.z)[0]; o.cut = b && b.a > 1600 ? (b.a - 24) / 4096 : null; } return o.cut; };      // null: bottle and coaster touch, they are one outline
  for (let d = 0; d < l.length; d++) for (const k of [c + d, c - d]) if (l[k]) { const y = of(l[k]); if (y !== null) return y; }
  return null;
}
export const holds = () => ({ mb: Math.round(bytes / 1e6), pictures: store.size, flying });
