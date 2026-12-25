// inside.js : the coaster opens in layers; the board turns the part you tap towards you; how it knows that the bottle was lifted.
import { begin, scene, seen, words, sized, up, small, live, film, root } from './page.js';
import { clamp, mix, ease, part, run, clock } from './play.js';
import { $, $$, put } from './touch.js';

begin();
const PICS = new URL('../pics/', import.meta.url).href, D = Math.PI / 180;

/* ---------- 1  the layers ----------
   The camera is so far away that a part moved in space simply moves on the page: transparent pictures, 150 x 84.4 mm each, moved by CSS. */
{
  const AZ = -.36, EL = .52, ORDER = ['disc', 'body', 'button', 'board', 'base'];
  const MOVE = { disc: [0, 46], body: [0, 8], front: [0, 8], button: [-80, 46], board: [0, -42], base: [0, -76], shade: [0, 0] };     // mm along the desk, mm up, when it is open
  const FROM = { disc: 0, button: .10, body: .15, front: .15, board: .20, base: .30, shade: 0 };                                      // one after the other
  const EDGE = { disc: .7826, body: .885, button: .6607, board: .82, base: .80 }, NAME_Y = { disc: -39, body: -13, button: 21, board: 45, base: 72 };          // where the line to the name begins, and its height in mm
  const SHAPE = { disc: [[.218, .472], [.232, .576], [.288, .662], [.48, .747], [.688, .684], [.756, .602], [.783, .502], [.766, .404], [.713, .323], [.519, .237], [.314, .299], [.242, .386]], body: [[.894, .471], [.836, .359], [.753, .149], [.616, .059], [.378, .172], [.185, .19], [.127, .271], [.117, .549], [.305, .863], [.525, .888], [.81, .767], [.883, .649]], button: [[.55, .70], [.68, .70], [.70, .88], [.55, .90]], board: [[.177, .492], [.19, .591], [.318, .816], [.447, .854], [.717, .774], [.814, .675], [.822, .574], [.735, .367], [.583, .267], [.419, .257], [.365, .314], [.232, .377]], base: [[.805, .648], [.793, .558], [.744, .44], [.698, .372], [.627, .303], [.487, .317], [.338, .365], [.214, .459], [.196, .549], [.185, .59], [.273, .765], [.368, .855], [.501, .858], [.69, .795], [.793, .713]] };
  // the button is seen only through its opening in the silver, as long as it is not pulled out of it
  const SLOT = [[.838, 1.24], [.835, 1.253], [.83, 1.259], [.785, 1.2755], [.7797, 1.275], [.7759, 1.2702], [.6016, .8573], [.6011, .8489], [.6033, .8403], [.6077, .8339], [.6103, .8321], [.6547, .8171], [.6595, .8192], [.6613, .8218], [.8371, 1.2332]];
  const flat = (dy, dz) => [dy * Math.sin(AZ), -(dz * Math.cos(EL) + dy * Math.cos(AZ) * Math.sin(EL))], inside = (s, x, y) => { let c = false; for (let i = 0, j = s.length - 1; i < s.length; j = i++) { const [a, b] = s[i], [p, q] = s[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
  const box = $('#layers'), blue = $('.in-blue', box), shut = $('.in-shut', box), stack = $('.in-parts', box), whole = $('.in-stack', box), items = $$('.in-names li', box), tellBox = $('.in-tell', box), tell = words(tellBox), shutter = $('.in-shutter', box), d = innerWidth < 900 ? 's' : 'l', pics = {};
  for (const n of ['shade', 'base', 'board', 'body', 'disc', 'front', 'button']) { const i = pics[n] = new Image(); i.alt = ''; i.width = 1920; i.height = 1080; i.draggable = false; i.src = `${PICS}${d}/parts/${n}.webp`; stack.append(i); }
  let U = 4, W = 0, X = 0, open = live() ? 0 : 1, chosen = null, own = false, tour = 0, stage = 'shut';
  // where a part is now, in mm on the page. The button first comes straight out of the silver, then it floats free
  const at = n => {
    if (n !== 'button') { const e = ease(part(open, FROM[n], FROM[n] + .7)), [x, y] = flat(...MOVE[n]); return [x * e, y * e]; }
    const up = ease(part(open, FROM.body, FROM.body + .7)) * 8, a = ease(part(open, FROM.button, FROM.button + .42)), c = ease(part(open, FROM.button + .30, 1)); return flat(mix(-34 * a, MOVE.button[0], c), mix(up, MOVE.button[1], c));
  };
  sized((w, h) => {
    W = w; const see = Math.max(h, 480), css = getComputedStyle(root), head = parseFloat(getComputedStyle($('#top')).height), m = parseFloat(getComputedStyle($('#layers .in')).paddingLeft), name = (w < 700 && up.matches ? 110 : 142) * Math.max(1, Math.min(w * .0135, see * .026, 21) / 17); let y;
    if (up.matches) { const top = head + 24 + parseFloat(getComputedStyle($('h1', box)).fontSize), low = Math.min(190, .16 * see + 60); U = Math.min((see - top - low - 24) / 160, (w - m - name - 18) / 119); y = top + (see - top - low) / 2; X = 12 + 59.5 * U + Math.max(0, (w - m - 18 - 119 * U - name) / 2); }
    else { U = Math.min((see - head - 44) / 162, .37 * w / 112); y = head + (see - head) / 2; X = Math.max(.5 * w, m + Math.min(.27 * w, 25 * 20) + 50 * U + 26); }
    box.style.setProperty('--u', U.toFixed(3) + 'px'); box.style.setProperty('--x', X.toFixed(1) + 'px'); box.style.setProperty('--bx', (up.matches ? w / 2 : X).toFixed(1) + 'px'); box.style.setProperty('--y', (y - 17 * U).toFixed(1) + 'px'); box.style.setProperty('--below', (y + 90 * U).toFixed(0) + 'px');
    const col = Math.min(X + 64 * U + (up.matches ? 4 : 40), w - m - name); box.style.setProperty('--col', col.toFixed(1) + 'px');
    for (const li of items) { const n = li.dataset.part; li.style.top = (y - 17 * U + NAME_Y[n] * U).toFixed(1) + 'px'; li.style.setProperty('--a', Math.min(X + flat(...MOVE[n])[0] * U + (EDGE[n] - .5) * 150 * U + (n === 'button' ? 10 : -4), col - 26).toFixed(1) + 'px'); }
    draw(); void css;
  });
  function draw() {
    if (up.matches) { const x = (W / 2 - X) * (1 - ease(part(open, 0, .7))); const by = open < .12;      // upright it stands in the middle while it is closed. With a transform the first picture would lose its multiply and show its white ground on the blue, so until it has gone a margin does it
      whole.style.marginLeft = by ? x.toFixed(2) + 'px' : ''; whole.style.transform = !by && x > .05 ? `translate3d(${x.toFixed(2)}px,0,0)` : ''; } else if (whole.style.transform || whole.style.marginLeft) whole.style.transform = whole.style.marginLeft = '';
    const eb = ease(part(open, FROM.body, FROM.body + .7)), b = flat(...MOVE.body);
    for (const n in pics) {
      const p = pics[n]; let [x, y] = at(n); p.style.transform = `translate3d(${(x * U).toFixed(2)}px,${(y * U).toFixed(2)}px,0)`;
      if (n === 'button') { const ox = (b[0] * eb - x) / 150, oy = (b[1] * eb - y) / 84.375; p.style.clipPath = open > FROM.button + .42 ? 'none' : `polygon(${SLOT.map(([a, c]) => `${((a + ox) * 100).toFixed(2)}% ${((c + oy) * 100).toFixed(2)}%`).join(',')})`; }
    }
    pics.shade.style.opacity = 1 - part(open, 0, .12);
  }
  const dim = () => { for (const n in pics) if (n !== 'shade') pics[n].style.opacity = !chosen || (n === 'front' ? 'body' : n) === chosen ? 1 : .28; };
  function choose(n) { if (n === chosen) return; chosen = n; dim(); tell(ORDER.indexOf(n)); for (const li of items) $('button', li).setAttribute('aria-pressed', String(li.dataset.part === n)); }
  if (live()) {
    const names = is => items.forEach((li, i) => { setTimeout(() => li.classList.toggle('on', is && open > .6), is ? i * 230 : 0); });
    let move = null, stop = null, grows = null;
    const to = (k, long, then) => { const a = open; let t = 0; move?.(); if (k < 1) { choose(null); names(false); } move = run(dt => { t += dt / long; open = mix(a, k, clamp(t)); draw(); if (t >= 1) { open = k; draw(); then?.(); return false; } }); };
    const opened = () => { stage = 'open'; names(true); shutter.textContent = 'Close it'; shutter.classList.add('on'); tour = -1.5; };
    const closed = () => { stage = 'closed'; shutter.textContent = 'Open it'; };
    // once, by itself: it stands closed, its light becomes the ground, it opens, the names arrive
    const play = clock(t => {
      if (t > .7 && !grows) grows = blue.animate([{ transform: 'scale(0)' }, { transform: `scale(${(Math.hypot(Math.max(X, W - X, W / 2), box.offsetHeight) / 50).toFixed(2)})` }], { duration: 1000, easing: 'cubic-bezier(.6,.05,.25,1)', fill: 'forwards' });
      if (t > .25) { stack.classList.add('on'); stack.style.opacity = part(t, .25, .7); }          // the parts, still together, lie exactly over the picture
      if (t > 1.72 && stage === 'shut') { stage = 'opening'; box.dataset.ground = 'silver'; shut.style.transition = 'opacity .5s'; shut.style.opacity = 0; }
      open = part(t, 2.0, 4.0); if (open > 0) draw();
    }, { long: 4.0, done: () => { grows?.cancel(); shut.style.visibility = 'hidden'; opened(); } });
    const all = Promise.all([$('img', shut), ...Object.values(pics)].map(i => i.decode().catch(() => { })));
    const loop = dt => { if (stage === 'open' && !own && !held) { tour += dt; const i = Math.floor(tour / 3.4); if (tour >= 0) choose(ORDER[i % 5]); } };
    seen(box, is => { stop?.(); stop = is ? run(loop) : null; if (stage === 'shut' || stage === 'opening') is ? all.then(() => play.running || stage === 'open' || play.play()) : play.pause(); });
    for (const li of items) $('button', li).addEventListener('click', () => { own = true; choose(li.dataset.part); });
    const toggle = is => { own = false; if (is) { stage = 'opening'; to(1, 1.7, opened); } else { stage = 'closing'; to(0, 1.3, closed); } };
    shutter.addEventListener('click', () => toggle(stage === 'closed' || stage === 'closing'));
    // tap a part; with a mouse the black disc can be pulled up and pushed down
    const grab = document.createElement('div'); grab.className = 'in-grab'; $('.in-stack', box).append(grab); let held = false, y0 = 0, k0 = 0, far = 0;
    const hit = e => { const r = shut.parentNode.getBoundingClientRect(), x = (e.clientX - r.left) / U, y = (e.clientY - r.top) / U; for (const n of ['button', 'disc', 'body', 'board', 'base']) { const v = at(n); if (inside(SHAPE[n], (x - v[0]) / 150 + .5, (y - v[1]) / 84.375 + .5)) return n; } return null; };
    grab.addEventListener('pointermove', e => {
      if (held) { const dy = e.clientY - y0; far = Math.max(far, Math.abs(dy)); if (far > 5) { move?.(); choose(null); open = clamp(k0 - dy / (U * 62)); if (open < .9) names(false); draw(); } return; }
      if (e.pointerType !== 'mouse') return; const n = hit(e); grab.classList.toggle('over', !!n); if (n && stage === 'open') { own = true; choose(n); }
    });
    grab.addEventListener('pointerdown', e => { far = 0; y0 = e.clientY; k0 = open; if (e.pointerType === 'mouse' && !e.button && hit(e) && /open|closed/.test(stage)) { held = true; grab.setPointerCapture(e.pointerId); } });
    grab.addEventListener('pointerup', e => { if (held && far > 5) { held = false; const o = open > .5; stage = o ? 'opening' : 'closing'; to(o ? 1 : 0, .7, o ? opened : closed); return; } held = false; const n = hit(e); if (!n) return; if (stage === 'closed') toggle(true); else if (stage === 'open') { own = true; choose(n); } });
    grab.addEventListener('pointercancel', () => { held = false; });
  } else box.dataset.ground = 'silver';
}

/* ---------- 2  the board: the camera of the film, so that a name can stay on its part ---------- */
if (live()) {
  const FROM = -28, TURN = 12, HALF = 45.5, N = 2.84;                     // the film looks from 28 degrees left of the button at 0 s; one turn takes 12 s
  const PARTS = [['One of sixteen lights', 26.2, -38.6, 1.4], ['Bottle sensor', 0, 0, .8], ['Bluetooth and Wi-Fi', -25.2, 25.2, 3.1], ['USB-C', 0, 42.8, 3.2], ['Button', 0, -40.2, 3.3], ['Vibration motor', -25, -17, 3.5], ['Speaker', 25, -20, 3]];
  const EDGE = Array.from({ length: 73 }, (_, i) => { const a = i * 5 * D, p = v => Math.sign(v) * Math.abs(v) ** (2 / N); return ['', HALF * p(Math.cos(a)), HALF * p(Math.sin(a)), 0]; });
  const where = ([, x, y, z], turned) => {                                // -> 0 to 1 across and down, and how far back
    const a = (FROM + turned) * D, e = 38 * D, d = 372, c = [d * Math.sin(a) * Math.cos(e), -1 - d * Math.cos(a) * Math.cos(e), d * Math.sin(e)], f = [-c[0] / d, (-1 - c[1]) / d, -c[2] / d], n = Math.hypot(f[0], f[1]), r = [f[1] / n, -f[0] / n], u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const q = [x - c[0], y - c[1], z + 7 - c[2]], k = 92 / 36 / (q[0] * f[0] + q[1] * f[1] + q[2] * f[2]); return [.5 + k * (q[0] * r[0] + q[1] * r[1]), .5 - k * 4 / 3 * (q[0] * u[0] + q[1] * u[1] + q[2] * u[2]), (x * f[0] + y * f[1]) / n];
  };
  const rim = (at, turned, low) => { let y = low ? 0 : 1, a = where(EDGE[0], turned); for (let i = 1; i < EDGE.length; i++) { const b = where(EDGE[i], turned); if ((a[0] - at) * (b[0] - at) <= 0 && a[0] !== b[0]) y = Math[low ? 'max' : 'min'](y, a[1] + (b[1] - a[1]) * (at - a[0]) / (b[0] - a[0])); a = b; } return y; };      // the far edge of the board over a place, or the near one under it
  // the turn at which a part stands at the back or in front, a little before it gets there: the film goes on slowly
  const best = PARTS.map(p => { if (!p[1] && !p[2]) return null; let hi = 0, lo = 0; for (let a = 0; a < 360; a += 2) { const z = where(p, a)[2]; if (z > where(p, hi)[2]) hi = a; if (z < where(p, lo)[2]) lo = a; } return [hi, lo].map(a => (a + 350) % 360); });
  const box = $('#board'), v = $('video', box), note = $('.bo-note', box), label = $('span', note), hits = $('.bo-hits', box), names = $$('.bo-names button', box), bars = names.map(b => $('i', b)), tell = words($('.bo-tell', box)), STAY = 4.2, SLOW = .3;
  v.dataset.src += (small || innerWidth < 900 ? '-s' : '') + '.mp4'; const f = film(v);
  const exact = 'requestVideoFrameCallback' in v; let time = 0, now = -1, own = false, left = 0, rate = SLOW, set = SLOW, there = 0, stop = null, half = 60, fw = 1, fh = 1, fx = 0, w = 1; const look = (n, m) => { time = m.mediaTime; v.requestVideoFrameCallback(look); }; if (exact) v.requestVideoFrameCallback(look);
  const measure = () => { const b = $('.bo-film', box); fw = b.offsetWidth; fh = b.offsetHeight; fx = b.offsetLeft; w = root.clientWidth; const n = $('.bo-names', box); if (up.matches) box.style.setProperty('--rows', n.offsetHeight + parseFloat(getComputedStyle(n).bottom) + 'px'); half = label.offsetWidth / 2; }; sized(() => { measure(); setTimeout(measure, 400); });
  function choose(i) {
    now = i; there = 0; note.classList.remove('on'); tell(i); names.forEach((b, k) => { b.setAttribute('aria-pressed', String(k === i)); if (k !== i) bars[k].style.transform = ''; });
    const a = time / TURN * 360, b = best[i]; left = b ? Math.min(...b.map(x => (x - a + 360) % 360)) : 25; setTimeout(() => { label.textContent = PARTS[i][0]; half = label.offsetWidth / 2; }, 300); last = time;
  }
  let last = 0, low = false;
  const loop = dt => {
    if (!exact) time = v.currentTime; if (now < 0) return; const step = ((time - last) + TURN) % TURN; last = time; if (step < 6) left = Math.max(0, left - step * 30);
    // runs up, comes in long and soft, then goes on slowly
    const want = left > .5 ? Math.min(5, SLOW + left / 30 * 2.4) : SLOW; rate += (want - rate) * (1 - Math.exp(-dt * (want > rate ? 5 : 12))); if (Math.abs(rate - set) > set * .14 || (want === SLOW && set !== SLOW && rate < SLOW * 1.1)) { set = want === SLOW && rate < SLOW * 1.1 ? SLOW : Math.round(rate * 20) / 20; try { v.playbackRate = set; } catch { } }
    if (left < 14 || there) there += dt;
    const p = PARTS[now], a = time / TURN * 360, [x, y, z] = where(p, a); if (there <= .15) { low = z < -8; note.classList.toggle('low', low); }
    const sx = clamp(x * fw + fx, half + 20, w - half - 20) - fx - x * fw, at = [x, x + (sx - half) / fw, x + (sx + half) / fw].map(q => rim(q, a, low));      // the words keep clear of the board with their whole width
    const edge = low ? Math.max(at[0] + .035, y) : Math.min(at[0], y), end = (low ? Math.max(edge, at[1] + .02, at[2] + .02) : Math.min(edge, at[1], at[2])) * fh, gap = Math.max(18, fh * .045), long = Math.abs(y * fh - end), ink = Math.abs(y - edge) * fh;
    note.style.transform = `translate3d(${(x * fw).toFixed(1)}px,${(y * fh).toFixed(1)}px,0)`; note.style.setProperty('--l', (long + gap).toFixed(1) + 'px'); note.style.setProperty('--in', Math.max(0, ink - 1).toFixed(1) + 'px'); note.style.setProperty('--dx', sx.toFixed(1) + 'px'); note.classList.toggle('on', there > .15);
    bars[now].style.transform = `scaleX(${(own ? 1 : clamp(there / STAY)).toFixed(3)})`; if (!own && there > STAY) choose((now + 1) % PARTS.length);
  };
  names.forEach((b, i) => b.addEventListener('click', () => { own = true; choose(i); }));
  hits.addEventListener('click', e => { const r = hits.getBoundingClientRect(), a = time / TURN * 360; let n = -1, d = 90; PARTS.forEach((p, i) => { const [x, y] = where(p, a), q = Math.hypot(x * fw - (e.clientX - r.left), y * fh - (e.clientY - r.top)); if (q < d) { d = q; n = i; } }); if (n >= 0) { own = true; choose(n); } });
  scene(box, { near() { f.load(); for (const i of $$('[data-src]', $('.bo-tell', box))) { i.loading = 'eager'; i.src = `${PICS}near/${i.dataset.src}.webp`; } }, enter() { if (now < 0) setTimeout(() => { if (now < 0) choose(0); }, 900); } });
  seen(box, is => { stop?.(); if (is) { f.play(); v.playbackRate = set; stop = run(loop); } else { stop = null; f.pause(); } });
} else for (const i of $$('.bo-tell [data-src]')) i.src = `${PICS}near/${i.dataset.src}.webp`;

/* ---------- 3  how it knows: the film leads, the unseen light and the words follow its seconds ---------- */
if (live()) {
  const box = $('#knows'), v = $('video', box), svg = $('svg', box), tell = words($('.kn-tell', box)); let stop = null, phase = 0, first = true;
  svg.innerHTML = '<defs><linearGradient id="kn-ray" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="966" y2="470"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
  v.dataset.src += (small || innerWidth < 900 ? '-s' : '') + '.mp4'; const f = film(v);
  const ray = [-80, -48, -16, 16, 48, 80].map((x, i) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); l.setAttribute('x1', 480 + x); l.setAttribute('x2', 480 + x); l.setAttribute('y1', 966); l.back = i % 2 === 1; svg.append(l); return l; });
  const RISE = [820, 808, 788, 752, 696, 612, 496, 470], foot = t => { const k = clamp((t - 4) * 10, 0, 7), i = Math.min(6, Math.floor(k)); return RISE[i] + (RISE[i + 1] - RISE[i]) * (k - i); };      // where the bottle ends in the film, every tenth of a second from 4 s: the light goes no further
  const loop = dt => {
    if (first) { if (box.matches('.wait,.opening')) return; first = false; f.play(0); }      // the lifting starts when the chapter is open, not before
    const t = v.currentTime; phase += dt * 60; tell(t < 4.2 ? 0 : t < 7.75 ? 1 : 2); svg.classList.toggle('on', t > 1.75 && t < 6.9);
    const gone = t > 4.05; for (const l of ray) { put(l, 'class', l.back && !gone ? 'back' : ''); put(l, 'y2', foot(t).toFixed(0)); l.style.opacity = l.back && gone ? 0 : 1; l.style.strokeDashoffset = (l.back && !gone ? phase : -phase).toFixed(1); }
  };
  scene(box, { near() { f.load(); } });
  seen(box, is => { stop?.(); if (is) { if (!first) f.play(); stop = run(loop); } else { stop = null; f.pause(); } });
}
