// touch.js : the small things that everything under the visitor's hand has in common. Needs nothing else, so every page can use it.
export const $ = (what, from = document) => from.querySelector(what), $$ = (what, from = document) => [...from.querySelectorAll(what)];
export const mod = (x, n) => ((x % n) + n) % n;
export const small = () => innerWidth * Math.min(devicePixelRatio || 1, 2) < 1100 || !!navigator.connection?.saveData;

// The keys of every slider on the page: steps to go, 'min', 'max', or null.
export function steps(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return null;
  return { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: 'min', End: 'max' }[e.key] ?? null;
}

// Writes a style or an attribute only when it is new: nothing is laid out again for nothing.
const known = new WeakMap();
export function put(el, name, value) {
  if (!el) return;
  let k = known.get(el); if (!k) known.set(el, k = {});
  if (k[name] === value) return;
  k[name] = value;
  if (name.startsWith('--')) el.style.setProperty(name, value);
  else if (name === 'text') el.textContent = value;
  else el.setAttribute(name, value);
}

// A video's picture is named in data-poster and fetched only when its scene comes near the window.
export function poster(v) { if (v?.dataset.poster && !v.poster) v.poster = v.dataset.poster; }
export function near(el, f) { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); f(); } }, { rootMargin: '120% 0px' }); o.observe(el); }
