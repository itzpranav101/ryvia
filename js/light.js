// light.js : the colours of the coaster's light, measured in the pictures.
const TURN = '#1ec7ff #1cafff #1a8eff #1766ff #1147ff #0e34ff #142cff #2a21ff #5d1dff #831cff #a51cff #c01cff #d41dff #e41dff #ef1eff #f71eff #fd1fff #ff1efa #ff1ef3 #ff1eea #ff1edc #ff1eca #ff1db0 #ff1c8d #ff1c63 #ff1d37 #ff231c #ff3418 #ff5819 #ff851a #ffac1c #ffc91d #ffde1f #ffeb20 #fff520 #fffc20 #faff21 #f3ff21 #e8ff20 #d9ff20 #c4ff1f #a6ff1f #7dff1f #52ff1f #32ff1f #24ff23 #22ff3d #21ff66 #21ff8f #21ffb1 #21ffca #20ffdd #20ffea #20fff3 #20fffa #20fdff #1ff8ff #1ff0ff #1fe7ff #1ed9ff'.split(' ').map(rgb);
const NAMES = ['red', 'orange', 'yellow', 'lime', 'green', 'mint', 'turquoise', 'blue', 'deep blue', 'violet', 'magenta', 'pink'];
function rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
const between = (list, x) => { const n = list.length, i = Math.floor(x), k = x - i, a = list[((i % n) + n) % n], b = list[(((i + 1) % n) + n) % n]; return a.map((v, j) => v + (b[j] - v) * k); };
export const hex = c => '#' + ((1 << 24) + (Math.round(c[0]) << 16) + (Math.round(c[1]) << 8) + Math.round(c[2])).toString(16).slice(1);
/** The light on the desk when the coaster stands in picture i (0...60). */
export const ofTurn = i => between(TURN, i);
export function name(hue) { const h = ((hue % 1) + 1) % 1, n = Math.round(h * 12); return NAMES[n === 12 ? (h > .98 ? 0 : 11) : n]; }
