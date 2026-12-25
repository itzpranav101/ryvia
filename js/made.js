// made.js : #metal, the surface from the milling machine to the finished one. #inside, the coaster opens layer by layer. #theapp, one page after the other.
import { calm, clamp, clock, ease, landed, part, run, scene } from '../kit/play.js';
import { $, $$, small, steps } from './touch.js';

function metal() {
  const box = $('#metal'), edge = $('.edge', box), push = $('.push', edge), [blasted, milled] = $$('.wipe', edge), line = $('i', edge); let wide = 1, a = 0, b = 0, held = false, want = 1, stop = null;
  new ResizeObserver(([e]) => { wide = e.contentRect.width; }).observe(edge);
  // two sheets lie over the finished one: each is pushed to the right while its picture is pushed back, so only its edge moves
  const wipe = (w, p) => { w.style.transform = `translateX(${(p * 100).toFixed(3)}%)`; w.firstChild.style.transform = `translateX(${(-p * 100).toFixed(3)}%)`; w.style.visibility = p >= 1 ? 'hidden' : ''; };
  const show = (m, f, lead) => { a = m; b = f; wipe(milled, m); wipe(blasted, f); const p = lead; line.style.opacity = (clamp(Math.min(p, 1 - p) * 14) * .9).toFixed(3); line.style.transform = `translateX(${(p * wide).toFixed(1)}px)`; };
  const step = n => { if (box.dataset.step !== n) box.dataset.step = n; };
  if (calm.matches) return;
  const c = clock(t => {
    const m = ease(part(t, .9, 3.1)), f = ease(part(t, 3.7, 6)); show(m, f, m < 1 ? m : f); step(t > 4.3 ? '2' : t > 1.5 ? '1' : '0');
  }, { long: 7.4, el: box });
  const zoom = push.animate([{ transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 7400, easing: 'cubic-bezier(.33,1,.68,1)', fill: 'both' }); zoom.pause();      // the browser does this one by itself
  show(0, 0, 0); step('0');
  scene(box, { share: .5, enter() { box.classList.add('in'); zoom.currentTime = 0; zoom.play(); c.play(0); }, leave() { zoom.pause(); zoom.currentTime = 0; c.pause(); stop?.(); stop = null; show(0, 0, 0); step('0'); } });
  // in the hand: finished on the left of the line, milled on the right, a strip of the blasted one between
  let p = 1; const follow = () => { stop ||= run(dt => { p += (want - p) * (1 - Math.exp(-dt * 14)); const band = .16 * Math.sin(Math.PI * clamp(p)); show(clamp(p + band / 2), clamp(p - band / 2), clamp(p - band / 2)); if (!held && Math.abs(want - p) < 5e-4) { stop = null; return false; } }, box); };
  const to = v => { if (c.running || !stop) p = b; c.pause(); zoom.finish(); step('2'); want = clamp(v); edge.setAttribute('aria-valuenow', Math.round(want * 100)); follow(); }, at = e => to((e.clientX - edge.getBoundingClientRect().left) / wide);
  let from = null; const grab = e => { from = null; held = true; edge.setPointerCapture(e.pointerId); at(e); };      // a finger has it once it goes sideways: scrolling past moves nothing
  edge.addEventListener('pointerdown', e => { if (e.button) return; if (e.pointerType === 'mouse') grab(e); else from = { x: e.clientX, y: e.clientY }; });
  edge.addEventListener('pointermove', e => { if (from) { const dx = Math.abs(e.clientX - from.x); if (dx < 6 || dx < Math.abs(e.clientY - from.y)) return; grab(e); } else if (held) at(e); });
  for (const n of ['pointerup', 'pointercancel']) edge.addEventListener(n, () => { from = null; if (held) { held = false; to(want > .93 ? 1 : want < .07 ? 0 : want); } });
  edge.addEventListener('keydown', e => { const n = steps(e); if (n === null) return; e.preventDefault(); to(n === 'min' ? 0 : n === 'max' ? 1 : want + n * .1); });
}

function inside() {
  const box = $('#inside'), [base, board, shell, disc, front] = $$('.stack img', box), says = $$('dl > div', box), of = [[disc], [shell, front], [board], [base]];
  const tell = i => says.forEach((s, j) => { s.classList.toggle('now', i === j); for (const e of of[j]) e.classList.toggle('dim', i !== j); });      // .now: phones show one sentence at a time, and the others of the four parts step back
  const upright = matchMedia('(max-width:899px) and (max-aspect-ratio:1/1)'), press = () => { for (const s of says) $('button', s).disabled = !upright.matches; }; press(); upright.addEventListener('change', press);      // in a wide window all the sentences stand there: nothing to press
  let waits = []; says.forEach((s, i) => $('button', s).addEventListener('click', () => { waits.forEach(clearTimeout); says.forEach(x => x.classList.add('on')); box.classList.add('rest'); tell(i); })); tell(0); if (calm.matches) return;
  const E = 'cubic-bezier(.33,0,.12,1)', moves = [[disc, [[0, -47, .5, 1.5]]], [shell, [[0, -9, 1.6, 1.3]]], [front, [[0, -9, 1.6, 1.3]]], [board, [[0, 21, 2.6, 1.3]]], [base, [[0, 21, 2.6, 1.2], [21, 44, 3.8, 1.3]]]], END = 5.4;
  const all = moves.map(([el, list]) => {
    const f = [{ transform: 'translateY(0%)', offset: 0, easing: 'linear' }]; for (const [y0, y1, at, long] of list) f.push({ transform: `translateY(${y0}%)`, offset: at / END, easing: E }, { transform: `translateY(${y1}%)`, offset: (at + long) / END, easing: 'linear' });
    f.push({ transform: `translateY(${list.at(-1)[1]}%)`, offset: 1 }); const a = el.animate(f, { duration: END * 1000, fill: 'both' }); a.pause(); return a;
  });
  const float = $('.float', box).animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-1.6%)' }], { duration: 3600, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }); float.pause();
  scene(box, { share: .5,
    enter() { box.classList.add('in'); for (const a of all) { a.currentTime = 0; a.play(); } waits = [.7, 1.8, 2.8, 4].map((t, i) => setTimeout(() => { says[i].classList.add('on'); tell(i); }, t * 1000)); waits.push(setTimeout(() => float.play(), END * 1000), setTimeout(() => { tell(0); box.classList.add('rest'); }, 6400)); },
    leave() { waits.forEach(clearTimeout); for (const a of all) { a.pause(); a.currentTime = 0; } float.cancel(); says.forEach(s => s.classList.remove('on')); box.classList.remove('rest'); tell(0); } });
}

