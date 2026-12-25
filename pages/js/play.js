// play.js : scrolling only STARTS a scene, time plays it. No library, no scroll scrubbing.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, part = (t, a, b) => clamp((t - a) / (b - a));
export const ease = k => k * k * k * (k * (k * 6 - 15) + 10), out = k => 1 - (1 - k) ** 4, spring = k => 1 - Math.exp(-7 * k) * Math.cos(9 * k) * (1 - k);
/** How the page moves. A throw on a phone rolls for two or three seconds: work for the graphics chip waits for its end. */
const touch = matchMedia('(hover: none) and (pointer: coarse)'); let moved = -1e4; addEventListener('scroll', () => { moved = performance.now(); }, { passive: true, capture: true });
export const moving = () => performance.now() - moved < 140;
/** Resolves when nobody scrolls, at the latest after `most` ms. */
export const atRest = (most = 4000) => new Promise(done => { const t = performance.now(), look = () => !moving() || performance.now() - t > most ? done() : setTimeout(look, 50); look(); });
/** On a phone: when the page has come to rest. With a mouse: at once. */
export const landed = most => touch.matches ? atRest(most) : Promise.resolve();
/** One loop for the whole page. fn(dt, now) -> false stops it. Nothing runs while the tab is hidden. */
const jobs = new Set(); let last = 0, on = false, odd = false;
const tick = now => { if (touch.matches && moving() && (odd = !odd)) return void requestAnimationFrame(tick);                   // while a finger moves the page, every second picture is enough: the scrolling comes first
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; for (const f of [...jobs]) if (f(dt, now / 1000) === false) jobs.delete(f); if (jobs.size) requestAnimationFrame(tick); else on = false; };
export function run(fn) { jobs.add(fn); if (!on) { on = true; last = performance.now(); requestAnimationFrame(tick); } return () => jobs.delete(fn); }
/** enter() when `share` of the scene (or of the window) is seen, leave() when nothing of it is. near() once, a window before: load there. */
export function scene(el, { near, enter, leave, share = .45 } = {}) {
  let seen = false;
  if (near) { const n = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { n.disconnect(); atRest().then(near); } }, { rootMargin: '120% 0px' }); n.observe(el); }
  const o = new IntersectionObserver(([e]) => {
    const r = Math.max(e.intersectionRatio, e.intersectionRect.height / innerHeight);
    if (!seen && r >= share) { seen = true; enter?.(); } else if (seen && !e.isIntersecting) { seen = false; leave?.(); }
  }, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }); o.observe(el);
}
/** A clock of a scene: at(t) is called every frame with seconds since play(). loop: starts again after `long`. */
export function clock(at, { long = Infinity, loop = false, done } = {}) {
  let t = 0, stop = null;
  return { get t() { return t; }, set t(v) { t = v; at(t); },
    play(from) { if (from !== undefined) t = from; stop?.(); stop = run(dt => { t += dt; if (t >= long) { if (loop) t %= long; else { t = long; at(t); done?.(); stop = null; return false; } } at(t); }); },
    pause() { stop?.(); stop = null; }, get running() { return !!stop; } };
}
