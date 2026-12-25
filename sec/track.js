// track.js : the light is the reminder. A quiet light, then it is time: the light opens and breathes, stays while the bottle is in the air, goes back to quiet when the bottle has landed, and only then the sip is counted.
// One clock (the film's) tells the desk and the app. The three words of the title stand all the time; each plays its own part again.
import { landed, scene, run, calm, clamp, mix, part, ease, out } from '../kit/play.js';

const A = 'a/track/', GLOW = 1, LIFT = 4.62, LAND = 8.15, COUNT = 8.8, OPEN = 12, END = 14.5, FILM = 9.36;      // the light opens, the bottle leaves, it is back, the light is quiet and the sip counts, the day opens
const BREATH = [.217, .328, .45, .617, .839, 1.072, 1.274, 1.411, 1.514, 1.6, 1.679, 1.754, 1.825, 1.893, 1.957, 2.017, 2.074, 2.127, 2.176, 2.218, 2.277, 2.495, 2.7, 2.9, 3.118, 3.274, 3.344, 3.4, 3.459, 3.514, 3.57, 3.629, 3.687, 3.783, 3.997, 4.2, 4.4, 4.6, 4.8];      // every 0.2 s from 0.6 s: where the light of the film is in its breath, so that the one in the phone breathes with it
const FROM = 480, LONG = 900, sips = [549, 567, 617, 637, 680, 700, 797, 815, 831, 860, 886, 920], next = 980, LAST = sips.length - 1, NOW = (sips[LAST] - FROM) / 15;          // minutes of the day: 08:00, and to 23:00
const hm = m => String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// the same days as on the page History of the app (clips/app-history.mp4)
const week = [['Thu 24', [497, 514, 534, 551, 566, 583, 600, 654, 677, 757, 806, 823, 846, 909, 923, 940, 954, 1023, 1037, 1060, 1086, 1191]], ['Wed 23', [517, 537, 566, 597, 614, 669, 691, 817, 866, 889, 914, 957, 977, 994, 1111, 1131, 1183]],
  ['Tue 22', [500, 523, 560, 577, 620, 717, 740, 840, 860, 891, 914, 937, 963, 1006, 1023, 1043, 1069]], ['Mon 21', [531, 549, 574, 603, 624, 697, 720, 789, 814, 834, 854, 874, 897, 917, 950, 997, 1020, 1051]], ['Sun 20', [600, 806, 866, 929]]];
const back = k => { k = clamp(k); return 1 + 2.3 * (k - 1) ** 3 + 1.3 * (k - 1) ** 2 };                                    // a little over, and home
const wave = x => .5 - .5 * Math.cos(clamp(x) * 2 * Math.PI);
const make = (tag, into, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; into.append(e); return e };
const set = (e, k, v) => { const m = e.$ ??= {}; if (m[k] !== v) { m[k] = v; e.style[k] = v } };
const see = (e, v) => set(e, 'opacity', String(Math.round(v * 1000) / 1000));
/** Figures in cells of one width, so nothing trembles while they run. */
const digits = (e, v) => { if (e.$t !== v) { e.$t = v; e.innerHTML = [...v].map(c => c === ':' ? ':' : `<s>${c}</s>`).join('') } };
const place = (e, x, y, k = 1, ky = k) => set(e, 'transform', `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${k.toFixed(4)},${ky.toFixed(4)})`);
/** From one place to the next: [x, y, size], the size changes evenly for the eye. */
const between = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), a[2] * (b[2] / a[2]) ** k];

