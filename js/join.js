// join.js : the waitlist. Both forms on the page and the button in the header share one state.
// The rule above all others: "You're on the list." appears only after the server's own answer says it took the address.
//
// Where the addresses go stands once in the page: <meta name="waitlist" content="...">
//   "/"                       the page's own host, Netlify, with its forms "waitlist" and "leave" (see HOSTING.md)
//   "https://.../exec"        the Google Sheet with the small script (the second way in HOSTING.md); it answers in JSON
import {hand} from './hand.js';
import {calm} from '../kit/play.js';
import {$, $$} from './touch.js';

const SAY = {
  on: 'You’re on the list.', then: 'We write to you when prices are out.', off: 'Take me off again',
  empty: 'Please type your email first.',
  look: 'It should look like name@example.com.',
  offline: 'No connection. Your address is still here, so just try again.',
  slow: 'No answer yet. Your address is still here, so just try again.',
  down: 'That did not work. Please try again in a minute.',
  closed: 'The waitlist opens when the page is online.',
  left: { sheet: 'If that address was on the list, it is gone now.', desk: 'We got it. That address comes off the list.' },
  join: 'Join the waitlist', send: 'Sending…', leave: 'Leave the list', back: 'Back',
};

/* ---------- the server ---------- */
const where = () => {
  const to = ($('meta[name=waitlist]')?.content || '').trim();
  if (!to || !/^https?:$/.test(location.protocol)) return { kind: 'none' };
  const url = new URL(to, location.href);
  return { url: url.href, kind: url.origin === location.origin ? 'desk' : 'sheet' };
};
// -> 'ok' | 'bad' | 'offline' | 'slow' | 'down' | 'closed'
async function send(todo, email, place) {
  const { url, kind } = where();
  if (kind === 'none') { if (location.protocol !== 'file:') console.warn('waitlist: no address in <meta name="waitlist">'); return 'closed'; }
  const body = new URLSearchParams(kind === 'desk'
    ? { 'form-name': todo === 'join' ? 'waitlist' : 'leave', place, website: '', email }
    : { js: '1', do: todo, place, website: '', email });
  const stop = new AbortController(), clock = setTimeout(() => stop.abort(), kind === 'desk' ? 10000 : 20000);
  let blocked = false; const seen = () => blocked = true; addEventListener('securitypolicyviolation', seen);
  try {
    const r = await fetch(url, { method: 'POST', body, signal: stop.signal, cache: 'no-store' });
    if (kind === 'sheet') {                                      // the script says in words that the line stands in the sheet
      const a = await r.json().catch(() => null);
      return a?.ok === true ? 'ok' : a?.error === 'email' ? 'bad' : 'down';
    }
    // A plain file server may answer anything with a page and "200". Only the host with the list signs its answers.
    const host = r.headers.has('x-nf-request-id') || /netlify/i.test(r.headers.get('server') || '') || location.hostname.endsWith('.netlify.app');
    if (r.ok) { if (!host) console.warn('waitlist: this server keeps no list, nothing was stored'); return host ? 'ok' : 'closed'; }
    if (r.status === 400 || r.status === 422) return 'bad';
    if (!host && [404, 405, 501].includes(r.status)) return 'closed';
    if (r.status === 404) console.warn('waitlist: the host does not know this form. Switch on form detection, then drop the folder again (HOSTING.md, steps 3 and 4).');
    return 'down';
  } catch (e) {
    if (e.name === 'AbortError') return 'slow';
    if (blocked) return 'closed';
    return navigator.onLine === false || kind === 'desk' ? 'offline' : 'down';
  } finally { clearTimeout(clock); removeEventListener('securitypolicyviolation', seen); }
}
export const join = (email, place = 'top') => send('join', email, place);
export const leave = (email, place = 'end') => send('leave', email, place);

/* ---------- the address ---------- */
export function wrong(text) {                                     // -> what is wrong with it, or ''
  const a = text.trim(), [name, home = '', ...more] = a.split('@');
  if (!a) return SAY.empty;
  if (/\s/.test(a)) return 'There is a space in it. ' + SAY.look;
  if (!a.includes('@')) return 'The @ is missing. ' + SAY.look;
  if (more.length) return 'There is one @ too many. ' + SAY.look;
  if (name && home && !home.includes('.')) return 'The end is missing, like .com. ' + SAY.look;
  if (a.length > 254 || !name || /^\.|\.$|\.\./.test(name) || !/^[^\s@.,;:()<>[\]\\"]+(\.[^\s@.,;:()<>[\]\\"]+)+$/.test(home) || /\.(.|\d+)$/.test(home)) return 'Please check the address. ' + SAY.look;
  return '';
}

