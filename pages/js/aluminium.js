// aluminium.js : the light travels by itself; one edge goes through its four steps; the same edge at night.
import { begin, scene, seen, words, sized, up, small, live } from './page.js';
import { atRest, clamp, mix, ease, run, clock } from './play.js';
import { $, $$, steps, put } from './touch.js';

begin();
const PICS = new URL('../pics/', import.meta.url).href;

/* ---------- 1  thirteen pictures of the light, laid into one another ---------- */
if (live()) {
  const box = $('#silver'), canvas = $('canvas', box), hand = $('.al-hand', box), cx = canvas.getContext('2d', { alpha: false }), N = 13;
  let maps = [], set = '', p = 0, drawn = -1, t = 0, want = null, idle = 9, vx = 0, stop = null;
  const load = () => {
    const name = up.matches ? 'ridge-up' : 'ridge', d = small ? 's' : 'l', key = d + name; if (key === set) return; set = key; maps = []; drawn = -1; canvas.style.visibility = 'hidden';
    const shape = up.matches ? 2012 / 1640 : .7, W = Math.min(Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)), up.matches ? 1300 : 1920), H = Math.round(W * shape); canvas.width = W; canvas.height = H;
    // in this order, so that the light can start to move after the first few
    const order = [...Array(N).keys()]; let i = 0;
    const next = async () => { while (i < N && key === set) { const n = order[i++]; try { const b = await (await fetch(`${PICS}${d}/${name}/${String(n).padStart(2, '0')}.webp`)).blob(); await atRest(); const m = await createImageBitmap(b, { resizeWidth: W, resizeHeight: H, resizeQuality: 'high' }); if (key === set) maps[n] = m; else m.close(); } catch { return; } } };
    next(); next(); next();
  };
  const ready = () => { let n = 0; while (maps[n]) n++; return n - 1; };
  const draw = () => {
    const last = ready(); if (last < 1) return; const q = Math.min(p, last); if (Math.abs(q - drawn) < .004) return; drawn = q; const a = Math.min(Math.floor(q), last - 1), k = q - a;
    cx.globalAlpha = 1; cx.drawImage(maps[a], 0, 0, canvas.width, canvas.height); if (k > .004) { cx.globalAlpha = k; cx.drawImage(maps[a + 1], 0, 0, canvas.width, canvas.height); }
    if (canvas.style.visibility) canvas.style.visibility = '';
  };
  const loop = dt => {
    idle += dt; const full = ready() === N - 1;
    if (want !== null && idle > 2.5) { t = Math.acos(clamp(1 - 2 * p / (N - 1), -1, 1)) / Math.PI * 5; want = null; }          // left alone: it goes on from where it is
    if (want === null) { if (full) t += dt; p = (N - 1) * (.5 - .5 * Math.cos(t / 5 * Math.PI)); } else p += (want - p) * (1 - Math.exp(-dt * 7));
    draw(); const v = String(Math.round(p / (N - 1) * 100)); if (v !== hand.ariaValueNow && document.activeElement === hand) hand.setAttribute('aria-valuenow', v);
  };
  const to = x => { want = clamp(x) * (N - 1); idle = 0; };
  hand.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) to(e.clientX / innerWidth); });
  hand.addEventListener('pointerdown', e => to(e.clientX / innerWidth));
  hand.addEventListener('keydown', e => { const s = steps(e); if (s === null || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key.startsWith('Page')) return; e.preventDefault(); to(s === 'min' ? 0 : s === 'max' ? 1 : (want ?? p) / (N - 1) + s * .08); });
  sized(load); up.addEventListener('change', load);
  seen(box, is => { stop?.(); stop = is ? run(loop) : null; });
}

