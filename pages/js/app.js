// app.js : seven pages of the app change by themselves until somebody chooses, and the coaster has the light of the recording. The last one, the lamp, stays: there the colours are for the hand. Then light or dark, and two coasters.
import { begin, scene, seen, words, sized, up, live, film } from './page.js';
import { clamp, mix, ease, part, run, clock, landed } from './play.js';
import { $, $$, put, steps } from './touch.js';
import { ring } from './ring.js';
import { effect, arc, all, light, blend, sweep } from './effects.js';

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

/* ---------- 2  any drink: a tap takes it, the ruler says how many ml, and it stands up as lines. An extra sip is one tap ---------- */
{
  const GOAL = 16, SEEN = 10, MOST = 60, SIP = 50, GAP = 9, box = $('#drinks'), day = $('.dr-day', box), pick = $('.dr-pick', box), num = $('.dr-num', day), note = $('.dr-note', box), undo = $('.dr-undo', day), lines = $('.dr-lines', box), drinks = $$('.dr-row button', box), added = [], bars = [];
  const big = $('.dr-num', pick), what = $('.dr-what', pick), put_ = $('.dr-add', pick), rule = $('.dr-rule', pick), [less, more] = $$('.dr-step', pick), tapes = $$('.dr-tape i', pick);
  let shown = SEEN, wide = 0, thick = 4, tick = 0, ours = false, plan = [], one = null, ml = 250, top = 1000, half = 0, glide = 0, from = null;
  const count = () => added.reduce((n, a) => n + a.n, SEEN);
  const bar = () => { const i = document.createElement('i'); lines.append(i); bars.push(i); return i; };
  // every sip has its place; when there are more than sixteen, all of them move a little closer
  const place = () => { const n = Math.max(GOAL, shown), step = (wide - thick) / (n - 1); while (bars.length < n) { const b = bar(), i = bars.length - 1; b.style.transform = `translateX(${(i * (wide - thick) / Math.max(n - 2, 1)).toFixed(1)}px) scaleY(.05)`; void b.offsetWidth; } while (bars.length > n) bars.pop().remove();
    bars.forEach((b, i) => { const on = i < shown; b.className = !on ? '' : i < SEEN ? 'on' : 'on hand'; b.style.transform = `translateX(${(i * step).toFixed(1)}px) scaleY(${on ? 1 : .36})`; }); };
  const show = n => { shown = n; put(num, 'text', String(n)); place(); };
  // up or down to the new number, one sip after the other
  const go = () => { clearInterval(tick); const to = count(); if (!live() || shown === to) return show(to); const by = Math.sign(to - shown), each = clamp(620 / Math.abs(to - shown), 34, 130); show(shown + by); if (shown !== to) tick = setInterval(() => { show(shown + by); if (shown === to) clearInterval(tick); }, each); };
  function add(b, much, wet0) {
    const n = much ? Math.max(1, Math.round(much / SIP)) : 1, name = $('b', b).textContent; if (count() + n > MOST) { note.textContent = 'That is a lot for one day'; return; }
    added.push({ n, name }); undo.disabled = false; note.textContent = count() >= GOAL && count() - n < GOAL ? 'Goal reached' : much ? `${name}, ${much} ml` : 'One sip more'; go();
    if (!live()) return; const wet = $('.wet', b), down = getComputedStyle(wet).getPropertyValue('--down'); for (const a of wet.getAnimations()) a.cancel();
    wet.animate([{ transform: wet0 || 'none' }, { transform: `translate(14px,${down})`, offset: .38, easing: 'linear' }, { transform: `translate(14px,${down})`, offset: .56, easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: 'translate(32px,0)' }], { duration: 1900, easing: 'cubic-bezier(.4,0,.5,1)' });
  }
  /* the ruler: x is in ml and may lie between two marks while it moves */
  const lay = x => { for (const [k, t] of tapes.entries()) t.style.transform = `translate3d(${((k ? half : 0) - x / 10 * GAP).toFixed(1)}px,0,0)`; };
  const level = () => { const wet = $('.wet', one), down = parseFloat(getComputedStyle(wet).getPropertyValue('--down')), b = +one.dataset.level, share = Math.min(1, ml / one.dataset.full); wet.style.transform = `translateY(${(down - (down + b) * share).toFixed(2)}px)`; };
  const say = n => { n = clamp(Math.round(n / 10) * 10, 10, top); if (n === ml) return; ml = n; tell(); };
  const tell = () => { put(big, 'text', String(ml)); $('small', one).textContent = `${ml} ml`; rule.setAttribute('aria-valuenow', ml); rule.setAttribute('aria-valuetext', `${ml} ml`); put_.setAttribute('aria-label', `Add ${ml} ml`); less.style.opacity = ml > 10 ? 1 : .25; more.style.opacity = ml < top ? 1 : .25; level(); };
  let at = 250, aim = 250;                                  // where the ruler stands, and where it goes
  const slide = (to, long = 320, soft = q => 1 - (1 - q) ** 3) => { aim = to = clamp(Math.round(to / 10) * 10, 10, top); cancelAnimationFrame(glide); const a = at, t0 = performance.now(); if (!live() || a === to) { at = to; lay(at); return say(to); }
    const f = t => { const q = clamp((t - t0) / long, 0, 1); at = a + (to - a) * soft(q); lay(at); say(at); if (q < 1) glide = requestAnimationFrame(f); }; glide = requestAnimationFrame(f); };
  function open(b, focus) {
    if (one && one !== b) shut(false); if (one === b) return shut(true); one = b; top = +b.dataset.most; b.parentNode.classList.add('on'); b.setAttribute('aria-expanded', 'true'); box.classList.add('pick'); pick.inert = false; day.inert = true;
    what.textContent = $('b', b).textContent; rule.setAttribute('aria-valuemax', top); for (const t of tapes) { t.style.width = `${top / 10 * GAP + 1}px`; if (t.childElementCount !== top / 100) t.replaceChildren(...Array.from({ length: top / 100 }, (_, i) => { const s = document.createElement('span'); s.textContent = (i + 1) * 100; s.style.left = `${(i + 1) * 10 * GAP}px`; return s; })); }
    cancelAnimationFrame(glide); ml = at = aim = +b.dataset.ml; half = rule.clientWidth / 2; lay(at); tell(); if (focus) rule.focus({ preventScroll: true, focusVisible: focus === 'key' });
  }
  function shut(back) {
    if (!one) return; const b = one; one = null; cancelAnimationFrame(glide); from = null; b.parentNode.classList.remove('on'); b.setAttribute('aria-expanded', 'false'); $('.wet', b).style.transform = ''; $('small', b).textContent = `${b.dataset.ml} ml`; box.classList.remove('pick'); day.inert = false; pick.inert = true; if (back && pick.contains(document.activeElement)) b.focus({ preventScroll: true });
  }
  const done = () => { const b = one, much = ml; if (!b) return; b.dataset.ml = much; b.setAttribute('aria-label', `${$('b', b).textContent}, ${much} ml`); const wet0 = $('.wet', b).style.transform; shut(true); add(b, much, wet0); };
  const hush = () => { ours = true; plan.forEach(clearTimeout); plan = []; for (const b of [...drinks, put_]) b.classList.remove('tap'); };
  const stop = () => { if (plan.length && one) shut(false); hush(); };
  for (const b of drinks) { const wet = $('.wet', b), m = /m-24 ([\d.]+)q/i.exec(wet.getAttribute('d')); b.dataset.level = (+m[1] - { Glass: 9.5, Bottle: 17.5, Coffee: 17, Tea: 17.5, Juice: 13.5, Milk: 18.5, 'Soft drink': 10.5 }[$('b', b).textContent] || 0).toFixed(1);
    b.addEventListener('click', e => { stop(); if (b.dataset.ml) open(b, e.detail ? 'tap' : 'key'); else { shut(false); add(b); } }); }
  put_.addEventListener('click', () => { hush(); done(); });
  // + and - go on while they are held
  for (const [b, by] of [[less, -10], [more, 10]]) { let t = 0; const off = () => { clearTimeout(t); t = 0; }, on = wait => { slide(aim + by, 90); t = setTimeout(on, wait || 90); }; b.addEventListener('pointerdown', e => { if (e.button) return; hush(); on(420); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, off); b.addEventListener('click', e => { if (!e.detail) { hush(); slide(aim + by, 90); } }); b.addEventListener('contextmenu', e => e.preventDefault()); }
  rule.addEventListener('pointerdown', e => { if (e.button) return; hush(); cancelAnimationFrame(glide); rule.setPointerCapture(e.pointerId); from = { x: e.clientX, at, x0: e.clientX, t0: e.timeStamp, v: 0 }; });
  rule.addEventListener('pointermove', e => { if (!from) return; const dt = e.timeStamp - from.t0; if (dt > 0) { from.v = from.v * .5 + (e.clientX - from.x0) / dt * .5; from.x0 = e.clientX; from.t0 = e.timeStamp; } at = clamp(from.at - (e.clientX - from.x) / GAP * 10, 10, top); lay(at); say(at); });
  const loose = e => { if (!from) return; const v = e.timeStamp - from.t0 > 90 ? 0 : from.v; from = null; slide(at - clamp(v * 190 / GAP * 10, -400, 400), Math.abs(v) > .15 ? 620 : 200); }; rule.addEventListener('pointerup', loose); rule.addEventListener('pointercancel', loose);
  rule.addEventListener('keydown', e => { const by = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 100, PageDown: -100, Home: -1e4, End: 1e4 }[e.key]; if (by) { e.preventDefault(); hush(); slide(aim + by, 90); } else if (e.key === 'Enter') { e.preventDefault(); hush(); done(); } });
  pick.addEventListener('keydown', e => { if (e.key === 'Escape') { hush(); shut(true); } });
  undo.addEventListener('click', () => { stop(); const a = added.pop(); if (!a) return; note.textContent = `${a.name} taken out`; undo.disabled = !added.length; if (undo.disabled) drinks[0].focus({ preventScroll: true, focusVisible: false }); go(); });
  for (let i = 0; i < GOAL; i++) bar(); sized(() => { wide = lines.clientWidth; half = rule.clientWidth / 2; thick = parseFloat(getComputedStyle(lines).getPropertyValue('--w')) || 4; box.classList.add('still'); show(shown); if (one) lay(at); void lines.offsetWidth; box.classList.remove('still'); });
  // once by itself: a coffee, pulled to 300 ml, and one sip more. Then it is yours
  const touch = (b, at, f) => { plan.push(setTimeout(() => b.classList.add('tap'), at - 420), setTimeout(f, at), setTimeout(() => b.classList.remove('tap'), at + 380)); };
  const ease = q => q < .5 ? 4 * q * q * q : 1 - (2 - 2 * q) ** 3 / 2;
  if (live()) scene(box, { share: .5, enter() { if (!ours) landed(1200).then(() => { if (ours) return; ours = true; touch(drinks[3], 900, () => open(drinks[3])); plan.push(setTimeout(() => slide(300, 900, ease), 1700)); touch(put_, 3300, done); touch(drinks[0], 5700, () => add(drinks[0])); plan.push(setTimeout(() => { note.textContent = 'Your turn'; plan = []; }, 7900)); }); }, leave() { if (plan.length) shut(false); plan.forEach(clearTimeout); plan = []; for (const b of [...drinks, put_]) b.classList.remove('tap'); } });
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
