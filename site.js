{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(hover: none)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const root = document.documentElement;

/* ---------- the timeline comes from the list in #list ---------- */
const stops = [], years = [];
for (const part of $$('#list section')) {
  const year = $('h3', part).textContent;
  $$('li', part).forEach((li, i) => {
    const ok = li.classList.contains('yes'), last = stops[stops.length - 1];
    const x = !last ? 0 : i ? last.x + .78 : Math.max(last.x + 1.7, years[years.length - 1].x + 3.1);
    if (!i) years.push({ label: year, x: x - .42, y: .06 });
    stops.push({ x, ok, y: (ok ? 1 : -1) * (+li.dataset.size || .42), year, when: li.dataset.when || year, tag: li.dataset.tag, html: li.innerHTML });
    li.insertAdjacentHTML('afterbegin', `<span class="sr">${ok ? 'Worked.' : "Didn't work."} </span>`);
  });
}

let scene = Scene;
const court = [{ x: 0, z: 1.4 }, { x: -1.5, z: 1.35 }, { x: 1.35, z: .9 }, { x: .5, z: 2.2 }, { x: -2.1, z: .15 }];
if (scene) {
  // the letters TJ are made from the page's font, so wait for it, but not forever
  const font = document.fonts?.load('900 260px Anybody', 'TJ@0123456789');
  Promise.race([font, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(() => {
    try { scene.init(court, { stops, years, end: stops[stops.length - 1].x }); scene.ready(); } catch (e) { console.warn(e); root.classList.add('no-gl'); }
  });
  $('#more').open = false;
}

/* ---------- the opening: my work, my face, or your hand ---------- */
const top = { mode: 'mix', from: 'top-tj', to: 'top-tj', m: 1, next: null, wait: 0, paused: still.matches, hover: false };
const jumps = $$('#jumps a'), order = jumps.map(a => a.dataset.top);
const turnInto = k => { if (k === top.to && top.m < 1) { top.next = null; return; } if (k !== top.to || top.m < 1) top.next = k; };
const mark = () => jumps.forEach(a => a.classList.toggle('on', top.mode === 'mix' && a.dataset.top === (top.next || top.to)));
function setMode(mode) {
  top.mode = mode; root.dataset.mode = mode;
  $$('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  $$('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== mode; });
  if (mode !== 'hand') Hand.stop();
  if (mode === 'mix') { top.wait = 0; turnInto(order.includes(top.to) ? top.to : order[0]); }
  if (mode === 'hand') turnInto(Hand.on ? 'live' : 'top-hand');
  if (mode === 'face') {
    if (scene.has('face')) turnInto('face');
    else fetch('face.json').then(r => r.ok ? r.json() : Promise.reject()).then(d => { scene.face(d); if (top.mode === 'face') turnInto('face'); })
      .catch(() => { $('#face-says').textContent = "My face didn't load. Try again in a second."; });
  }
  mark(); scene?.ready?.();
}
$$('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('#face-says').textContent = touch.matches ? 'Drag me around.' : 'Move your cursor. I look at it.';
jumps.forEach(a => {
  const look = () => { top.hover = true; turnInto(a.dataset.top); mark(); }, away = () => { top.hover = false; top.wait = 0; };
  a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') look(); }); a.addEventListener('pointerleave', away);
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) look(); }); a.addEventListener('blur', away);
});
const pause = $('#pause'), setPause = p => { top.paused = p; pause.classList.toggle('off', p); pause.setAttribute('aria-label', p ? 'Keep changing shapes' : 'Stop changing shapes'); };
pause.onclick = () => setPause(!top.paused);
setPause(top.paused);

