// scenes.js : one day, one camera. Turns the scroll into scene, place, picture, light and words.
import {hand, say, on, wake} from './hand.js';
import {clamp, mix, part, ease, follow, calm} from './motion.js';
import pics from './pics.js';
import * as rows from './rows.js';
import * as stage from './stage.js';
import * as light from './light.js';
import * as clock from './clock.js';

const TAU = Math.PI * 2, $ = q => document.querySelector(q), root = document.documentElement;
const ORDER = ['open', 'glow', 'sip', 'timer', 'app', 'light', 'night'];
const LONG = { open: 1, glow: 1.6, sip: 2.4, timer: 1.6, app: 3.2, light: 1.4, night: 2 };      // screens; the same numbers stand in the HTML as --d
const START = {}; { let a = 0; for (const n of ORDER) { START[n] = a; a += LONG[n]; } START.film = a; }
const REST = { open: 0, glow: .6, sip: .7, timer: .9, app: .9, light: .95, night: 1.8 };        // where somebody lands who comes with the keyboard
const HUE = { open: .575, water: .50, evening: .062 };

export let scene = 'open', s = 0;                       // the scene we are in, and how many screens we have scrolled into it
export const place = { x: 0, y: 0, u: 1 };              // where the coaster stands now: its middle, and px for one millimetre
export const at = name => START[name] ?? null;
export const after = name => x > START[name];           // are we past its beginning
export function asIf(name, k, f) { const a = scene, b = s; scene = name; s = k; try { f(); } finally { scene = a; s = b; } }
export function go(name, to = 0, how) {
  const y = name in LONG ? (START[name] + to) * H + (name === 'open' ? 0 : gap) : (document.getElementById(name)?.offsetTop ?? 0);
  scrollTo({ top: Math.round(y), behavior: how || (calm.matches ? 'auto' : 'smooth') });
}

// #early lies between the first two scenes and is no part of the day: while it passes, the scroll of the day stands still.
let gapAt = 1e9, gap = 0;
const day = () => scrollY <= gapAt ? scrollY : Math.max(gapAt, scrollY - gap);
let W = 0, H = 0, LH = 0, WH = 0, lay = 'desk', P = {}, tops = {}, main, end, words = [], secs = {};
let x = 0, raw = 0, speed = 0, dir = 1, quiet = 1, fresh = true;

