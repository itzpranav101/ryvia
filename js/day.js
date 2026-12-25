// day.js : #why, a morning at the desk, 09:00 to 13:00: the hours run, the shadow of the bottle goes round, nobody drinks.
import { calm, clock, mix, part, scene } from '../kit/play.js';
import { $, $$ } from './touch.js';
import { clockOf, roll } from './wheels.js';
import { lines } from './words.js';

const A = 540, B = 780, soft = k => { const a = .18, v = 1 / (1 - a); return k < a ? v * k * k / (2 * a) : k > 1 - a ? 1 - v * (1 - k) ** 2 / (2 * a) : v * (k - a / 2); };      // off, steady, to rest

function why() {
  const box = $('#why'), shade = $('.shade', box); if (calm.matches) return;
  const hour = clockOf($('.hour', box), A), play = $$('.stats b > span', box).map(roll), at = k => {
    hour.set(mix(A, B, k)); shade.style.transform = `scaleY(.38) rotate(${mix(6, 62, k).toFixed(2)}deg) scaleX(${mix(1.25, .66, k ** .8).toFixed(4)})`;
  };
  $$('.stats li', box).forEach((li, i) => li.style.setProperty('--w', .55 + i * .3 + 's')); hour.say('13:00');
  const c = clock(t => at(soft(part(t, .5, 6.1))), { long: 6.2, el: box }); at(0);
  scene(box, { enter() { box.classList.add('in'); lines($('[data-lines]', box), { delay: 300 }); c.play(0); play.forEach((f, i) => f(550 + i * 300)); }, leave() { c.pause(); at(0); } });
}
export function init() { why(); }
