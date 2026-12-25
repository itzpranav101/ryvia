// head.js : chapters. Every section of <main> is one, with a ground of its own colour: data-ground="white|grey|silver|black" (without it: the background it has).
// data-arrive="sheet|circle|line": how it opens, once, in 0.9 s, when it comes into the window. data-chapter="Name": its name in the list of chapters.
// The header, the list and the edges of the browser take the colours of the chapter under them.
import { calm, flying } from '../kit/play.js';
import { $, $$ } from './touch.js';

const GROUND = { white: '#ffffff', grey: '#eff0f2', black: '#000000', silver: '#dfe2e6' };
const root = document.documentElement, all = $$('main > section'), colour = new Map(), known = new Set();
const groundOf = s => {
  if (s.dataset.ground) return GROUND[s.dataset.ground]; if (s.classList.contains('is-night')) return GROUND.black;
  if (!known.has(s)) { known.add(s); const c = getComputedStyle(s).backgroundColor; colour.set(s, /, 0\)|transparent/.test(c) ? '#ffffff' : c); } return colour.get(s);
};
const dark = s => groundOf(s) === GROUND.black;

/** The chapter opens, once. sheet: it slides over the last one, with everything that stands on it. line: a silver line is drawn across the window and runs down, and behind it the new chapter already stands there.
    circle: a ring of light opens as a growing circle in the new colour, and the picture comes up inside it. */
function arrive(s) {
  const old = all[all.indexOf(s) - 1], veil = old.querySelector('.tm-room'), v = veil ? +getComputedStyle(veil).opacity : 0;      // the chapter before may have become dark meanwhile, or be on its way there
  s.style.setProperty('--was', v > 0 && v < 1 ? `rgb(${[0, 0, 0].fill(Math.round(255 * (1 - v)))})` : groundOf(old));
  const kind = s.dataset.arrive, w = innerWidth, h = innerHeight, make = (cls, colour) => { const i = document.createElement('i'); i.className = 'ground ' + cls; if (colour) i.style.background = colour; s.append(i); return i; };
  const inside = [...s.children].flatMap(c => c.classList.contains('ground') ? [] : getComputedStyle(c).display === 'contents' ? [...c.children] : [c]), o = { duration: 900, fill: 'both' }; let a;
  if (kind === 'line') make('lid-was', s.style.getPropertyValue('--was') || '#fff');
  s.classList.remove('wait'); s.classList.add('opening', 'by-' + kind); setTimeout(() => s.classList.add('here'), kind === 'circle' ? 420 : 240);      // the title rises while the ground still moves, the play waits until it has the window
  if (kind === 'circle') {
    a = make('circle', groundOf(s)).animate([{ transform: 'scale(0)' }, { transform: `scale(${(Math.hypot(w / 2, h) / 50 * 1.5).toFixed(2)})` }], { ...o, easing: 'cubic-bezier(.45,.05,.2,1)' });
    for (const c of inside) c.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: .42 }], { duration: 900, easing: 'ease-out' });
  } else if (kind === 'line') {
    const lid = s.querySelector(':scope > .lid-was'), silver = make('silver'), high = lid.offsetHeight, run = 'cubic-bezier(.5,0,.16,1)';
    silver.animate([{ transform: 'scaleX(0)', easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: 'scaleX(1)', offset: .34, easing: run }, { transform: `translateY(${high}px)` }], o);
    a = lid.animate([{ transform: 'none' }, { transform: 'none', offset: .34, easing: run }, { transform: `translateY(${high}px)` }], o);
  } else {
    const way = { ...o, easing: 'cubic-bezier(.22,.8,.2,1)' }, from = [{ translate: `0 ${Math.round(h * .6)}px` }, { translate: '0 0' }]; a = make('sheet', groundOf(s)).animate(from, way); for (const c of inside) c.animate(from, { ...way, fill: 'backwards' });
  }
  a.finished.then(() => { s.classList.remove('opening', 'by-' + kind); for (const e of $$(':scope > .ground', s)) e.remove(); });
}

