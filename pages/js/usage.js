// usage.js : the film with its parts, the shows (set up, timer, sips, light, coasters), the breathing ground of the sip, the live lights of signals, lamp and settings, the folded answers.
import { begin, words, sized, up, live, root } from './page.js';
import { clamp, ease, run } from './play.js';
import { $, $$, put } from './touch.js';
import { ring } from './ring.js';
import { effect, arc, all, light, blend, sweep } from './effects.js';

begin();
const SKY = light(.572);
/** f(true) while the element lies in the middle of the window and the tab is seen: so only one thing plays at a time. */
function middle(el, f) {
  let here = false, was = false; const tell = () => { const is = here && !document.hidden; if (is !== was) { was = is; f(is); } };
  new IntersectionObserver(l => { here = l.at(-1).isIntersecting; tell(); }, { rootMargin: '-49% 0px -50% 0px' }).observe(el); document.addEventListener('visibilitychange', tell);
}

/** f(true) when three quarters of the element are seen, f(false) when less than a third is left: for a story that is told once. */
function most(el, f) {
  let here = false, was = false; const tell = () => { const is = here && !document.hidden; if (is !== was) { was = is; f(is); } };
  new IntersectionObserver(l => { const e = l.at(-1), k = Math.max(e.intersectionRatio, e.intersectionRect.height / innerHeight); here = here ? k > .33 : k >= .75; tell(); }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(el); document.addEventListener('visibilitychange', tell);
}

/* ---------- the list of names: the one we are at stays in sight, and it takes the colour of the header ---------- */
{
  const where = $('#where'), top = $('#top'), row = matchMedia('(max-width:1199px)');
  const go = () => { const a = $('[aria-current]', where); if (!a || !row.matches) return; where.scrollTo({ left: a.offsetLeft - (where.clientWidth - a.offsetWidth) / 2, behavior: live() ? 'smooth' : 'auto' }); };
  new MutationObserver(go).observe(where, { subtree: true, attributeFilter: ['aria-current'] }); row.addEventListener('change', go);
  const night = () => where.toggleAttribute('data-night', top.classList.contains('is-night')); new MutationObserver(night).observe(top, { attributeFilter: ['class'] }); night();
}

/* ---------- 1  the film: nothing is loaded before the first tap ---------- */
{
  const box = $('#film'), v = $('video', box), play = $('.us-play', box), marks = $$('.us-marks button', box).map(b => ({ b, t: +b.dataset.t })); let begun = false;
  v.controls = false;
  for (const m of marks) { const s = document.createElement('small'); s.textContent = `${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')}`; m.b.prepend(s); }
  const start = at => {
    if (!begun) { begun = true; v.controls = true; play.hidden = true; if (document.activeElement === document.body || document.activeElement === play) v.focus({ preventScroll: true }); }
    v.play().catch(() => { }); if (at === undefined) return; if (v.readyState) v.currentTime = at; else v.addEventListener('loadedmetadata', () => { v.currentTime = at; }, { once: true });
  };
  play.addEventListener('click', () => start());
  for (const m of marks) m.b.addEventListener('click', () => { start(m.t); const r = v.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) box.scrollIntoView(); });
  v.addEventListener('timeupdate', () => { const n = marks.findLastIndex(m => v.currentTime >= m.t - .05); marks.forEach((m, i) => i === n ? m.b.setAttribute('aria-current', 'true') : m.b.removeAttribute('aria-current')); });
  v.addEventListener('keydown', e => { if (/^(Arrow|Page)/.test(e.key)) e.stopPropagation(); });      // louder, quieter, on and back: the film's own keys
  new IntersectionObserver(l => { if (!l.at(-1).isIntersecting && !document.fullscreenElement && !v.webkitDisplayingFullscreen && document.pictureInPictureElement !== v) v.pause(); }).observe(v);
}