// ---------------------------------------------------------------- where the coaster stands
function places() {
  const one = (x, y, u) => ({ x: x * W, y: y * H, u }), px = (x, y, u) => ({ x: x * W, y, u });
  const stand = .76 * H / 225;
  if (lay === 'phone') {
    const words = parseFloat(getComputedStyle(root).getPropertyValue('--open')) || 376, room = H - words;
    // the bottle stands between the title and the sentence, whatever size they are: 222 mm above its middle, 26 mm below
    const t = secs.glow?.querySelector('.title'), p = secs.glow?.querySelector('.say'), over = t ? t.offsetTop + t.offsetHeight + 28 : 200, under = (p?.offsetHeight || 48) + 62;
    const gu = clamp((H - over - under) / 248, .6, W / 128), glow = px(.5, H - under - 26 * gu, gu), drop = one(.5, .72, Math.max(gu, .72 * H / 262));
    const sy = .60 * H;
    P = { open: px(.5, room / 2 + 34, Math.min(.86 * W, 1.42 * room) / 111), drop, glow, sip: { x: Math.max(.36 * W, 61 * Math.max(glow.u * 1.04, sy / 262)), y: sy, u: Math.max(glow.u * 1.04, sy / 262) },
      timer: one(.5, .41, Math.min(.46 * W, .265 * H) / 111), app: one(.22, .42, .36 * H / 225),
      light: one(.5, .47, Math.min(.80 * W, .50 * H) / 111), night: one(.56, .36, Math.min(1.05 * W, .66 * H) / 111) };
  } else {
    const low = lay === 'low', side = secs.open?.querySelector('.side'), free = H - 84 - (side?.offsetHeight || 200) - 64, big = Math.min(.54 * W, .9 * H), fit = Math.max(Math.min(big, 1.62 * free), .34 * W);      // in a low window it stands above the words, never under them
    P = { open: low ? one(.73, .47, Math.min(.46 * W, .95 * H) / 111) : fit < big ? px(.5 - .10 * Math.min(1, (big - fit) / (.3 * big)), 62 + .30 * fit, fit / 111) : one(.5, .375, Math.min(.54 * W, .9 * H) / 111),
      glow: one(.735, .86, stand), sip: one(.5, .86, stand),
      timer: low ? one(.5, .53, .38 * H / 111) : one(.5, .53, Math.min(.25 * W, .40 * H, (.47 * H - 104) / .8575) / 111), app: one(.845, .88, stand),
      light: low ? one(.5, .57, .56 * H / 111) : one(.5, .56, Math.min(.42 * W, .68 * H) / 111),
      night: low ? one(.67, .46, H / 111) : one(.60, .44, Math.min(.64 * W, 1.05 * H) / 111) };
    P.drop = P.glow;
  }
  P.glow2 = { ...P.glow, u: P.glow.u * 1.04 };
}
const between = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), u: Math.exp(mix(Math.log(a.u), Math.log(b.u), k)) });
function where(n, s) {
  if (n === 'open') return between(P.open, P.drop, ease(part(s, .10, 1)));
  if (n === 'glow') { const a = between(P.drop, P.glow, ease(part(s, 0, .25))); return { ...a, u: a.u * (1 + .04 * part(s, 0, 1.6)) }; }
  if (n === 'sip') return between(P.glow2, P.sip, ease(part(s, 0, .30)));
  if (n === 'timer') return between(P.sip, P.timer, ease(part(s, 0, .60)));
  if (n === 'app') return between(P.timer, P.app, ease(part(s, 0, .55)));
  if (n === 'light') return between(P.app, P.light, ease(part(s, 0, .55)));
  return between(P.light, P.night, ease(part(s, 1, 1.7)));
}

export function resize() {
  const w = root.clientWidth, h = secs.open?.querySelector('.pin').offsetHeight || innerHeight, wh = innerHeight;
  const l = h < 520 && w > h ? 'low' : w < 900 || h > 1.15 * w ? 'phone' : 'desk';
  if (l !== lay || root.dataset.lay !== l) { lay = l; root.dataset.lay = l; }
  const cv = $('#stage'), lh = Math.max(wh, cv.clientHeight || wh), moved = w !== W || h !== H;
  const early = document.getElementById('early'); if (early) { gapAt = Math.round(early.getBoundingClientRect().top + scrollY); gap = early.offsetHeight; }
  WH = wh; tops = {}; for (const n of ['film', 'answers', 'join', 'stage-end', 'email-end']) { const e = document.getElementById(n); if (e) tops[n] = Math.round(e.getBoundingClientRect().top + scrollY) - gap; }
  tops.h = end?.clientHeight || 0; tops.screen = h;
  if (moved || lh !== LH) {
    const keep = H && moved ? x : null;                 // turned round or a new width: we stay in the same moment of the day
    W = w; H = h; LH = lh; places(); stage.size(W, LH);
    for (const n of ORDER) for (const [k, v] of Object.entries({ x: P[n].x, y: P[n].y, u: P[n].u })) secs[n]?.style.setProperty('--' + k, v.toFixed(3) + 'px');
    if (keep !== null && keep < START.film && Math.abs(day() - keep * H) > 2 && (scrollY < gapAt || scrollY > gapAt + gap)) scrollTo({ top: keep * H + (keep * H > gapAt ? gap : 0), behavior: 'instant' });
    say('resize', { W, H, lay });
  }
  fresh = true; wake();
}

