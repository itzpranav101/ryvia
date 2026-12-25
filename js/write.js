// write.js : a question, suggestion or comment. "It's sent" appears only after the script has said that the message is kept.
const SAY = {
  empty: 'Please write something first.', bare: 'Without an email we cannot answer you. Add it, or send it anyway.', anyway: 'Send anyway', email: 'Please check the email address, or leave it empty.',
  offline: 'No connection. Your words are still here, so just try again.', slow: 'No answer yet. Your words are still here. Try again, or write to hello@ryvia.xyz.',
  down: 'That did not work. Try again, or write to hello@ryvia.xyz.', file: 'This works when the page is online.',
};
for (const form of document.querySelectorAll('form[data-write]')) {
  const box = form.closest('.write'), sent = box.querySelector('.sent'), msg = form.querySelector('.msg'), button = form.querySelector('.btn');
  const words = form.elements.message, mail = form.elements.email, trap = form.elements.website, name = button.textContent;
  let busy = false, asked = false;      // asked: a question without an email has been pointed out once
  form.noValidate = true;
  const clear = () => { msg.textContent = ''; words.removeAttribute('aria-invalid'); mail.removeAttribute('aria-invalid'); };
  const fail = (text, field) => { msg.textContent = text; if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); } };
  const ask = on => { asked = on; button.textContent = on ? SAY.anyway : name; form.toggleAttribute('data-asked', on); };
  form.addEventListener('input', () => { clear(); if (asked) ask(false); });
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return; clear();
    const address = mail.value.trim();
    if (words.value.trim().length < 2) return fail(SAY.empty, words);
    if (address && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(address)) return fail(SAY.email, mail);
    if (!address && !asked && form.elements.kind.value === 'Question') { ask(true); return fail(SAY.bare); }
    if (trap.value) { trap.value = ''; return fail(SAY.down); }            // a robot, or a browser that fills in too much
    if (!/^https?:$/.test(location.protocol)) return fail(SAY.file);
    const body = new URLSearchParams(new FormData(form)); body.set('js', '1');
    const stop = new AbortController(), clock = setTimeout(() => stop.abort(), 20000);
    busy = true; button.setAttribute('aria-disabled', 'true'); button.textContent = 'Sending…';
    let trouble = '';
    try {
      const a = await (await fetch(form.action, { method: 'POST', body, signal: stop.signal, cache: 'no-store' })).json();
      if (a?.ok !== true) trouble = a?.error === 'email' ? 'email' : a?.error === 'empty' ? 'empty' : 'down';
    } catch (err) { trouble = err.name === 'AbortError' ? 'slow' : navigator.onLine === false ? 'offline' : 'down'; }
    clearTimeout(clock); busy = false; button.removeAttribute('aria-disabled'); ask(false);
    if (trouble) return fail(SAY[trouble], trouble === 'email' ? mail : trouble === 'empty' ? words : null);
    sent.querySelector('p').textContent = address ? 'The answer comes to your email.' : 'You left no email, so there will be no answer.';
    words.value = ''; form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true });
  });
  sent.querySelector('button').addEventListener('click', () => { sent.hidden = true; form.hidden = false; words.focus({ preventScroll: true }); });
}