/* ---------- 2, 5, 6, 7, 9  a show: one shot after the other by itself, until somebody chooses ---------- */
const REST = .9;                                            // the last picture of a shot stands for a moment
function show(box, long = 6) {
  const items = $$('.us-steps>li', box).map(li => ({ li, w: $('.w', li), film: $('.us-film', li), moves: $('.phone', li) || $('.us-film', li), n: +li.dataset.n - 1, src: $('img', li).getAttribute('src').replace('.webp', '.mp4'), v: null })), last = items.length - 1;
  const names = $$('.names button', box), bars = names.map(b => $('i', b)), next = $('.us-next', box); let now = 0, own = false, here = false, t = 0, round = 0, stuck = 0;
  for (const it of items) { const g = items.filter(o => o.n === it.n); it.part = g.indexOf(it); it.parts = g.length; }
  const said = document.createElement('p'); said.className = 'sr'; said.setAttribute('role', 'status'); $('.in', box).append(said);
  const get = i => {
    const it = items[i]; if (!it || it.v) return it; const v = it.v = document.createElement('video'); v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.disablePictureInPicture = true; v.preload = 'auto'; v.src = it.src;
    v.addEventListener('playing', () => v.classList.add('on')); it.film.append(v); return it;
  };
  const drop = it => { if (!it.v) return; const v = it.v; it.v = null; v.remove(); v.removeAttribute('src'); v.load(); };      // a phone has only few decoders
  function choose(i, way = 0) {
    i = (i + items.length) % items.length; const old = items[now], it = get(i); now = i; t = round = stuck = 0;
    names.forEach((b, k) => b.setAttribute('aria-pressed', String(k === it.n))); names.forEach((b, k) => { if (k !== it.n) bars[k].style.transform = ''; }); if (next) next.textContent = i === last ? 'From the start' : 'Next step';
    if (it.v.readyState) it.v.currentTime = 0; if (here) it.v.play().catch(() => { }); if (own) said.textContent = $('h3', it.li).textContent;
    if (it === old) return;
    for (const o of items) { o.w.toggleAttribute('data-gone', o === old); o.w.toggleAttribute('data-on', o === it); o.li.toggleAttribute('data-on', o === it || o === old); o.li.style.zIndex = o === it ? 2 : 1; for (const a of o.moves.getAnimations()) a.cancel(); }
    if (old.moves.className !== it.moves.className) old.moves.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' });      // it stands somewhere else: the new one does not cover it
    it.moves.animate([{ opacity: 0, transform: `translateX(${(way || 1) * 22}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,.7,.1,1)' }).finished.then(() => {
      if (items[now] !== it) return; old.li.removeAttribute('data-on'); old.v?.pause(); items.forEach((o, k) => { if (Math.abs(k - now) > 1) drop(o); }); get(now + 1);
    }, () => { old.v?.pause(); });
  }
  const loop = dt => {
    const it = items[now], v = it.v, plays = v && v.classList.contains('on') && !v.paused && !v.ended, d = v?.duration || 4, unit = d + REST, rounds = Math.max(1, Math.ceil((long - .5) / unit));
    if (plays) { t = v.currentTime; stuck = 0; } else if (v?.ended) t = Math.max(t, d) + dt; else if ((stuck += dt) > 2) t += dt;             // a phone that saves power shows the pictures only
    bars[it.n].style.transform = `scaleX(${((it.part + (own ? 1 : clamp((round * unit + Math.min(t, unit)) / (rounds * unit)))) / it.parts).toFixed(3)})`;
    if (t < unit) return; t = 0; if (own || round + 1 < rounds) { round++; if (v) { v.currentTime = 0; v.play().catch(() => { }); } } else choose(now + 1);
  };
  const pick = (i, way) => { own = true; choose(i, way); };
  names.forEach((b, k) => {
    b.addEventListener('click', () => pick(items.findIndex(o => o.n === k), k < items[now].n ? -1 : 1));
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (k + d + names.length) % names.length; names[n].focus({ preventScroll: true }); pick(items.findIndex(o => o.n === n), d); });
  });
  next?.addEventListener('click', () => pick(now + 1, 1));
  // on the picture: a swipe to the side changes the shot, a tap goes on
  const area = $('.us-steps', box); let x0 = 0, y0 = 0, held = false;
  area.addEventListener('pointerdown', e => { held = !e.button && !!e.target.closest('.film,.phone'); x0 = e.clientX; y0 = e.clientY; });
  area.addEventListener('pointerup', e => { if (!held) return; held = false; const x = e.clientX - x0, y = e.clientY - y0; if (Math.abs(x) > 32 && Math.abs(x) > Math.abs(y) * 1.2) pick(now + (x < 0 ? 1 : -1), x < 0 ? 1 : -1); else if (Math.hypot(x, y) < 8) pick(now + 1, 1); });
  area.addEventListener('pointercancel', () => { held = false; });
  new IntersectionObserver((l, o) => { if (l.some(e => e.isIntersecting)) { o.disconnect(); get(0); } }, { rootMargin: '100% 0px' }).observe(box);
  let stop = null; middle(box, is => { here = is; stop?.(); stop = null; if (is) { get(now).v.play().catch(() => { }); get(now + 1); stop = run(loop); } else items.forEach(o => o.v?.pause()); });
}
if (live()) { show($('#setup'), 7); for (const id of ['timer', 'day', 'light', 'coasters']) show($('#' + id)); }

if (!live()) $('#sip .us-card').toggleAttribute('data-done', true);

/* ---------- 3  lift, drink, put back: the ground has the colour of the film, measured thirty times a second (tools/usage_cut.py makes the film; a new cut needs a new row of numbers).
   The film tells the light as it is: quiet, full and breathing from the call until the bottle is back, then quiet again. It starts when three quarters of the chapter are seen ---------- */
if (live()) {
  const box = $('#sip'), film = $('.us-sip', box), white = $$('.us-white', box), say = $$('.title span', box), card = $('.us-card', box), clips = new URL('../clips/', import.meta.url).href;
  const PALE = '87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 87 86 87 84 81 77 73 69 64 60 56 53 51 50 49 53 53 53 53 53 57 58 58 58 59 59 64 64 66 66 69 70 70 71 72 76 76 77 79 79 80 80 82 84 84 85 85 86 86 86 86 86 86 86 86 86 86 85 85 84 81 80 80 77 76 75 71 69 65 64 61 59 57 54 50 46 45 39 38 32 32 27 24 23 19 17 14 13 13 8 8 8 4 4 5 5 4 5 6 5 6 7 8 10 11 12 14 20 21 23 24 28 29 33 34 39 41 42 46 47 50 52 52 59 59 62 62 65 67 67 70 69 73 74 77 77 79 79 79 81 81 80 80 80 80 83 83 82 82 82 81 80 80 79 77 76 76 71 71 67 66 63 62 57 57 53 53 50 48 46 44 40 40 40 36 34 35 33 32 29 29 28 35 50 71 89 99 100 100 100 100 100 100 100 100 100 100 100 100 100 100 100 100 100 100 100 100 100'.split(' ').map(Number), CALL = .95, AT = [CALL, 3.3, 5.8], BACK = 7.6;      // seconds: the light calls; lift, drink, put back; the light has gone down, now the sip counts
  let v = null, stop = null, end = 0, shown = 0;
  const load = () => { v = document.createElement('video'); v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true; v.preload = 'auto'; v.src = clips + 'u-sip.mp4'; v.addEventListener('playing', () => { v.classList.add('on'); film.classList.add('runs'); }); film.append(v); if (exact) v.requestVideoFrameCallback(frame); };
  const exact = 'requestVideoFrameCallback' in HTMLVideoElement.prototype, tone = k => { for (const w of white) put(w, 'style', `opacity:${k.toFixed(3)}`); };
  const paint = t => { shown = t; const i = Math.min(t * 30, PALE.length - 1), n = Math.floor(i); tone((PALE[n] + ((PALE[n + 1] ?? 100) - PALE[n]) * (i - n)) / 100); };
  function frame(now, m) {      // together with the picture itself, so no edge of it is ever seen: what is painted now is seen one picture later, or more when the machine is busy
    const late = v.paused ? 0 : clamp((performance.now() + 16 - m.expectedDisplayTime) / 1000, 0, .2);
    if (v.classList.contains('on')) paint(m.mediaTime + late); v.requestVideoFrameCallback(frame);
  }
  const loop = dt => {
    const t = exact ? shown : v.currentTime, on = v.classList.contains('on');
    // it stands for 2.4 s, then it melts into the first picture (which lies under it, on its own ground), and starts again
    if (v.ended) { end += dt; if (end > 2.4) { v.classList.remove('on'); tone(1 + (PALE[0] / 100 - 1) * clamp((end - 2.4) / .4)); } if (end > 3.1) { end = shown = 0; v.currentTime = 0; v.play().catch(() => { }); } } else if (on && !exact) paint(t);
    say.forEach((s, k) => s.toggleAttribute('data-on', !on || v.ended || t < CALL || t >= AT[k]));
    card.toggleAttribute('data-done', v.ended ? end < 2.4 : on && t >= BACK); card.toggleAttribute('data-call', on && !v.ended && t >= CALL && t < BACK);
  };
  new IntersectionObserver((l, o) => { if (l.some(e => e.isIntersecting)) { o.disconnect(); if (!v) load(); } }, { rootMargin: '100% 0px' }).observe(box);
  say.forEach(s => s.toggleAttribute('data-on', true)); tone(PALE[0] / 100);
  most(box, is => { stop?.(); stop = null; if (!v) load(); if (is) { if (!v.ended) v.play().catch(() => { }); stop = run(loop); } else v.pause(); });
}

/* ---------- the live lights: made when their chapter comes near, given back when it is far ---------- */
let line = Promise.resolve(); const rest = () => new Promise(r => 'requestIdleCallback' in window ? requestIdleCallback(r, { timeout: 500 }) : setTimeout(r, 60));      // one at a time, when there is time
function lamp(box, options, ready) {
  let canvas = $('canvas', box), r = null, going = false, wants = false; const from = new Float32Array(48), out = new Float32Array(48), lit = new Float32Array(48), shown = new Float32Array(48).fill(-1); let id = null, k = 1;
  const make = async () => { await rest(); if (!wants) { going = false; return; } const c = canvas, x = await ring(c, options()); going = false; r = x; if (!wants) return give(); shown.fill(-1); c.classList.add('on'); ready?.(r); paint(0); };
  const give = () => { if (!r) return; r.destroy(); r = null; const c = document.createElement('canvas'); c.className = canvas.className.replace(/\bon\b/, ''); c.setAttribute('aria-hidden', 'true'); canvas.replaceWith(c); canvas = c; };
  new IntersectionObserver(l => { wants = l.at(-1).isIntersecting; if (!wants) { if (!going) give(); return; } setTimeout(() => { if (wants && !r && !going) { going = true; line = line.then(make, make); } }, 220); }, { rootMargin: '150% 0px' }).observe(box);
  let level = 1;
  /** Shows these lights. A new id runs round both sides of the coaster and brings the new colour. */
  function paint(dt, name = id, leds, much = level) {
    if (leds) { if (name !== id) { from.set(out); k = id === null || !dt ? 1 : 0; id = name; } k = Math.min(1, k + dt / .6); blend(from, leds, k < 1 ? sweep(ease(k), 'both') : 1, out); } level = much;
    if (!r) return; let far = 0; for (let i = 0; i < 48; i++) { lit[i] = out[i] * level; far = Math.max(far, Math.abs(lit[i] - shown[i])); } if (far < .002) return; shown.set(lit); r.draw(lit, { night: options().night ? 1 : 0 });
  }
  return { paint, get r() { return r; } };
}
const wave = (el, r, { strong = 1, delay = 0 } = {}) => { if (!live()) return; el.animate([{ transform: 'scale(1)', opacity: 0 }, { transform: 'scale(1.06)', opacity: .9 * strong, offset: .08 }, { transform: 'scale(1.75)', opacity: 0 }], { duration: 1500, delay: delay * 1000, easing: 'cubic-bezier(.2,.6,.3,1)' }); };
/** The size and place of the rings of sound round the coaster. */
function around(box, r, flat) { const a = r.point(.25, 55), b = r.point(.75, 55), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, w = Math.hypot(a.x - b.x, a.y - b.y); box.style.setProperty('--ww', w.toFixed(1) + 'px'); box.style.setProperty('--flat', flat); for (const e of $$('.us-wave', box)) { e.style.left = x.toFixed(1) + 'px'; e.style.top = y.toFixed(1) + 'px'; } return { x, y, w }; }

/* ---------- 4  what the light means, and the button that does what the real one does ---------- */
{
  const box = $('#signs'), stage = $('.us-ring', box), button = $('.us-press', box), names = $$('.names button', box), bars = names.map(b => $('i', b)), tell = words($('.words', box)), said = $('.us-said', box), waves = $$('.us-wave', stage), LONG = 5.6;
  const white = t => { const o = new Float32Array(48), k = .06 + 1.1 * (.5 - .5 * Math.cos(t * 2.4)); for (const [i, p] of [[0, 1], [15, 1], [1, .3], [14, .3]]) for (let c = 0; c < 3; c++) o[i * 3 + c] = k * p; return o; };
  const QUIET = all(light(.5), .2), SHOWS = [      // QUIET: the soft light between two reminders
    { leds: t => effect('reminder', t, { hue: .545 }), still: 1, waves: 1.6 },
    { leds: t => arc(1 - clamp((t - .7) / (LONG - .9)), light(.5)), still: 2.4 },
    { leds: t => all(light(.5), .1 + 1.15 * Math.max(0, Math.sin(t * Math.PI * 2 / 1.05)) ** .7), still: .26, waves: 1.05, shakes: true },
    { leds: white, still: 1.3 },
    { leds: t => effect('candle', t, { level: 1.25 }), still: 0 }];
  let now = 0, t = 0, own = false, off = '', last = -1;
  const place = r => { const p = r.point(0, 55, 5); button.style.left = p.x.toFixed(1) + 'px'; button.style.top = p.y.toFixed(1) + 'px'; button.classList.add('on'); around(stage, r, .62); };
  const L = lamp(stage, () => ({ view: 'front', night: true, size: up.matches ? .56 : .5, at: [.5, .52] }), r => { place(r); still(); }); sized(() => requestAnimationFrame(() => L.r && place(L.r)));
  const still = () => { if (!live()) L.paint(0, off || now, off ? QUIET : SHOWS[now].leds(SHOWS[now].still)); };
  function choose(i) { now = (i + 5) % 5; t = 0; last = -1; off = ''; said.textContent = ''; tell(now); names.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === now)); bars[k].style.transform = ''; }); still(); }
  names.forEach((b, i) => {
    b.addEventListener('click', () => { own = true; choose(i); });
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); own = true; const n = (i + d + 5) % 5; names[n].focus({ preventScroll: true }); choose(n); });
  });
  // the first of these that is true: it rings, it asks for the Wi-Fi, it wants you to drink; else a lamp, or no lamp any more
  button.addEventListener('click', () => {
    own = true;
    if (off || now === 1) { choose(4); said.textContent = 'It is a lamp.'; } else { const words = ['Skipped. It waits for the next time.', '', 'It has stopped.', 'Allowed. Now it can join the new Wi-Fi.', 'The reminders are back.'][now]; off = 'off' + now; said.textContent = words; still(); }
  });
  if (live()) { let stop = null; middle(box, is => { stop?.(); stop = null; if (is) stop = run(dt => {
    t += dt; const s = SHOWS[now]; L.paint(dt, off || now, off ? QUIET : s.leds(own ? now === 1 ? t % (LONG + 1) : t : t));
    if (s.waves && !off) { const n = Math.floor(t / s.waves); if (n !== last) { last = n; if (now === 2 || n < 3) wave(waves[n % 2]); } }
    if (s.shakes && !off) { const p = t % 1.05; stage.style.transform = p < .4 ? `translateX(${(Math.sin(p * 90) * 1.6).toFixed(2)}px)` : ''; } else if (stage.style.transform) stage.style.transform = '';
    bars[now].style.transform = `scaleX(${own ? 1 : clamp(t / LONG).toFixed(3)})`; if (!own && t > LONG) choose(now + 1);
  }); }); }
}

/* ---------- 8  the lamp ---------- */
{
  const box = $('#lamp'), IDS = ['aurora', 'fire', 'ocean', 'lava', 'rain', 'storm'], names = $$('.names button', box), bars = names.map(b => $('i', b)), row = $('.names', box); let now = 0, t = 0, time = 0, own = false;
  // upright it takes the room between the words and the names
  const room = () => { if (!up.matches) return { size: .44, tall: .74, at: [.7, .52] }; const n = $('.us-night', box).getBoundingClientRect(), a = $('.us-tell', box).getBoundingClientRect().bottom - n.top, b = row.getBoundingClientRect().top - n.top; return { size: .7, tall: Math.min(.5, (b - a) / n.height * .84), at: [.5, (a + b) / 2 / n.height + .012] }; };
  const L = lamp($('.us-night', box), () => ({ view: 'top', night: true, ...room() }), () => still()); sized(() => requestAnimationFrame(() => L.r?.place(room())));
  const still = () => { if (!live()) L.paint(0, IDS[now], effect(IDS[now], 3, { level: 1.15 })); };
  function choose(i) { now = (i + 6) % 6; t = 0; names.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === now)); bars[k].style.transform = ''; }); if (row.scrollWidth > row.clientWidth) { const b = names[now]; row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: live() ? 'smooth' : 'auto' }); } still(); }
  names.forEach((b, i) => {
    b.addEventListener('click', () => { own = true; choose(i); });
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); own = true; const n = (i + d + 6) % 6; names[n].focus({ preventScroll: true }); choose(n); });
  });
  if (live()) { let stop = null; middle(box, is => { stop?.(); stop = null; if (is) stop = run(dt => { t += dt; time += dt; L.paint(dt, IDS[now], effect(IDS[now], time, { level: 1.15 })); bars[now].style.transform = `scaleX(${own ? 1 : clamp(t / 6).toFixed(3)})`; if (!own && t > 6) choose(now + 1); }); }); }
}

/* ---------- 10  the settings: let go, and the coaster shows it ---------- */
{
  const box = $('#settings'), stage = $('.us-ring', box), panel = $('.us-panel', box), waves = $$('.us-wave', stage), at = Object.fromEntries($$('[data-set]', panel).map(e => [e.dataset.set, e])), before = {}; let own = false, level = .7, aim = .7, r0 = null;
  const L = lamp(stage, () => ({ view: 'top', paper: '#eff0f2', size: up.matches ? .5 : .5, tall: up.matches ? .56 : .52 }), r => { r0 = r; around(stage, r, 1); L.paint(0, 'sky', all(SKY), level); }); sized(() => requestAnimationFrame(() => L.r && around(stage, L.r, 1)));
  const tell = e => { const v = +e.value; put(e, '--v', String((v - +e.min) / (+e.max - +e.min) * 100)); put(e.previousElementSibling, 'text', v + '%'); if (e === at.light) { aim = .05 + .95 * ((v - 10) / 90) ** 1.5; if (!live()) { level = aim; L.paint(0, 'sky', all(SKY), level); } } };
  const buzz = () => { const v = at.buzz.value / 100; if (!v || !live()) return; const a = 1 + 5 * v; stage.animate(Array.from({ length: 15 }, (_, i) => ({ transform: `translateX(${i === 14 ? 0 : (i % 2 ? 1 : -1) * a * (1 - i / 14)}px)` })), { duration: 420 }); };
  const chirp = () => { const v = at.chirp.value / 100; if (v) waves.forEach((w, i) => { if (i < 1 + v * 2) wave(w, null, { strong: .3 + .7 * v, delay: i * .2 }); }); };
  for (const k of ['light', 'buzz', 'chirp']) { tell(at[k]); at[k].addEventListener('input', () => { own = true; if (k === 'buzz' && at.silent.checked && +at.buzz.value > 50) at.buzz.value = 50; tell(at[k]); }); at[k].addEventListener('change', () => ({ buzz, chirp })[k]?.()); }
  at.silent.addEventListener('change', () => {
    own = true; const on = at.silent.checked; if (on) { before.buzz = at.buzz.value; before.chirp = at.chirp.value; at.buzz.value = Math.min(50, before.buzz); at.chirp.value = 0; } else { at.buzz.value = before.buzz; at.chirp.value = before.chirp; }
    at.chirp.disabled = on; tell(at.buzz); tell(at.chirp); on ? buzz() : chirp();
  });
  const dark = matchMedia('(prefers-color-scheme: dark)'), mode = () => { const m = $('input[name=us-mode]:checked', panel).value; panel.classList.toggle('is-night', m === 'dark' || m === 'auto' && dark.matches); }; for (const i of $$('input[name=us-mode]', panel)) i.addEventListener('change', () => { own = true; mode(); }); dark.addEventListener('change', mode); mode();
  // until somebody takes over: brighter and darker, one buzz, one chirp
  if (live()) { let stop = null, t = 0, step = 0; middle(box, is => { stop?.(); stop = null; if (is) stop = run(dt => {
    level += (aim - level) * (1 - Math.exp(-dt * 12)); L.paint(dt, 'sky', all(SKY), level); if (own) return; t += dt; const T = t % 9;
    if (T < 4) { at.light.value = Math.round(T < .8 ? 70 : T < 1.9 ? 70 - 55 * ease((T - .8) / 1.1) : T < 3.2 ? 15 + 85 * ease((T - 1.9) / 1.3) : 100 - 30 * ease((T - 3.2) / .8)); tell(at.light); }
    const n = T < 4.8 ? 0 : T < 6.4 ? 1 : 2; if (n !== step) { step = n; if (n === 1) buzz(); if (n === 2) chirp(); }
  }); }); }
}

/* ---------- 11  the folded answers: a link opens its answer ---------- */
{
  const open = () => { const d = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (d instanceof HTMLDetailsElement) { d.open = true; d.scrollIntoView({ behavior: 'instant' }); } };
  for (const a of $$('a[href="#mailbox"]')) a.addEventListener('click', e => { e.preventDefault(); const d = $('#mailbox'); for (const o of $$('.us-help details')) o.open = o === d; d.scrollIntoView(); $('summary', d).focus({ preventScroll: true }); });
  addEventListener('hashchange', open); open();
}
