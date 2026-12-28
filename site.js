{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- the shots come from the list in #record ---------- */
const shots = $$('#record li').map(li => {
  const [d, l] = li.dataset.spot.split(',').map(Number), make = li.classList.contains('make'), html = li.innerHTML;
  li.insertAdjacentHTML('afterbegin', `<span class="sr">${make ? 'Make.' : 'Miss.'} </span>`);
  // feet on the court to scene units: one unit is ten feet, the hoop is at 0,0
  return { html, make, id: li.id, next: li.dataset.next, x: l / 10, z: (d - 5.25) / 10 };
});
const makes = shots.filter(s => s.make).length;
$('#line').textContent = `${makes} for ${shots.length}`;
$$('.pct').forEach(n => { n.textContent = Math.round(makes / shots.length * 100) + '%'; });
$$('.record .pick button').forEach(b => b.onclick = () => {
  $('#record').dataset.show = b.dataset.show;
  $$('.record .pick button').forEach(o => o.setAttribute('aria-pressed', o === b));
});

let scene = Scene;
if (scene) try { scene.init(shots); } catch (e) { console.warn(e); document.documentElement.classList.add('no-gl'); scene = null; }

/* ---------- scrolling turns one shape into the next ---------- */
if (scene) {
  const parts = $$('[data-shape]'), names = parts.map(p => p.dataset.shape);
  let want = 0, now = 0, raf = 0;
  const read = () => {
    const h = innerHeight;
    want = 0;
    parts.forEach((p, i) => { if (i) { const t = clamp((h * .95 - p.getBoundingClientRect().top) / (h * .75)); if (t > 0) want = i - 1 + t; } });
    raf ||= requestAnimationFrame(step);
  };
  const step = () => {
    raf = 0;
    now += (want - now) * (still.matches ? 1 : .14);
    if (Math.abs(want - now) < .002) now = want;
    const i = Math.min(names.length - 2, Math.floor(now));
    scene.show(names[i], names[i + 1], now - i);
    if (now !== want) raf = requestAnimationFrame(step);
  };
  addEventListener('scroll', read, { passive: true });
  addEventListener('resize', read);
  read(); now = want; step();

  /* ---------- the points move out of the way, and you can grab the shape ---------- */
  let drag = null;
  const words = 'a,button,p,h1,h2,h3,li,dt,dd,.box,.record,.also';
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' || drag) scene.pointer(e.clientX, e.clientY, true);
    if (!drag) return;
    const dt = Math.max(.008, (e.timeStamp - drag.t) / 1000);
    scene.spin(e.clientX - drag.x, e.pointerType === 'mouse' ? e.clientY - drag.y : 0, dt);
    drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  });
  addEventListener('pointerdown', e => {
    if (e.button || e.target.closest(words)) return;
    drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    scene.grab(true); scene.pointer(e.clientX, e.clientY, true); scene.burst(e.clientX, e.clientY, .8);
    document.documentElement.classList.add('grabbing');
  });
  const drop = e => {
    if (e.pointerType !== 'mouse') scene.pointer(e.clientX, e.clientY, false);
    if (!drag) return;
    drag = null; scene.grab(false); document.documentElement.classList.remove('grabbing');
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  document.documentElement.addEventListener('pointerleave', () => scene.pointer(innerWidth / 2, innerHeight / 2, false));
}