/* ---------- scrolling turns one shape into the next ---------- */
if (scene) {
  const parts = $$('[data-shape]'), names = parts.map(p => p.dataset.shape);
  let want = 0, now = 0;
  const read = () => {
    const h = innerHeight; want = 0;
    root.classList.toggle('down', scrollY > h * .5);
    parts.forEach((p, i) => { if (i) { const t = clamp((h * .95 - p.getBoundingClientRect().top) / (h * .75)); if (t > 0) want = i - 1 + t; } });
  };
  // the shape at the top goes in whatever space the words leave: beside them on a big screen, above them on a phone
  const place = () => {
    const stage = $('.time').getBoundingClientRect(); scene.band($('.head').getBoundingClientRect().bottom - stage.top, $('.foot').getBoundingClientRect().top - stage.top);
    const nav = $('.hero nav').getBoundingClientRect(), box = $('.start').getBoundingClientRect(), name = $('h1').getBoundingClientRect(), up = scrollY, W = innerWidth;
    if (W >= 900) { const y1 = name.top + up - 14, x0 = box.right + 10; scene.fit((x0 + W) / 2, y1 / 2 + 8, (W - x0) / 2, y1 / 2 - 18); }
    else { const y0 = nav.bottom + up, h = Math.max(176, box.top + up - y0); scene.fit(W / 2, y0 + h / 2 - 4, W / 2 - 8, h / 2 - 2); }
  };
  addEventListener('resize', place);
  const real = i => i === 0 ? top.to : names[i] === 'hand' && Hand.on ? 'live' : names[i];
  addEventListener('scroll', read, { passive: true }); addEventListener('resize', read);
  read(); now = want;
  scene.ready = place;
  scene.hooks.push(dt => {
    // the opening changes by itself every few seconds
    if (top.m < 1) top.m = still.matches ? 1 : Math.min(1, top.m + dt / (want > .02 ? .4 : 1.5));
    if (top.m === 1) {
      if (top.next && scene.has(top.next)) { top.from = top.to; top.to = top.next; top.next = null; top.m = 0; top.wait = 0; mark(); }
      else if (top.mode === 'mix' && now < .02 && !top.paused && !top.hover && (top.wait += dt) > 4.2) { turnInto(order[(order.indexOf(top.to) + 1) % order.length]); mark(); }
    }
    const goal = top.m < 1 && now === 0 ? 0 : want;
    now += (goal - now) * (still.matches ? 1 : 1 - Math.exp(-dt * 9));
    if (Math.abs(goal - now) < .002) now = goal;
    if (now === 0) scene.show(top.from, top.to, top.m);
    else { const i = Math.min(names.length - 2, Math.floor(now)); scene.show(real(i), real(i + 1), now - i); }
    Hand.step(dt, performance.now());
  });

  /* ---------- the points move out of the way, and you can grab the shape ---------- */
  let drag = null;
  const words = 'a,button,input,summary,p,h1,h2,h3,li,dt,dd,.box,.more,.also', onLine = () => scene.state.to === 'line' && scene.state.mix > .9 || scene.state.from === 'line' && scene.state.mix < .1;
  addEventListener('pointermove', e => {
    if (Hand.on && e.pointerType === 'mouse' && root.classList.contains('hand-seen')) return;
    if (e.pointerType === 'mouse' || drag) scene.pointer(e.clientX, e.clientY, true);
    if (!drag) return;
    const dt = Math.max(.008, (e.timeStamp - drag.t) / 1000), dx = e.clientX - drag.x;
    drag.moved += Math.abs(dx) + Math.abs(e.clientY - drag.y);
    if (drag.line) line.slide(-dx / scene.unit, dt); else scene.spin(dx, e.pointerType === 'mouse' ? e.clientY - drag.y : 0, dt);
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  });
  addEventListener('pointerdown', e => {
    if (e.button || e.target.closest(words)) return;
    drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0, line: onLine() && !!e.target.closest('.time') };
    if (!drag.line) scene.grab(true);
    scene.pointer(e.clientX, e.clientY, true); scene.burst(e.clientX, e.clientY, .8);
    root.classList.add('grabbing');
  });
  const drop = e => {
    if (e.pointerType !== 'mouse') scene.pointer(e.clientX, e.clientY, false);
    if (!drag) return;
    const d = drag; drag = null; scene.grab(false); root.classList.remove('grabbing');
    if (d.line) line.settle();
    // a click on the shape itself goes to that project
    else if (e.type === 'pointerup' && d.moved < 6 && scrollY < innerHeight * .3 && top.mode === 'mix') {
      const q = scene.room(top.to), W = innerWidth, H = innerHeight, x = (q.x / q.w + 1) / 2 * W, y = (1 - q.y / q.h) / 2 * H;
      if (Math.hypot(e.clientX - x, e.clientY - y) < q.size / q.h * H * .6) jumps.find(a => a.dataset.top === top.to)?.click();
    }
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  root.addEventListener('pointerleave', () => scene.pointer(innerWidth / 2, innerHeight / 2, false));
}

