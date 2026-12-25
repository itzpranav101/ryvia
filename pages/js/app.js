// app.js : seven pages of the app change by themselves until somebody chooses, and the coaster has the light of the recording. The last one, the lamp, stays: there the colours are for the hand. Then light or dark, and two coasters.
import { begin, scene, seen, words, sized, up, live, film } from './page.js';
import * as play from './play.js';
import * as fx from './effects.js';
import { $, $$, put, steps, mod, near } from './touch.js';
import { ring } from './ring.js';

const { clamp, mix, ease, part, run, clock } = play, { effect, arc, all, light, blend, sweep } = fx;

begin();
const CLIPS = new URL('../clips/', import.meta.url).href;
const keys = (list, t) => { let i = 0; while (i < list.length - 1 && t >= list[i + 1][0]) i++; const a = list[i], b = list[Math.min(i + 1, list.length - 1)]; return a === b ? a[1] : mix(a[1], b[1], part(t, a[0], b[0])); };

/* ---------- 1  second of the recording -> what the sixteen lights show (measured in the recordings) ---------- */
{
  const SKY = light(.572), WARM = light(.075, .62), VIOLET = light(.735), ORANGE = light(.05), BLUE = light(.62), AMBER = light(.066);
  const one = (id, colour, level = 1) => ({ id, leds: () => all(colour), level });
  const QUIET = .2, COLOURS = { warm: WARM, orange: ORANGE, red: light(.965), violet: VIOLET, blue: light(.615), mint: light(.44) }, DOTS = Object.keys(COLOURS);      // QUIET: between two reminders it glows only softly. DOTS: in the order of the app
  const calls = t => t > 1.28 && t < 3.05 ? 1 - .3 * (.5 - .5 * Math.cos((t - 1.6) * 3.6)) : QUIET;                    // full light and slow breathing, from "Drink" until the bottle is back
  const PAGES = [
    { clip: 'page-coaster', still: 0, calm: true, says: 'the coaster, the sips of today and the next one', at: t => ({ ...one('sky', SKY, calls(t)), wave: t >= 4.1 }) },
    { clip: 'page-drinks', still: 0, calm: true, says: 'the page Add a drink: choose what you had and slide to the millilitres', at: t => ({ ...one('sky', SKY, QUIET), wave: t >= 4.4 }) },
    { clip: 'page-timer', still: 0, says: 'the timer, set by turning the silver ring', at: t => { const m = t > 5.1 ? 5 : keys([[.55, 5], [1.0, 10], [1.33, 17], [1.6, 20], [1.95, 25]], t); return { id: 'arc', leds: () => arc(m / 60, SKY), level: 1, moves: true }; } },
    { clip: 'page-history', still: 0, calm: true, says: 'the history of a week', at: () => one('sky', SKY, QUIET) },
    { clip: 'page-light', still: 0, says: 'the light for each part of the day', at: t => t < 1.0 || t > 5.7 ? one('blue', BLUE) : t < 2.2 ? one('amber', AMBER) : t < 4.7 ? { id: 'sunset', leds: s => effect('sunset', s), level: 1, moves: true } : { id: 'aurora', leds: s => effect('aurora', s), level: 1, moves: true } },
    { clip: 'page-hours', still: 0, says: 'the hours in which it may remind you', at: () => one('sky', SKY, QUIET) },
    { clip: 'page-lamp', still: 0, says: 'the lamp, with colours to tap', at: t => picked ? one(picked, COLOURS[picked]) : t < .66 || t > 5.2 ? one('warm', WARM) : t < 2.36 ? one('violet', VIOLET) : one('orange', ORANGE, keys([[3.83, 1], [4.0, .76], [4.23, .53], [4.6, .58], [4.8, 1]], t)) }];
  const MANY = PAGES.length, LAMP = MANY - 1, box = $('#pages'), glass = $('.glass', box), names = $$('.ap-names button', box), bars = names.map(b => $('i', b)), row = $('.ap-names', box), tell = words($('.ap-tell', box)), canvas = $('canvas', box), wave = $('.wave', box), dots = $$('.ap-dots button', box);
  const pages = PAGES.map((p, i) => { let el = i ? null : $('.ap-page', glass); if (!el) { el = document.createElement('div'); el.className = 'ap-page'; glass.append(el); } return { ...p, el, img: $('img', el), v: null }; });
  let now = 0, own = false, here = false, t = 0, idle = 0, coaster = null, picked = '';

  function get(i, moving = live()) {                        // the picture of a page and, a page ahead, its recording
    const p = pages[(i + MANY) % MANY]; if (!p.img) { p.img = new Image(804, 1748); p.img.alt = ''; p.img.src = CLIPS + p.clip + (!live() && p.calm ? '-still' : '') + '.webp'; p.el.append(p.img); }
    if (!moving || p.v) return p; const v = p.v = document.createElement('video'); v.muted = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.preload = 'auto'; v.src = CLIPS + p.clip + '.mp4';
    v.addEventListener('playing', () => v.classList.add('on')); p.el.append(v); return p;
  }
  function choose(i, way = 0) {
    i = (i + MANY) % MANY; const old = pages[now], p = get(i), same = i === now; now = i; t = idle = 0; waved = false; picked = ''; for (const e of $$('.ap-lit', glass)) e.remove(); if (i < LAMP) get(i + 1);
    if (p.v) { try { p.v.currentTime = 0; } catch { } if (here) p.v.play().catch(() => { }); }
    names.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); bars[k].style.transform = ''; }); tell(i); put(glass, 'aria-label', `The app on a phone: ${p.says}.`);
    if (up.matches && row.scrollWidth > row.clientWidth) { const b = names[i]; row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: live() ? 'smooth' : 'auto' }); }
    if (!live()) { pages.forEach(q => q.el.toggleAttribute('data-on', q === p)); paint(0, p.still, true); return; }
    if (same) return; const d = way || 1, o = { duration: 620, easing: 'cubic-bezier(.3,.7,.1,1)' }; for (const q of pages) { for (const a of q.el.getAnimations()) a.cancel(); q.el.toggleAttribute('data-on', q === p || q === old); q.el.style.zIndex = q === p ? 2 : 1; }
    old.el.animate([{ transform: 'none' }, { transform: `translateX(${-28 * d}%)` }], o); p.el.animate([{ transform: `translateX(${100 * d}%)` }, { transform: 'none' }], o).finished.then(() => { if (pages[now] === p) { old.el.removeAttribute('data-on'); old.v?.pause(); pages.forEach((q, n) => { const v = q.v; if (!v || q === p || n === (i + 1) % MANY) return; q.v = null; v.remove(); v.removeAttribute('src'); v.load(); }); } }, () => { old.v?.pause(); });
  }

  /** A colour of the lamp: the phone shows it, and the coaster beside it has it at once. */
  function pick(c) {
    if (now !== LAMP) return; own = true; picked = c; const p = pages[LAMP], pic = new Image(720, 1566); pic.className = 'ap-lit'; pic.alt = ''; pic.src = CLIPS + (c === 'warm' ? 'page-lamp' : 'lamp-' + c) + '.webp'; p.v?.pause(); p.el.append(pic);
    pic.decode().catch(() => { }).then(() => { if (!pic.isConnected) return; pic.classList.add('on'); setTimeout(() => { for (const e of $$('.ap-lit', p.el)) { if (e === pic) break; e.remove(); } }, 420); });
    if (!live()) paint(0, 0, true);
  }
  dots.forEach(b => b.addEventListener('click', () => pick(b.dataset.colour)));

  // the light: a new colour runs round both sides of the coaster
  const from = new Float32Array(48), out = new Float32Array(48), shown = new Float32Array(48).fill(-1); let id = '', k = 1, level = QUIET, waved = false, time = 0;
  function paint(dt, sec, still) {
    const w = pages[now].at(sec), leds = w.leds(time); time += dt; if (now === LAMP) for (const b of dots) put(b, 'aria-pressed', String(b.dataset.colour === w.id)); if (w.id !== id) { from.set(out); id = w.id; k = 0; } k = still ? 1 : Math.min(1, k + dt / .55); level = still ? w.level : level + (w.level - level) * (1 - Math.exp(-dt * 11));
    blend(from, leds, k < 1 ? sweep(ease(k), 'both') : 1, out); if (w.wave && !waved && !still) { waved = true; wave.classList.remove('go'); void wave.offsetWidth; wave.classList.add('go'); } else if (!w.wave) waved = false;
    if (!coaster) return; let far = 0; for (let i = 0; i < 48; i++) { lit[i] = out[i] * level; far = Math.max(far, Math.abs(lit[i] - shown[i])); } if (far < .002) return; shown.set(lit); coaster.draw(lit);      // a light that stands still is not drawn again
  }
  const lit = new Float32Array(48);
  const loop = dt => {
    const p = pages[now], v = p.v, plays = v && v.classList.contains('on') && !v.paused; let long = v?.duration || 5; if (plays) t = v.currentTime; else if (v?.ended) t = long; else if ((idle += dt) > 2) { t += dt; long = 4.5; }          // a phone that saves power shows the pictures only
    if (now === LAMP && (picked || t >= long - .04)) { paint(dt, picked ? 0 : long, false); bars[now].style.transform = 'scaleX(1)'; return; }      // the end of the tour: it stays, for the hand
    paint(dt, plays || v?.ended ? t + .08 : p.still, false); bars[now].style.transform = `scaleX(${(own ? 1 : clamp(t / long)).toFixed(3)})`;
    if (t >= long - .04) { if (own) { t = 0; if (v) { v.currentTime = 0; v.play().catch(() => { }); } } else choose(now + 1); }
  };
  names.forEach((b, i) => b.addEventListener('click', () => { own = true; choose(i, i < now ? -1 : 1); }));
  names.forEach((b, i) => b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); own = true; const n = (i + d + MANY) % MANY; names[n].focus({ preventScroll: true }); choose(n, d); }));
  // on glass: a swipe to the side changes the page. A tap changes nothing, but the colours of the lamp are real here, too
  const phone = $('.ap-phone', box); let x0 = 0, y0 = 0, held = false; phone.style.touchAction = 'pan-y';
  phone.addEventListener('pointerdown', e => { held = !e.button; x0 = e.clientX; y0 = e.clientY; if (held) try { phone.setPointerCapture(e.pointerId); } catch { } });
  phone.addEventListener('pointerup', e => { if (!held) return; held = false; const x = e.clientX - x0, y = e.clientY - y0; if (Math.abs(x) > 32 && Math.abs(x) > Math.abs(y) * 1.2) { own = true; choose(now + (x < 0 ? 1 : -1), x < 0 ? 1 : -1); } else if (Math.hypot(x, y) < 8 && now === LAMP) { const g = glass.getBoundingClientRect(), n = ((e.clientX - g.left) / g.width - .1304) / .1232, i = Math.round(n); if (Math.abs((e.clientY - g.top) / g.height - .7084) < .045 && DOTS[i]) pick(DOTS[i]); } });
  phone.addEventListener('pointercancel', () => { held = false; });

  all(SKY, 1, out); from.set(out); id = 'sky';
  ring(canvas, { view: 'top' }).then(r => { coaster = r; shown.fill(-1); paint(0, live() ? t : pages[now].still, !live()); canvas.classList.add('on'); });
  let stop = null;
  if (live()) seen(box, is => { here = is; stop?.(); stop = null; if (is) { const p = get(now); if (!picked && !p.v.ended) p.v.play().catch(() => { }); if (now < LAMP) get(now + 1); stop = run(loop); } else pages.forEach(p => p.v?.pause()); });
}