/* ---------- letters in my name get wide where the cursor is ---------- */
{
  const words = $$('h1 .word').map(w => $$('i', w)), wide = matchMedia('(min-width: 900px)');
  const base = i => 'iI'.includes(i.textContent) ? .6 : 1;
  let mx = null, raf = 0, t = 0;
  const all = $$('h1 i').map(el => ({ el, w: 82 }));
  const step = () => {
    raf = 0; t += 1 / 60;
    const boxes = all.map(l => l.el.getBoundingClientRect());
    if (boxes[0].bottom < 0 || boxes[0].top > innerHeight) return;
    const reach = innerWidth * (wide.matches ? .16 : .26);
    const groups = wide.matches ? [all] : words.map(w => all.filter(l => w.includes(l.el)));
    for (const g of groups) {
      const pull = g.map(l => {
        const b = boxes[all.indexOf(l)], c = b.left + b.width / 2, at = mx ?? innerWidth * (.5 + .55 * Math.sin(t * .7));
        return Math.exp(-(((c - at) / reach) ** 2)) * base(l.el);
      });
      const mean = pull.reduce((a, b) => a + b) / g.length;
      g.forEach((l, i) => { l.w += (clamp(82 + (pull[i] - mean) * 74, 50, 150) - l.w) * .12; l.el.style.setProperty('--w', l.w.toFixed(1)); });
    }
    raf = requestAnimationFrame(step);
  };
  const go = () => { if (!still.matches) raf ||= requestAnimationFrame(step); };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mx = e.clientX; });
  document.documentElement.addEventListener('pointerleave', () => { mx = null; });
  addEventListener('scroll', go, { passive: true });
  document.fonts.ready.then(go);
}

/* ---------- easy test, hard test ---------- */
const results = [
  '<strong>My model beat KDRI.</strong> Old and new transplants are shuffled together, so it gets to learn from the same years it\'s tested on.',
  '<strong>No better than KDRI.</strong> It learns from the past and has to predict 2020 and later. This is the one that counts, since a real doctor is always predicting the future.'];
const test = n => {
  $('#result').innerHTML = results[n];
  $$('#tests button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.test === n));
  if (scene) scene.state.alt = n;
};
$$('#tests button').forEach(b => b.onclick = () => test(+b.dataset.test));
test(0);

/* ---------- hold still to click, like AdaptCursor does ---------- */
{
  const pad = $('#pad'), how = $('#how'), HOLD = 900;
  const start = matchMedia('(hover: none)').matches ? 'Press and hold a dot. No tapping.' : "Hold your cursor still on a dot. Don't click.";
  how.textContent = start;
  const spots = [[14, 22], [84, 16], [22, 74], [84, 62], [50, 46]];
  const dots = spots.map(([x, y], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'dot'; b.style.left = x + '%'; b.style.top = y + '%';
    b.setAttribute('aria-label', `Dot ${i + 1} of ${spots.length}`);
    b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="34"/><circle class="fill" cx="50" cy="50" r="44" pathLength="100"/><path class="tick" d="M34 52l11 11 22-25"/></svg>';
    let t0 = 0, id = 0;
    const ring = $('.fill', b), done = () => b.classList.contains('done');
    const stop = () => { cancelAnimationFrame(id); id = 0; if (!done()) ring.style.strokeDashoffset = 100; };
    const tick = now => {
      const k = clamp((now - t0) / HOLD);
      ring.style.strokeDashoffset = 100 - k * 100;
      if (k < 1) id = requestAnimationFrame(tick); else finish(b);
    };
    const go = () => { if (id || done()) return; t0 = performance.now(); id = requestAnimationFrame(tick); };
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') go(); });
    b.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') go(); });
    for (const n of ['pointerleave', 'pointerup', 'pointercancel']) b.addEventListener(n, e => { if (n !== 'pointerup' || e.pointerType !== 'mouse') stop(); });
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !done()) { e.preventDefault(); ring.style.strokeDashoffset = 0; finish(b); } });
    pad.append(b);
    return b;
  });
  const finish = b => {
    b.classList.add('done');
    const r = b.getBoundingClientRect(), n = dots.filter(d => d.classList.contains('done')).length;
    scene?.burst(r.left + r.width / 2, r.top + r.height / 2, 1.3);
    how.textContent = n < dots.length ? `${n} of ${dots.length}` : "That's the whole idea.";
    if (n === dots.length) setTimeout(() => {
      dots.forEach(d => { d.classList.remove('done'); $('.fill', d).style.strokeDashoffset = 100; });
      how.textContent = start;
    }, 3200);
  };
}