// ---------------------------------------------------------------- the words: they do not follow the scroll, they change in place
function wordsOf(x, dt) {
  const typing = document.activeElement?.matches?.('#open input') && (visualViewport?.height ?? innerHeight) < innerHeight * .8;
  for (const w of words) {
    const s = x - START[w.name], a = lay === 'phone' && w.inPhone !== null ? w.inPhone : w.in;
    let is = s >= w.out || (w.is === 2 && s > w.out - .06) ? 2 : s >= a || (w.is === 1 && s > a - .06) ? 1 : 0;
    if (typing && w.name === 'open' && s < .9) is = 1;
    if (is !== w.is) { w.is = is; w.el.dataset.is = is; }
  }
}
function sectionsOf(x) {
  for (const n of ORDER) { const k = x - START[n], now = k > { open: -1, timer: .5, app: .4, light: .45, night: .55 }[n] && k < { open: .2, timer: 1.35, app: 2.95, light: 1.95, night: 2.6 }[n]; if (secs[n] && secs[n].now !== now) { secs[n].now = now; secs[n].toggleAttribute('data-now', now); } }
}

// ---------------------------------------------------------------- the hour
const HOURS = [];
function hours() {
  HOURS.length = 0; const f = START.film, y = n => (tops[n] ?? 1e9) / H, add = (a, b) => HOURS.push([a, b]);
  add(0, 8); add(.08, 8); add(START.glow + .3, 9); add(START.glow + 1.2, 9.1); add(START.sip + .3, 9.3); add(START.sip + 1.75, 9.5); add(START.sip + 2.1, 9.55);
  add(START.timer + .6, 13); add(START.timer + 1.35, 13 + 25 / 60); add(START.app + .6, 15 + 20 / 60); add(START.app + 2.95, 15 + 40 / 60);
  add(START.light + .55, 18); add(START.light + 1.4, 18.7); add(START.night + 1, 22); add(f, 22.5); add(Math.max(f + .4, y('film') - .1), 22 + 40 / 60); add(Math.max(f + .8, y('answers') - .3), 23);
}
function hour(x) { let i = 1; while (i < HOURS.length - 1 && x > HOURS[i][0]) i++; const [a, b] = HOURS[i - 1], [c, d] = HOURS[i]; return mix(b, d, part(x, a, c)); }

// ---------------------------------------------------------------- which rows are loaded
const ROWS = { open: ['wake', 'turn', 'dive', 'drop'], glow: ['glow', 'drop', 'sip'], sip: ['sip', 'glow', 'rise'], timer: ['rise', 'arc', 'fall'], app: ['app', 'fall', 'eve'], light: ['eve', 'hue', 'night'], night: ['night', 'hue'], film: ['turn'], answers: ['turn'], join: ['turn'] };
const LIVING = Object.keys(pics.living);
let asked = '', since = 0;
function load(t) {
  const l = hand.pick.living, own = LIVING.includes(l) ? l : '', key = scene + own + (scene === 'open' ? (hand.turning ? 'T' : rows.ready('sip') === 1 ? 'S' : '') : '') + (rows.coarse('wake') ? 1 : 0);
  if (key === asked || (Math.abs(raw - x) > .6 && !fresh)) return; asked = key;
  rows.rest(); const n = ORDER.indexOf(scene);
  if (scene === 'open') {                               // the first screen: only what it shows, then the way down, then every angle of the turn
    rows.need('wake', 0); rows.need('turn', 0, hand.turning || rows.ready('sip') === 1 ? 3 : 0);
    if (rows.coarse('wake') && awake.t > .2) { rows.need('glow', 1); rows.need('dive', 1); rows.need('drop', 1); rows.need('sip', 2); if (rows.ready('sip') === 1) rows.need('rise', 3, 1); }
    else asked = '';
    return;
  }
  for (const r of ROWS[scene] || []) rows.need(r, 0);
  if (n >= 0) for (let k = 1; k <= 2; k++) for (const r of ROWS[ORDER[n + k]] || (k === 1 ? ['turn'] : [])) if (!(ROWS[scene].includes(r))) rows.need(r, k);
  if (own) { if (n >= 5) rows.need(own, 0); rows.need('night-' + own, scene === 'night' ? 0 : 1); }
  if (scene === 'light') for (const q of LIVING) if (q !== own) rows.need(q, 2, 1);
}

