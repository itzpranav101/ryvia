// index.js : every scene is a module of its own. <section data-scene="name"> gets sec/name.js, a window and a half before it is seen.
import { atRest } from '../kit/play.js';
// A scene that cannot be loaded keeps its first picture and its words (.plain in css/more.css).
export function init() {
  const o = new IntersectionObserver(list => { for (const { target: el, isIntersecting } of list) if (isIntersecting) { o.unobserve(el); import(`./${el.dataset.scene}.js`).then(async m => { await atRest(1500); el.scene = m.mount(el); }).catch(e => { el.classList.add('plain'); console.error(el.dataset.scene, e); }); } }, { rootMargin: '150% 0px' });
  document.querySelectorAll('[data-scene]').forEach(el => o.observe(el));
}
