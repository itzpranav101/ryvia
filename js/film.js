// film.js : scene 8. The film starts only on a press, with sound. Nothing of it is loaded before.
import {$, small, poster, near} from './touch.js';

const WORDS = '3 minutes, with sound', GONE = 'The film is not here yet.';
let box, pill, film, line, wish = false;

// The finished film may lie there under either name; the first that is there is taken.
const files = () => small() ? ['ryvia-film-s', 'film-s', 'ryvia-film', 'film', 'ryvia-film'] : ['ryvia-film', 'film', 'ryvia-film', 'film-s'];

function state(name, words) { box.dataset.film = name; if (line && words) line.textContent = words; }
async function find() {                    // asks for the first two bytes only; -> address or null
  for (const f of files()) {
    try {
      const r = await fetch(`clips/${f}.mp4`, { headers: { Range: 'bytes=0-1' } }), kind = r.headers.get('content-type') || '';
      r.body?.cancel().catch(() => { });
      if (r.ok && !kind.startsWith('text/')) return `clips/${f}.mp4`;
    } catch { }
  }
  return null;
}
async function press() {
  if (wish) return; wish = true;
  state('loading', WORDS); pill.setAttribute('aria-disabled', 'true');
  film.muted = false; film.volume = 1;
  let src = film.currentSrc || film.getAttribute('src');
  if (!src) {
    // the press itself must wake the player, or a phone lets it start only without sound
    if (location.protocol === 'file:') src = 'clips/ryvia-film.mp4';
    else { film.load(); src = await find(); }
  }
  if (!src) return gone();
  if (!film.getAttribute('src')) film.src = src;
  try { await film.play(); } catch (e) {
    if (e.name === 'NotAllowedError') { state('on', WORDS); film.controls = true; wish = false; return; }     // one more press, on the player's own button
    return gone();
  }
}
function gone() { film.removeAttribute('src'); film.load(); state('gone', GONE); wish = false; pill.removeAttribute('aria-disabled'); }
function stop() {                          // the end, and the picture with the button is there again
  if (document.fullscreenElement === film) document.exitFullscreen().catch(() => { });
  film.controls = false; film.load(); state('still', WORDS); wish = false; pill.removeAttribute('aria-disabled');
}

export function init() {
  box = $('#film'); pill = $('#play'); film = $('video', box || document); if (!box || !pill || !film) return;
  line = $('.small', box); line?.setAttribute('role', 'status');
  film.controls = false; film.preload = 'none'; film.tabIndex = -1; state('still');
  near(box, () => poster(film));
  pill.addEventListener('click', press);
  film.addEventListener('playing', () => { film.controls = true; film.tabIndex = 0; if (document.activeElement === pill) film.focus({ preventScroll: true }); state('on', WORDS); });
  film.addEventListener('ended', stop);
  film.addEventListener('error', () => { if (wish && film.getAttribute('src')) gone(); });
  // whoever scrolls on has seen enough: the sound stops with the picture
  new IntersectionObserver(([e]) => { if (!e.isIntersecting && !film.paused && document.pictureInPictureElement !== film && !document.fullscreenElement) film.pause(); }).observe(film);
}