// ---------------------------------------------------------------- the scroll
let last = '';
export function track(t, dt) {
  raw = Math.max(0, day()) / H; const far = raw - x;
  if (Math.abs(far) > .002) dir = far < 0 ? -1 : 1;
  x = fresh || Math.abs(far) > 2.5 ? raw : follow(x, raw, dt); fresh = false; if (Math.abs(raw - x) < 2e-4) x = raw;
  const moving = Math.abs(raw - x) > 6e-4; quiet = moving ? Math.max(0, quiet - dt / .10) : Math.min(1, quiet + dt / .30);
  // which scene
  let n = 'night'; for (const o of ORDER) if (x >= START[o] - 1e-6) n = o;
  if (n === 'night' && x > START.film + .9) { const y = raw * H + WH * .5; n = y >= tops.join ? 'join' : y >= tops.answers ? 'answers' : 'film'; }
  scene = n; s = n in START ? x - START[n] : raw - tops[n] / H;
  if (n !== last) { const before = last; last = n; root.dataset.scene = n; say('scene', { name: n, before }); }
  Object.assign(place, x < START.film + 1.5 ? where(ORDER.includes(n) ? n : 'night', Math.min(ORDER.includes(n) ? s : 2, 2)) : P.night);
  if (raw > START.film) place.y -= (raw - START.film) * H;
  if (n === 'app') { const p = hand.page, a = [.60, 1.25, 1.85, 2.45]; let q = 0; for (let i = 1; i < 4; i++) if (s >= a[i] - (p >= i ? .06 : 0)) q = i; if (q !== p) hand.page = q; } else if (n === 'timer') hand.page = 0; else if (n === 'light') hand.page = 3;
  return moving || quiet < 1;
}

// ---------------------------------------------------------------- the picture of this moment
const awake = { on: true, t: 1.2 }, breath = { a: 0, p: 0 }, land = { on: false, flood: 1, light: 1, t: 9 }, call = { t: -1 }, cue = { from: 1, to: 1, k: 1 }, swap = { was: null, now: null, k: 1 };
let rested = 1, wound = 0, good = null, endI = null, settled = 0, bump = 9, first = true;
const whole = (row, i) => mix(i, rows.whole(row, i), ease(quiet));      // at rest one sharp picture stands there, never two half ones
const LIFT = { drop: i => { const j = clamp((i / 28 - .2) / .75); return 276 * (1 - j) ** 2; }, sip: i => { const k = clamp(i / 30); return 276 * k * k * (3 - 2 * k); }, eve: i => { const k = clamp(i / 36 / .55); return 276 * k * k * (3 - 2 * k); } };      // mm the bottle stands above the coaster in each picture
function css(row, i) {                                  // the light of a picture as it was measured: {c, level}
  const l = pics.row[row].light, n = l.length, loop = pics.row[row].loop, k = i - Math.floor(i), a = l[loop ? ((Math.floor(i) % n) + n) % n : clamp(Math.floor(i), 0, n - 1)], b = l[loop ? ((Math.floor(i) + 1) % n + n) % n : clamp(Math.floor(i) + 1, 0, n - 1)];
  if (a && b) return { c: light.blend(light.rgb(a), light.rgb(b), k), level: 1 };
  if (!a && !b) return { c: null, level: 0 };
  return { c: light.rgb(a || b), level: a ? 1 - k : k };
}
function picked(t, night) {                             // the light that was picked: row, picture, how much of it is out
  const one = l => {
    const h = hand.pick.hue * 24, q = LIVING.includes(l) ? l : '', r = (night ? 'night-' : '') + q;
    if (q && pics.row[r] && rows.coarse(r) && rows.get(r, 0)) { const n = pics.row[r].n; return { row: r, i: t / pics.living[q].long % 1 * n, off: 0 }; }
    if (q) return { row: night ? 'night' : 'hue', i: pics.living[q].hue * 24, off: 0 };
    return { row: night ? 'night' : 'hue', i: Math.abs(h - Math.round(h)) < .02 ? Math.round(h) : h, off: l === 'breathing' ? .65 * (.5 - .5 * Math.cos(TAU * t / 5)) : 0 };
  };
  if (swap.k >= 1) return one(hand.pick.living);
  const old = swap.k < .5, q = one(old ? swap.was : swap.now), out = old ? ease(swap.k * 2) : 1 - ease(swap.k * 2 - 1);      // far colours go out and come on again
  return { ...q, off: 1 - (1 - q.off) * (1 - out) };
}

