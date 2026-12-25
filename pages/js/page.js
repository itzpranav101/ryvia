// page.js : what every page has: header with menu, chapters that open, "where am I", keys, the waitlist. begin() starts it; films() plays recordings.
import { calm, scene } from './play.js';
import { $, $$ } from './touch.js';
import { init as waitlist } from './join.js';
import { on } from './hand.js';

export const root = document.documentElement, up = matchMedia('(orientation:portrait)'), live = () => !calm.matches;
/** Pictures and films for a small glass or a slow line. */
export const small = Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) < 1000 || !!navigator.connection?.saveData;

/** f(width, height) now and whenever the window has really changed. The bars of a phone come and go while it scrolls (up to 130 px of height): that is no change. */
export function sized(f) {
  let w = 0, h = 0; const touch = matchMedia('(pointer: coarse)'), go = () => { const W = root.clientWidth, H = innerHeight; if (W === w && (H === h || (touch.matches && Math.abs(H - h) < 130))) return; w = W; h = H; f(W, H); };
  go(); addEventListener('resize', go); return () => { w = 0; go(); };
}

/** A film with its poster under it: film(video) -> { load, play(from), pause, ready }. <video data-src="know" muted playsinline preload="none"> inside .film */
export function film(v, { rate = 1 } = {}) {
  let want = false, set = false;
  const load = () => { if (set) return; set = true; v.muted = true; v.src = v.dataset.src; v.preload = 'auto'; v.addEventListener('playing', () => v.classList.add('on')); };
  return { v, load, play(from) { load(); want = true; if (from !== undefined && v.readyState) v.currentTime = from; v.playbackRate = rate; v.play().catch(() => { }); }, pause() { want = false; v.pause(); }, get wants() { return want; } };
}

/* ---------- chapters ---------- */
const GROUND = { white: '#ffffff', grey: '#eff0f2', black: '#000000', silver: '#dfe2e6', split: '#ffffff' };
const all = $$('main > section'), groundOf = s => GROUND[s.dataset.ground] || GROUND.white;

/** A chapter opens, once, in about a second: a sheet slides up, a circle of light grows, or a silver line draws across. */
function arrive(s) {
  const kind = s.dataset.arrive, ground = s.dataset.open || groundOf(s), g = document.createElement('i'), w = innerWidth, h = innerHeight; g.className = 'ground ' + kind; g.style.background = ground; s.append(g); s.classList.remove('wait'); s.classList.add('opening');
  const o = { duration: 640, easing: 'cubic-bezier(.22,.8,.2,1)', fill: 'both' }; let a;
  if (kind === 'circle') a = g.animate([{ transform: 'scale(0)' }, { transform: `scale(${(Math.hypot(w / 2, h) / 50 * 1.06).toFixed(2)})` }], { ...o, easing: 'cubic-bezier(.5,.05,.2,1)' });
  else if (kind === 'line') { const l = document.createElement('i'); l.className = 'ground silver'; s.append(l); l.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)', offset: .5 }, { transform: 'scaleX(1)' }], { ...o, easing: 'cubic-bezier(.4,0,.2,1)' }); a = g.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(0)', offset: .32, easing: 'cubic-bezier(.4,0,.1,1)' }, { transform: 'scaleY(1)' }], { ...o, easing: 'linear' }); }
  else a = g.animate([{ transform: `translateY(${Math.round(h * .6)}px)` }, { transform: 'none' }], o);
  // the content stands from now on, but only as the ground fades off it: pictures that are multiplied onto the ground never show a white box
  a.finished.then(() => { s.classList.remove('opening'); g.className = 'ground cover' + (kind === 'sheet' ? ' sheet' : ''); a.cancel(); return g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'both' }).finished; }).finally(() => { s.classList.remove('opening'); for (const e of $$(':scope > .ground', s)) e.remove(); });
}

