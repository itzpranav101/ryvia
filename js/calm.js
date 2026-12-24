// calm.js : reduced motion. No canvas, no clock: one still per scene. Only the colour of the light and the header follow.
import {hand, on} from './hand.js';
import {calm} from './motion.js';
import pics from './pics.js';
import * as light from './light.js';

export function still() {
  const TAU = Math.PI * 2, top = document.getElementById('top'), root = document.documentElement;
  const scenes = [...document.querySelectorAll('#open,#glow,#sip,#timer,#app,#light,#night,#film,#answers,#join')];
  const HUE = { glow: .5, sip: .5, timer: .575, app: .51 };
  const look = () => {
    const y = 36, now = scenes.findLast(e => e.getBoundingClientRect().top <= innerHeight * .5) || scenes[0], under = scenes.findLast(e => e.getBoundingClientRect().top <= y) || scenes[0];
    const night = under.classList.contains('is-night'), p = hand.pick, own = pics.living[p.living]?.hue ?? p.hue;
    top.classList.toggle('is-night', night); root.dataset.head = under.id === 'open' ? 'open' : under.id === 'join' ? 'end' : 'flow';
    light.set({ hue: HUE[now.id] ?? (now.id === 'open' || (now.id === 'join' && !p.touched) ? .575 + hand.turn / TAU : own), night });
  };
  on('wake', look); addEventListener('scroll', look, { passive: true }); addEventListener('resize', look); look();
  calm.addEventListener('change', () => location.reload());
}