/* ---------- one state for the whole page ---------- */
const forms = [];                                                  // {el, field, button, msg, trap, done, place, big}
let joined = false, busy = null, trouble = null, round = null, gone = null, typed = '';
// busy: {f, todo} · trouble: {f, words, field} · round: the form that is turned round to "Leave the list" · gone: the one that says it is done
const memory = {
  get: () => { try { return localStorage.getItem('joined') === '1'; } catch { return false; } },
  set: yes => { try { yes ? localStorage.setItem('joined', '1') : localStorage.removeItem('joined'); } catch { } },
};

function show() {
  for (const f of forms) {
    const leaving = round === f, mine = trouble?.f === f, sending = !!busy && (leaving ? busy.f === f : busy.todo === 'join');
    const state = gone === f ? 'left' : !leaving && joined ? 'joined' : sending ? 'sending' : mine ? 'error' : leaving ? 'leaving' : 'idle';
    f.el.dataset.state = state; f.el.toggleAttribute('data-leave', leaving);
    label(f, sending ? 'send' : leaving ? 'leave' : 'join');
    const over = state === 'joined' || state === 'left';
    f.button.setAttribute('aria-disabled', String(sending)); f.field.readOnly = sending;
    f.field.setAttribute('aria-invalid', String(mine && trouble.field));
    f.msg.textContent !== (mine ? trouble.words : '') && (f.msg.textContent = mine ? trouble.words : '');
    for (const x of [f.field, f.button, f.label]) if (x) x.inert = over;
    f.done.hidden = !over;
    if (over) {
      f.head.textContent = state === 'joined' ? SAY.on : SAY.left[where().kind === 'sheet' ? 'sheet' : 'desk'];
      f.more.textContent = state === 'joined' ? SAY.then : ''; f.off.textContent = state === 'joined' ? SAY.off : SAY.join;
    }
  }
  const go = $('#top .go'); if (go) { const w = joined ? SAY.on : SAY.join; if (go.textContent.trim() !== w) go.textContent = w; }
  document.documentElement.toggleAttribute('data-joined', joined);
  for (const b of $$('.leave')) b.textContent = round && !busy ? SAY.back : SAY.leave;
}
function label(f, which) {                                         // the three words lie in one cell: the button never changes its width
  for (const s of f.words) {
    const me = s.dataset.w === which, was = s.hasAttribute('data-on'); if (me === was) continue;
    s.toggleAttribute('data-out', was); s.toggleAttribute('data-on', me); s.setAttribute('aria-hidden', String(!me));
  }
}
function fail(f, words, field = false) { trouble = { f, words, field }; show(); if (field) f.field.focus({ preventScroll: true }); }

async function submit(f) {
  if (busy) return;                                                // pressed twice: one is enough
  if (joined && round !== f) return;
  const email = f.field.value.trim(), what = wrong(email), todo = round === f ? 'leave' : 'join';
  if (what) return fail(f, what, true);
  // Something typed into the hidden field: a robot, or a browser that fills in too much. Nothing is sent, nothing is claimed; a person gets through the second time.
  if (f.trap?.value) { f.trap.value = ''; return fail(f, SAY.down); }
  busy = { f, todo }; trouble = null; show();
  const answer = await send(todo, email, f.place);
  busy = null;
  if (answer === 'bad') return fail(f, 'Please check the address. ' + SAY.look, true);
  if (answer !== 'ok') return fail(f, SAY[answer]);
  const here = f.el.contains(document.activeElement) || document.activeElement === document.body;
  if (todo === 'join') {
    joined = hand.joined = true; memory.set(true); typed = email; clear(); show();
    // the coaster answers: its light runs round the ring, then it leaves over the page. Only where the coaster stands on a canvas.
    if (!calm.matches) import(f.place === 'end' ? './end.js' : './open.js').then(m => m.reply()).catch(() => { });
  } else {
    joined = hand.joined = false; memory.set(false); typed = ''; round = null; gone = f; clear(); show();
  }
  if (here) f.done.focus({ preventScroll: true }); else f.msg.textContent = f.head.textContent;      // read aloud either way
}
function clear() { for (const f of forms) f.field.value = ''; }
function turn(f, email = '') {                                      // "Leave the list": the form turns round, the title stays
  round = f; gone = null; trouble = null; show(); f.field.value = email || typed || f.field.value;
  if (!calm.matches) f.el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  f.field.focus({ preventScroll: true });
  const r = f.el.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 40) f.el.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
}
function back(focus = true) { const f = round || gone; round = gone = trouble = null; if (joined) clear(); show(); if (focus && f) (joined ? f.done : f.field).focus({ preventScroll: true }); }

