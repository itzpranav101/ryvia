// board.js : the circuit board. Scrolling only starts it: the parts land, the ring of light comes on, then it turns by itself. A hand can take over.
import { landed, calm, scene, clamp, run } from '../kit/play.js';
const FROM = -28, TURN = 12, D = Math.PI / 180, HALF = 45.5, N = 2.84;  // the picture at 0 s looks from 28 degrees left of the button; one turn takes 12 s
// where the parts are, in millimetres on the board, and what they are in plain words
const PARTS = [['Bluetooth and Wi-Fi', -25.2, 25.2, 3.1], ['Speaker', 25, -20, 3], ['Bottle sensor', 0, 0, .8], ['Vibration motor', -25, -17, 3.5], ['One of sixteen lights', 26.2, -38.6, 1.4], ['USB-C', 0, 42.8, 3.2], ['Button', 0, -40.2, 3.3]];
const EDGE = Array.from({ length: 73 }, (_, i) => { const a = i * 5 * D, p = v => Math.sign(v) * Math.abs(v) ** (2 / N); return ['', HALF * p(Math.cos(a)), HALF * p(Math.sin(a)), 0]; });
export function where([, x, y, z], turned) {                             // the same camera as in the pictures -> 0 to 1 across and down, and how far back
  const a = (FROM + turned) * D, e = 38 * D, d = 372, c = [d * Math.sin(a) * Math.cos(e), -1 - d * Math.cos(a) * Math.cos(e), d * Math.sin(e)];
  const f = [-c[0] / d, (-1 - c[1]) / d, -c[2] / d], n = Math.hypot(f[0], f[1]), r = [f[1] / n, -f[0] / n], u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const q = [x - c[0], y - c[1], z + 7 - c[2]], k = 92 / 36 / (q[0] * f[0] + q[1] * f[1] + q[2] * f[2]);
  return [.5 + k * (q[0] * r[0] + q[1] * r[1]), .5 - k * 4 / 3 * (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]), (x * f[0] + y * f[1]) / n];
}
export function rim(at, turned) {                                        // the far edge of the board above a place: names stand in the white over it
  let y = 1, a = where(EDGE[0], turned);
  for (let i = 1; i < EDGE.length; i++) { const b = where(EDGE[i], turned); if ((a[0] - at) * (b[0] - at) <= 0 && a[0] !== b[0]) y = Math.min(y, a[1] + (b[1] - a[1]) * (at - a[0]) / (b[0] - a[0])); a = b; }
  return y;
}
export function mount(el) {
  if (calm.matches) return;
  const $ = s => el.querySelector(s), land = $('.bd-land'), turn = $('.bd-turn'), drag = $('.bd-drag'), hand = $('.bd-hand'), note = $('.bd-note'), box = $('.bd-box'), hint = $('.bd-hint'); let touched = false;
  const small = matchMedia('(max-width: 899px)').matches, base = new URL('../a/board/', import.meta.url).href;
  const pics = [], left = new Set(PARTS), label = note.lastElementChild, STAY = 2.6; let here = false, stage = 'still', angle = 0, held = false, speed = 0, stop = null, part = null, shown = 9, half = 60, roof = 0, loaded = false;
  const exact = 'requestVideoFrameCallback' in turn; let seen = 0;      // the second of the picture that is really on the screen, so that the line stays on its part
  const watch = (n, m) => { seen = m.mediaTime; turn.requestVideoFrameCallback(watch); }; if (exact) turn.requestVideoFrameCallback(watch);
  const show = v => { for (const x of [land, turn, drag]) x.classList.toggle('on', x === v); el.classList.toggle('ready', !!v); };
  const pic = i => pics[i = (i % 72 + 72) % 72] ||= Object.assign(new Image(), { src: base + 't/' + String(i).padStart(2, '0') + '.webp' });
  const paint = () => { let i = Math.round(angle / 5); for (const o of [0, 1, -1, 2, -2, 3, -3]) { const p = pic(i + o); if (p.complete && p.naturalWidth) { drag.getContext('2d').drawImage(p, 0, 0, 900, 675); return true; } } return false; };
  const name = dt => {                                                    // one part after the other gets its name while it passes at the back; the line stays on it
    shown += dt;
    if (shown > STAY) {
      if (left.size === 0) for (const p of PARTS) if (p !== part) left.add(p);
      let best = null, far = -3; for (const p of left) { const d = Math.min(where(p, angle + 6)[2], where(p, angle + STAY * 30 - 6)[2]); if (d > far) { far = d; best = p; } }
      if (!best || far < 4) { note.classList.remove('on'); return; }      // nothing at the back that still waits for its name: a breath without a word
      shown = 0; part = best; left.delete(part); label.textContent = part[0]; half = label.offsetWidth / 2; roof = (parseFloat(getComputedStyle(el, '::before').top) || 0) + (document.querySelector('#top')?.offsetHeight ?? 60) - (box.offsetTop - box.clientHeight / 2) + label.offsetHeight + 11;
    }
    const w = box.clientWidth, h = box.clientHeight, [x, y] = where(part, angle), side = (el.clientWidth - w) / 2, gap = Math.max(20, h * .045);
    const sx = clamp(x * w + side, half + 14, el.clientWidth - half - 14) - side - x * w;      // on a narrow screen the word stays whole
    let top = y; for (let i = -2; i <= 2; i++) top = Math.min(top, rim(x + (sx + i * (half + 8) / 2) / w, angle)); top *= h;      // the whole word stands clear of the board, not only its middle
    note.style.transform = `translate(${x * w}px,${y * h}px)`; note.style.setProperty('--l', y * h - Math.max(top - gap, roof) + 'px'); note.style.setProperty('--in', Math.max(0, y * h - top - 1) + 'px'); note.style.setProperty('--x', sx + 'px');
    if (where(part, angle)[2] < -2) shown = 9;                              // it has come round to the front: the word goes
    note.classList.toggle('on', shown > .1 && shown < STAY - .35);
  };
  const loop = dt => {
    if (!here) return false;
    if (stage === 'turn') {
      if (turn.playbackRate < 1) turn.playbackRate = Math.min(1, turn.playbackRate + dt * .8);
      angle = (exact ? seen : turn.currentTime) / TURN * 360;
      name(dt);
    } else if (stage === 'hand') {
      if (!held) { angle += speed * dt; speed += (30 - speed) * Math.min(1, dt * 1.6); if (Math.abs(speed - 30) < 3) back(); }
      paint(); name(dt);
    }
    hand.setAttribute('aria-valuenow', String(Math.round((angle % 360 + 360) % 360)));
  };
  const go = () => { stop?.(); stop = run(loop, el); };
  const spin = () => { stage = 'turn'; turn.currentTime = 0; turn.playbackRate = .3; turn.play().then(() => { show(turn); go(); }).catch(() => { stage = 'still'; show(null); }); };
  const back = () => {                                                    // from the hand to the film again, at the same angle
    const to = ((angle % 360 + 360) % 360) / 360 * TURN; stage = 'wait'; turn.playbackRate = 1;
    turn.addEventListener('seeked', () => { turn.play().then(() => { stage = 'turn'; show(turn); }).catch(() => { }); }, { once: true }); turn.currentTime = Math.min(to, TURN - .05);
  };
  land.addEventListener('ended', () => here && stage === 'land' && spin());
  scene(el, {
    near() { const n = small ? '-s' : ''; land.src = base + 'land' + n + '.mp4'; turn.src = base + 'turn' + n + '.mp4'; land.preload = turn.preload = 'auto'; loaded = true; },
    enter() { here = true; landed(1200).then(() => { if (!here) return; hint.classList.toggle('on', !touched); if (stage === 'still') { stage = 'land'; land.currentTime = 0; land.play().then(() => show(land)).catch(() => { stage = 'still'; }); } else { turn.play().catch(() => { }); stage = 'turn'; show(turn); go(); } }); },
    leave() { here = false; held = false; land.pause(); turn.pause(); stop?.(); if (stage === 'land') { stage = 'still'; show(null); } },
  });
  const take = () => { if (stage === 'still' || !loaded) return false; touched = true; hint.classList.remove('on'); if (stage !== 'hand') { if (stage === 'land') { land.pause(); angle = 0; go(); } turn.pause(); for (let i = 0; i < 72; i++) pic(i); stage = 'hand'; speed = 0; const wait = () => { if (stage !== 'hand') return; paint() ? show(drag) : setTimeout(wait, 60); }; wait(); } return true; };
  let px = 0, pt = 0, down = null;      // down: a finger that may still only want to scroll
  const grab = e => { if (!take()) return false; held = true; px = e.clientX; pt = e.timeStamp; speed = 0; hand.setPointerCapture(e.pointerId); hand.classList.add('held'); return true; };
  hand.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary) return; if (e.pointerType === 'mouse') grab(e); else down = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  hand.addEventListener('pointermove', e => { if (down?.id === e.pointerId) { const dx = Math.abs(e.clientX - down.x); if (dx < 6 || dx < Math.abs(e.clientY - down.y)) return; down = null; if (!grab(e)) return; } if (!held) return; const d = -(e.clientX - px) / box.clientWidth * 220, s = Math.max(.008, (e.timeStamp - pt) / 1000); angle += d; speed = clamp(d / s, -500, 500) * .5 + speed * .5; px = e.clientX; pt = e.timeStamp; });
  const drop = () => { held = false; down = null; hand.classList.remove('held'); }; hand.addEventListener('pointerup', drop); hand.addEventListener('pointercancel', drop);
  hand.addEventListener('keydown', e => { const k = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!k || !take()) return; e.preventDefault(); angle += k * 10; speed = 0; });
}
