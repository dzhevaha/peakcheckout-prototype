/* Book a demo: our own calendar, no third-party widget */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const book = $('#book'), card = $('#bookCard');
  const grid = $('#calGrid'), monthEl = $('#calMonth'), slotsEl = $('#slots'), slotsDay = $('#slotsDay');
  const picked = $('#bookPicked'), form = $('#bookForm');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local time';
  $('#bookTz').textContent = tz.replace(/_/g, ' ');

  const fmtMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
  const fmtDay = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtTime = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const first = new Date(today); first.setDate(first.getDate() + 1);
  const lastDay = new Date(today); lastDay.setDate(lastDay.getDate() + 42);
  let view = new Date(today.getFullYear(), today.getMonth(), 1);
  let day = null, slot = null, lastFocus = null;

  // deterministic "busy" pattern so the calendar looks lived in
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };
  const key = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  function slotsFor(d) {
    const out = [];
    for (let m = 9 * 60; m <= 17 * 60; m += 30) {
      if (hash(key(d) * 100 + m / 30) % 100 < 42) continue;
      const t = new Date(d); t.setHours(0, m, 0, 0); out.push(t);
    }
    return out;
  }
  const bookable = d => d >= first && d <= lastDay && d.getDay() % 6 !== 0 && slotsFor(d).length > 0;

  function renderCal() {
    monthEl.textContent = fmtMonth.format(view);
    $('#calPrev').disabled = view <= new Date(today.getFullYear(), today.getMonth(), 1);
    $('#calNext').disabled = new Date(view.getFullYear(), view.getMonth() + 1, 1) > lastDay;
    grid.innerHTML = '';
    const lead = (view.getDay() + 6) % 7;
    for (let i = 0; i < lead; i++) grid.appendChild(document.createElement('span'));
    const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    for (let n = 1; n <= days; n++) {
      const d = new Date(view.getFullYear(), view.getMonth(), n);
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = n;
      b.setAttribute('aria-label', fmtDay.format(d));
      if (+d === +today) b.classList.add('today');
      if (!bookable(d)) b.disabled = true;
      if (day && +d === +day) { b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); }
      b.addEventListener('click', () => { day = d; slot = null; renderCal(); renderSlots(); });
      grid.appendChild(b);
    }
  }
  function renderSlots() {
    slotsEl.innerHTML = '';
    if (!day) { slotsDay.textContent = 'Pick a day'; slotsEl.innerHTML = '<p class="slots-empty">Free times show up here.</p>'; return; }
    slotsDay.textContent = fmtDay.format(day);
    slotsFor(day).forEach((t, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'slot'; b.textContent = fmtTime.format(t);
      b.style.animationDelay = (i * 22) + 'ms';
      b.addEventListener('click', () => {
        if (slot && +slot === +t) { go(2); return; }
        slot = t; $$('.slot', slotsEl).forEach(x => x.classList.remove('sel'));
        b.classList.add('sel');
        let nb = b.querySelector('.slot-next');
        if (!nb) { nb = document.createElement('span'); nb.className = 'slot-next'; nb.textContent = 'Next'; b.appendChild(nb); }
        updatePicked();
      });
      slotsEl.appendChild(b);
    });
  }
  function updatePicked() {
    picked.innerHTML = slot ? `<b>${fmtDay.format(slot)}</b><span>${fmtTime.format(slot)} – ${fmtTime.format(new Date(+slot + 20 * 60000))}</span>` : '';
    picked.classList.toggle('show', !!slot);
  }
  function go(n) {
    $$('.book-step', book).forEach(s => s.classList.toggle('is-on', +s.dataset.step === n));
    card.dataset.step = n;
    if (n === 2) setTimeout(() => form.elements.name.focus(), 60);
  }

  $('#calPrev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderCal(); });
  $('#calNext').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderCal(); });
  $$('[data-back]', book).forEach(b => b.addEventListener('click', () => go(1)));

  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = true;
    ['name', 'email', 'store'].forEach(n => {
      const f = form.elements[n];
      const bad = !f.value.trim() || (n === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
      f.closest('.bf').classList.toggle('err', bad); if (bad && ok) { f.focus(); ok = false; }
    });
    if (!ok) return;
    const email = form.elements.email.value.trim();
    $('#doneText').textContent = `The invite and the call link are on their way to ${email}.`;
    $('#doneWhen').innerHTML = `<b>${fmtDay.format(slot)}</b><span>${fmtTime.format(slot)} – ${fmtTime.format(new Date(+slot + 20 * 60000))} · ${tz.replace(/_/g, ' ')}</span>`;
    const z = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Peak Checkout//Demo//EN', 'BEGIN:VEVENT',
      `UID:${Date.now()}@peakcheckout`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(slot)}`, `DTEND:${z(new Date(+slot + 20 * 60000))}`,
      'SUMMARY:Peak Checkout demo', `DESCRIPTION:Your checkout in test mode, store: ${form.elements.store.value.trim()}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    $('#doneIcs').href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    go(3);
  });
  $$('input', form).forEach(f => f.addEventListener('input', () => f.closest('.bf').classList.remove('err')));

  function open(store) {
    lastFocus = document.activeElement;
    if (store) $('#bookStore').value = store;
    day = null; slot = null; view = new Date(first.getFullYear(), first.getMonth(), 1);
    // preselect the first bookable day so the times column is never empty
    for (let d = new Date(first); d <= lastDay; d.setDate(d.getDate() + 1)) if (bookable(d)) { day = new Date(d); break; }
    if (day) view = new Date(day.getFullYear(), day.getMonth(), 1);
    renderCal(); renderSlots(); updatePicked(); go(1);
    book.hidden = false;
    requestAnimationFrame(() => book.classList.add('open'));
    document.body.classList.add('modal-open');
    window.peakScroll && window.peakScroll.stop();
    setTimeout(() => (grid.querySelector('.sel') || $('.book-x', book)).focus(), 80);
  }
  function close() {
    book.classList.remove('open');
    document.body.classList.remove('modal-open');
    window.peakScroll && window.peakScroll.start();
    setTimeout(() => { book.hidden = true; }, 320);
    lastFocus && lastFocus.focus && lastFocus.focus();
  }
  $$('[data-close]', book).forEach(b => b.addEventListener('click', close));
  addEventListener('keydown', e => {
    if (book.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = $$('button:not([disabled]), input, textarea, a[href]', card).filter(x => x.offsetParent);
      if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); }
    }
  });
  $$('[data-book]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); open(); }));
  $('#heroForm').addEventListener('submit', e => { e.preventDefault(); open($('#heroStore').value.trim()); });
})();
