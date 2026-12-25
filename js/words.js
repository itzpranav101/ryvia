// words.js : a sentence that rises line by line, the way it is broken in this window. Afterwards it is an ordinary paragraph again.
export function lines(p, { delay = 0, gap = 90 } = {}) {
  if (p.dataset.done !== undefined) return; p.dataset.done = '';
  const text = p.textContent, words = text.split(' ').map(w => Object.assign(document.createElement('span'), { textContent: w })), rows = [];
  p.replaceChildren(...words.flatMap((w, i) => i ? [' ', w] : [w])); let y = null;
  for (const [w, top] of words.map(w => [w, w.offsetTop])) { if (y === null || Math.abs(top - y) > 4) { rows.push([]); y = top; } rows.at(-1).push(w.textContent); }
  p.replaceChildren(...rows.map(r => { const a = document.createElement('span'), b = document.createElement('span'); a.style.cssText = 'display:block;overflow:clip;white-space:nowrap;padding:0 .3em .16em 0;margin:0 -.3em -.16em 0'; b.style.display = 'block'; b.textContent = r.join(' ') + ' '; a.append(b); return a; }));
  p.style.visibility = 'visible';
  const all = [...p.children].map((a, i) => a.firstChild.animate([{ transform: 'translateY(118%)' }, { transform: 'none' }], { duration: 1000, delay: delay + i * gap, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }).finished);
  Promise.all(all).catch(() => { }).then(() => { p.textContent = text; });
}