function chapters() {
  const top = $('#top'), where = $('#where'), theme = $('meta[name=theme-color]'), named = all.filter(s => s.dataset.chapter), links = new Map(), under = new Set(), middle = new Set(); let now = null;
  for (const s of named) { const a = document.createElement('a'), b = document.createElement('span'); a.href = '#' + s.id; b.textContent = s.dataset.chapter; a.append(b); where.append(a); links.set(s, a); }
  all.forEach((s, i) => { if (!i || calm.matches || !s.dataset.arrive || s.getBoundingClientRect().top < innerHeight * .5) return; s.style.setProperty('--was', groundOf(all[i - 1])); s.classList.add('wait'); });
  const letters = (el, s) => { el.classList.toggle('is-night', s.dataset.ground === 'black'); el.toggleAttribute('data-mix', s.dataset.ground === 'split'); };
  const flat = () => where.offsetWidth > where.offsetHeight;      // small windows: the list is a line under the header, and has its colours
  // the page behind the chapters is painted anew as a whole when its colour changes, so that waits until nobody scrolls
  let ground = ''; const paint = s => { if ('go' in root.dataset) return; const c = groundOf(s); if (c !== ground) root.style.backgroundColor = theme.content = ground = c; };
  const head = () => { const s = all.findLast(e => under.has(e)); if (!s) return; letters(top, s); if (flat()) { letters(where, s); paint(s); } };
  const mid = () => {
    const s = all.findLast(e => middle.has(e)); if (!s) return; if (!flat()) { letters(where, s); paint(s); } if (s === now) return; now = s; root.toggleAttribute('data-last', s.id === 'join');
    const at = all.indexOf(s); for (const [e, a] of links) { a.classList.toggle('past', all.indexOf(e) <= at); e === s ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }
  };
  const watch = (set, look, rootMargin) => { const o = new IntersectionObserver(list => { for (const e of list) e.isIntersecting ? set.add(e.target) : set.delete(e.target); look(); }, { rootMargin }); all.forEach(s => o.observe(s)); };
  watch(under, head, '-36px 0px -90% 0px'); watch(middle, mid, '-50% 0px -49.5% 0px');
  const change = new MutationObserver(() => { head(); mid(); }); for (const s of all) change.observe(s, { attributeFilter: ['data-ground'] });
  const come = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting && e.target.classList.contains('wait')) { come.unobserve(e.target); arrive(e.target); } }, { rootMargin: up.matches ? '-8% 0px -8% 0px' : '-24% 0px -24% 0px' }); for (const s of all) if (s.classList.contains('wait')) come.observe(s);

  // iPhone Safari paints the strip behind the clock like whatever sticks to the top edge, once, and keeps that colour for good. So nothing sticks there: the lids lie on the page while it stands still, and while it moves they and the letters of the header step aside
  if (CSS.supports('-webkit-touch-callout', 'none')) {
    let y = scrollY, rest = 0; const lie = () => {
      delete root.dataset.go; head(); mid(); for (const s of all) { const l = $(':scope > .lid', s); if (!l) continue; const { top: t, bottom } = s.getBoundingClientRect(), on = t < 60 && bottom > 0, up = t > 4 ? 0 : 120; l.toggleAttribute('data-on', on);
        if (on) { l.style.top = Math.max(-t, 0) - up + 'px'; l.style.height = `calc(${up}px + var(--head) + var(--top))`; } }
    };
    addEventListener('scroll', () => { if (Math.abs(scrollY - y) > 3) { root.dataset.go = ''; y = scrollY; } clearTimeout(rest); rest = setTimeout(lie, 280); }, { passive: true }); addEventListener('resize', () => { clearTimeout(rest); rest = setTimeout(lie, 280); }); lie();
  }

  // arrow keys and page keys land on chapters; inside one that is longer than the window they scroll as always
  addEventListener('keydown', e => {
    const by = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (!by || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || root.classList.contains('menu-open') || e.target.closest?.('input,textarea,select,[role=slider],[contenteditable]')) return;
    const h = innerHeight, tops = all.map(s => { const r = s.getBoundingClientRect(), lap = s.dataset.arrive === 'sheet' ? 44 : 0; return { s, top: r.top + lap, end: r.bottom }; }), i = tops.findLastIndex(t => t.top < h * .3), t = tops[i]; if (!t) return;
    if (by > 0 ? t.end - h > h * .3 && t.top < 2 : t.top < -h * .3 && t.end - t.top > h * 1.4) return;
    const go = by > 0 ? tops[i + 1] : t.top < -8 ? t : tops[i - 1]; if (!go) return; e.preventDefault(); go.s.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
  });
}

/* ---------- the menu of small screens ---------- */
function menu() {
  const m = $('#menu'), open = $('#top .menu'), close = $('.close', m); if (!m || !open) return;
  const shut = () => { if (!m.open || m.classList.contains('out')) return; root.classList.remove('menu-open'); open.setAttribute('aria-expanded', 'false'); if (calm.matches) return m.close(); m.classList.add('out'); setTimeout(() => { m.classList.remove('out'); m.close(); }, 270); };
  m.tabIndex = -1; open.addEventListener('click', e => { m.showModal(); if (e.detail) m.focus(); root.classList.add('menu-open'); open.setAttribute('aria-expanded', 'true'); });
  close.addEventListener('click', shut); m.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  m.addEventListener('click', e => { const a = e.target.closest('a'); if (a && (a.hash || a.getAttribute('aria-current')) && a.pathname === location.pathname) { e.preventDefault(); shut(); if (a.hash) $(a.hash)?.scrollIntoView(); } });
  matchMedia('(min-width:900px)').addEventListener('change', e => { if (e.matches && m.open) { m.close(); root.classList.remove('menu-open'); } });
}

/** Words that change with the scene: words(box) -> show(n), n from 0, -1 for none. */
export function words(box) {
  const list = $$(':scope > .w', box); let now = list.findIndex(w => w.hasAttribute('data-on'));
  return n => { if (n === now) return; const old = now; now = n; list.forEach((w, i) => { w.toggleAttribute('data-gone', i === old); w.toggleAttribute('data-on', i === n); }); };
}

/** Calls f(true) while the element is in the window and the tab is seen, f(false) as soon as not. For things that move for ever. */
export function seen(el, f) {
  let here = false, was = false; const tell = () => { const is = here && !document.hidden; if (is !== was) { was = is; f(is); } };
  new IntersectionObserver(l => { here = l.at(-1).isIntersecting; tell(); }, { rootMargin: matchMedia('(hover: none) and (pointer: coarse)').matches && up.matches ? '-45% 0px' : '-8% 0px' }).observe(el); document.addEventListener('visibilitychange', tell);
}

export function begin() {
  root.dataset.on = ''; chapters(); menu(); waitlist();
  on('joined', () => { const r = $('#join .ring'); if (r && live()) { r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); r.onanimationend = () => r.classList.remove('go'); } });
  calm.addEventListener('change', () => location.reload());
}
export { scene };
