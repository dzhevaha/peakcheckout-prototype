(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const map = (v, a, b) => clamp((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const smooth = t => t * t * (3 - 2 * t);
  const eur = v => '€' + v.toFixed(2);

  /* ---------------- frames ---------------- */
  const FRAMES = 97;
  const canvas = $('#film'), ctx = canvas.getContext('2d');
  const big = Math.min(window.devicePixelRatio || 1, 2) * innerWidth > 1500;
  const prefix = big ? 'frames/f' : 'frames/m';
  const imgs = new Array(FRAMES);
  let skyTop = 'rgb(13,29,85)';
  for (let i = 0; i < FRAMES; i++) {
    const im = new Image();
    im.decoding = 'async';
    im.src = `${prefix}${String(i + 1).padStart(3, '0')}.webp`;
    if (i === 0) im.onload = () => { sampleSky(im); draw(true); };
    imgs[i] = im;
  }
  function sampleSky(im) {
    try {
      const c = document.createElement('canvas'); c.width = 8; c.height = 8;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight * .04, 0, 0, 8, 8);
      const d = x.getImageData(4, 4, 1, 1).data; skyTop = `rgb(${d[0]},${d[1]},${d[2]})`;
    } catch (e) {}
  }

  let W = innerWidth, H = innerHeight, DPR = 1;
  function resize() {
    W = innerWidth; H = innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    measure(); buildCps(); draw(true);
  }

  let shownFrame = -1, curFrame = 0, targetFrame = 0;
  function nearestLoaded(i) {
    for (let d = 0; d < FRAMES; d++) {
      const a = imgs[i - d], b = imgs[i + d];
      if (a && a.complete && a.naturalWidth) return a;
      if (b && b.complete && b.naturalWidth) return b;
    }
    return null;
  }
  function draw(force) {
    const i = Math.round(curFrame);
    if (!force && i === shownFrame) return;
    const im = nearestLoaded(i); if (!im) return;
    shownFrame = i;
    const cw = canvas.width, ch = canvas.height, iw = im.naturalWidth, ih = im.naturalHeight;
    if (W / H >= 1.15) {
      const s = Math.max(cw / iw, ch / ih);
      const dw = iw * s, dh = ih * s;
      ctx.drawImage(im, (cw - dw) * .5, (ch - dh) * .72, dw, dh);
    } else {
      // portrait: the scene sits at the bottom, sky continues above
      const dh = ch * .56, s = dh / ih, dw = iw * s;
      const x = (cw - dw) * .62, y = ch - dh;
      const g = ctx.createLinearGradient(0, 0, 0, y);
      g.addColorStop(0, '#081438'); g.addColorStop(1, skyTop);
      ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(im, x, y, dw, dh);
      const fh = dh * .5, f = ctx.createLinearGradient(0, y, 0, y + fh);
      const m = skyTop.match(/\d+/g) || [13, 29, 85];
      [[0, 1], [.25, .82], [.5, .5], [.75, .2], [1, 0]].forEach(([o, a]) => f.addColorStop(o, `rgba(${m[0]},${m[1]},${m[2]},${a})`));
      ctx.fillStyle = f; ctx.fillRect(0, y - 1, cw, fh + 1);
    }
  }

  /* ---------------- HUD checkpoints ---------------- */
  const CPS = [
    { at: .2, t: 'One page, one scroll', s: 'Contact, address, shipping and payment. No next step.' },
    { at: .46, t: 'One line to install', s: '<code>{% render \'peak-checkout\' %}</code>' },
    { at: .82, t: 'Payment cleared', s: '€70.51 · 38 seconds on the page' },
    { at: .92, t: 'Order #1042', s: 'In Shopify Admin, tagged, inventory claimed.' },
    { at: 1, t: 'In your own Whop balance', s: 'Your account, your money. No hold from us.', end: true },
  ];
  const cpsEl = $('#cps');
  function buildCps() {
    cpsEl.innerHTML = '';
    CPS.forEach(c => {
      const d = document.createElement('div');
      d.className = 'cp' + (c.at >= .75 ? ' end' : '');
      d.style.left = (c.at * 100) + '%';
      d.innerHTML = `<div class="cp-in"><b>${c.t}</b><span>${c.s}</span></div>`;
      cpsEl.appendChild(d); c.el = d;
    });
  }

  /* ---------------- product mock geometry ---------------- */
  const mock = $('#mock'), lens = $('#lens'), lensPanel = $('#lensPanel');
  const STEP_REGIONS = ['payment', 'address', 'bump', 'discount', 'trust', 'events'];
  const regions = {};
  let MW = 1180, MH = 1500;
  function measure() {
    const prev = mock.style.transform;
    mock.style.transform = 'none';
    const m = mock.getBoundingClientRect();
    MW = mock.offsetWidth; MH = $('.win', mock).offsetHeight;
    $$('[data-r]', mock).forEach(el => {
      const r = el.getBoundingClientRect();
      regions[el.dataset.r] = { el, x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height };
    });
    // the discount step also shows the totals underneath
    const tot = $('.tot', mock).getBoundingClientRect();
    const d = regions.discount;
    d.h = tot.bottom - m.top - d.y;
    const b = regions.bump; // bump: include a little air
    mock.style.transform = prev;
  }
  function lensRect() {
    if (W < 860) return { l: 12, t: H * .40, r: W - 12, b: H - 14 };
    return { l: W * .425, t: 84, r: W - W * .035, b: H - 26 };
  }
  function camFull(rp) {
    const s = W < 860 ? (W * .94) / MW : Math.min((W * .72) / MW, 1);
    const top = (W < 860 ? 150 : Math.max(150, H * .13 + 72));
    return { px: MW / 2, py: 0, sx: W / 2, sy: top + (1 - rp) * H * .9, s };
  }
  function camStep(i) {
    const R = regions[STEP_REGIONS[i]], L = lensRect();
    const lw = L.r - L.l, lh = L.b - L.t;
    const s = clamp(Math.min(lw * .8 / R.w, lh * .72 / R.h), .5, 1.2);
    const px = R.x + R.w / 2;
    let sx = (L.l + L.r) / 2;
    // keep the window's edges outside the lens horizontally (no empty strip at the side)
    const left = sx - px * s, right = left + MW * s;
    if (MW * s >= lw) { if (left > L.l) sx -= left - L.l; else if (right < L.r) sx += L.r - right; }
    return { px, py: R.y + R.h / 2, sx, sy: (L.t + L.b) / 2, s };
  }
  const mixCam = (a, b, t) => ({ px: lerp(a.px, b.px, t), py: lerp(a.py, b.py, t), sx: lerp(a.sx, b.sx, t), sy: lerp(a.sy, b.sy, t), s: lerp(a.s, b.s, t) });
  function applyCam(c) {
    mock.style.transform = `translate(${(c.sx - c.px * c.s).toFixed(2)}px,${(c.sy - c.py * c.s).toFixed(2)}px) scale(${c.s.toFixed(4)})`;
  }

  /* ---------------- checkout states ---------------- */
  const el = {
    addrVal: $('#addrVal'), caret: $('#caret'), sugg: $('#sugg'), postal: $('#postal'), city: $('#city'),
    addrFld: $('.fld-focus'), bump: $('#bump'), bumpTick: $('#bumpTick'), liBump: $('#liBump'),
    discVal: $('#discVal'), discCaret: $('#discCaret'), discBtn: $('#discBtn'), discOk: $('#discOk'),
    tSub: $('#tSub'), tDisc: $('#tDisc'), tDiscRow: $('#tDiscRow'), tTotal: $('#tTotal'), payTotal: $('#payTotal'),
    payNow: $('#payNow'), events: $('#events'), evRows: $$('#evList li'), evDest: $('#evDest'), tot: $('.tot'),
  };
  const ADDR = '14 Harcourt Street', CODE = 'WINTER10';
  let lastState = '';
  function setState(idx, frac) {
    // address
    let addr = ADDR, typing = false, sugg = false, filled = true;
    if (idx === 1) {
      if (frac < .58) { typing = true; filled = false; addr = ADDR.slice(0, Math.round(map(frac, .06, .4) * 7)); sugg = frac > .42; }
    }
    // bump & discount
    const bump = idx > 2 || (idx === 2 && frac > .35);
    let code = '', applied = false;
    if (idx > 3 || (idx === 3 && frac > .5)) { code = CODE; applied = true; }
    else if (idx === 3) code = CODE.slice(0, Math.round(map(frac, .06, .38) * CODE.length));
    const paid = idx >= 5;
    const evN = idx === 5 ? Math.min(5, Math.floor(map(frac, 0, .5) * 5) + 1) : (idx > 5 ? 5 : 0);
    const evDest = idx === 5 && frac > .54;

    const key = [addr, typing, sugg, filled, bump, code, applied, paid, evN, evDest, idx].join('|');
    if (key === lastState) return; lastState = key;

    el.addrVal.textContent = addr;
    el.addrFld.classList.toggle('is-typing', typing);
    el.caret.style.left = (13 + measureText(addr)) + 'px';
    el.sugg.classList.toggle('show', sugg);
    el.postal.textContent = filled ? 'D02 HW74' : '';
    el.city.textContent = filled ? 'Dublin' : '';

    el.bump.classList.toggle('checked', bump);
    el.bumpTick.classList.toggle('on', bump);
    el.liBump.classList.toggle('show', bump);

    el.discVal.textContent = code;
    el.discCaret.classList.toggle('show', idx === 3 && !applied);
    el.discCaret.style.left = (13 + measureText(code)) + 'px';
    el.discBtn.classList.toggle('ready', code.length === CODE.length);
    el.discOk.classList.toggle('show', applied);

    const sub = 64.90 + (bump ? 7.95 : 0), disc = applied ? Math.round(sub * 10) / 100 : 0;
    const total = sub - disc + 4.95;
    el.tSub.textContent = eur(sub);
    el.tDisc.textContent = '−' + eur(disc);
    el.tDiscRow.classList.toggle('show', applied);
    el.tTotal.textContent = eur(total);
    el.payTotal.textContent = eur(total);
    el.payNow.classList.toggle('paid', paid);
    el.payNow.firstChild.textContent = paid ? 'Paid · ' : 'Pay now · ';

    el.events.classList.toggle('show', idx >= 5);
    el.evRows.forEach((r, i) => r.classList.toggle('on', i < evN));
    el.evDest.classList.toggle('on', evDest);
  }
  const mctx = document.createElement('canvas').getContext('2d');
  function measureText(t) { mctx.font = '15px "Geist", sans-serif'; return mctx.measureText(t).width; }

  /* ---------------- master timeline ---------------- */
  const scrolly = $('#scrolly'), hero = $('#hero'), hud = $('#hud'), hudFill = $('#hudFill'), hudStart = $('#hudStart'), hudClock = $('#hudClock');
  const clock = $('#clock'), clockLabel = $('#clockLabel'), whiteout = $('#whiteout'), riseTitle = $('#riseTitle');
  const walk = $('#walk'), stepsEls = $$('#steps li'), nav = $('#nav');
  // scroll (vh) -> frame. The hero ends at HERO_T (runner past the tape); the last frames play during the transition.
  const HERO_T = 190, HERO_F = 75;
  const FK = [[0, 0], [95, 50], [HERO_T, HERO_F], [272, 96]];
  const STEP0 = 350, STEPLEN = 75, REST = .64;
  let activeStep = '', litEl = [];
  let curStep = -1, camPos = 0, camTween = { from: 0, to: 0, t0: 0, dur: 1 }, sceneStart = 0;

  function frameAt(T) {
    if (T <= FK[0][0]) return 0;
    for (let k = 1; k < FK.length; k++) {
      if (T <= FK[k][0]) { const [a, fa] = FK[k - 1], [b, fb] = FK[k]; return lerp(fa, fb, (T - a) / (b - a)); }
    }
    return FRAMES - 1;
  }
  const PAID_AT = CPS[2].at;
  const restart = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };
  function flash(cpEl) {
    if (hud.style.opacity === '0') return;
    restart(cpEl, 'hit'); restart(hudFill, 'flash');
    if (cpEl === CPS[2].el) restart(clock, 'flash');
  }
  let lastT = 0;

  function update() {
    const rect = scrolly.getBoundingClientRect();
    const T = -rect.top / H * 100; // scrolled distance in vh
    lastT = T;

    // film
    targetFrame = frameAt(T);
    const push = 1 + .07 * easeInOut(map(T, HERO_T, 272));
    canvas.style.transform = `scale(${push})`;

    // hero copy: stays put for the whole race, leaves with the hero
    const ho = easeInOut(map(T, HERO_T + 1, HERO_T + 20));
    hero.style.opacity = 1 - ho;
    hero.style.transform = `translate(-50%, ${-ho * 60}px)`;
    hero.style.visibility = ho >= 1 ? 'hidden' : '';

    // timing strip: visible from the first frame, complete when the hero ends
    const r = clamp(targetFrame / HERO_F);
    hud.style.opacity = 1 - map(T, HERO_T + 4, HERO_T + 24);
    hudFill.style.width = (r * 100) + '%';
    const cue = map(r, .005, .05);
    hudStart.style.opacity = 1 - cue;
    hudStart.style.transform = `translate(-50%, ${-cue * 10}px)`;
    hudClock.style.opacity = map(r, .02, .07);
    const tr = clamp(r / PAID_AT);
    clock.textContent = (38 * tr).toFixed(2).padStart(5, '0');
    const isPaid = r >= PAID_AT;
    clock.classList.toggle('paid', isPaid);
    clockLabel.textContent = isPaid ? 'Paid in' : 'Time on the page';
    clockLabel.classList.toggle('paid', isPaid);
    CPS.forEach((c, i) => {
      const on = r >= c.at - .02, next = CPS[i + 1];
      if (on && !c.wasOn) flash(c.el);
      c.wasOn = on;
      c.el.classList.toggle('on', on);
      c.el.classList.toggle('past', !!(next && r >= next.at - .02));
    });

    // the product rises while the last frames still play; the film fades to white under it
    const wo = smooth(map(T, 240, 272));
    whiteout.style.opacity = wo;
    const rp = easeOut(map(T, HERO_T + 4, 258));
    const sp = easeInOut(map(T, 300, STEP0));
    riseTitle.style.opacity = map(T, 254, 280) * (1 - map(T, 298, 318));
    riseTitle.style.transform = `translateY(${(1 - map(T, 254, 280)) * 24 - map(T, 298, 318) * 30}px)`;

    // steps: scroll only decides WHICH step is active; camera and the little scenes play on their own clock,
    // so the picture is never caught half-way, whatever the scroll position.
    const now = performance.now();
    const st = (T - STEP0) / STEPLEN;
    const step = st < 0 ? -1 : Math.min(5, Math.floor(st));
    if (step !== curStep) {
      const fwd = step > curStep;
      if (step >= 0) {
        const from = camPos, dist = Math.abs(step - from);
        camTween = { from, to: step, t0: now, dur: curStep < 0 ? 1 : clamp(520 + dist * 260, 520, 1200) };
        sceneStart = fwd ? now + (curStep < 0 ? 120 : camTween.dur * .7) : -1e9;
      }
      curStep = step;
    }
    if (step >= 0) {
      const k = easeInOut(clamp((now - camTween.t0) / camTween.dur));
      camPos = lerp(camTween.from, camTween.to, k);
    } else camPos = 0;
    const scene = step < 0 ? 0 : clamp((now - sceneStart) / (window.__sceneDur || 1700));

    let cam;
    if (sp <= 0) cam = camFull(rp);
    else if (step < 0) cam = mixCam(camFull(1), camStep(0), sp);
    else {
      const a = Math.floor(camPos), b = Math.min(5, a + 1);
      cam = a === b ? camStep(a) : mixCam(camStep(a), camStep(b), camPos - a);
    }
    applyCam(cam);
    mock.style.visibility = T < HERO_T + 2 ? 'hidden' : '';

    // lens clip
    const L = lensRect();
    const ins = [L.t * sp, (W - L.r) * sp, (H - L.b) * sp, L.l * sp];
    lens.style.clipPath = sp > 0 ? `inset(${ins.map(v => v.toFixed(1) + 'px').join(' ')} round ${(22 * sp).toFixed(1)}px)` : 'none';
    lensPanel.style.opacity = sp;

    // walkthrough copy
    walk.style.opacity = map(T, 312, STEP0 - 5);
    walk.style.transform = W < 860 ? '' : `translateY(calc(-50% + ${(1 - map(T, 312, STEP0)) * 30}px))`;
    const shown = step >= 0 ? step : (sp > .5 ? 0 : -1);
    const focusKey = shown + '|' + (step >= 0);
    if (focusKey !== activeStep) {
      activeStep = focusKey;
      stepsEls.forEach((li, i) => li.classList.toggle('on', i === shown));
      litEl.forEach(e => e.classList.remove('lit'));
      litEl = [];
      if (step >= 0) {
        litEl.push(regions[STEP_REGIONS[step]].el);
        if (step === 2) litEl.push(el.liBump);
        if (step === 3) litEl.push(el.tot);
        litEl.forEach(e => e.classList.add('lit'));
      }
      mock.classList.toggle('focus', step >= 0);
      mock.classList.toggle('ev', step === 5);
    }
    stepsEls.forEach((li, i) => { const b = li.querySelector('.st-bar i'); b.style.width = (i === step ? scene * 100 : 0) + '%'; });
    setState(step, scene * REST);

    nav.classList.toggle('light', wo >= .5);
  }

  function loop() {
    update();
    curFrame += (targetFrame - curFrame) * .22;
    if (Math.abs(targetFrame - curFrame) < .01) curFrame = targetFrame;
    draw(false);
    requestAnimationFrame(loop);
  }

  /* ---------------- smooth scroll + snapping ---------------- */
  let lenis = null;
  if (window.Lenis && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    lenis = new Lenis({ lerp: .09, wheelMultiplier: .9 });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  window.peakScroll = { stop: () => lenis && lenis.stop(), start: () => lenis && lenis.start() };

  // resting points: end of the hero, the risen checkout, and each step once its little scene is complete
  const ANCHORS = [HERO_T - 4, 292, ...[0, 1, 2, 3, 4, 5].map(i => STEP0 + (i + .5) * STEPLEN)];
  const toY = T => scrolly.offsetTop + T / 100 * H;
  let snapTimer = 0, snapping = false, dir = 1, prevY = scrollY;
  function snap() {
    if (snapping || window.__noSnap || document.body.classList.contains('modal-open')) return;
    const T = lastT, last = ANCHORS[ANCHORS.length - 1];
    if (T < ANCHORS[0] - 50 || T > last + 1) return;
    if (T < ANCHORS[0] && dir < 0) return; // scrolling back up into the race: leave it free
    let prev = null, next = null;
    for (const a of ANCHORS) { if (a <= T + .3) prev = a; if (next === null && a >= T - .3) next = a; }
    if (prev !== null && Math.abs(T - prev) < .5) return;
    let target;
    if (dir > 0) target = (prev !== null && T - prev < 4) ? prev : (next ?? prev);
    else target = (next !== null && next - T < 4) ? next : (prev ?? next);
    if (target === null) return;
    snapping = true;
    let finished = false;
    const done = () => { if (finished) return; finished = true; snapping = false; clearTimeout(snapTimer); snapTimer = setTimeout(snap, 200); };
    setTimeout(done, 1600); // safety: never stay locked if the animation was interrupted
    const dist = Math.abs(target - T);
    if (lenis) lenis.scrollTo(toY(target), { duration: clamp(.5 + dist / 90, .55, 1.3), easing: easeInOut, onComplete: done });
    else { window.scrollTo({ top: toY(target), behavior: 'smooth' }); setTimeout(done, 900); }
  }
  addEventListener('scroll', () => {
    const y = scrollY; if (y !== prevY) dir = y > prevY ? 1 : -1; prevY = y;
    clearTimeout(snapTimer); snapTimer = setTimeout(snap, 160);
  }, { passive: true });

  addEventListener('resize', resize);
  document.fonts && document.fonts.ready.then(() => { measure(); lastState = ''; });
  resize();
  requestAnimationFrame(loop);
})();
