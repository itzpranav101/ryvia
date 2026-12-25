// main.js : starts the parts of the page. Every part sleeps until it is seen.
import * as open from './open.js';
import * as head from './head.js';
import * as join from './join.js';
import * as day from './day.js';
import * as made from './made.js';
import * as end from './end.js';
import * as scenes from '../sec/index.js';
import { calm } from '../kit/play.js';

for (const part of [open, head, join, day, made, end, scenes]) try { part.init(); } catch (e) { console.error(e); }
document.documentElement.dataset.on = '1';
calm.addEventListener('change', () => location.reload());