/* ---------- 2  machined, blasted, polished, anodised ---------- */
if (live()) {
  const box = $('#made'), lays = $$('.lay', box), line = $('.al-line', box), knob = $('.al-knob', box), pull = $('.al-pull', box), names = $$('.al-row button', box), bars = names.map(b => $('i', b)), big = words($('.al-big', box)), tell = words($('.al-tell', box)), NAME = names.map(b => b.firstChild.textContent);
  let v = 0, W = innerWidth, wide = W, edge = 40, now = 0, go = null, play = null, done = false;                    // v: 0 machined ... 3 anodised, between them the line is on its way
  sized(w => { W = w; wide = lays[0].offsetWidth; edge = Math.min(w * .08, 60); show(); });
  function show() {
    const at = clamp(Math.ceil(v) - 1, 0, 2), r = v - at, q = r <= 0 ? 0 : r >= 1 ? 1 : clamp(.5 + (r - .5) * W / wide);      // the pair that meets at the line, and how much of the new picture is seen: it may be wider than the window
    lays.forEach((l, i) => {
      if (i > 3) return; const is = i === at ? r < .9995 : i === at + 1 ? r > .0005 : false; put(l, 'data-i', String(i)); l.toggleAttribute('data-on', is); if (!is) return;
      const x = i === at + 1 ? (q - 1) * 100 : 0; l.style.transform = x ? `translate3d(${x.toFixed(3)}%,0,0)` : ''; l.firstElementChild.style.transform = x ? `translate3d(${(-x).toFixed(3)}%,0,0)` : '';
    });
    line.style.transform = `translate3d(${(r * W).toFixed(1)}px,0,0)`; line.style.opacity = clamp(Math.min(r, 1 - r) * 14).toFixed(2);
    knob.style.transform = `translate3d(${clamp(r * W, edge, W - edge).toFixed(1)}px,0,0)`;
    bars.forEach((b, i) => { b.style.transform = `scaleX(${(i === 0 ? (play?.running ? clamp(play.t / 1.1) : 1) : clamp(v - i + 1)).toFixed(3)})`; });
    const n = v < .5 ? 0 : v < 1.5 ? 1 : v < 2.5 ? 2 : 3; if (n !== now) { now = n; big(n); tell(n); names.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); }
    put(knob, 'aria-valuenow', v.toFixed(1)); put(knob, 'aria-valuetext', NAME[n]);
  }
  const lit = is => lays[4].toggleAttribute('data-on', is);
  // it plays once by itself: stands, the line goes across, stands ... and at the end the light comes on
  const REST = 1.15, WAY = 1.45, LONG = REST + 3 * (REST + WAY);
  play = clock(t => { const s = (t - REST) / (REST + WAY), i = clamp(Math.floor(s), 0, 2); v = t < REST ? 0 : i + ease(clamp((s - i) * (REST + WAY) / WAY)); show(); if (t > LONG - REST + .2) lit(true); }, { long: LONG, done: () => { done = true; v = 3; show(); lit(true); knob.classList.add('on'); } });
  const take = () => { done = true; play.pause(); go?.(); go = null; lit(false); knob.classList.add('on'); };
  const glide = (to, fast = 1.1) => { const a = v; let k = 0; const long = fast * (.55 + .45 * Math.min(2, Math.abs(to - a))); go?.(); go = run(dt => { k += dt / long; v = mix(a, to, ease(clamp(k))); if (k >= 1) { v = to; show(); if (to === 3) lit(true); go = null; return false; } show(); }); };
  names.forEach((b, i) => b.addEventListener('click', () => { take(); glide(i); }));
  // by hand: the line goes where the finger is
  let held = false, base = 2, aim = 0;
  // a finger has it once it goes sideways: scrolling past moves nothing
  let wait = null; const down = e => { if (e.button) return; if (e.pointerType === 'mouse') grab(e); else wait = { x: e.clientX, y: e.clientY }; };
  const grab = e => { wait = null; const x = e.clientX / W; take(); held = true; base = clamp(Math.ceil(v) - 1, 0, 2); if (v === Math.round(v) && v > 0 && v < 3 && x < .5) base = v; aim = base + clamp(x); e.currentTarget.setPointerCapture(e.pointerId); go = run(dt => { v += (aim - v) * (1 - Math.exp(-dt * 16)); show(); return held; }); };
  const move = e => { if (wait) { const a = Math.abs(e.clientX - wait.x); if (a < 6 || a < Math.abs(e.clientY - wait.y)) return; grab(e); } if (held) aim = base + clamp(e.clientX / W, .0, 1); };
  const drop = e => { if (wait) { wait = null; if (e.type === 'pointerup') { grab(e); held = false; glide(Math.round(aim), .7); } return; } if (!held) return; held = false; const r = v - base; glide(base + (r > .5 ? 1 : 0), .7); };
  for (const n of [knob, pull]) { n.addEventListener('pointerdown', down); n.addEventListener('pointermove', move); n.addEventListener('pointerup', drop); n.addEventListener('pointercancel', drop); }
  knob.addEventListener('keydown', e => { const s = steps(e); if (s === null || e.key.startsWith('Page')) return; e.preventDefault(); take(); v = s === 'min' ? 0 : s === 'max' ? 3 : clamp(Math.round((v + s * .1) * 10) / 10, 0, 3); show(); if (v === 3) lit(true); });
  scene(box, { near() { $$('img', box).forEach(i => { i.loading = 'eager'; }); }, enter() { if (done) return; Promise.all(lays.slice(0, 2).map(l => $('img', l).decode().catch(() => { }))).then(() => { if (!done && !held) play.play(0); }); }, leave() { if (play.running) { play.pause(); v = 0; lit(false); show(); } } });
}

/* ---------- 3  at night: five colours, one after the other, until one is chosen ---------- */
if (live()) {
  const box = $('#night'), dark = $('.al-dark', box), first = $('picture', dark), dots = $$('.al-dots button', box), list = [first]; let now = 0, own = false, stop = null, t = 0;
  const get = i => list[i] ||= (() => { const p = first.cloneNode(true); p.removeAttribute('data-on'); for (const s of $$('source', p)) s.srcset = s.srcset.replace('-0.webp', `-${i}.webp`); const m = $('img', p); m.loading = 'eager'; m.src = m.getAttribute('src').replace('-0.webp', `-${i}.webp`); dark.append(p); return p; })();
  const pick = i => { if (i === now) return; const p = get(i), old = now; now = i; dots.forEach((d, k) => d.setAttribute('aria-pressed', String(k === i))); $('img', p).decode().catch(() => { }).then(() => { if (now !== i) return; dark.append(p); void p.offsetWidth; list.forEach((q, k) => { if (q && k !== i && k !== old) q.removeAttribute('data-on'); }); p.toggleAttribute('data-on', true); setTimeout(() => { if (now === i) list.forEach((q, k) => { if (q && k !== i) q.removeAttribute('data-on'); }); }, 1600); }); };
  dots.forEach((d, i) => d.addEventListener('click', () => { own = true; pick(i); }));
  scene(box, { near() { $('img', first).loading = 'eager'; } });
  seen(box, is => { stop?.(); stop = is && !own ? run(dt => { if (own) return false; t += dt; if (t > 3.4) { t = 0; pick((now + 1) % dots.length); } }) : null; if (is && !own) get(1); });
}
