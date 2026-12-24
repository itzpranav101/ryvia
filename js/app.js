// app.js : scene 5. The four pages of the phone. The scroll picks the page (hand.page), the names scroll there,
// the glass changes by a short dissolve and its recording starts from the beginning; hand.clip is its running second.
import {hand, on, wake} from './hand.js';
import {part, ease, calm} from './motion.js';
import * as scenes from './scenes.js';
import {$, $$, small, put, poster, near} from './touch.js';

const NAMES = ['coaster', 'timer', 'history', 'light'], AT = [.60, 1.25, 1.85, 2.45, 2.95], LONG = 3.2;
let box, names, says, clips, phone, now, page = -1, seen = false, loaded = 0;

function source(i) {                       // a recording is fetched only when the page comes near
  const v = clips[i]; if (!v || v.dataset.ready) return;
  v.dataset.ready = ''; poster(v); v.muted = true; v.preload = 'auto';
  v.src = `clips/app-${NAMES[i]}${small() ? '-s' : ''}.mp4`; v.load();
}
function show(i) {
  if (i === page) return;
  const old = page; page = i;
  names.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  says.forEach((p, k) => p.toggleAttribute('data-on', k === i));
  clips.forEach((v, k) => v.toggleAttribute('data-on', k === i));
  if (now) {                               // on a phone the name stands large beside the bottle and changes like the titles
    now.lastElementChild?.setAttribute('data-out', '');
    const w = document.createElement('span'); w.textContent = names[i].textContent.trim();
    now.append(w); while (now.children.length > 2) now.firstElementChild.remove();
    if (old < 0 || calm.matches) { now.replaceChildren(w); } else w.setAttribute('data-in', '');
  }
  if (old >= 0) setTimeout(() => { if (page !== old) clips[old]?.pause(); }, 220);
  if (seen) start(i);
}
function start(i) {
  const v = clips[i]; if (!v || calm.matches) return;
  source(i); source((i + 1) % 4);
  try { v.currentTime = 0; } catch { }
  hand.clip = 0; v.play()?.catch(() => { });          // saving power: the first picture of the page stands there
}

export function init() {
  box = $('#app'); if (!box) return;
  names = $$('.pages button', box); phone = $('.phone', box); clips = $$('video', phone || box);
  says = $$('.say', box).slice(0, 4);
  names.forEach((b, i) => b.addEventListener('click', () => {
    if (calm.matches) return show(i);
    if (i === page) start(i);
    scenes.go('app', i === 0 ? .92 : (AT[i] + AT[i + 1]) / 2);
  }));
  clips.forEach((v, i) => { v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; });
  now = $('.now', box); if (!now) { now = document.createElement('p'); now.className = 'now'; now.setAttribute('aria-hidden', 'true'); (phone || box.firstElementChild).before(now); }
  on('scene', ({ name }) => {
    if (!calm.matches && !loaded && ['timer', 'app'].includes(name)) { loaded = 1; source(0); source(1); }
    if (name !== 'app' && name !== 'light' && seen) { seen = false; clips.forEach(v => v.pause()); }
  });
  near(box, () => clips.forEach(poster));
  show(0); if (calm.matches) { box.setAttribute('data-on', ''); put(box, '--rise', '0'); } else put(box, '--rise', '1');
}

// The phone comes up from under the window, stands, and leaves upwards while the light scene begins.
export function frame(t, dt) {
  if (!box || calm.matches) return;
  const s = scenes.scene === 'app' ? scenes.s : scenes.scene === 'light' ? LONG + scenes.s : scenes.scene === 'timer' ? -1 : 9;
  put(box, '--rise', (1 - ease(part(s, .15, .60))).toFixed(4)); put(box, '--off', ease(part(s, 3.0, LONG + .25)).toFixed(4)); box.toggleAttribute('data-phone', s > .14 && s < LONG + .25);
  box.toggleAttribute('data-on', s > .42 && s < AT[4]);
  if (hand.page !== page) show(hand.page);
  const see = s > .15 && s < LONG + .25;
  if (see && !seen) { seen = true; start(page); } else if (!see && seen) { seen = false; clips.forEach(v => v.pause()); }
  const v = clips[page]; if (see && v && !v.paused) { hand.clip = v.currentTime; wake(); }
}