export function init() {
  const top = $('#top'), here = $('#here'), where = $('#where'), theme = $('meta[name=theme-color]'), named = all.filter(s => s.dataset.chapter), links = new Map(), under = new Set(), middle = new Set(); let now = null;
  for (const s of named) { const a = document.createElement('a'), b = document.createElement('span'); a.href = '#' + s.id; b.textContent = s.dataset.chapter; a.append(b); where.append(a); links.set(s, a); }
  all.forEach((s, i) => { if (!i || calm.matches || !s.dataset.arrive || i === 1 && root.dataset.lay === 'phone') return; s.style.setProperty('--was', groundOf(all[i - 1])); s.classList.add('wait'); });
  const flat = () => where.offsetWidth > where.offsetHeight;      // small windows: the list is a line under the header, and has its colours
  // the page behind the chapters is painted anew as a whole when its colour changes, so that waits until nobody scrolls. While it moves the chapters themselves lie under the clock
  const paint = s => { if (!('go' in root.dataset)) { const c = groundOf(s); if (paint.is !== c) root.style.backgroundColor = theme.content = paint.is = c; } };
  const head = () => { const s = all.findLast(e => under.has(e)); if (!s) return; root.dataset.head = s.id === 'open' ? 'open' : s.id === 'join' ? 'end' : 'on'; top.classList.toggle('is-night', dark(s)); if (flat()) { where.classList.toggle('is-night', dark(s)); paint(s); } over(s); };
  // iPhone Safari paints the strip behind the clock like whatever is fixed to the top edge, once, and keeps that colour for good. So the ground of the header is not fixed: it shows while the page stands still, and lies on the page itself
  let bar = null, barIs = ''; const behind = (c, only) => { const is = c + scrollY + (only ?? ''); if (is === barIs || !c && !bar) return; const old = bar; bar = null; barIs = ''; if (c) { barIs = is; bar = document.createElement('i'); bar.className = 'bar'; bar.style.backgroundColor = c; bar.style.top = scrollY - 120 + 'px'; if (only != null) { bar.style.height = only + 'px'; bar.style.webkitMask = bar.style.mask = 'none'; } document.body.append(bar); } if (!old) return; if (bar) setTimeout(() => old.remove(), 260); else old.animate([{ opacity: 1 }, { opacity: 0 }], 160).finished.then(() => old.remove(), () => old.remove()); };
  // a chapter that has landed leaves room for the header. One that is further up passes under it: then the header gets a ground of its own
  const lands = new Map(), over = s => { if (!lands.has(s)) lands.set(s, parseFloat(getComputedStyle(s).scrollMarginTop) || 0); const y = s.getBoundingClientRect().top; if ('go' in root.dataset) behind(''); else if (y < lands.get(s) - 10) behind(groundOf(s)); else behind(y > -100 && y < 30 && !s.matches('.wait,.opening') ? groundOf(s) : '', Math.ceil(121 + y)); };      // landed: only the strip behind the clock, above the chapter, takes its colour
  addEventListener('resize', () => lands.clear());
  const mid = () => {
    const s = all.findLast(e => middle.has(e)); if (!s) return; if (!flat()) { where.classList.toggle('is-night', dark(s)); paint(s); } if (s === now) return; now = s;
    const at = all.indexOf(s), last = named.findLast(e => all.indexOf(e) <= at); for (const [e, a] of links) { a.classList.toggle('past', !!last && all.indexOf(e) <= all.indexOf(last)); a.toggleAttribute('aria-current', e === last); } here.textContent = s.id === 'join' ? '' : last?.dataset.chapter ?? '';
  };
  const watch = (set, look, rootMargin) => { const o = new IntersectionObserver(list => { for (const e of list) e.isIntersecting ? set.add(e.target) : set.delete(e.target); look(); }, { rootMargin }); all.forEach(s => o.observe(s)); };
  watch(under, head, '-36px 0px -90% 0px'); watch(middle, mid, '-50% 0px -49.5% 0px');
  const change = new MutationObserver(list => { for (const m of list) if (m.attributeName === 'data-ground') { const n = all[all.indexOf(m.target) + 1]; if (n?.matches('.wait,.opening')) n.style.setProperty('--was', groundOf(m.target)); } head(); mid(); }); for (const s of all) change.observe(s, { attributeFilter: ['data-ground', 'class'] });
  const come = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting && e.target.classList.contains('wait')) { come.unobserve(e.target); if (flying(2)) { e.target.classList.remove('wait'); e.target.classList.add('here'); } else arrive(e.target); } }, { rootMargin: '-24% 0px -24% 0px' }); for (const s of all) if (s.classList.contains('wait')) come.observe(s);

  // the menu of small windows
  const menu = $('#menu'), shut = () => { if (!menu.open || menu.classList.contains('out')) return; if (calm.matches) { menu.close(); return; } menu.classList.add('out'); setTimeout(() => { menu.classList.remove('out'); menu.close(); }, 280); };
  if (menu?.showModal) { menu.tabIndex = -1; $('.menu', top).addEventListener('click', e => { menu.showModal(); if (e.detail) menu.focus(); });      // after a tap no frame round Close, with the keyboard there is one
    menu.addEventListener('cancel', e => { e.preventDefault(); shut(); }); for (const e of $$('.menu,[href^="#"]', menu)) e.addEventListener('click', shut); }

  // while the page runs down the name and the links step aside: nothing is written over the pictures
  let y = scrollY, rest = 0; addEventListener('scroll', () => { const n = scrollY; if (Math.abs(n - y) > 3) { if (!('go' in root.dataset)) { root.dataset.go = ''; behind(''); } y = n; } clearTimeout(rest); rest = setTimeout(() => { delete root.dataset.go; head(); mid(); }, 280); }, { passive: true });

  // arrow keys and page keys land on chapters; inside one that is longer than the window they scroll as always
  addEventListener('keydown', e => {
    const by = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (!by || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest?.('input,textarea,select,[role=slider],[contenteditable]')) return;
    const h = innerHeight, tops = all.map(s => { const r = s.getBoundingClientRect(), lap = s.dataset.arrive === 'sheet' ? 44 : 0; return { s, top: r.top + lap, end: r.bottom }; }), i = tops.findLastIndex(t => t.top < h * .3), t = tops[i]; if (!t) return;
    if (by > 0 ? t.end - h > h * .3 && t.top < 2 : t.top < -h * .3 && t.end - t.top > h * 1.4) return;
    const go = by > 0 ? tops[i + 1] : t.top < -8 ? t : tops[i - 1]; if (!go) return; e.preventDefault(); go.s.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
  });
}
