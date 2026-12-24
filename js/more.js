// more.js : the explanation. Things rise once, numbers count once, clips play only while they are seen.
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, more = document.getElementById('more');
root.classList.add('js');
for (const box of more.querySelectorAll('ul,ol,.list,.apps')) [...box.children].forEach((e, i) => e.style.setProperty('--n', i % 5));
const see = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) {
  see.unobserve(e.target); e.target.classList.add('in');
  const c = e.target.querySelector('[data-count]'); if (c && !calm) { const to = +c.dataset.count, dot = to % 1 ? 1 : 0, t0 = performance.now();
    const go = t => { const k = Math.min(1, (t - t0) / 1400); c.textContent = (to * (1 - (1 - k) ** 4)).toFixed(dot); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }
} }, { rootMargin: '0px 0px -8% 0px' });
more.querySelectorAll('.rise').forEach(e => see.observe(e));
const play = new IntersectionObserver(list => { for (const e of list) { const v = e.target; if (e.isIntersecting && !calm) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); } }, { threshold: .35 });
more.querySelectorAll('video').forEach(v => play.observe(v));
const run = more.querySelector('.day-run'), hour = more.querySelector('.hour'), edge = more.querySelector('.edge'), stack = more.querySelector('.stack'), pic = more.querySelector('#inside'), part = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
let asked = false; const draw = () => { asked = false; const H = innerHeight, a = more.getBoundingClientRect();
  if (a.top < 60 && a.bottom > 60) root.dataset.paper = 'day'; else delete root.dataset.paper;
  if (a.top > H || a.bottom < 0) return;
  const e = edge.getBoundingClientRect(), k = calm ? .5 : part(e.top + e.height / 2, H * .95, H * .12); edge.style.setProperty('--x', (k * 100).toFixed(2) + '%');
  const w = run.getBoundingClientRect(), m = calm ? 240 : Math.round(part(w.top, 0, H - w.height) * 240); const now = String(9 + Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); if (hour.dataset.t !== now) { hour.dataset.t = now; hour.innerHTML = now.replace(/\d/g, '<s>$&</s>'); }
  const p = pic.getBoundingClientRect(), o = calm ? 1 : part(p.top, H * .35, -H * .45); stack.style.setProperty('--o', (o * o * (3 - 2 * o)).toFixed(4)); };
const ask = () => { if (!asked) { asked = true; requestAnimationFrame(draw); } }; addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); draw();