function app() {
  const box = $('#theapp'), clips = $$('video', box), names = $$('.pages button', box); let now = 0, on = false, bar = null, wait = 0;
  const load = i => { const v = clips[i]; if (!v.src && !calm.matches) v.src = `clips/${v.dataset.clip}${small() ? '-s' : ''}.mp4`; return v; };
  const mark = () => names.forEach((b, i) => b.toggleAttribute('aria-current', i === now)) || names[now].setAttribute('aria-current', 'true');
  function go(i, by = 1) {
    const from = clips[now], to = clips[i]; clearTimeout(wait); bar?.cancel(); bar = null; mark(now = i);
    if (from !== to) { from.pause(); if (!calm.matches) { const o = { duration: 760, easing: 'cubic-bezier(.3,0,.1,1)' }; from.style.zIndex = 0; to.style.zIndex = 1; from.animate([{ transform: 'none', visibility: 'visible' }, { transform: `translateX(${-28 * by}%)`, visibility: 'visible' }], o); to.animate([{ transform: `translateX(${100 * by}%)` }, { transform: 'none' }], o); } from.classList.remove('on'); }
    to.classList.add('on'); if (calm.matches) return; load(i); load((i + 1) % clips.length); to.currentTime = 0;
    if (on) wait = setTimeout(() => { to.play().catch(() => { }); }, from === to ? 0 : 420);
  }
  clips.forEach((v, i) => {
    v.addEventListener('playing', () => { if (i !== now) return; const long = ((v.duration || 5) - v.currentTime) * 1000 + 700; bar?.cancel(); bar = names[i].animate([{ transform: `scaleX(${(v.currentTime / ((v.duration || 5) + .7)).toFixed(3)})` }, { transform: 'scaleX(1)' }], { duration: long, pseudoElement: '::after', fill: 'forwards' }); });
    v.addEventListener('ended', () => { if (on && i === now) wait = setTimeout(() => go((i + 1) % clips.length), 700); });
  });
  box.addEventListener('aside', () => bar?.pause());      // (kit/play.js holds the clip as well)
  names.forEach((b, i) => b.addEventListener('click', () => { if (i !== now) go(i, i > now ? 1 : -1); })); clips[0].classList.add('on');
  scene(box, { share: .5, near() { for (const v of clips) v.poster = `clips/${v.dataset.clip}.webp`; load(0); },
    enter() { box.classList.add('in'); if (calm.matches) return; on = true; landed(1200).then(() => { if (on) go(now); }); }, leave() { on = false; clearTimeout(wait); bar?.cancel(); clips.forEach(v => v.pause()); } });
}
export function init() { for (const f of [metal, inside, app]) try { f(); } catch (e) { console.error(f.name, e); } }
