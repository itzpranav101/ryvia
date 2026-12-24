// light.js : the only place that knows the colour of the page. scenes.js sets it, the style sheet and everybody else read it.
import {mix} from './motion.js';
import pics from './pics.js';

const HEX = pics.hue, NAMES = ['red', 'orange', 'yellow', 'lime', 'green', 'mint', 'turquoise', 'blue', 'deep blue', 'violet', 'magenta', 'pink'];
export const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
export const hex = c => '#' + ((1 << 24) + (Math.round(c[0]) << 16) + (Math.round(c[1]) << 8) + Math.round(c[2])).toString(16).slice(1);
export const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const WHITE = [255, 255, 255], RING = HEX.map(rgb);
const turn = h => ((h % 1) + 1) % 1;

export const now = { hue: .575, level: 1, css: '#1ac6fe', wash: '#c4effe', night: false, rgb: rgb('#1ac6fe') };

export function mixed(hue) { const h = turn(hue) * 24, i = Math.floor(h) % 24; return blend(RING[i], RING[(i + 1) % 24], h % 1); }
export function colour(hue) {
  const c = mixed(hue), h = turn(hue), n = Math.round(h * 12);
  return { css: hex(c), wash: hex(blend(WHITE, c, .26)), name: NAMES[n === 12 ? (h > .98 ? 0 : 11) : n] };
}
function near(c) {                    // the hue whose measured colour is closest: for colours that come from a picture
  let best = 1e9, hue = 0;
  for (let i = 0; i < 24; i++) {
    const a = RING[i], b = RING[(i + 1) % 24], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
    const k = Math.min(1, Math.max(0, ((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1] + (c[2] - a[2]) * d[2]) / l));
    const q = (a[0] + d[0] * k - c[0]) ** 2 + (a[1] + d[1] * k - c[1]) ** 2 + (a[2] + d[2] * k - c[2]) ** 2;
    if (q < best) { best = q; hue = (i + k) / 24; }
  }
  return turn(hue);
}

const root = document.documentElement, theme = document.querySelector('meta[name=theme-color]');
let bar = ""; const touch = matchMedia("(pointer: coarse)").matches;
// hue 0...1, or css / rgb for a measured colour; level: how strongly it shines; night: is the page black; page: the colour behind the header
export function set({ hue, css, rgb: c, level = 1, night = false, page }) {
  if (!c) c = css ? rgb(css) : mixed(hue);
  const h = hex(c);
  if (h !== now.css) {
    now.css = h; now.rgb = c; now.wash = hex(blend(WHITE, c, .26)); now.hue = hue ?? near(c);
    root.style.setProperty('--light', h); root.style.setProperty('--light-soft', now.wash);
    // yellow and lime are too pale for a thin line on white: there the caret takes some ink
    const pale = (c[0] * .3 + c[1] * .59 + c[2] * .11) > 200 && c[2] < 90;
    root.style.setProperty('--caret', pale && !night ? hex(blend(c, [11, 11, 12], .4)) : h);
  }
  now.level = level;
  if (night !== now.night) { now.night = night; root.classList.toggle('night', night); }
  const b = night ? '#000000' : page || '#ffffff';
  if (b !== bar) { bar = b; if (theme) theme.content = b; if (touch) root.style.backgroundColor = document.body.style.backgroundColor = b; }      // Safari paints the strips behind its clock and its address bar with the page's ground
}