/* ---------- the timeline ---------- */
const line = (() => {
  const stage = $('.time'), range = $('#range'), card = $('#card'), tags = $('#tags'), { state } = scene || { state: {} }, end = stops[stops.length - 1].x;
  let i = 0, goal = 0, speed = 0, held = false, met = false, quiet = 0, ease = 5, wide = null;
  range.max = stops.length - 1;
  $('#years').innerHTML = years.map(y => {
    const own = stops.map((s, n) => n).filter(n => stops[n].year === y.label), mid = (own[0] + own[own.length - 1]) / 2;
    return `<span style="left:${mid / (stops.length - 1) * 100}%"><i>20</i>${y.label.slice(2)}</span>`;
  }).join('');
  const labels = stops.map((s, n) => {
    const b = document.createElement('button');
    b.type = 'button'; b.tabIndex = -1; b.className = s.ok ? 'up' : 'down'; b.textContent = s.tag; b.onclick = () => go(n, true);
    tags.append(b); return b;
  });
  function go(n, loud) {
    i = clamp(n, 0, stops.length - 1); const s = stops[i];
    goal = s.x; range.value = i;
    range.setAttribute('aria-valuetext', `${s.when}, ${i + 1} of ${stops.length}`);
    range.style.setProperty('--at', i / (stops.length - 1) * 100 + '%');
    card.className = 'card ' + (s.ok ? 'up' : 'down');
    card.innerHTML = `<b>${s.when}</b><p><span class="sr">${s.ok ? 'Worked.' : "Didn't work."} </span>${s.html}</p>`;
    $('#prev').disabled = i === 0; $('#next').disabled = i === stops.length - 1;
    labels.forEach((l, k) => l.classList.toggle('on', k === i)); wide = null;
    if (loud && scene) { const p = scene.spot(s.x, s.y); if (p) scene.burst(...p, .7); }
  }
  const nearest = x => stops.reduce((b, s, n) => Math.abs(s.x - x) < Math.abs(stops[b].x - x) ? n : b, 0);
  range.addEventListener('input', () => { ease = 5; go(+range.value); });
  $('#prev').onclick = () => { ease = 5; go(i - 1, true); }; $('#next').onclick = () => { ease = 5; go(i + 1, true); };
  const api = {
    slide(dx, dt) { held = true; state.pan = clamp(state.pan + dx, -.5, end + .5); speed = clamp(dx / dt, -14, 14); const n = nearest(state.pan); if (n !== i) go(n); },
    settle() { held = false; ease = 5; go(nearest(state.pan + speed * .22)); speed = 0; },
  };
  $('.time').addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); api.slide(e.deltaX / (scene?.unit || 200), 1); speed = 0; clearTimeout(quiet); quiet = setTimeout(api.settle, 140);
  }, { passive: false });
  scene?.hooks.push(dt => {
    const seen = state.to === 'line' ? state.mix : state.from === 'line' ? 1 - state.mix : 0;
    // first time you get here it runs back from now to 2021
    if (!met && seen > .3) { met = true; if (!still.matches && i === 0) { state.pan = end; ease = 1.7; } }
    if (!held) state.pan += (goal - state.pan) * (still.matches ? 1 : 1 - Math.exp(-dt * ease));
    // gone once the pinned part scrolls away
    const show = clamp((seen - .85) / .15) * clamp((stage.getBoundingClientRect().bottom / innerHeight - .7) / .25);
    tags.style.opacity = show; tags.style.visibility = show ? 'visible' : 'hidden';
    if (!show) return;
    if (!wide) { labels.forEach(l => { l.hidden = false; }); wide = labels.map(l => l.offsetWidth); }
    const reach = innerWidth < 900 ? 1.2 : 3.4, [cx] = scene.spot(stops[i].x, stops[i].y);
    stops.forEach((s, n) => {
      const far = Math.abs(s.x - state.pan), l = labels[n];
      if (far > reach) { l.hidden = true; return; }
      const [x, y] = scene.spot(s.x, s.y + (s.ok ? .2 : -.2));
      // the one you picked wins if two would overlap
      if (n !== i && s.ok === stops[i].ok && Math.abs(x - cx) < (wide[n] + wide[i]) / 2) { l.hidden = true; return; }
      l.hidden = false; l.style.opacity = n === i ? 1 : clamp((reach - far) / reach) * .85;
      l.style.transform = `translate(${x}px,${y}px) translate(-50%,${s.ok ? '-100%' : '0'})`;
    });
  });
  go(0);
  return api;
})();