export function mount(el) {
  const q = s => el.querySelector('.tr-' + s), stage = q('stage'), film = q('film'), video = film.querySelector('video'), phone = q('phone'), pill = q('pill'), plate = q('plate'), head = q('head'), day = q('day'), weekBox = q('week'), nextBox = q('next');
  const words = q('words'), heads = [...words.querySelectorAll('.tr-t button')], tells = [...words.querySelectorAll('.tr-tell p')], nums = q('num').children, notes = el.querySelectorAll('.tr-of div span'), states = q('state').children, discs = el.querySelectorAll('.tr-disc'), count = discs[0].querySelector('b'), ring = q('ring').firstElementChild, due = q('due'), last = q('last');
  let P, t = 0, stop = null, inside = false, loaded = false, waited = 0, small = false;

  // the day: quiet lines, sips, the next reminder, the hours, the times
  const ticks = [], bars = [], times = [], hours = [];
  for (let i = 0; i <= 60; i++) ticks.push(make('i', day));
  const outline = make('s', day);
  sips.forEach((m, i) => { const u = make('u', day), a = i / LAST, c = (l, d) => l.map((v, j) => Math.round(mix(v, d[j], a))).join(' '); if (i === LAST) u.className = 'new';
    u.style.background = `linear-gradient(rgb(${c([92, 164, 208], [128, 214, 252])}),rgb(${c([9, 104, 160], [20, 168, 240])}) 48%,rgb(${c([24, 118, 172], [56, 184, 246])}))`; bars.push(u) });
  const drop = make('i', day, 'drop');
  sips.forEach((m, i) => { const e = make('em', day); if (i === LAST) e.innerHTML = '<b>' + hm(m) + '</b>'; else e.textContent = hm(m); times.push(e) });
  for (const [m, w] of [[480, '08:00'], [720, '12:00'], [sips[LAST], '<b>Now</b>'], [1080, '18:00'], [1380, '23:00']]) { const e = make('em', day); e.innerHTML = w; hours.push(e) }
  const today = make('em', day); today.innerHTML = '<b>Today</b>';
  const rows = week.map(([n, s]) => { const r = make('div', weekBox); make('span', r).textContent = n; const l = s.map(m => { const i = make('i', r); i.$m = (m - FROM) / LONG; return i }), b = make('b', r); b.textContent = s.length; if (s.length >= 16) b.className = 'full'; return { r, l } });

  /** Everything is measured once per window size; in the frames nothing is read. */
  function fit() {
    const W = stage.clientWidth, H = stage.clientHeight, wide = W / H > 1.15, m = words.offsetLeft, top = words.offsetTop; small = W < 700;
    const low = top + words.children[1].offsetTop + words.children[1].offsetHeight, low4 = top + words.offsetHeight;      // where the sentence ends, where the two links under it end
    // the film: 520 x 380 mm; the coaster's middle lies at 84.5 % of its height
    let fh, cx, cy, pw, px, py, cw = Math.min(W - 2 * m, H * .43);
    if (wide) { fh = Math.min(H * .97, W * .72, H < 480 ? (H - 70) / .94 : H); cx = W * .468; cy = Math.max(62 + .785 * fh, H * .82); py = Math.max(H * .105, 66); pw = Math.min(W * .285, H * .56, (H - 26 - py) / 700 * 402); px = W - m - pw * 1.03 }
    else { const room = H - 127 * cw / 346 - 14; fh = Math.min(H * .66, (room - low - 8) / .85, W * 1.75); cy = room - fh * .075; cx = Math.max(W * .265, m + 55 * fh / 380); pw = Math.min(W * .47, (cy + fh * .10 - low - 22) / 2.2, W - m - cx - 60 * fh / 380); px = W - m - pw * 1.03; py = cy + fh * .10 - pw * 2.2 }
    const fw = fh * 1920 / 1404, u = pw / 402, sit = (x, y, k) => [x - fw / 2 * k, y - .845 * fh * k, k];
    film.style.width = fw + 'px'; film.style.height = fh + 'px'; phone.style.fontSize = u * 10 + 'px'; phone.style.left = px + 'px'; phone.style.top = py + 'px';
    const gx = px + 10 * u, gy = py + 10 * u;
    // the last picture: the day and the week
    const X = wide ? W * .405 : m, Y = wide ? Math.max(H * .15, 78) : low4 + H * .035, R = W - m, B = wide ? H * .915 : H - Math.max(18, H * .03), w = R - X, h = B - Y;
    const names = Math.max(w * .115, 50), counts = Math.max(w * .062, 30), lw = w - names - counts, k = lw / 306, fs = clamp(w * .0225, 13, 18);
    const hs = clamp(Math.min(w / 346, h / 400), 1, 2), headH = 38 * hs, dayY = Y + headH + h * .05 + fs * 1.5, tall = Math.min(34 * k, h * .15), weekY = dayY + tall + fs * 1.6 + h * .045;
    head.style.fontSize = hs * 10 + 'px'; nextBox.style.fontSize = hs * (hs < 1.12 ? 10 : 9) + 'px'; day.style.width = lw + 'px'; day.style.height = tall + 'px';
    // three places: in the phone, a step in front of it, and open
    const card = (x, y, s) => ({ p: [x, y, s], h: [x + 20 * s, y + 13 * s, s / hs], d: [x + 20 * s, y + 63 * s + (34 * s - tall * s / k) / 2, s / k] });
    if (wide) cw = Math.min(346 * u * 1.42, R - cx - 64 * fh / 380); const cs = cw / 346, cardH = 127;
    P = { W, H, wide, u, k, tall, lw, fs, home: sit(cx, cy, 1), done: wide ? (f => sit(m + Math.min(W * .13, 60 * fh / 380 * .62 + W * .06), H * .885, f < .14 ? 0 : f))(Math.min(.62, (H * .885 - low4 - H * .04) / (.60 * fh))) : (() => { const f = Math.min(.62, (low - 72) / (.694 * fh)); return sit(W - m - 62 * fh / 380 * f, low - 22 * fh / 380 * f, f) })(),
      a: card(gx + 28 * u, gy + 565 * u, u), b: card(wide ? R - cw + Math.min(10, m * .3) : R - cw, wide ? Math.min(gy + 627 * u - cardH * cs / 2, H - cardH * cs - 26) : Math.min(H - cardH * cs - 14, H * .97 - cardH * cs), cs), c: { h: [X, Y, 1], d: [X + names, dayY, 1] },
      pill: [gx + (wide ? 152 : 168) * u, gy + 127 * u] };
    // the plate is drawn at the size it has in front, so its edge stays fine
    plate.style.width = cw + 'px'; plate.style.height = cardH * cs + 'px'; plate.style.borderRadius = 28 * cs + 'px'; plate.style.fontSize = 10 * cs + 'px'; P.ps = cs;
    // the lines
    const thick = clamp(lw / 60 * .5, 3, 7), x = q => q * (lw - thick) + thick / 2; P.x = x;
    ticks.forEach((e, i) => { const n = Math.max(1.3 * Math.min(k, 1.5), 1.3), r = i % 4 ? .19 : .34; e.style.width = n + 'px'; e.style.height = tall * r + 'px'; e.$x = x(i / 60) - n / 2; e.$y = tall * (1 - r) / 2; e.$a = i < NOW ? .36 : .16; const near = [...sips, next].some(s => Math.abs((s - FROM) / 15 - i) < .55); e.$q = near; e.style.opacity = near ? 0 : e.$a });
    bars.forEach((e, i) => { e.style.width = thick + 'px'; e.style.height = tall * .84 + 'px'; e.$x = x((sips[i] - FROM) / LONG) - thick / 2; e.$y = tall * .08 });
    outline.style.width = thick + 1.5 + 'px'; outline.style.height = tall * .56 + 'px'; outline.style.borderWidth = Math.max(1.2, k * .6) + 'px'; outline.$x = x((next - FROM) / LONG) - thick / 2 - .75; outline.$y = tall * .22;
    drop.style.width = drop.style.height = 24 * k + 'px'; drop.$x = x((sips[LAST] - FROM) / LONG) - 12 * k;
    const at = (e, x, y, a = -50) => { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.translate = `${a}% 0` };
    // the times: the first and the last one, and between them those that have room to stand
    const spot = sips.map(m => x((m - FROM) / LONG)); let before = spot[0]; times.forEach((e, i) => { e.$on = i === 0 || i === LAST || !small && spot[i] - before > 3.4 * fs && spot[LAST] - spot[i] > 3.4 * fs; if (e.$on) before = spot[i]; e.style.fontSize = fs + 'px'; at(e, spot[i], -fs * 1.6) });
    // the hours: eleven points in the phone, as large as the other writing when the day is open
    P.hour = 11 * k / fs; hours.forEach((e, i) => { e.style.fontSize = fs + 'px'; e.style.transformOrigin = (i === 0 ? 0 : i === 4 ? 100 : 50) + '% 0'; at(e, i === 0 ? 0 : i === 4 ? lw : x([0, 240, sips[LAST] - FROM, 600, 900][i] / LONG), tall + fs * .5, 0); e.$t0 = i === 0 ? 0 : i === 4 ? -100 : -50 });
    today.style.fontSize = fs + 'px'; at(today, -names, tall / 2 - fs * .6, 0);
    weekBox.style.width = w + 'px'; weekBox.style.fontSize = fs + 'px'; weekBox.style.transform = `translate(${X}px,${weekY}px)`;
    const rh = Math.min((B - weekY) / rows.length, fs * (wide ? 3.4 : 5.5)), lh = Math.min(rh * .54, fs * 2.1), lt = thick > 5 ? 3 : 2;
    rows.forEach(({ r, l }, i) => { r.style.top = i * rh + 'px'; r.style.height = rh + 'px'; l.forEach(e => { e.style.left = Math.round(X + names + x(e.$m) - lt / 2) - X + 'px'; e.style.width = lt + 'px'; e.style.top = (rh - lh) / 2 + 'px'; e.style.height = lh + 'px' }) });
    P.next = [R, Y]; nextBox.style.width = '0px'; nextBox.style.direction = 'rtl'; at(nextBox, R, Y + headH * .02, 0); nextBox.style.width = 'auto'; nextBox.style.translate = '-100% 0'; nextBox.style.direction = '';
    for (const e of [film, phone, plate, head, day, pill, drop, outline, ...ticks, ...bars, ...hours]) e.$ = {};
    el.classList.add('fit'); draw(t);
  }

  /** The whole picture at a second. */
  function draw(t) {
    if (!P) return;
    const step = ease(part(t, LAND - .97, LAND + .05)), open = ease(part(t, OPEN, OPEN + 1.15)), won = t - COUNT, moving = ease(part(t, OPEN - .05, OPEN + 1.2));
    // words
    const n = t < LIFT - .08 ? 1 : t < LAND - .05 ? 2 : t < OPEN - .1 ? 3 : 4; if (n !== words.$n) { words.$n = n; words.classList.toggle('end', n === 4); heads.forEach((b, i) => b.toggleAttribute('aria-current', i === Math.min(n, 3) - 1)); tells.forEach((p, i) => p.dataset.is = i + 1 === n ? 'in' : ''); }
    // the bottle steps aside for the day
    place(film, ...between(P.home, P.done, moving));
    // the phone
    const gone = ease(part(t, OPEN - .05, OPEN + .6)); see(phone, 1 - gone); set(phone, 'transform', `translateX(${(P.wide ? 40 : 24) * gone}px) scale(${(1 - .06 * gone).toFixed(4)})`); set(phone, 'visibility', gone < 1 ? 'visible' : 'hidden');
    const up = ease(part(t, LIFT, LIFT + .3)) * (1 - ease(part(t, LAND, LAND + .3))), b = clamp((t - .6) / .2, 0, BREATH.length - 1.001), beat = .5 + .5 * Math.cos((mix(BREATH[b | 0], BREATH[(b | 0) + 1], b % 1) - 1.55) * Math.PI), lit = ease(part(t, GLOW, GLOW + .9)) * (1 - ease(part(t, LAND + .05, LAND + .6)));
    see(states[0], clamp(1 - 2 * up)); see(states[1], clamp(2 * up - 1)); set(states[0], 'transform', `translateY(${-50 * up}%)`); set(states[1], 'transform', `translateY(${50 * (1 - up)}%)`);
    see(due, lit * (.55 + .45 * beat));
    const drinks = ease(part(t, GLOW + .3, GLOW + .6)) * (1 - ease(part(t, COUNT - .28, COUNT - .08))), counts = t < 3 ? 1 - ease(part(t, GLOW + .18, GLOW + .36)) : ease(part(t, COUNT - .1, COUNT + .2));
    see(discs[1], drinks); see(discs[0], counts); set(discs[1], 'transform', `translateY(${t > 3 ? -14 * (1 - drinks) : 14 * (1 - drinks)}%) scaleY(.94)`); set(discs[0], 'transform', `translateY(${t > 3 ? 14 * (1 - counts) : 0}%) scaleY(.94)`);
    const left = 3600 - Math.max(0, Math.floor(t - COUNT - .5)), clockText = left >= 3600 ? '1:00:00' : hm(left); digits(count, t < 3 ? (t < .35 ? '0:02' : '0:01') : clockText); count.classList.toggle('long', t > 3 && left >= 3600);
    set(ring, 'strokeDashoffset', t < 3 ? '.995' : (1 - ease(part(t, COUNT - .18, COUNT + .65))).toFixed(4)); see(ring, t < 3 ? 0 : clamp((t - COUNT + .2) * 6));
    // "Bottle lifted", said where it can be read
    const p = back(part(t, LIFT + .02, LIFT + .5)) * (1 - ease(part(t, LIFT + 1.9, LIFT + 2.2))); see(pill, clamp(p * 1.6)); set(pill, 'transform', `translate(${P.pill[0].toFixed(1)}px,${P.pill[1].toFixed(1)}px) translateX(-100%) scale(${mix(.72, 1, p).toFixed(4)})`);
    // the card: out of the phone, then open
    const c = between(P.a.p, P.b.p, step), hh = open ? between(P.b.h, P.c.h, open) : between(P.a.h, P.b.h, step), dd = open ? between(P.b.d, P.c.d, open) : between(P.a.d, P.b.d, step);
    place(plate, c[0], c[1], c[2] / P.ps); see(plate, 1 - ease(part(t, OPEN, OPEN + .5))); place(head, ...hh); place(day, ...dd);
    // the sip: a drop falls, the line stands up, the number rolls
    const fall = part(t, COUNT - .3, COUNT), sx = won > 0 ? back(part(won, 0, .62)) : 0, roll = ease(part(won, .02, .5));
    see(drop, fall > 0 && fall < 1 ? clamp(fall * 4) : 0); place(drop, drop.$x, mix(-19 * P.k, P.tall / 2 - 12 * P.k, fall * fall));
    set(nums[0], 'transform', `translateY(${-105 * roll}%)`); set(nums[1], 'transform', `translateY(${105 * (1 - roll)}%)`);
    const said = ease(part(won, 0, .3)), later = ease(part(t, OPEN + .5, OPEN + .9)); see(notes[0], clamp(1 - 2 * said)); see(notes[1], clamp(2 * said - 1) * clamp(1 - 2 * later)); see(notes[2], clamp(2 * later - 1));        // one goes, then the next comes
    // the lines answer: a ripple from the new one, and a crest when the day opens
    const run2 = (t - OPEN - .55) / .75, quiet = won < 0 || won > 1.3;
    ticks.forEach((e, i) => { let s = 1, a = e.$q ? 0 : e.$a; const d = Math.abs(i - NOW), r = won - d / 42; if (!quiet && r > 0 && d < 24) { const v = Math.exp(-d / 7 - 6 * r) * Math.sin(r / .44 * 2 * Math.PI); s += 1.9 * v; if (!e.$q) a += .5 * Math.max(v, 0) } s += 1.1 * wave((run2 * 1.35 - i / 60) / .35); place(e, e.$x, e.$y, 1, Math.max(s, .05)); see(e, a) });
    bars.forEach((e, i) => { const last = i === LAST; place(e, e.$x, e.$y, 1, (last ? Math.max(sx, 0) : 1 + (quiet ? 0 : .16 * Math.exp(-(LAST - i) * .6 - 5 * won) * Math.sin(won * 14))) * (1 + .16 * wave((run2 * 1.35 - (sips[i] - FROM) / LONG) / .35))); if (last) see(e, clamp(sx * 6)) });
    const o = back(part(won, .22, .7)); see(outline, clamp(o * 2) * .9); place(outline, outline.$x, outline.$y, 1, Math.max(mix(.4, 1, o), 0));
    now(won, t);
    // the open day: the times, line by line, and the days before
    times.forEach((e, i) => { const k = e.$on ? out(part(t, OPEN + .8 + i * .04, OPEN + 1.3 + i * .04)) : 0; see(e, k); set(e, 'transform', `translateY(${(40 * (1 - k)).toFixed(1)}%)`) });
    const h = ease(part(t, OPEN + .8, OPEN + 1.2)); const some = P.lw < 15 * P.fs ? 0 : h; see(hours[1], some); see(hours[3], some); const hk = mix(P.hour, 1, open); for (const e of hours) set(e, 'transform', `translateX(${e.$t0}%) scale(${hk.toFixed(3)})`); see(today, h);
    rows.forEach(({ r, l }, i) => { const a = OPEN + 1.0 + i * .1; see(r, ease(part(t, a, a + .3))); l.forEach(e => set(e, 'transform', `scaleY(${Math.max(back(part(t, a + e.$m * .45, a + .5 + e.$m * .45)), 0).toFixed(3)})`)) });
    see(nextBox, ease(part(t, OPEN + .9, OPEN + 1.4))); digits(nextBox.firstChild, clockText);
  }
  // the dark line of now, until the sip stands in its place
  const nowLine = make('i', day);
  function now(won) { if (nowLine.$w !== P.lw) { nowLine.$w = P.lw; nowLine.$ = {}; const n = Math.max(1.5 * Math.min(P.k, 1.5), 1.5); nowLine.style.width = n + 'px'; nowLine.style.height = P.tall + 'px'; nowLine.$x = P.x((sips[LAST] - FROM) / LONG) - n / 2 } place(nowLine, nowLine.$x, 0); see(nowLine, 1 - clamp(won * 8)) }

  function load() {
    if (loaded) return; loaded = true; const s = small ? '-s' : '';
    q('calm').src = A + 'calm.webp'; due.src = A + 'due.webp'; last.src = A + `last${s}.webp`;
    if (!calm.matches) { video.src = A + `sip${s}.mp4`; video.preload = 'auto'; video.load() }
  }
  /** The second of the picture that is really on the screen, not of the one the player has reached: so the app waits if the film stumbles. */
  let seen = null; const shown = (now, m) => { seen = { at: m.mediaTime, now: m.expectedDisplayTime }; video.requestVideoFrameCallback(shown) }; video.requestVideoFrameCallback?.(shown);
  const second = () => { const age = seen ? (performance.now() - seen.now) / 1000 : 9; return age < .7 && Math.abs(video.currentTime - seen.at) < 1.5 ? Math.min(seen.at + clamp(age, 0, .05), video.currentTime + .05) : video.currentTime };
  const films = () => video.readyState >= 2 && !video.error;
  function frame(dt) {
    if (t < FILM && !video.ended) {
      if (films() && !video.paused) { waited = 0; see(video, 1); const v = second(), e = v - (t + dt); t = e > .4 ? v : t + dt * clamp(1 + e * 8, 0, 3) }          // a little faster or slower, never back
      else if ((waited += dt) < 2.5) { if (video.readyState >= 3 && video.paused) video.play().catch(() => waited = 9); return }          // it is still coming: the first picture stands
      else { t += dt; if (t > LAND + .6) see(last, 1) }                                                                                           // no film on this device: the app tells it alone
    } else t += dt;
    if (t >= END && !el.classList.contains('rest')) { el.classList.add('rest'); el.classList.remove('go') }
    if (t < END + .1) draw(t); else { const s = Math.floor(t - COUNT - .5); if (s !== frame.s) { frame.s = s; digits(nextBox.firstChild, hm(Math.max(3600 - s, 0))) } }
  }
  /** From the beginning, or from one of the three steps. */
  function play(from) {
    t = from; waited = 0; seen = null; el.classList.remove('rest'); el.classList.add('go'); see(last, 0); draw(t);
    try { video.currentTime = from } catch {} video.play().catch(e => { if (e.name === 'NotAllowedError') waited = 9 }); stop?.(); stop = run(frame, el);
  }
  function enter() { inside = true; load(); if (calm.matches) { see(last, 1); draw(t = END) } else landed(1200).then(() => { if (inside && !stop) play(0) }) }
  function leave() { inside = false; stop?.(); stop = null; video.pause(); el.classList.remove('rest', 'go'); if (!calm.matches) { see(last, 0); see(video, 0); draw(t = 0) } }          // out of sight it goes back to its first picture

  if (calm.matches) tells[3].textContent = 'The light reminds you to drink. Every sip is counted, to the minute.';      // the still page shows the last picture only, so its sentence says what the others said
  fit(); if (calm.matches) { load(); draw(t = END) }
  document.fonts?.ready.then(fit); let wait; new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(fit, 60) }).observe(stage);
  if (calm.matches) for (const b of heads) b.disabled = true;
  else { heads.forEach((b, i) => b.addEventListener('click', () => { load(); play([0, LIFT - .3, LAND - 1.2][i]) })); q('again').addEventListener('click', () => play(0)) }
  scene(el, { near: load, enter, leave, share: .75 });
  return { at(s) { stop?.(); stop = null; load(); t = s; see(video, 1); video.pause(); video.currentTime = Math.min(s, FILM); el.classList.toggle('rest', s >= END); el.classList.remove('go'); draw(s) }, get t() { return t }, video };
}
