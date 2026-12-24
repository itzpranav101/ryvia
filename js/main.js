// main.js : starts everything and holds the one clock of the page. It sleeps when nothing moves.
import {on, wake} from './hand.js';
import {calm} from './motion.js';
import * as scenes from './scenes.js';
import * as stage from './stage.js';
import * as rows from './rows.js';
import * as clock from './clock.js';
import * as light from './light.js';
import {still} from './calm.js';

const root = document.documentElement, IN = { turn: ['open'], timer: ['timer'], app: ['timer', 'app', 'light'], pick: ['app', 'light', 'night'], film: ['film'], join: ['open', 'join'] };
const parts = {}, live = {};
await Promise.all(Object.keys(IN).map(async n => { try { parts[n] = await import(`./${n}.js`); } catch (e) { console.warn(`${n}.js is not here`, e.message); } }));

let asked = 0, before = 0, woke = 0, shown = false;
const next = () => { if (!asked && !document.hidden) asked = requestAnimationFrame(tick); };
function tick(t) {
  asked = 0; const dt = before && t - before < 250 ? (t - before) / 1000 : 1 / 60; before = t; woke--;
  const moves = scenes.track(t / 1000, Math.min(dt, .05));
  for (const n in parts) if (parts[n].frame) {
    const now = IN[n].includes(scenes.scene);
    if (now) parts[n].frame(t / 1000, dt);
    else if (live[n]) { if (n === 'timer') scenes.asIf('timer', scenes.after('timer') ? 1.6 : 0, () => parts[n].frame(t / 1000, dt)); else parts[n].frame(t / 1000, dt); }      // left in one jump: once more, so that it puts itself away
    live[n] = now;
  }
  const { more, done } = scenes.paint(t / 1000, Math.min(dt, .05));
  if (done && !shown) { shown = true; root.classList.add('drawn'); }       // the canvas has its first picture: the <img> steps back in the same frame
  if (moves || more === true || woke > 0) next();
  else if (more === 'slow') setTimeout(next, 24);                          // only a slow breath: every second picture is enough
  else before = 0;
}

for (const n in parts) try { parts[n].init?.(); } catch (e) { console.error(n, e); }
if (calm.matches || !root.classList.contains('live')) still();
else {
  clock.init(); stage.init(document.getElementById('stage')); scenes.init();
  on('wake', () => { woke = 2; next(); });
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  let later = 0; const sized = () => { clearTimeout(later); later = setTimeout(scenes.resize, 60); };
  addEventListener('resize', sized); new ResizeObserver(sized).observe(document.querySelector('main'));
  document.fonts?.ready.then(scenes.resize);
  // the light comes on when its nine pictures are there, or after 2.5 s with what is there
  const t0 = performance.now(), wait = () => { if (rows.ready('wake') === 1 || performance.now() - t0 > 2500) { rows.aim('wake', 0, 1); rows.aim('turn', 0, 1, 1); setTimeout(() => { root.classList.add('awake'); scenes.begin(); }, 120); } else setTimeout(wait, 50); };
  scenes.resize(); wake(); wait();
  calm.addEventListener('change', () => location.reload());
}
window.ryvia = { scenes, rows, light };                                    // for looking at it from the console
