{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs = {}, parent) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.append(el);
  return el;
};
const still = matchMedia('(prefers-reduced-motion: reduce)');
const tall = matchMedia('(max-width: 1239px)');

/* ---------- the shots come from the list in #record ---------- */
const shots = $$('#record li').map(li => {
  const [d, l] = li.dataset.spot.split(',').map(Number);
  const make = li.classList.contains('make');
  const html = li.innerHTML;
  li.insertAdjacentHTML('afterbegin', `<span class="sr">${make ? 'Make.' : 'Miss.'} </span>`);
  return { li, html, d, l, make, id: li.id, next: li.dataset.next, year: li.dataset.year || '',
           area: li.closest('[data-area]').dataset.area, text: li.textContent.trim() };
});
const makes = shots.filter(s => s.make).length;
$('#n-all').textContent = shots.length;
$('#n-make').textContent = makes;
$('#n-miss').textContent = shots.length - makes;
$('#line').textContent = `${makes} for ${shots.length}`;
$$('.pct').forEach(n => { n.textContent = Math.round(makes / shots.length * 100) + '%'; });

/* ---------- a high school half court, in feet ---------- */
const HALF = 42, SIDE = 25, APRON = 5, RIM = 5.25, ARC = 19.75;
let svg, current = null, show = 'all', raf = 0;
// d = feet from the baseline, l = feet left or right of the hoop
const at = (d, l) => tall.matches ? [l + SIDE, HALF - d] : [HALF - d, l + SIDE];
const path = pts => pts.map((p, i) => (i ? 'L' : 'M') + at(...p).map(n => n.toFixed(2)).join(' ')).join('');
const arc = (cd, cl, r, a, b, n = 48) => Array.from({ length: n + 1 }, (_, i) => {
  const t = (a + (b - a) * i / n) * Math.PI / 180;
  return [cd + r * Math.cos(t), cl + r * Math.sin(t)];
});

function draw() {
  const box = $('#court');
  box.replaceChildren();
  const v = tall.matches;
  svg = S('svg', { viewBox: v ? `-1.5 -.6 ${SIDE * 2 + 3} ${HALF + APRON + .6}` : `0 -1.4 ${HALF + APRON} ${SIDE * 2 + 2.8}`,
                   role: 'group', 'aria-label': 'Shot chart. Use the arrow keys to move between shots.' }, box);
  const inside = [[0, -ARC], ...arc(RIM, 0, ARC, -90, 90), [0, ARC]];
  const far = v ? HALF : 140;

  // floor outside the arc is a shade darker, the lane is painted
  S('path', { d: path([[0, -SIDE], [far, -SIDE], [far, SIDE], [0, SIDE]]) + 'Z' + path(inside) + 'Z', fill: 'var(--floor-2)', 'fill-rule': 'evenodd' }, svg);
  S('path', { d: path([[0, -6], [19, -6], [19, 6], [0, 6]]) + 'Z', fill: 'var(--paint)' }, svg);
  const line = pts => S('path', { d: path(pts), class: 'ln' }, svg);
  line([[far, -SIDE], [0, -SIDE], [0, SIDE], [far, SIDE]]);
  line([[HALF, -SIDE], [HALF, SIDE]]);
  line(v ? arc(HALF, 0, 6, 90, 270) : arc(HALF, 0, 6, 0, 360));
  line(inside);
  line([[0, -6], [19, -6], [19, 6], [0, 6]]);
  line(arc(19, 0, 6, -90, 90));
  S('path', { d: path(arc(19, 0, 6, 90, 270)), class: 'ln', 'stroke-dasharray': '1.2 1.2' }, svg);
  line([[4, -3], [4, 3]]).setAttribute('stroke-width', '.45');
  for (const m of [7, 8, 11, 14]) for (const s of [-1, 1]) line([[m, 6 * s], [m, 6.7 * s]]);
  line([[4, 0], [RIM - .75, 0]]);
  const [rx, ry] = at(RIM, 0);
  S('circle', { cx: rx, cy: ry, r: .75, class: 'ln', style: 'stroke-width:.3' }, svg);

  // painted along the baseline
  const [bx, by] = at(-APRON / 2, 0);
  const base = S('text', { x: bx, y: by, class: 'base', 'aria-hidden': 'true', 'font-size': 5 }, svg);
  base.textContent = 'CLASS OF 2029';
  if (!v) base.setAttribute('transform', `rotate(90 ${bx} ${by})`);

  const zones = { Policy: [27.5, -21.5], Health: [37, -12.5], Basketball: v ? [32.6, 3.6] : [32.6, 6.4], Building: [37, 13.5], School: [20.8, 21.7] };
  for (const z in zones) {
    const [x, y] = at(...zones[z]);
    S('text', { x, y, class: 'zone', 'data-zone': z, 'aria-hidden': 'true' }, svg).textContent = z;
  }

  S('path', { class: 'pass', id: 'pass', d: '' }, svg);
  shots.forEach((s, i) => {
    const [x, y] = at(s.d, s.l);
    const g = S('g', { class: `shot ${s.make ? 'make' : 'miss'}`, transform: `translate(${x} ${y})`, role: 'button', tabindex: -1,
                       'aria-label': `${s.make ? 'Make' : 'Miss'}, ${s.area}. ${s.text.replace(/^(Make|Miss)\.\s*/, '')}` }, svg);
    S('circle', { class: 'halo', r: 1.75 }, g);
    const m = S('g', { class: 'm' }, g);
    if (s.make) S('circle', { class: 'd', r: .92 }, m);
    else S('path', { d: 'M-.72 -.72L.72 .72M.72 -.72L-.72 .72' }, m);
    g.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); move(step, true); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(s, true); }
    });
    s.el = g;
  });
  paint();
}