/* ---------- 2  any drink: the show of ../../drinks/, the same as on the home page. This chapter is the second one, so it always is near: it comes when the first one stands ---------- */
{
  const box = $('#drinks'), get = () => import('../../drinks/drinks.js').then(m => { box.scene = m.drinks(box, { ...play, ...fx, ring, $, $$, put, mod }); }).catch(e => { box.classList.add('plain'); console.error(e); });
  const soon = () => near(box, () => window.requestIdleCallback ? requestIdleCallback(get, { timeout: 1500 }) : setTimeout(get, 400)); if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
}

/* ---------- 3  light or dark: the edge goes through the window by itself, then it is yours ---------- */
{
  const box = $('#look'), night = $('.ap-night', box), inner = night.firstElementChild, edge = $('.ap-edge', box), knob = $('i', edge), lid = $('.lid', box); let W = 0, mid = .5, at = 0, ours = false, move = null;
  const draw = () => {                                      // at 0: all dark, 1: all light
    const x = at * W; night.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; inner.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`; edge.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; knob.style.transform = `translate3d(${(clamp(x, 26, W - 26) - x).toFixed(1)}px,0,0)`; lid.style.setProperty('--edge', x.toFixed(1) + 'px'); edge.style.opacity = at < .004 && !ours ? 0 : 1;
    const ground = at < .01 ? 'black' : at > .99 ? 'white' : 'split'; if (box.dataset.ground !== ground) box.dataset.ground = ground; put(edge, 'aria-valuenow', String(Math.round(at * 100))); put(edge, 'aria-valuetext', at < .01 ? 'all dark' : at > .99 ? 'all light' : `${Math.round(at * 100)} percent light`);
  };
  sized(w => { W = w; const p = $('.phone', box); mid = (p.offsetLeft) / w; if (!live()) at = mid; draw(); });
  let aim = 0; const own = () => { ours = true; play.pause(); move?.(); move = null; };
  // dark, light comes as far as the middle of the phone, then the whole way, and back to the middle
  const play = clock(t => { at = t < .9 ? 0 : t < 2.3 ? mid * ease(part(t, .9, 2.3)) : t < 3.6 ? mid : t < 4.8 ? mix(mid, 1, ease(part(t, 3.6, 4.8))) : t < 5.7 ? 1 : mix(1, mid, ease(part(t, 5.7, 7.1))); draw(); }, { long: 7.1, done() { ours = true; draw(); } });
  if (live()) scene(box, { enter() { if (!ours) play.play(); }, leave() { if (!ours) { play.pause(); } } });
  const to = x => { const a = at; let t = 0; own(); aim = x; if (!live()) { at = x; return draw(); } move = run(dt => { t += dt / .7; at = mix(a, x, ease(clamp(t))); draw(); if (t >= 1) { move = null; return false; } }); };
  let held = false, x0 = 0, a0 = 0; const area = $('.in', box);
  edge.addEventListener('pointerdown', e => { if (e.button) return; own(); held = true; x0 = e.clientX; a0 = clamp(at, 26 / W, 1 - 26 / W); edge.setPointerCapture(e.pointerId); });
  edge.addEventListener('pointermove', e => { if (held) { at = clamp(a0 + (e.clientX - x0) / W); if (at < .04) at = 0; if (at > .96) at = 1; draw(); } });
  for (const n of ['pointerup', 'pointercancel']) edge.addEventListener(n, () => { held = false; });
  area.addEventListener('click', e => { if (e.target.closest('.ap-edge')) return; to(clamp(e.clientX / W, .0, 1)); });
  edge.addEventListener('keydown', e => { const n = steps(e); if (n === null) return; e.preventDefault(); to(n === 'min' ? 0 : n === 'max' ? 1 : clamp((move ? aim : at) + n * .05)); });
}

/* ---------- 4  two coasters: one goes out with its switch ---------- */
if (live()) {
  const box = $('#two'), f = film($('video', box)), lit = $('.ap-one .lit', box); let stop = null, first = true;
  scene(box, { near() { f.load(); } });
  seen(box, is => { stop?.(); stop = null; if (is) { f.play(first ? 0 : undefined); first = false; stop = run(() => { const t = f.v.currentTime; lit.style.opacity = t > 1.5 && t < 4.72 ? 0 : 1; }); } else f.pause(); });
}
