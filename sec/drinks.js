// drinks.js : any drink counts. The show lies in ../drinks/, for this page and for the page App; here it gets what this page has.
import { drinks } from '../drinks/drinks.js';
import * as play from '../kit/play.js';
import * as fx from '../kit/effects.js';
import { ring } from '../kit/ring.js';
import { $, $$, put, mod } from '../js/touch.js';
export const mount = el => drinks(el, { ...play, ...fx, ring, $, $$, put, mod });