export function paint(t, dt) {
  const g = ORDER.includes(scene) ? scene : 'night', q = g === 'night' && scene !== 'night' ? 2 : s;
  let more = false, day = null, dark = null, flood = 0, reach = 1, glow = 1, level = 1, col = null, waves = [], lamp = 0, ahead = [], nudge = 0;
  const lands = START.sip + 1.75;

  // the breath of the reminder: 3.14 s, as in the app
  const calls = (x > START.open + .97 && x < lands);
  breath.a = follow(breath.a, calls ? 1 : 0, dt, 5); if (breath.a > .004) { breath.p += dt / 3.14; more = true; } else { breath.a = 0; breath.p = 0; }
  const b = .5 + .5 * Math.cos(TAU * breath.p);
  // the bottle lands: one ring of light, the reminder is over
  const down = x >= lands;
  if (down !== land.on) { land.on = down; if (down && !first && Math.abs(raw - x) < 1.6 && x < lands + .7) { land.t = 0; stage.ring(HUE.water); clock.sip(9.5); say('land'); } else if (down) { land.flood = land.light = 0; } }
  land.flood = clamp(land.flood + (down ? -dt / 1.2 : dt / .5)); land.light = clamp(land.light + (down ? -dt / 1.2 : dt / .25)); land.t += dt;
  if (land.t < 1.4 || (land.flood > 0 && land.flood < 1)) more = true;
  if (land.t < .35) nudge = 5 * Math.sin(Math.PI * land.t / .35) * (1 - land.t / .35);

  if (g === 'open') {
    const left = ((hand.turn + Math.PI) % TAU + TAU) % TAU - Math.PI, still = 1 - ease(part(q, 0, .22)), i = left * still / TAU * 120, K = ease(part(q, .10, 1));
    if (awake.on && awake.t < 1.2) { awake.t += dt; more = true; if (hand.turning || q > .1) awake.t = 1.2; }
    const w = ease(awake.t / 1.2);
    if (awake.t < 1.2) { day = { row: 'wake', i: w * 8 }; level = w; col = css('turn', 0); }
    else if (Math.abs(i) > .3 || K <= 0) {
      const free = hand.turning || (still < 1 && quiet < 1); rested = follow(rested, free ? 0 : 1, dt, 10); if (rested > .001 && rested < .999) more = true;
      day = { row: 'turn', i: mix(i, rows.whole('turn', i), rested), crisp: 1 }; if (Math.abs(i) < .3) { const k = .10 * (.5 - .5 * Math.cos(TAU * t / 6)); day.i = 0; day.mix = { row: 'wake', i: 0, k }; } glow = 1 - .10 * (.5 - .5 * Math.cos(TAU * t / 6)); more = more || 'slow'; }
    else if (K <= .5) day = { row: 'dive', i: whole('dive', 20 * part(K, 0, .5)), crisp: 1 };
    else day = { row: 'drop', i: whole('drop', 28 * part(K, .5, 1)), crisp: 1, slide: LIFT.drop };
    if (w < 1) glow = w;
    flood = 1; reach = ease(part(q, .56, 1)); if (reach <= 0) flood = 0;
    ahead = q < .3 ? [['dive', 0, 1]] : [['drop', 0, 1], ['glow', 2, 1]];
  }
  if (g === 'glow' || g === 'sip') {
    const up = g === 'sip' ? q : -1, a = breath.a * (1 - part(up, .27, .35)), full = mix(1, b, a);
    if (up < .35) day = { row: 'glow', i: 1, mix: { row: 'glow', i: 2, k: full } };
    else if (up < .95) day = { row: 'sip', i: whole('sip', 30 * part(up, .35, .95)), crisp: 1, slide: LIFT.sip };
    else if (up < 1.25) { const c = breath.a * part(up, .95, 1.0) * (1 - part(up, 1.18, 1.25)); day = { row: 'glow', i: 3, mix: { row: 'sip', i: 30, k: mix(1, b, c) } }; }
    else if (up < 1.75) day = { row: 'sip', i: whole('sip', 30 * (1 - part(up, 1.25, 1.74))), crisp: 1, slide: LIFT.sip };
    else { level = Math.max(land.light, ease(part(up, 2.14, 2.38))); day = { row: 'glow', i: 2, mix: { row: 'glow', i: 0, k: 1 - level } }; }
    const calm = mix(1, b, breath.a);                   // the page breathes with it, all the time, also while the bottle is away
    flood = land.flood * mix(.80, 1, calm); if (up < 1.75) glow = mix(.55, 1, calm); else glow = level;
    if (breath.a > .01 && land.flood > .01) { const p = breath.p; for (const k of [p % 1, p % 1 + 1]) if (k <= p && k < 1.35) waves.push({ k: k / 1.35, a: .42 * breath.a * land.flood }); }
    col = { c: light.mixed(HUE.water), level: 1 };
    ahead = up < .35 ? [['sip', 0, 1, 6]] : up > 1.3 ? [['rise', 0, 1], ['glow', 2, 1]] : [['glow', 3, 1]];
  }
  if (g === 'timer') {
    if (q < .60) { day = { row: 'rise', i: whole('rise', 44 * ease(part(q, 0, .60))), crisp: 1 }; wound = 0; ahead = [['arc', 24, -1, 12]]; }
    else {
      wound = Math.min(1, wound + dt / .7); if (wound < 1) more = true;
      const away = ease(part(q, 1.35, 1.58)), k = ease(wound), i = mix(mix(32, hand.minutes / 60 * 32, k), 32, away);
      day = { row: 'arc', i };
      if (hand.timer === 'call' && call.t >= 0) { call.t += dt; more = true; const c = .5 - .5 * Math.cos(TAU * Math.min(call.t, 2.4) / 1.2); day = { row: 'arc', i: 0, mix: { row: 'arc', i: 32, k: Math.max(c, away) } }; glow = mix(.2, 1, c); }
      else glow = mix(.25, 1, Math.max(i / 32, 0));
      if (hand.timer === 'run' || hand.timer === 'drag') more = true;
      ahead = q > 1 ? [['fall', 0, 1]] : [['rise', 44, -1, 5]];
    }
  }
  if (g === 'app') {
    if (q < .55) { day = { row: 'fall', i: whole('fall', 36 * ease(part(q, 0, .55))), crisp: 1 }; cue.from = cue.to = 1; cue.k = 1; ahead = [['app', 1, 1]]; }
    else {
      const list = pics.clips[['coaster', 'timer', 'history', 'light'][hand.page]]?.cues || [[0, 1]]; let to = 1; if (q < 2.95) for (const [a, n] of list) if (hand.clip >= a) to = n;
      if (to !== cue.to) { cue.from = cue.k > .5 ? cue.to : cue.from; cue.to = to; cue.k = 0; } cue.k = Math.min(1, cue.k + dt / .35); if (cue.k < 1) more = true;
      const k = ease(cue.k); day = { row: 'app', i: cue.from, mix: { row: 'app', i: cue.to, k } };
      const a = css('app', cue.from), c = css('app', cue.to); col = { c: light.blend(a.c || c.c || [26, 198, 254], c.c || a.c || [26, 198, 254], k), level: 1 };
      ahead = q > 2.3 ? [['eve', 0, 1]] : [['fall', 36, -1, 4]];
    }
  }
  if (g === 'light' || g === 'night') {
    if (swap.now === null) swap.now = hand.pick.living || '';
    if ((hand.pick.living || '') !== swap.now) { swap.was = swap.k > .5 ? swap.now : swap.was; swap.now = hand.pick.living || ''; swap.k = 0; }
    if (swap.k < 1) { swap.k = Math.min(1, swap.k + dt / .7); more = true; }
    if (hand.pick.living) more = true;
    const p = picked(t, false), in_ = g === 'night' ? 1 : part(q, .55, .66);
    if (g === 'light' && q < .55) { day = { row: 'eve', i: whole('eve', 36 * ease(part(q, 0, .55))), crisp: 1, slide: LIFT.eve }; ahead = [['hue', p.i, 1, 2]]; }
    else {
      day = { row: p.row, i: p.i, mix: { row: 'hue', i: 24, k: p.off } }; level = 1 - p.off; col = css(p.row, p.i);
      if (in_ < 1 && (hand.pick.touched || hand.pick.living)) { day = { row: 'eve', i: 36, mix: { row: p.row, i: p.i, k: in_ } }; }
    }
    flood = 1; reach = g === 'night' ? 1 : ease(part(q, .30, .75)); if (reach <= 0) flood = 0;
    if (g === 'night' || q > .9) {
      const n = picked(t, true), out = g === 'night' ? part(q === 2 && scene !== 'night' ? raw - START.night : Math.max(q, raw - START.night), 2, 2.8) : 0, dim = hand.dim * (1 - .12 * (.5 - .5 * Math.cos(TAU * t / 7))) * (1 - out);
      const off = 1 - (1 - n.off) * dim; dark = { row: n.row, i: n.i, mix: { row: 'night', i: 24, k: off } }; lamp = 1 - off; if (g === 'night' && out < 1) more = more || 'slow'; if (g === 'night' && q > .5) level = Math.max(.15, lamp);
      if (g === 'light') ahead.push([n.row, n.i, 1, 1]);
      ahead.push(['night', 24, 1, 0]);
    }
  }

  // the horizon: day above, night below, rising exactly as fast as the page
  const edge = clamp(H * (1 - (x - START.night)), 0, LH), item = day || dark;
  if (!col && item) col = css(item.row, item.i); if (col && col.level < 1) level *= col.level;
  for (const [n, r] of [[day, 1], [edge < LH ? dark : null, 1]]) if (n) { rows.aim(n.row, n.i, dir * r); if (n.mix && n.mix.row !== n.row) rows.aim(n.mix.row, n.mix.i, 1, 1); else if (n.mix) rows.aim(n.mix.row, n.i, 1, 24); }
  for (const a of ahead) rows.aim(a[0], a[1], a[2], a[3] ?? 5);
  if (day && !rows.get(day.row, day.i)) day = good && rows.get(good.row, good.i) ? { ...good } : null;      // never blank: the last picture stands where the new one will
  else if (day) good = { row: day.row, i: day.i };
  const c = col?.c || light.now.rgb, h = light.hex(c), here = { ...place };
  const shot = { day: day && edge > 0 ? [{ ...day, place: here, nudge }] : [], night: dark && edge < LH ? [{ ...dark, place: here }] : [], edge,
    flood: flood * level * (g === 'light' || g === 'night' ? mix(.4, 1, level) : 1), reach, glow: glow * level, waves, light: h, wash: light.hex(light.blend(light.WHITE, c, .26)), lamp };
  const onJoin = scene === 'join' || (tops.join && raw * H + WH > tops.join);
  if (x > START.film + 1.4) { shot.day = shot.night = []; shot.edge = 0; shot.lamp = 0; more = more === 'slow' ? false : more; }
  const done = stage.draw(shot);
  if (stage.ringing()) more = true;

  // colour of the page, header, day line
  const join = tops.join - raw * H, headNight = edge < 36 && join > 36, lineNight = edge < WH - 24, F = shot.flood * (reach > .8 ? 1 : 0);
  if (onJoin) { if (last_(t, dt, join)) more = true; }
  else light.set({ rgb: c, level, night: headNight, page: F > .02 ? light.hex(light.blend(light.WHITE, c, Math.round(.22 * F * 40) / 40)) : '#ffffff' });
  look('head', headNight, v => $('#top')?.classList.toggle('is-night', v)); look('line', lineNight, clock.night); look('gone', join < WH - 12, v => clock.show(!v));
  look('name', lay === 'phone' && ((x > START.sip - .02 && x < START.timer + .1) || (x > START.app + .1 && x < START.light + .27)), v => root.toggleAttribute('data-crowded', v));      // there the bottle or the phone passes where the name stands
  look('flow', raw > START.film + .1 && join > 0, clock.flow);
  look('state', join < WH * .55 ? 'end' : raw > START.film + .02 ? 'flow' : x > .55 ? 'on' : 'open', v => root.dataset.head = v);
  clock.set(hour(x > START.film ? raw : x)); wordsOf(x, dt); sectionsOf(x); load(t);
  const dusk = clamp(edge, 0, H).toFixed(1); look('dusk', dusk, v => main.style.setProperty('--dusk', v + 'px'));
  first = false; return { more, done };
}
const seen = {}; const look = (n, v, f) => { if (seen[n] !== v) { seen[n] = v; f(v); } };