/* ---------- take my shots ---------- */
if (scene) {
  const g = scene.game, hold = $('#hold'), bar = $('#bar'), zone = $('#zone'), call = $('#call'), skip = $('#skip');
  // the miss that led to the law goes first, then the law
  const first = shots.find(s => s.next), second = shots.find(s => s.id === first?.next);
  const order = [first, second, ...shots.filter(s => s !== first && s !== second)].filter(Boolean);
  let i = 0, mine = 0, yours = 0, took = 0, t0 = 0, raf = 0, busy = false, aim = { at: .6, w: .08 };
  $('#you').innerHTML = $('#me').innerHTML = '<i></i>'.repeat(order.length);

  const line = s => {
    const far = Math.hypot(s.x, s.z);
    aim = { at: .5 + far * .115, w: .085 - far * .01 };
    zone.style.left = (aim.at - aim.w) * 100 + '%'; zone.style.width = aim.w * 200 + '%';
  };
  const reset = () => {
    i = mine = yours = took = 0;
    $$('.marks i').forEach(m => { m.className = ''; });
    $('#you-n').textContent = $('#me-n').textContent = 0;
    call.innerHTML = `Everything I've made or missed has a spot on this court. Hold the button and let go in the red. I went ${makes} for ${order.length}.`;
    hold.textContent = 'Hold to shoot'; skip.hidden = false;
    g.spot = order[0]; g.shot = null; line(order[0]);
  };
  const tell = made => {
    const s = order[i], mark = (id, ok) => { $(id).children[i].className = ok ? 'make' : 'miss'; };
    if (made !== null) { took++; mark('#you', made); if (made) $('#you-n').textContent = ++yours; }
    mark('#me', s.make); if (s.make) $('#me-n').textContent = ++mine;
    call.innerHTML = `<b class="${s.make ? 'make' : 'miss'}">${s.make ? 'I made this one' : 'I missed this one'}</b>${s.html}`;
    i++; busy = false;
    if (i < order.length) line(order[i]);
    else {
      hold.textContent = 'Run it back'; skip.hidden = true;
      call.insertAdjacentHTML('beforeend', `<br><strong>That's all of them. ${took ? `You went ${yours} for ${took}` : 'You didn\'t shoot'}. I went ${mine} for ${order.length}.</strong>`);
    }
  };
  const nextSpot = () => { if (g.shot) { g.shot = null; g.trail = []; } if (g.next) { g.spot = g.next; g.next = null; } };
  const fill = v => { bar.style.transform = `scaleX(${v})`; g.charge = v; };
  const grow = now => {
    const v = clamp((now - t0) / 1050);
    fill(v);
    if (v < 1) raf = requestAnimationFrame(grow); else up();
  };
  const down = () => {
    if (busy || t0) return;
    if (i >= order.length) { reset(); return; }
    nextSpot();
    t0 = performance.now(); hold.classList.add('down'); raf = requestAnimationFrame(grow);
  };
  const up = () => {
    if (!t0) return;
    cancelAnimationFrame(raf);
    const v = clamp((performance.now() - t0) / 1050), off = v - aim.at, make = Math.abs(off) <= aim.w;
    t0 = 0; hold.classList.remove('down'); busy = true;
    g.next = order[i + 1] || null;
    scene.shoot({ make, off }, () => { tell(make); setTimeout(() => { if (!t0) fill(0); }, 250); if (still.matches) nextSpot(); });
  };
  hold.addEventListener('pointerdown', e => { if (!e.button) { hold.setPointerCapture(e.pointerId); down(); } });
  hold.addEventListener('pointerup', up); hold.addEventListener('pointercancel', up);
  hold.addEventListener('contextmenu', e => e.preventDefault());
  hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down(); } });
  hold.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up(); } });
  hold.addEventListener('blur', up);
  skip.onclick = () => { if (busy || i >= order.length) return; nextSpot(); tell(null); if (i < order.length) g.spot = order[i]; };
  reset();
}
}