/* ---------- your hand ---------- */
{
  const says = { asking: 'Your browser is asking about the camera.', loading: 'Loading the hand tracker. It\'s about 13 MB, so give it a second.', looking: 'Hold one hand up to the camera.', tracking: 'Your finger is the cursor now. Hold still on something to click it.' };
  const wrong = { secure: "Your browser won't share the camera with this page.", blocked: "The camera's blocked for this page. Allow it in your browser and try again.", none: "I couldn't find a camera on this device.", busy: 'Something else is using your camera.', load: "The hand tracker didn't load. Try again." };
  const text = $$('[data-cam=says]'), first = text.map(t => t.textContent), buttons = $$('[data-cam=turn]'), chip = $('#chip');
  Hand.listen((state, why) => {
    const live = state === 'looking' || state === 'tracking';
    root.classList.toggle('hand-seen', state === 'tracking'); chip.hidden = !live;
    text.forEach((t, i) => { t.textContent = state === 'off' ? first[i] : state === 'error' ? wrong[why] : says[state]; });
    buttons.forEach(b => { b.textContent = live ? 'Turn off the camera' : 'Turn on the camera'; b.disabled = state === 'asking' || state === 'loading'; });
    scene.ready();
    if (live && top.mode !== 'hand') setMode('hand');
    if (top.mode === 'hand') turnInto(live ? 'live' : 'top-hand');
  });
  buttons.forEach(b => b.onclick = () => Hand.on ? Hand.stop() : Hand.start());
  $('#chip button').onclick = () => Hand.stop();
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
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !root.classList.contains('hand-seen')) mx = e.clientX; });
  root.addEventListener('pointerleave', () => { mx = null; });
  Hand.move = (x, y, seen) => { mx = seen ? x : null; scene?.pointer(x, y, seen); };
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
  const start = touch.matches ? 'Press and hold a dot. No tapping.' : "Hold your cursor still on a dot. Don't click.";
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
    b.dwell = () => { if (!done()) { ring.style.strokeDashoffset = 0; finish(b); } };
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') go(); });
    b.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') go(); });
    for (const n of ['pointerleave', 'pointerup', 'pointercancel']) b.addEventListener(n, e => { if (n !== 'pointerup' || e.pointerType !== 'mouse') stop(); });
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.dwell(); } });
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

/* ---------- one hoop ---------- */
if (scene) {
  const g = scene.game, hold = $('#hold'), bar = $('#bar'), zone = $('#zone'), call = $('#call');
  let i = 0, made = 0, took = 0, t0 = 0, raf = 0, busy = false, aim;
  const line = s => {
    const far = Math.hypot(s.x, s.z);
    aim = { at: .5 + far * .115, w: .085 - far * .01 };
    zone.style.left = (aim.at - aim.w) * 100 + '%'; zone.style.width = aim.w * 200 + '%';
  };
  const nextSpot = () => { if (g.shot) { g.shot = null; g.trail = []; } if (g.next) { g.spot = g.next; g.next = null; } };
  const fill = v => { bar.style.transform = `scaleX(${v})`; g.charge = v; };
  const grow = now => { const v = clamp((now - t0) / 1050); fill(v); if (v < 1) raf = requestAnimationFrame(grow); else up(); };
  const down = () => {
    if (busy || t0) return;
    nextSpot(); t0 = performance.now(); hold.classList.add('down'); raf = requestAnimationFrame(grow);
  };
  const up = () => {
    if (!t0) return;
    cancelAnimationFrame(raf);
    const v = clamp((performance.now() - t0) / 1050), off = v - aim.at, make = Math.abs(off) <= aim.w;
    t0 = 0; hold.classList.remove('down'); busy = true; i = (i + 1) % court.length; g.next = court[i];
    scene.shoot({ make, off }, () => {
      took++; if (make) made++;
      call.textContent = `${make ? 'Good.' : off < 0 ? 'Short.' : 'Long.'} You're ${made} for ${took}.`;
      busy = false; line(court[i]); setTimeout(() => { if (!t0) fill(0); }, 250); if (still.matches) nextSpot();
    });
  };
  hold.addEventListener('pointerdown', e => { if (!e.button) { hold.setPointerCapture(e.pointerId); down(); } });
  hold.addEventListener('pointerup', up); hold.addEventListener('pointercancel', up);
  hold.addEventListener('contextmenu', e => e.preventDefault());
  hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down(); } });
  hold.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up(); } });
  hold.addEventListener('blur', up);
  // your hand can't press, so holding still on the button takes the shot
  hold.dwell = () => { down(); setTimeout(up, 1050 * (aim.at + (Math.random() - .5) * .2)); };
  g.spot = court[0]; line(court[0]);
}
setMode('mix');
}