/* the nearest shot takes the click, so small dots are still easy to hit on a phone */
function nearest(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  let best = null, dist = 3.2;
  for (const s of shots) {
    if (hidden(s)) continue;
    const [x, y] = at(s.d, s.l), r = Math.hypot(x - p.x, y - p.y);
    if (r < dist) { best = s; dist = r; }
  }
  return best;
}
const hidden = s => show !== 'all' && (show === 'make') !== s.make;
const live = () => shots.filter(s => !hidden(s));

function paint() {
  for (const s of shots) {
    s.el.classList.toggle('off', hidden(s));
    s.el.classList.toggle('on', s === current);
    s.el.setAttribute('tabindex', s === current ? 0 : -1);
    s.el.setAttribute('aria-pressed', s === current);
  }
  $$('.zone').forEach(z => z.classList.toggle('on', !!current && z.dataset.zone === current.area));
  // the miss that turned into a make
  const from = shots.find(s => s.next), to = from && shots.find(s => s.id === from.next);
  const linked = from && (current === from || current === to);
  $('#pass').setAttribute('d', linked ? path([[from.d, from.l], [to.d, to.l]]) : '');
}

function pick(s, shoot) {
  current = s;
  const call = $('#call');
  call.innerHTML = `<span class="tag">${s.make ? 'Make' : 'Miss'}, ${s.area.toLowerCase()}${s.year ? ', ' + s.year : ''}</span>${s.html}`;
  const other = s.next ? shots.find(x => x.id === s.next) : s.id && shots.find(x => x.next === s.id);
  if (other) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 're';
    b.textContent = s.next ? 'Got the rebound' : 'See the miss it came from';
    b.onclick = () => { if (hidden(other)) filter('all'); pick(other, true); };
    call.append(document.createElement('br'), b);
  }
  paint();
  if (shoot) fly(s);
}
function move(step, focus) {
  const l = live(), i = l.indexOf(current);
  const s = l[(i + step + l.length) % l.length];
  pick(s, true);
  if (focus) s.el.focus();
}
function filter(f) {
  show = f;
  $$('.filter button').forEach(b => b.setAttribute('aria-pressed', b.dataset.show === f));
  if (current && hidden(current)) pick(live()[0], false); else paint();
}

