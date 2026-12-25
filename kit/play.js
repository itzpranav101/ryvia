// play.js : scrolling only STARTS a scene, time plays it. No library, no scroll scrubbing.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, part = (t, a, b) => clamp((t - a) / (b - a));
export const ease = k => k * k * k * (k * (k * 6 - 15) + 10), out = k => 1 - (1 - k) ** 4, spring = k => 1 - Math.exp(-7 * k) * Math.cos(9 * k) * (1 - k);
/** One picture at a time moves: the chapter that holds the middle of the window. Work that belongs to another one is held where it is (its films too) and goes on when it is in the middle again.
    A chapter hears 'front' and 'aside'. Whoever touches a chapter brings it to the front. */
let front = null; const watched = new Set(), held = new Set(), films = s => s.querySelectorAll('video');
const lead = s => { if (s === front) return; const was = front; front = s; if (was) { for (const v of films(was)) if (!v.paused) { v.pause(); held.add(v); } was.dispatchEvent(new Event('aside')); }
  for (const v of films(s)) if (held.delete(v) && v.paused) v.play().catch(() => { }); s.dispatchEvent(new Event('front')); };
/** How the page moves. A throw on a phone rolls for two or three seconds: work for the graphics chip waits for its end, and chapters that only fly past start nothing. */
const touch = matchMedia('(hover: none) and (pointer: coarse)'); let moved = -1e4, wasAt = 0, speed = 0;
addEventListener('scroll', () => { const n = performance.now(), y = scrollY, d = n - moved; speed = d > 140 ? 0 : speed * .6 + Math.abs(y - wasAt) / Math.max(d, 4) * .4; wasAt = y; moved = n; }, { passive: true, capture: true });
export const moving = () => performance.now() - moved < 140, flying = (fast = .9) => touch.matches && moving() && speed > fast;
/** Resolves when nobody scrolls, at the latest after `most` ms. */
export const atRest = (most = 4000) => new Promise(done => { const t = performance.now(), look = () => !moving() || performance.now() - t > most ? done() : setTimeout(look, 50); look(); });
/** On a phone: when the page has come to rest. With a mouse: at once. For films, which open a player of their own. */
export const landed = most => touch.matches ? atRest(most) : Promise.resolve();
let coming = null, looks = 0; const arrive = () => { looks = 0; if (flying()) looks = setTimeout(arrive, 50); else if (coming) { const s = coming; coming = null; lead(s); } };
const middle = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { coming = e.target; if (!looks) arrive(); } }, { rootMargin: '-50% 0px -49.8% 0px' });
const watch = el => { const s = el.closest('main > section') || el; if (!watched.has(s)) { watched.add(s); middle.observe(s); s.addEventListener('focusin', () => lead(s)); s.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') lead(s); else setTimeout(() => { if (!moving()) lead(s); }, 90); }); } return s; };
for (const s of document.querySelectorAll('main > section')) watch(s);
export const isFront = el => !front || watch(el) === front;
/** One loop for the whole page. fn(dt, now) -> false stops it; el: the scene it belongs to. Nothing runs while the tab is hidden. */
const jobs = new Map(); let last = 0, on = false, odd = false;
const tick = now => { if (touch.matches && moving() && (odd = !odd)) return void requestAnimationFrame(tick);                   // while a finger moves the page, every second picture is enough: the scrolling comes first
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; for (const [f, s] of [...jobs]) if ((!s || !front || s === front) && f(dt, now / 1000) === false) jobs.delete(f); if (jobs.size) requestAnimationFrame(tick); else on = false; };
export function run(fn, el) { jobs.set(fn, el ? watch(el) : null); if (!on) { on = true; last = performance.now(); requestAnimationFrame(tick); } return () => jobs.delete(fn); }
/** Heavy beginnings (a new drawing surface, films) one after the other and, if there is time, in a moment in which nobody scrolls: at the latest after 4 s. */
const later = []; let begun = 0, asked = 0;
const next = () => { asked = 0; const n = performance.now(); if (later.length && (!moving() || n - later[0].at > 4000) && n - begun > 220) { begun = n; later.shift().fn(); } if (later.length) asked = setTimeout(next, 60); };
const soon = fn => { later.push({ fn, at: performance.now() }); if (!asked) asked = setTimeout(next, 30); };
/** enter() when `share` of the scene (or of the window) is seen, leave() when nothing of it is (two pixels do not count: a chapter that only touches the window). near() once, a window before: load there. */
export function scene(el, { near, enter, leave, share = .45 } = {}) {
  let seen = false, loaded = !near; const load = () => { if (!loaded) { loaded = true; near(); } };
  if (near) { const n = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { n.disconnect(); soon(load); } }, { rootMargin: '120% 0px' }); n.observe(el); }
  let r = 0, waits = 0; const begin = () => { waits = 0; if (seen || r < share) return; if (flying()) waits = setTimeout(begin, 50); else { seen = true; load(); enter?.(); } };      // a chapter that only flies past starts nothing
  const o = new IntersectionObserver(([e]) => {
    r = e.isIntersecting ? Math.max(e.intersectionRatio, e.intersectionRect.height / innerHeight) : 0;
    if (!seen && r >= share) { if (!waits) begin(); } else if (seen && !e.isIntersecting) { seen = false; for (const v of films(el)) held.delete(v); leave?.(); }
  }, { rootMargin: '-2px 0px', threshold: [0, .1, .2, .3, .4, .5, .6, .7, .75, .8, .9, 1] }); o.observe(el);
}
/** A clock of a scene: at(t) is called every frame with seconds since play(). loop: starts again after `long`. */
export function clock(at, { long = Infinity, loop = false, done, el } = {}) {
  let t = 0, stop = null;
  return { get t() { return t; }, set t(v) { t = v; at(t); },
    play(from) { if (from !== undefined) t = from; stop?.(); stop = run(dt => { t += dt; if (t >= long) { if (loop) t %= long; else { t = long; at(t); done?.(); stop = null; return false; } } at(t); }, el); },
    pause() { stop?.(); stop = null; }, get running() { return !!stop; } };
}