// ---------------------------------------------------------------- the next morning: the coaster under the last form
export function own() {                                 // the visitor's own colour: picked in the evening, or turned to in the morning
  const p = hand.pick; if (p.touched) return pics.living[p.living]?.hue ?? p.hue;
  return ((HUE.open + hand.turn / TAU) % 1 + 1) % 1;
}
export const foot = { i: 0, x: 0, y: 0, u: 1 };          // which picture stands under the last form, and where in its canvas
function last_(t, dt, join) {
  if (!end || !tops.h) return false;
  // it turns while the page comes in, and has the visitor's own colour when the field is in the middle of the window
  const p = part(raw * H, tops.join - WH, Math.min(tops['email-end'] + 40 - WH * .5, tops['stage-end'] + tops.h * .6 - WH)), rest = rows.whole('turn', (own() - HUE.open) * 120), to = rest - 60 * (1 - ease(p));
  endI = endI === null ? to : follow(endI, to, dt, 9); if (bump < 1.2) bump += dt;
  rows.aim('turn', endI, dir);
  const moving = Math.abs(endI - to) > .01; settled = moving ? 0 : Math.min(1, settled + dt / .25); const i = mix(endI, rows.whole('turn', endI), ease(settled)), big = W < 900 && lay === 'phone' ? 1.1 * W : lay === 'low' ? .8 * H : Math.min(.56 * W, H), u = big / 111 * (1 + .035 * Math.sin(Math.PI * clamp(bump / 1.2)) ** 2);
  const c = css('turn', i).c, b = .5 - .5 * Math.cos(TAU * t / 6);
  Object.assign(foot, { i, x: W / 2, y: 52 * big / 111, u: big / 111 });
  const n = Math.round(endI); if (!rows.get('turn', n)) return true;
  stage.drawEnd(end, { day: [{ row: 'turn', i, crisp: 1, place: { x: W / 2, y: 52 * big / 111, u } }], glow: 1 - .1 * b, light: light.hex(c) });
  light.set({ rgb: c, level: 1, night: tops.join - raw * H > 36 });
  return moving || settled < 1 || bump < 1.2 ? true : 'slow';
}

