// video.js : the film on a page of its own, in the player of the browser. It plays by itself: with sound for who comes from the button of the first screen (the browser knows that tap), else silent until somebody taps the picture or the loudspeaker.
import { begin, live, seen } from './page.js';
import { $, $$ } from './touch.js';

begin();
const film = $('.vd-film'), marks = $$('.vd-marks button').map(b => ({ b, t: +b.dataset.t })); let hushed = false, mine = false;
for (const m of marks) { const s = document.createElement('small'); s.textContent = `${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')}`; m.b.prepend(s); }

const loud = () => { hushed = false; film.muted = false; };
async function start() {
  try { await film.play(); } catch (e) { if (e.name !== 'NotAllowedError') return; hushed = film.muted = true; film.play().catch(() => { }); }
}
film.addEventListener('volumechange', () => { if (!film.muted) hushed = false; });
// silent, and somebody taps the picture (not the row of the player at its foot): that means sound, not a stop
film.addEventListener('click', e => { const r = film.getBoundingClientRect(); if (!hushed || e.clientY > r.bottom - 84) return; e.preventDefault(); loud(); film.play().catch(() => { }); });

// out of the window it waits, back in the window it goes on, if nobody has stopped it
seen(film, is => {
  if (is) { if (mine) { mine = false; film.play().catch(() => { }); } }
  else if (!film.paused && !document.fullscreenElement && !film.webkitDisplayingFullscreen && document.pictureInPictureElement !== film) { mine = true; film.pause(); }
});
film.addEventListener('ended', () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); });
film.addEventListener('timeupdate', () => { const n = marks.findLastIndex(m => film.currentTime >= m.t - .05); marks.forEach((m, i) => i === n ? m.b.setAttribute('aria-current', 'true') : m.b.removeAttribute('aria-current')); });
film.addEventListener('keydown', e => { if (/^(Arrow|Page)/.test(e.key)) e.stopPropagation(); });      // louder, quieter, on and back: the film's own keys
for (const m of marks) m.b.addEventListener('click', () => {
  loud(); if (film.readyState) film.currentTime = m.t; else film.addEventListener('loadedmetadata', () => { film.currentTime = m.t; }, { once: true }); film.play().catch(() => { });
  const r = film.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) $('#film').scrollIntoView();
});
const wanted = location.hash === '#play'; if (wanted) history.replaceState(null, '', location.pathname);
if (wanted || (live() && !navigator.connection?.saveData)) start();
