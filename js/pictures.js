// pictures.js : the coaster in 60 angles, 6 degrees apart. Loads the files, decodes the ones that are needed now in workers, forgets the oldest.
export const N = 60, mod = (x, n = N) => ((x % n) + n) % n;
export const size = innerWidth * Math.min(devicePixelRatio || 1, 2) < 1100 || navigator.connection?.saveData ? 's' : 'l';
const KEEP = 10, files = new Map(), ready = new Map(), busy = new Set(), told = new Set();
export const onPicture = f => { told.add(f); return () => told.delete(f); };

const workers = [], waiting = new Map(); let ticket = 0;
try {
  for (let k = 0; k < 2; k++) {
    const w = new Worker(new URL('./decode.js', import.meta.url));
    w.onmessage = e => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f?.(e.data.bitmap); };
    w.onerror = () => { workers.length = 0; for (const f of waiting.values()) f(null); waiting.clear(); };
    workers.push(w);
  }
} catch { /* then on the page itself */ }
const make = blob => !workers.length ? createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => null)
  : new Promise(done => { waiting.set(++ticket, done); workers[ticket % workers.length].postMessage({ id: ticket, blob }); });

function file(k, priority = 'high') {
  let f = files.get(k);
  if (!f) files.set(k, f = fetch(`pics/${size}/${String(k).padStart(2, '0')}.webp`, { priority }).then(r => { if (!r.ok) throw 0; return r.blob(); }).catch(() => { files.delete(k); return null; }));
  return f;
}
/** Asks for picture k to be decoded. */
export async function want(k) {
  k = mod(k); if (ready.has(k) || busy.has(k) || busy.size > 5) return;
  busy.add(k); const blob = await file(k), bitmap = blob && await make(blob); busy.delete(k); if (!bitmap) return;
  ready.set(k, bitmap); for (const [old, b] of ready) { if (ready.size <= KEEP) break; ready.delete(old); b.close?.(); }
  for (const f of told) f();
}
/** The decoded picture, or null. */
export function get(k) { k = mod(k); const b = ready.get(k); if (b) { ready.delete(k); ready.set(k, b); } return b || null; }
/** Fetches files in the background, one after the other, so that a turn never waits. */
export async function fetchAll(from = 0) { for (let d = 0; d <= N / 2; d++) await Promise.all([file(mod(from + d), 'low'), file(mod(from - d), 'low')]); }