// ---------------------------------------------------------------- beginning
export function begin() {                               // the first pictures are there: the light comes on
  if (awake.on) return; awake.on = true; if (x > .1) awake.t = 1.2; wake();
}
export const started = () => awake.on;
export function init() {
  main = $('main'); end = $('#stage-end'); for (const n of ORDER) secs[n] = document.getElementById(n);
  words = [...document.querySelectorAll('.scene [data-in]')].map(el => ({ el, name: el.closest('.scene').id, in: +el.dataset.in, inPhone: el.dataset.inPhone ? +el.dataset.inPhone : null, out: el.dataset.out ? +el.dataset.out : 1e9, is: -1 }));
  resize(); hours(); on('resize', hours); x = raw = day() / H;
  on('timer', ({ state }) => { call.t = state === 'call' ? 0 : -1; if (state === 'call') stage.ring(HUE.open); });
  on('joined', () => {
    bump = 0; const hue = own();
    if (scene === 'join') { const r = $('#join .ring'); if (r) { r.style.setProperty('--ring', light.colour(hue).css); r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); } } else stage.ring(hue);
  });
  // somebody comes with the keyboard: the page goes where the control is
  document.addEventListener('focusin', e => {
    const c = e.target.closest?.('.scene'); if (!c || !e.target.matches(':focus-visible')) return;
    const n = c.id, k = day() / H - START[n], out = LONG[n] * .8; if (k < (n === 'open' ? -1 : REST[n] * .85) || k > (n === 'open' ? .12 : out)) { go(n, REST[n], 'instant'); fresh = true; }
  });
}