/* seen from above, a ball gets bigger on the way up and smaller on the way down */
function fly(s) {
  cancelAnimationFrame(raf);
  $$('.ball,.ring', svg).forEach(n => n.remove());
  if (still.matches) return;
  const [x0, y0] = at(s.d, s.l), [x1, y1] = at(RIM, 0);
  const [x2, y2] = at(RIM + 4 + (s.d % 3), (s.l > 0 ? -1 : 1) * (4 + (s.d % 4)));
  const far = Math.hypot(x1 - x0, y1 - y0), T = 420 + far * 17, B = 480;
  const ball = S('circle', { class: 'ball', r: .8 }, svg);
  const t0 = performance.now();
  let ring;
  const frame = now => {
    const t = now - t0;
    if (t < T) {
      const k = Math.max(0, t / T);
      ball.setAttribute('cx', x0 + (x1 - x0) * k); ball.setAttribute('cy', y0 + (y1 - y0) * k);
      ball.setAttribute('r', .75 + Math.sin(k * Math.PI) * (.6 + far * .035));
    } else if (t < T + B) {
      const k = (t - T) / B;
      if (s.make) {
        ring ||= S('circle', { class: 'ring', cx: x1, cy: y1 }, svg);
        ring.setAttribute('r', .8 + k * 2.6); ring.style.opacity = 1 - k;
        ball.setAttribute('cx', x1); ball.setAttribute('cy', y1);
        ball.setAttribute('r', Math.max(0, .7 - k * 1.6));
      } else {
        ball.setAttribute('cx', x1 + (x2 - x1) * k); ball.setAttribute('cy', y1 + (y2 - y1) * k);
        ball.setAttribute('r', .75 + Math.sin(k * Math.PI) * .45);
        ball.style.opacity = k < .6 ? 1 : 1 - (k - .6) / .4;
      }
    } else { ball.remove(); ring?.remove(); return; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

draw();
tall.addEventListener('change', draw);
const court = $('#court');
court.addEventListener('click', e => { const s = nearest(e); if (s) pick(s, true); });
court.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const n = nearest(e);
  court.style.cursor = n ? 'pointer' : '';
  shots.forEach(s => s.el.classList.toggle('hot', s === n && s !== current));
});
$('#prev').onclick = () => move(-1);
$('#next').onclick = () => move(1);
$$('.filter button').forEach(b => b.onclick = () => filter(b.dataset.show));
pick(shots.find(s => s.id === 'sb707') || shots[0], false);
setTimeout(() => current && fly(current), 700);

/* ---------- votes, one dot each ---------- */
function chamber(id, n, rows) {
  const el = $(id), r0 = 46, gap = 13, R = r0 + gap * (rows - 1), pad = 7;
  el.setAttribute('viewBox', `${-R - pad} ${-R - pad} ${2 * (R + pad)} ${R + pad * 2}`);
  const radii = Array.from({ length: rows }, (_, i) => r0 + gap * i), sum = radii.reduce((a, b) => a + b);
  let left = n;
  radii.forEach((r, i) => {
    const k = i === rows - 1 ? left : Math.round(n * r / sum);
    left -= k;
    for (let j = 0; j < k; j++) {
      const a = Math.PI * (j / (k - 1));
      S('circle', { cx: (-r * Math.cos(a)).toFixed(1), cy: (-r * Math.sin(a)).toFixed(1), r: 4.7 }, el);
    }
  });
}
chamber('#senate', 40, 3);
chamber('#house', 97, 5);

/* ---------- easy test, hard test ---------- */
const N = 120, order = Array.from({ length: N }, (_, i) => i);
for (let i = N - 1, seed = 5; i > 0; i--) {
  seed = (seed * 16807) % 2147483647;
  const j = seed % (i + 1);
  [order[i], order[j]] = [order[j], order[i]];
}
const isTest = new Set(order.slice(0, 30));
const cells = test => Array.from({ length: N }, (_, i) => `<i${test(i) ? ' class="t"' : ''}></i>`).join('');
$('#mixed').innerHTML = cells(i => isTest.has(i));
$('#split').innerHTML = cells(i => i % 24 >= 18);

/* ---------- 537 offices, 498 with a tour page ---------- */
function offices() {
  const el = $('#offices'), w = el.clientWidth || 1000;
  const cols = w > 900 ? 60 : w > 560 ? 40 : 24, u = 12, size = 9.4;
  const rows = Math.ceil(537 / cols);
  el.setAttribute('viewBox', `0 0 ${cols * u - (u - size)} ${rows * u - (u - size)}`);
  el.innerHTML = Array.from({ length: 537 }, (_, i) => {
    const x = (i % cols) * u, y = Math.floor(i / cols) * u;
    return i < 498 ? `<rect x="${x}" y="${y}" width="${size}" height="${size}"/>`
                   : `<rect class="no" x="${x + .75}" y="${y + .75}" width="${size - 1.5}" height="${size - 1.5}"/>`;
  }).join('');
}
const watch = new ResizeObserver(offices);
watch.observe($('#offices'));

/* ---------- hold still to click, like AdaptCursor does ---------- */
const pad = $('#pad'), how = $('#how'), HOLD = 900;
const touch = matchMedia('(hover: none)').matches;
const start = touch ? 'Press and hold a dot. No tapping.' : "Hold your cursor still on a dot. Don't click.";
how.textContent = start;
const spots = [[17, 27], [47, 48], [82, 24], [27, 68], [76, 68]];
const dots = spots.map(([x, y], i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'dot'; b.style.left = x + '%'; b.style.top = y + '%';
  b.setAttribute('aria-label', `Dot ${i + 1} of ${spots.length}`);
  b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="38"/><circle class="fill" cx="50" cy="50" r="46" pathLength="100"/><path class="tick" d="M33 52l12 12 23-26"/></svg>';
  let t0 = 0, id = 0;
  const ring = $('.fill', b);
  const stop = () => { cancelAnimationFrame(id); id = 0; if (!b.classList.contains('done')) ring.style.strokeDashoffset = 100; };
  const tick = now => {
    const k = Math.min(1, (now - t0) / HOLD);
    ring.style.strokeDashoffset = 100 - k * 100;
    if (k < 1) id = requestAnimationFrame(tick); else finish(b);
  };
  const go = () => { if (id || b.classList.contains('done')) return; t0 = performance.now(); id = requestAnimationFrame(tick); };
  b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') go(); });
  b.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') go(); });
  for (const e of ['pointerleave', 'pointerup', 'pointercancel']) b.addEventListener(e, ev => { if (e !== 'pointerup' || ev.pointerType !== 'mouse') stop(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!b.classList.contains('done')) { ring.style.strokeDashoffset = 0; finish(b); } } });
  pad.append(b);
  return b;
});
function finish(b) {
  b.classList.add('done');
  const n = dots.filter(d => d.classList.contains('done')).length;
  how.textContent = n < dots.length ? `${n} of ${dots.length}` : "That's the whole idea.";
  if (n === dots.length) setTimeout(() => {
    dots.forEach(d => { d.classList.remove('done'); $('.fill', d).style.strokeDashoffset = 100; });
    how.textContent = start;
  }, 3200);
}
}
