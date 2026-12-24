// more.js : the explanation. Things rise once, numbers count once, clips play only while they are seen.
const root = document.documentElement, early = document.getElementById('early'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, more = document.getElementById('more');
root.classList.add('js');
for (const box of document.querySelectorAll('.paper ul,.paper ol,.list,.apps')) [...box.children].forEach((e, i) => e.style.setProperty('--n', i % 5));
const see = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) {
  see.unobserve(e.target); e.target.classList.add('in');
  const c = e.target.querySelector('[data-count]'); if (c && !calm) { const to = +c.dataset.count, dot = to % 1 ? 1 : 0, t0 = performance.now();
    const go = t => { const k = Math.min(1, (t - t0) / 1400); c.textContent = (to * (1 - (1 - k) ** 4)).toFixed(dot); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }
} }, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.paper .rise').forEach(e => see.observe(e));
const play = new IntersectionObserver(list => { for (const e of list) { const v = e.target; if (e.isIntersecting && !calm) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); } }, { threshold: .35 });
document.querySelectorAll('.paper video[data-src]').forEach(v => play.observe(v));
const edge = more.querySelector('.edge'), stack = more.querySelector('.stack'), pic = more.querySelector('#inside'), part = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
let asked = false; const draw = () => { asked = false; const H = innerHeight, a = more.getBoundingClientRect();
  const foot = r => r.top < H && r.bottom > H - 40; root.toggleAttribute('data-sheet', foot(a) || foot(early.getBoundingClientRect())); const over = r => r.top < 60 && r.bottom > 60; if (over(a) || over(early.getBoundingClientRect())) root.dataset.paper = 'day'; else delete root.dataset.paper;
  if (a.top > H || a.bottom < 0) return;
  const e = edge.getBoundingClientRect(), k = calm ? .5 : part(e.top + e.height / 2, H * .95, H * .12); edge.style.setProperty('--x', (k * 100).toFixed(2) + '%');
  const p = pic.getBoundingClientRect(), o = calm ? 1 : part(p.top, H * .35, -H * .45); stack.style.setProperty('--o', (o * o * (3 - 2 * o)).toFixed(4)); };
const ask = () => { if (!asked) { asked = true; requestAnimationFrame(draw); } }; addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); draw();

// A day at the desk, 09:00 to 13:00: once without the coaster, once with it. The clock runs when it is seen.
const digits = m => (String(9 + Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m) % 60).padStart(2, '0')).replace(/\d/g, '<s>$&</s>');
for (const desk of document.querySelectorAll('.desk')) {
  const hour = desk.querySelector('.hour'), sips = desk.querySelector('b'), v = desk.querySelector('video'), last = +desk.dataset.day; hour.innerHTML = digits(240); if (calm) { if (v) { v.preload = 'auto'; v.currentTime = 3; } continue; }
  let id = 0, t0 = 0, round = 0, seen = false; hour.innerHTML = digits(0); sips.textContent = 0;
  if (v) {        // from 2.6 s on the film can begin again: every round is one hour
    const tick = () => { const t = v.currentTime, k = Math.max(0, Math.min(1, (t - 2) / 2.2)); if (round < 4) { hour.innerHTML = digits(60 * round + 60 * k); if (t > 7.9 && +sips.textContent === round) sips.textContent = round + 1; } id = seen ? requestAnimationFrame(tick) : 0; };
    v.addEventListener('ended', () => { round = Math.min(4, round + 1); v.currentTime = 2.7; v.play().catch(() => {}); });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { v.play().catch(() => {}); if (!id) tick(); } else v.pause(); }, { threshold: .4 }).observe(desk);
  } else { const tick = now => { const k = Math.min(1, (now - t0) / 7000); hour.innerHTML = digits(240 * k); if (k < 1) requestAnimationFrame(tick); };
    new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); t0 = performance.now(); requestAnimationFrame(tick); } }, { threshold: .4 }).observe(desk); }
}