/** "What we store" in the first screen opens where it stands; the words over it make room. */
function store() {
  const link = $('[data-store]'), text = $('.store'); if (!link || !text) return; const name = link.textContent; link.setAttribute('role', 'button'); link.setAttribute('aria-expanded', 'false');
  const turn = () => {
    const list = $$('#open .title,#open .hint,#open .side>*'), was = list.map(e => e.getBoundingClientRect().top), open = text.hidden; text.hidden = !open; link.textContent = open ? 'Close' : name; link.setAttribute('aria-expanded', String(open));
    if (!calm.matches) list.forEach((e, i) => { const d = was[i] - e.getBoundingClientRect().top; if (Math.abs(d) > 1 && !e.contains(link)) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }); });
  };
  link.addEventListener('click', e => { e.preventDefault(); turn(); }); link.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); turn(); } });
}

/* ---------- the forms ---------- */
function make(el, i) {
  const field = $('input[type=email]', el), button = $('button', el), id = field.id || (field.id = 'email-' + i);
  const f = { el, field, button, label: $('label[for]', el) || [...el.querySelectorAll('label')].find(l => !l.closest('.trap')), msg: $('.msg', el), trap: $('[name=website],[name=bot-field]', el), place: $('[name=place]', el)?.value || (i ? 'end' : 'top'), big: el.classList.contains('big') };
  el.noValidate = true; if (!field.placeholder) field.placeholder = ' ';
  if (!f.msg) { f.msg = document.createElement('p'); f.msg.className = 'msg'; f.msg.setAttribute('role', 'status'); el.append(f.msg); }
  f.msg.id ||= 'msg-' + i; field.setAttribute('aria-describedby', f.msg.id);
  const was = button.textContent.trim() || SAY.join; button.textContent = '';
  f.words = [['join', was], ['send', SAY.send], ['leave', SAY.leave]].map(([w, t]) => { const s = document.createElement('span'); s.className = 'w'; s.dataset.w = w; s.textContent = t; s.setAttribute('aria-hidden', 'true'); button.append(s); return s; });
  f.done = Object.assign(document.createElement('div'), { className: 'done', hidden: true, tabIndex: -1 });
  f.head = document.createElement('strong'); f.more = document.createElement('span'); f.off = Object.assign(document.createElement('button'), { type: 'button', className: 'off' });
  const p = document.createElement('p'); p.append(f.more, ' ', f.off); f.done.append(f.head, p); el.append(f.done);
  f.off.addEventListener('click', () => gone === f ? back() : turn(f));
  el.addEventListener('submit', e => { e.preventDefault(); submit(f); });
  field.addEventListener('input', () => {
    if (trouble?.f === f) { trouble = null; show(); }
    if (round !== f) for (const o of forms) if (o !== f && round !== o && !o.done.contains(document.activeElement)) o.field.value = field.value;      // typed above, it stands below too
  });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && round === f && !busy) { e.preventDefault(); back(); } });
  return f;
}
export function init() {
  $$('form[data-form]').forEach((el, i) => forms.push(make(el, i)));
  if (!forms.length) return;
  joined = hand.joined = memory.get(); store();
  const last = forms.at(-1);
  for (const b of $$('.leave')) b.addEventListener('click', () => { if (busy) return; round ? back() : turn(last); });
  addEventListener('storage', e => { if (e.key === 'joined' && !busy) { joined = hand.joined = memory.get(); show(); } });      // joined in another window
  show();
}
