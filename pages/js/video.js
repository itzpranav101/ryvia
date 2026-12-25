// video.js : the film on a page of its own. A silent piece of it runs by itself; a tap plays all of it, with sound. Who comes from the button of the first screen (#play) gets it at once, if the browser allows sound.
import { begin, live, seen } from './page.js';
import { $, $$ } from './touch.js';

begin();
const box = $('.vd-screen'), film = $('.vd-film', box), loop = $('.vd-loop', box), play = $('.vd-play', box), marks = $$('.vd-marks button').map(b => ({ b, t: +b.dataset.t })); let asked = false;
film.controls = false;
for (const m of marks) { const s = document.createElement('small'); s.textContent = `${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')}`; m.b.prepend(s); }

// the silent piece: only while it is seen, and never for somebody who wants no movement
let here = false; const quiet = () => { if (here && live() && !box.classList.contains('playing')) loop.play().catch(() => { }); else loop.pause(); };
seen(box, is => { here = is; quiet(); if (!is && !document.fullscreenElement && !film.webkitDisplayingFullscreen && document.pictureInPictureElement !== film) film.pause(); });

const wait = () => { asked = false; box.classList.remove('busy', 'playing'); film.controls = false; quiet(); };
function start(at) {
  asked = true; if (!box.classList.contains('playing')) box.classList.add('busy');
  if (at !== undefined) { if (film.readyState) film.currentTime = at; else film.addEventListener('loadedmetadata', () => { film.currentTime = at; }, { once: true }); }
  film.play().catch(e => { if (e.name === 'NotAllowedError') wait(); });      // without a tap here the browser may say no: then the big button stands there
}
film.addEventListener('playing', () => { if (!asked) return; box.classList.remove('busy'); box.classList.add('playing'); film.controls = true; loop.pause(); if (document.activeElement === play || document.activeElement === document.body) film.focus({ preventScroll: true }); });
film.addEventListener('ended', () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); $('span', play).textContent = 'Play again'; wait(); });
film.addEventListener('timeupdate', () => { const n = asked ? marks.findLastIndex(m => film.currentTime >= m.t - .05) : -1; marks.forEach((m, i) => i === n ? m.b.setAttribute('aria-current', 'true') : m.b.removeAttribute('aria-current')); });
film.addEventListener('keydown', e => { if (/^(Arrow|Page)/.test(e.key)) e.stopPropagation(); });      // louder, quieter, on and back: the film's own keys
play.addEventListener('click', () => start(film.ended ? 0 : undefined));
for (const m of marks) m.b.addEventListener('click', () => { start(m.t); const r = box.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) $('#film').scrollIntoView(); });
if (location.hash === '#play') { history.replaceState(null, '', location.pathname); start(); }
