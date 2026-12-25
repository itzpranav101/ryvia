// wheels.js : numbers that roll. Every digit is a wheel; only transforms move.
const wheel = (show, list) => { const w = document.createElement('span'), b = document.createElement('b'), u = document.createElement('u'); w.className = 'wheel'; b.textContent = show; u.append(...list.map(t => Object.assign(document.createElement('s'), { textContent: t }))); w.append(b, u); return w; };
const spoken = (el, text) => { const s = Object.assign(document.createElement('span'), { className: 'sr', textContent: text }), box = document.createElement('span'); box.setAttribute('aria-hidden', 'true'); el.replaceChildren(s, box); return [box, s]; };

/** A clock of four wheels. set(minutes since midnight), any fraction. */
export function clockOf(el, minutes) {
  const [box, say] = spoken(el, el.textContent), run = n => Array.from({ length: n + 1 }, (_, i) => i % n), w = [wheel('0', run(3)), wheel('0', run(10)), wheel('0', run(6)), wheel('0', run(10))], u = w.map(x => x.lastChild), was = [];
  box.append(w[0], w[1], ':', w[2], w[3]);
  const set = m => {
    const h = Math.floor(m / 60), one = m % 10, last = Math.max(0, one - 9), t = Math.floor(m / 10) % 6, ten = t + last, full = t === 5 ? last : 0, hh = h % 10 + full, big = Math.floor(h / 10) + (h % 10 === 9 ? full : 0);
    [big, hh, ten, one].forEach((v, i) => { const s = `translateY(${-v.toFixed(3)}em)`; if (was[i] !== s) { was[i] = s; u[i].style.transform = s; } });
  };
  set(minutes); return { set, say: t => { if (say.textContent !== t) say.textContent = t; } };
}
/** A number whose digits roll from 0 to where they belong. Returns play(delay in ms). */
export function roll(el) {
  const text = el.textContent, [box] = spoken(el, text), all = [...text].map((c, k) => { if (!/\d/.test(c)) { box.append(c); return null; } const n = +c + 10 * (k ? 1 : 0), w = wheel(c, Array.from({ length: n + 1 }, (_, i) => i % 10)); box.append(w); w.lastChild.style.transform = `translateY(-${n}em)`; return [w.lastChild, n]; }).filter(Boolean);
  return delay => all.forEach(([u, n], k) => u.animate([{ transform: 'translateY(1em)' }, { transform: `translateY(-${n}em)` }], { duration: 1700 + 350 * k, delay, easing: 'cubic-bezier(.2,.75,.15,1)', fill: 'backwards' }));
}
