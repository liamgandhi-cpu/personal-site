/*
  The moving picture behind the page. One cloud of points that turns into the
  letters TJ, a vote count, a kidney, a hand, the US Capitol, a court and a
  timeline. Plain WebGL, no libraries. site.js tells it which shape to show.
*/
const Scene = (() => {
  const canvas = document.getElementById('scene');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) { document.documentElement.classList.add('no-gl'); return null; }

  const small = Math.min(screen.width, innerWidth) < 760;
  const N = small ? 22000 : 46000;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- small helpers ---------- */
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const span = (a, b) => a + (b - a) * rnd();
  const { sin, cos, PI, sqrt, abs, min, max, hypot } = Math;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));

  /* ---------- a shape is a list of points: x y z, heat, brightness, other heat ---------- */
  class Cloud {
    constructor(n = N) { this.n = n; this.p = []; this.m = []; }
    get left() { return this.n - this.p.length / 3; }
    add(x, y, z, heat = 0, bright = .5, alt = heat) {
      if (this.left <= 0) return;
      this.p.push(x, y, z); this.m.push(heat, bright, alt);
    }
    many(share, fn) { const k = Math.round(this.n * share); for (let i = 0; i < k; i++) fn(i / k, i, k); }
    dust(r = 3.4) { while (this.left > 0) this.add(span(-r, r), span(-r * .6, r * .6), span(-r * .7, r * .5), rnd() < .3 ? 1 : 0, span(.05, .22)); }
    shuffle(from = 0) {
      const { p, m } = this;
      for (let i = this.n - 1; i > from; i--) {
        const j = from + Math.floor(rnd() * (i - from + 1));
        for (let k = 0; k < 3; k++) {
          [p[i * 3 + k], p[j * 3 + k]] = [p[j * 3 + k], p[i * 3 + k]];
          [m[i * 3 + k], m[j * 3 + k]] = [m[j * 3 + k], m[i * 3 + k]];
        }
      }
      return this;
    }
  }
  const onSphere = () => { const u = span(-1, 1), t = span(0, 2 * PI), r = sqrt(1 - u * u); return [r * cos(t), u, r * sin(t)]; };

  // evenly spread points, so a surface looks like pebbled leather and not like static
  const even = (i, k) => { const y = 1 - 2 * (i + .5) / k, a = i * 2.39996323, q = sqrt(1 - y * y); return [q * cos(a), y, q * sin(a)]; };

  /* words, drawn in the page's own font and read back as points. height is 1 */
  function letters(str, px = 260) {
    const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true }), font = `900 ${px}px Anybody, "Arial Black", sans-serif`;
    x.font = font; const w = cv.width = Math.ceil(x.measureText(str).width) + 24, h = cv.height = Math.ceil(px * 1.5);
    x.font = font; x.textBaseline = 'middle'; x.fillText(str, 12, h / 2);
    const d = x.getImageData(0, 0, w, h).data, on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 127, edge = [];
    let area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) {
      area++; x0 = min(x0, i); x1 = max(x1, i); y0 = min(y0, j); y1 = max(y1, j);
      if (!on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1)) edge.push([i, j]);
    }
    const s = 1 / (y1 - y0 || 1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, fix = (i, j) => [(i - cx) * s, (cy - j) * s];
    // a honeycomb of about k points inside the letters
    const fill = k => {
      const g = sqrt(area / k) * 1.07, out = [];
      for (let j = y0, row = 0; j <= y1; j += g * .87, row++) for (let i = x0 + (row % 2) * g / 2; i <= x1; i += g) if (on(Math.round(i), Math.round(j))) out.push(fix(i, j));
      return out;
    };
    const rim = k => { const q = edge[Math.floor(k * edge.length) % edge.length]; return fix(q[0] + span(-.5, .5), q[1] + span(-.5, .5)); };
    return { fill, rim, w: (x1 - x0) * s };
  }
  function solid(c, str, size, deep, x0, y0, share) {
    const L = letters(str), at = (p, z, heat, b) => c.add(x0 + p[0] * size, y0 + p[1] * size, z, heat, b);
    for (const p of L.fill(c.n * share * .5)) at(p, deep / 2, 1, span(.34, .62));
    c.many(share * .2, t => at(L.rim(t), deep / 2 + span(-.004, .004), 0, span(.6, 1)));
    c.many(share * .1, t => at(L.rim(t), -deep / 2, 0, span(.16, .4)));
    c.many(share * .2, t => at(L.rim(t), span(-deep / 2, deep / 2), 1, span(.14, .34)));
    return L;
  }

  /* TJ, with a ring of 203 beads, one for each HOSA member */
  function tj() {
    const c = new Cloud(), each = Math.floor(N * .19 / 203);
    solid(c, 'TJ', 1.24, .36, 0, 0, .7);
    for (let k = 0; k < 203; k++) {
      const a = k / 203 * 2 * PI, x = cos(a) * 1.5, z = sin(a) * 1.5, y = x * .2 - z * .1, red = k % 7 === 3 ? 1 : 0;
      for (let i = 0; i < each; i++) { const s = even(i, each); c.add(x + s[0] * .024, y + s[1] * .024, z + s[2] * .024, red, .4 + .5 * max(0, s[1] * .6 + s[2] * .6)); }
    }
    c.dust();
    return c.shuffle();
  }
  function at() {
    const c = new Cloud();
    solid(c, '@', 1.7, .3, 0, 0, .9);
    c.dust();
    return c.shuffle();
  }

  /* the timeline: up is something that worked, down is something that didn't */
  function line({ stops, years, end }) {
    const c = new Cloud(), high = x => stops.reduce((s, q) => abs(q.x - x) < 1 ? s + q.y * Math.exp(-(((q.x - x) / .2) ** 2)) : s, 0);
    const near = x => stops.reduce((s, q) => abs(q.x - x) < .6 ? max(s, Math.exp(-(((q.x - x) / .13) ** 2))) : s, 0);
    // cut the curve by length and not by x, so the steep parts get as many points as the flat ones
    const path = [[-2.4, 0, 0]];
    for (let x = -2.4; x < end + 2.4; x += .004) { const y = high(x), p = path[path.length - 1]; path.push([x, y, p[2] + hypot(x - p[0], y - p[1])]); }
    const total = path[path.length - 1][2]; let k = 0;
    c.many(.42, t => {
      while (path[k + 1] && path[k + 1][2] < t * total) k++;
      const [x, y] = path[k], strand = Math.floor(rnd() * 9), open = 1 - .86 * near(x), f = strand * .7;
      c.add(x, y + open * .05 * sin(x * 3.3 + f * 2), open * .2 * cos(x * 1.9 + f * 1.7), clamp(.5 - y * 7), span(.35, strand < 3 ? 1 : .7));
    });
    const each = Math.floor(N * .26 / stops.length);
    for (const q of stops) for (let i = 0; i < each; i++) {
      const heat = q.y > 0 ? 0 : 1;
      if (i < each * .24) { const a = rnd() * 2 * PI; c.add(q.x + cos(a) * .125, q.y + sin(a) * .125, 0, heat, .5); }
      else { const s = even(i - each * .24, each * .76); c.add(q.x + s[0] * .066, q.y + s[1] * .066, s[2] * .066, heat, .4 + .6 * max(0, s[1] * .5 + s[2] * .6 - s[0] * .3)); }
    }
    for (const q of years) {
      const L = letters(q.label), z = -1.25, y = q.y || 0;
      for (const p of L.fill(N * .2 / years.length)) c.add(q.x + (p[0] + L.w / 2) * 1.05, y + p[1] * 1.05, z, 1, span(.32, .54));
      c.many(.055 / years.length, t => { const p = L.rim(t); c.add(q.x + (p[0] + L.w / 2) * 1.05, y + p[1] * 1.05, z, 1, .85); });
    }
    while (c.left > 0) c.add(span(-3, end + 3), span(-1.7, 1.7), span(-2, .9), rnd() < .3 ? 1 : 0, span(.04, .2));
    return c.shuffle();
  }

  /* the lines on a basketball: two great circles and one curve on each side */
  const seamX = y => .5 + .42 * y * y;
  function seam() {
    const k = rnd(), t = span(0, 2 * PI);
    if (k < .28) return [0, sin(t), cos(t)];
    if (k < .56) return [sin(t), 0, cos(t)];
    const y = .7053 * sin(span(-PI / 2, PI / 2)), x = seamX(y), z = sqrt(max(0, 1 - x * x - y * y));
    return [rnd() < .5 ? x : -x, y, rnd() < .5 ? z : -z];
  }
  const nearSeam = ([x, y, z]) => min(abs(x), abs(y), abs(abs(x) - seamX(y))) < .035;

  function ball() {
    const c = new Cloud();
    c.many(.2, () => { const s = seam(), j = .006; c.add(s[0] + span(-j, j), s[1] + span(-j, j), s[2] + span(-j, j), 0, span(.55, 1)); });
    c.many(.74, (_, i, k) => { const s = even(i, k); if (!nearSeam(s)) c.add(...s, 1, rnd() < .04 ? 1 : span(.34, .5)); });
    c.dust();
    return c.shuffle();
  }

  /* 40 yes votes in the Senate, 97 in the House, one bead each */
  function votes() {
    const c = new Cloud(), seats = [];
    const chamber = (count, rows, r0, gap, cx, cy, heat) => {
      const radii = Array.from({ length: rows }, (_, i) => r0 + gap * i), sum = radii.reduce((a, b) => a + b);
      let left = count;
      radii.forEach((r, i) => {
        const k = i === rows - 1 ? left : Math.round(count * r / sum);
        left -= k;
        for (let j = 0; j < k; j++) { const a = PI * j / (k - 1); seats.push([cx - r * cos(a), cy + r * sin(a) * .8, -r * sin(a) * .55 + .2, heat]); }
      });
    };
    chamber(40, 3, .26, .15, 0, .38, 1);
    chamber(97, 5, .42, .16, 0, -.82, 0);
    const each = Math.floor(N * .9 / seats.length);
    for (const [x, y, z, heat] of seats) for (let i = 0; i < each; i++) {
      const s = even(i, each), r = .052;
      c.add(x + s[0] * r, y + s[1] * r, z + s[2] * r, heat, (heat ? .55 : .62) * (.35 + .65 * max(0, s[2] * .6 + s[1] * .5 - s[0] * .3)));
    }
    c.dust();
    return c.shuffle();
  }

  function tube(c, share, pts, r0, r1, heat, bright) {
    c.many(share, () => {
      const f = rnd() * (pts.length - 1), i = min(pts.length - 2, Math.floor(f)), k = f - i;
      const g = (a, d) => pts[clamp(a, 0, pts.length - 1)][d];
      const at = d => { const p0 = g(i - 1, d), p1 = g(i, d), p2 = g(i + 1, d), p3 = g(i + 2, d);
        return .5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k * k * k); };
      const s = onSphere(), r = lerp(r0, r1, f / (pts.length - 1));
      c.add(at(0) + s[0] * r, at(1) + s[1] * r, at(2) + s[2] * r, heat, span(bright * .6, bright), heat);
    });
  }

  /* heat = shuffled test set, other heat = only the newest transplants are the test set */
  function kidney() {
    const c = new Cloud();
    // 170 patches stand in for patients, a quarter of them are in the shuffled test set
    const people = Array.from({ length: 170 }, (_, i) => [...even(i, 170), rnd() < .25 ? 1 : 0]);
    c.many(.74, () => {
      const [a, b, d] = onSphere(), k = rnd() < .82 ? 1 : Math.cbrt(rnd());
      let x = a * .62 * k, y = b * .98 * k, z = d * .44 * k;
      x += .14 - .3 * y * y;
      const dent = Math.exp(-y * y * 9);
      if (a < 0) { x += .34 * dent * -a; z *= 1 - .25 * dent; }
      let far = 9, h = 0;
      for (const q of people) { const e = (q[0] - a) ** 2 + (q[1] - b) ** 2 + (q[2] - d) ** 2; if (e < far) { far = e; h = q[3]; } }
      c.add(x, y, z, h, span(.36, .82), y < -.46 ? 1 : 0);
    });
    tube(c, .07, [[.0, .08, 0], [-.24, .12, .05], [-.6, .2, .06], [-1.2, .24, 0]], .06, .09, 1, .3);
    tube(c, .07, [[.0, -.06, 0], [-.24, -.06, -.06], [-.62, -.02, -.06], [-1.2, 0, 0]], .07, .11, 0, .2);
    tube(c, .05, [[-.02, -.16, 0], [-.3, -.36, .02], [-.44, -.9, .02], [-.46, -1.6, 0]], .05, .035, 0, .26);
    c.dust();
    return c.shuffle();
  }

  /* the 21 points a hand tracker looks for, and the hand around them */
  const HAND = [[0, -.98, 0], [-.3, -.8, .1], [-.56, -.5, .17], [-.76, -.22, .2], [-.92, .02, .2],
    [-.31, -.04, 0], [-.38, .38, .03], [-.41, .66, .05], [-.43, .9, .08], [-.07, .02, 0], [-.07, .5, .02], [-.07, .81, .04], [-.07, 1.07, .07],
    [.16, -.03, 0], [.21, .38, .02], [.24, .66, .04], [.26, .9, .07], [.37, -.16, 0], [.47, .15, .02], [.52, .36, .04], [.56, .55, .07]];
  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [17, 18], [18, 19], [19, 20]];
  const WEB = [...BONES, [0, 5], [5, 9], [9, 13], [13, 17], [0, 17]];
  function hand() {
    const c = new Cloud(), len = ([a, b]) => hypot(...HAND[a].map((v, i) => v - HAND[b][i]));
    const total = BONES.reduce((s, b) => s + len(b), 0);
    for (const b of BONES) c.many(.46 * len(b) / total, t => {
      const s = onSphere(), r = b[0] < 1 ? .15 : b[1] < 5 ? .105 : lerp(.098, .082, t);
      const q = i => lerp(HAND[b[0]][i], HAND[b[1]][i], t) + s[i] * r;
      c.add(q(0), q(1), q(2), 1, span(.16, .5));
    });
    const rim = [0, 1, 5, 9, 13, 17];
    c.many(.2, () => {
      const i = 1 + Math.floor(rnd() * 4), u = sqrt(rnd()), v = rnd(), side = rnd() < .5 ? 1 : -1;
      const q = k => HAND[0][k] * (1 - u) + HAND[rim[i]][k] * u * (1 - v) + HAND[rim[i + 1]][k] * u * v;
      c.add(q(0) + span(-.03, .03), q(1) + span(-.03, .03), q(2) + side * .12, 1, span(.14, .42));
    });
    c.many(.05, t => { const a = span(0, 2 * PI); c.add(cos(a) * .24, lerp(-1.02, -1.55, t), sin(a) * .14, 1, span(.1, .4) * (1 - t)); });
    for (const b of WEB) c.many(.0052, t => c.add(...[0, 1, 2].map(i => lerp(HAND[b[0]][i], HAND[b[1]][i], t)), 0, .62));
    for (const h of HAND) c.many(.0052, () => { const s = onSphere(); c.add(h[0] + s[0] * .035, h[1] + s[1] * .035, h[2] + s[2] * .035, 0, 1); });
    c.dust();
    return c.shuffle();
  }

  /* the same hand, but every point remembers which joints it hangs off, so it can follow yours */
  const live = { p: new Float32Array(N * 3), m: new Float32Array(N * 3), j: new Uint8Array(N * 3), w: new Float32Array(N * 3), o: new Float32Array(N * 4), n: 0, L: null };
  function liveHand() {
    const all = [], put = (j, w, o, heat, b) => { if (all.length < N) all.push([j, w, o, heat, b]); };
    const len = ([a, b]) => hypot(...HAND[a].map((v, i) => v - HAND[b][i])), total = BONES.reduce((s, b) => s + len(b), 0), rim = [0, 1, 5, 9, 13, 17];
    const many = (share, fn) => { const k = Math.round(N * share); for (let i = 0; i < k; i++) fn(i / k); };
    for (const b of BONES) many(.5 * len(b) / total, t => { const s = onSphere(), r = b[0] < 1 ? .15 : b[1] < 5 ? .105 : lerp(.098, .082, t); put([b[0], b[1], 0], [1 - t, t, 0], [s[0] * r, s[1] * r, s[2] * r, 0], 1, span(.18, .55)); });
    many(.2, () => { const i = 1 + Math.floor(rnd() * 4), u = sqrt(rnd()), v = rnd(); put([0, rim[i], rim[i + 1]], [1 - u, u * (1 - v), u * v], [span(-.03, .03), span(-.03, .03), 0, (rnd() < .5 ? 1 : -1) * .12], 1, span(.14, .42)); });
    many(.05, t => { const a = span(0, 2 * PI); put([0, 9, 0], [1 + t * .55, -t * .55, 0], [cos(a) * .24, 0, sin(a) * .14, 0], 1, span(.1, .4) * (1 - t)); });
    for (const b of WEB) many(.0056, t => put([b[0], b[1], 0], [1 - t, t, 0], [0, 0, 0, 0], 0, .7));
    for (let h = 0; h < 21; h++) many(.0056, () => { const s = onSphere(), r = h === 8 ? .055 : .036; put([h, 0, 0], [1, 0, 0], [s[0] * r, s[1] * r, s[2] * r, 0], 0, 1); });
    while (all.length < N) put([0, 0, 0], [0, 0, 0], [span(-3.4, 3.4), span(-2, 2), span(-2.4, 1.2), 0], rnd() < .3 ? 1 : 0, span(.05, .24));
    for (let i = N - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [all[i], all[k]] = [all[k], all[i]]; }
    all.forEach(([j, w, o, heat, b], i) => { live.j.set(j, i * 3); live.w.set(w, i * 3); live.o.set(o, i * 4); live.m.set([heat, b, heat], i * 3); });
  }
  function pose(L) {
    live.L = L;
    const { p, j, w, o } = live, d = (a, b, k) => L[a * 3 + k] - L[b * 3 + k];
    const size = hypot(d(9, 0, 0), d(9, 0, 1), d(9, 0, 2)) || .001;
    const u = [d(5, 0, 0), d(5, 0, 1), d(5, 0, 2)], v = [d(17, 0, 0), d(17, 0, 1), d(17, 0, 2)];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...n) || 1; n = n.map(q => q / l);
    for (let i = 0; i < N; i++) {
      const a = i * 3, b = i * 4, wa = w[a], wb = w[a + 1], wc = w[a + 2], s = wa || wb ? size : 1;
      for (let k = 0; k < 3; k++) p[a + k] = L[j[a] * 3 + k] * wa + L[j[a + 1] * 3 + k] * wb + L[j[a + 2] * 3 + k] * wc + (o[b + k] + n[k] * o[b + 3]) * s;
    }
    if (shapes?.live) { gl.bindBuffer(gl.ARRAY_BUFFER, shapes.live.p); gl.bufferSubData(gl.ARRAY_BUFFER, 0, p); }
  }

  /* a portrait saved as points: x and y in 16 bits, then depth, brightness and color in 8 */
  function portrait({ n, d }) {
    const raw = Uint8Array.from(atob(d), q => q.charCodeAt(0)), xy = new Uint16Array(raw.buffer, 0, n * 2), rest = raw.subarray(n * 4), c = new Cloud();
    for (let i = 0; i < n && c.left > N * .03; i++) c.add(xy[i] / 65535 * 6.4 - 3.2, xy[n + i] / 65535 * 6.4 - 3.2, rest[i] / 255 * 3.2 - 1.6, rest[n * 2 + i] / 255, rest[n + i] / 255 * (small ? .36 : .68));
    c.dust();
    return c;
  }

  /* the Capitol, with 537 lit windows: 498 white, 39 red */
  function capitol() {
    const c = new Cloud();
    const box = (share, x0, x1, y0, y1, z0, z1, b) => c.many(share, () => {
      const f = rnd(); let x = span(x0, x1), y = span(y0, y1), z = span(z0, z1);
      if (f < .5) z = z1; else if (f < .62) z = z0; else if (f < .74) x = rnd() < .5 ? x0 : x1; else y = rnd() < .8 ? y1 : y0;
      c.add(x, y, z, 0, span(b * .4, b));
    });
    const drum = (share, r0, r1, y0, y1, b, posts) => c.many(share, () => {
      let a = span(0, 2 * PI); const t = rnd();
      if (posts) a = Math.round(a / (2 * PI) * posts) / posts * 2 * PI + span(-.025, .025);
      c.add(cos(a) * lerp(r0, r1, t), lerp(y0, y1, t), sin(a) * lerp(r0, r1, t), 0, span(b * .5, b));
    });
    const ring = (share, r, y, b) => c.many(share, () => { const a = span(0, 2 * PI); c.add(cos(a) * r, y + span(-.008, .008), sin(a) * r, 0, b); });
    box(.13, -.5, .5, -.72, -.3, -.3, .34, .34);
    box(.09, -1.42, -.82, -.72, -.34, -.28, .3, .34); box(.09, .82, 1.42, -.72, -.34, -.28, .3, .34);
    box(.035, -.82, -.5, -.72, -.4, -.18, .16, .26); box(.035, .5, .82, -.72, -.4, -.18, .16, .26);
    for (const [x, w, z] of [[0, .3, .36], [-1.12, .2, .32], [1.12, .2, .32]]) {
      for (let i = 0; i < 8; i++) c.many(.0035, () => c.add(x - w + 2 * w * i / 7 + span(-.008, .008), span(-.72, -.36), z + .05, 0, .55));
      c.many(.012, () => { const t = rnd(), u = span(-1, 1) * (1 - t); c.add(x + u * w * 1.1, -.34 + t * .13, z + .05, 0, .5); });
    }
    drum(.03, .46, .46, -.3, -.2, .4); ring(.014, .47, -.2, .7);
    drum(.06, .38, .38, -.2, .1, .75, 36); ring(.016, .42, .1, .8);
    drum(.045, .35, .35, .1, .25, .55, 30); ring(.012, .37, .25, .75);
    c.many(.115, () => {
      let a = span(0, 2 * PI); const rib = rnd() < .5; if (rib) a = Math.round(a / (2 * PI) * 24) / 24 * 2 * PI;
      const t = Math.asin(rnd()), r = .345 * cos(t);
      c.add(cos(a) * r, .25 + .44 * sin(t), sin(a) * r, 0, rib ? span(.45, .8) : span(.15, .4));
    });
    drum(.014, .075, .075, .67, .83, .85, 10); ring(.005, .085, .83, 1);
    c.many(.006, t => { const a = span(0, 2 * PI), r = .05 * (1 - t); c.add(cos(a) * r, .83 + t * .2, sin(a) * r, 0, 1); });
    c.many(.05, () => { const t = rnd(); c.add(span(-.42 - t * .2, .42 + t * .2), -.72 - Math.floor(t * 9) / 9 * .22, .36 + Math.floor(t * 9) / 9 * .34, 0, span(.12, .4)); });
    const lit = [];
    const wall = (x0, x1, y0, y1, z, cols, rows) => { for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) lit.push([lerp(x0, x1, (k + .5) / cols), lerp(y0, y1, (r + .5) / rows), z]); };
    wall(-1.4, -.84, -.7, -.38, .33, 19, 9); wall(.84, 1.4, -.7, -.38, .33, 19, 9); wall(-.49, .49, -.7, -.36, .37, 25, 7);
    while (lit.length < 537) { const a = lit.length * .53; lit.push([cos(a) * .36, -.05, sin(a) * .36]); }
    const order = lit.map((_, i) => i).sort((a, b) => (a * 7919) % 541 - (b * 7919) % 541);
    const each = max(3, Math.floor(N * .14 / 537));
    order.forEach((n, i) => { for (let k = 0; k < each; k++) { const w = lit[n]; c.add(w[0] + span(-.007, .007), w[1] + span(-.007, .007), w[2], i < 39 ? 1 : 0, small ? .6 : 1); } });
    c.dust();
    return c.shuffle();
  }

  /* ---------- the court, one unit is ten feet, the hoop is at 0, 1, 0 ---------- */
  const NB = Math.round(N * .13), NN = Math.round(N * .06);
  const RIM = .1, BASE = -.525, HALF = 3.675;
  function court(spots) {
    const c = new Cloud();
    for (let i = 0; i < NB; i++) { let s; if (i < NB * .2) c.add(...seam(), 0, span(.6, 1)); else { s = even(i - NB * .2, NB * .8); nearSeam(s) ? c.add(...seam(), 0, .8) : c.add(...s, 1, span(.75, 1)); } }
    for (let i = 0; i < NN; i++) {
      const t = rnd(), turn = rnd() < .5 ? 1 : -1, strand = Math.floor(rnd() * 12) / 12 * 2 * PI, a = strand + turn * t * 1.5, r = lerp(RIM, RIM * .55, sqrt(t));
      c.add(cos(a) * r, 1 - t * .17, sin(a) * r, 0, .5);
    }
    const line = (share, x0, z0, x1, z1, b = .8) => c.many(share, () => { const t = rnd(); c.add(lerp(x0, x1, t) + span(-.008, .008), 0, lerp(z0, z1, t) + span(-.008, .008), 0, b); });
    const arc = (share, z, r, a0, a1, b = .8) => c.many(share, () => { const a = span(a0, a1), q = r + span(-.008, .008); c.add(cos(a) * q, 0, z + sin(a) * q, 0, b); });
    line(.045, -2.5, BASE, 2.5, BASE); line(.04, -2.5, BASE, -2.5, HALF); line(.04, 2.5, BASE, 2.5, HALF); line(.045, -2.5, HALF, 2.5, HALF);
    line(.02, -.6, BASE, -.6, 1.375); line(.02, .6, BASE, .6, 1.375); line(.015, -.6, 1.375, .6, 1.375);
    arc(.03, 1.375, .6, 0, 2 * PI); arc(.075, 0, 1.975, 0, PI); line(.008, -1.975, BASE, -1.975, 0); line(.008, 1.975, BASE, 1.975, 0); arc(.02, HALF, .6, PI, 2 * PI);
    c.many(.05, () => { const a = span(0, 2 * PI), b = span(0, 2 * PI), q = RIM + .006 * cos(b); c.add(cos(a) * q, 1 + .006 * sin(b), sin(a) * q, 1, 1); });
    const edge = (share, w, h, cy, heat, b) => c.many(share, () => { const t = span(-1, 1), s = rnd() < .5 ? 1 : -1; rnd() < w / (w + h) ? c.add(t * w, cy + s * h, -.13, heat, b) : c.add(s * w, cy + t * h, -.13, heat, b); });
    edge(.04, .3, .175, 1.125, 0, .95); edge(.02, .1, .075, 1.09, 1, .9);
    c.many(.02, () => c.add(span(-.3, .3), span(.95, 1.3), -.13, 0, .13));
    c.many(.02, () => { const a = span(0, 2 * PI), t = rnd(); t < .7 ? c.add(cos(a) * .035, t / .7, -.62 + sin(a) * .035, 0, .25) : c.add(span(-.03, .03), lerp(1, 1.1, (t - .7) / .3), lerp(-.62, -.14, (t - .7) / .3), 0, .25); });
    // faint trails from a few spots
    spots.forEach(s => c.many(.012, t => {
      const end = 0, a = s.x * 5;
      const x = lerp(s.x, end * cos(a), t), z = lerp(s.z, end * sin(a), t), far = hypot(s.x, s.z);
      c.add(x, lerp(.68, 1.02, t) + 4 * (.22 + far * .16) * t * (1 - t), z, 0, .14 + .3 * t);
    }));
    c.many(.1, () => c.add(span(-2.5, 2.5), 0, span(BASE, HALF), rnd() < .5 ? 1 : 0, span(.05, .16)));
    while (c.left > 0) c.add(span(-3.6, 3.6), span(0, 2.6), span(-2.4, 4), rnd() < .4 ? 1 : 0, span(.04, .16));
    return c.shuffle(NB + NN);
  }

  /* ---------- shaders ---------- */
  const VS = `
  precision highp float;
  attribute vec3 aP0, aP1, aM0, aM1; attribute vec4 aSeed;
  uniform mat4 uVP; uniform mat3 uR0, uR1, uSpin;
  uniform vec4 uKind, uMouse, uBurst; uniform vec3 uBall, uEye;
  uniform vec4 uLine; uniform vec2 uShift, uAlt; uniform float uMix, uTime, uPx, uAspect, uNet, uFocus, uDof, uCalm;
  varying float vHeat, vA;
  vec3 place(vec3 p, float court, float line, mat3 R) {
    if (line > .5) { p.x -= uLine.z; p.z -= p.x * p.x * uLine.w; return R * p; }
    if (court < .5) return R * p;
    if (aSeed.w > 1.5) { float k = (1. - p.y) / .17; p.xz *= 1. + uNet * .5 * sin(k * 3.1); p.y -= uNet * .06 * k; }
    else if (aSeed.w > .5) p = uSpin * p * .062 + uBall;
    return p;
  }
  void main() {
    float t = clamp(uMix * 1.55 - aSeed.x * .55, 0., 1.); t = t * t * (3. - 2. * t);
    vec3 a = place(aP0, uKind.x, uLine.x, uR0), b = place(aP1, uKind.y, uLine.y, uR1), p = mix(a, b, t);
    float mid = 4. * t * (1. - t) * uCalm;
    vec3 s = aSeed.xyz * 6.283;
    p += mid * .34 * vec3(sin(p.y * 2.6 + s.x + uTime * .5), cos(p.z * 2.4 + s.y), sin(p.x * 2.6 + s.z - uTime * .4));
    p += .0045 * uCalm * vec3(sin(uTime * .9 + s.x), cos(uTime * .8 + s.y), sin(uTime * .7 + s.z));
    vec4 c = uVP * vec4(p, 1.);
    float w = max(c.w, .05);
    vec2 n = c.xy / w + uShift, asp = vec2(uAspect, 1.);
    vec2 d = (n - uMouse.xy) * asp; float l = length(d) + 1e-4;
    float push = uMouse.z * exp(-l * l * 26.) * (.05 + .06 * aSeed.y);
    vec2 e = (n - uBurst.xy) * asp; float q = length(e) + 1e-4;
    float wave = uBurst.w * exp(-pow((q - uBurst.z) * 7., 2.)) * (.06 + .1 * aSeed.z);
    n += (d / l * push + e / q * wave) / asp;
    vec3 m = mix(vec3(mix(aM0.x, aM0.z, uAlt.x), aM0.y, 0.), vec3(mix(aM1.x, aM1.z, uAlt.y), aM1.y, 0.), t);
    float back = mix(uKind.z, uKind.w, t);
    float face = mix(1., .07 + .93 * smoothstep(-.35, .75, p.z), back);
    float lit = mix(1., .5 + .75 * max(0., dot(normalize(p + 1e-4), normalize(vec3(-.5, .7, .6)))), back);
    float isBall = step(.5, aSeed.w) * step(aSeed.w, 1.5) * mix(uKind.x, uKind.y, t);
    vec3 skin = uSpin * (uKind.y > .5 ? aP1 : aP0);
    lit *= mix(1., smoothstep(-.02, .5, dot(skin, normalize(uEye - uBall))) * (.55 + .6 * max(0., dot(skin, normalize(vec3(-.4, .8, .4))))), isBall);
    // on the timeline, the part you're looking at is the bright part
    float here = (mix(aP0.x, aP1.x, step(.5, uLine.y)) - uLine.z) * 1.3; here = exp(-here * here);
    lit *= mix(1., .62 + 1.0 * here, mix(uLine.x, uLine.y, t));
    float blur = min(abs(w - uFocus) * uDof, 3.);
    vHeat = m.x;
    vA = m.y * face * lit * (1. + 6. * (push + wave)) / (1. + blur * blur * 1.6);
    gl_Position = vec4(n * w, c.z, c.w);
    float fine = mix(1., .5, isBall);
    gl_PointSize = clamp((1.25 + 1.5 * m.y) * fine * uPx / w * (1. + blur), 1., 44.);
  }`;
  const FS = `
  precision mediump float; varying float vHeat, vA;
  void main() {
    float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
    vec3 col = mix(vec3(1., .95, .92), vec3(1., .16, .13), vHeat);
    gl_FragColor = vec4(col, vA * (1. - d * d) * .95);
  }`;
  const BVS = 'attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = vec4(a, 0., 1.); }';
  const BFS = `
  precision mediump float; varying vec2 v; uniform vec2 uC; uniform float uAspect, uHot, uFloor;
  float r(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 d = (v - uC) * vec2(uAspect, 1.);
    float g = exp(-dot(d, d) * 1.5), g2 = exp(-dot(d, d) * .45);
    vec3 c = vec3(.045, .040, .047) + vec3(.23, .018, .026) * g * uHot + vec3(.07, .012, .022) * g2 * uHot;
    c += vec3(.05, .035, .035) * uFloor * smoothstep(.25, -1., v.y);
    gl_FragColor = vec4(c + (r(gl_FragCoord.xy) - .5) / 160., 1.);
  }`;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u, a: n => gl.getAttribLocation(p, n) };
  };
  const buffer = (data, mode = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, mode); return b; };

  /* ---------- where each shape sits: shift on wide screens, shift on phones, look ---------- */
  const LOOK = {
    tj:      { wide: [.4, .02],  tall: [0, .46],   size: .92, tall1: .5, tilt: [.12, -.3], spin: 0, hot: .9, sway: .34, flat: 1 },
    votes:   { wide: [.44, .02], tall: [0, .46],   size: .98, tall1: .6, tilt: [.18, 0], spin: 0, hot: .55, flat: 1 },
    kidney:  { wide: [-.42, 0],  tall: [.06, .46], size: .98, tall1: .62, tilt: [.05, .1], spin: 0, hot: .5, sway: .5 },
    hand:    { wide: [.46, .02], tall: [0, .47],   size: .95, tall1: .6, tilt: [0, 0], spin: 0, hot: .9, follow: 1, flat: 1 },
    capitol: { wide: [-.4, .02], tall: [0, .46],   size: .92, tall1: .5, tilt: [.16, .4], spin: 0, hot: .5, sway: .42 },
    court:   { wide: [.2, .04],  tall: [0, .46],   size: 1,   tilt: [0, 0], spin: 0, hot: .5, court: 1 },
    line:    { wide: [0, .03],   tall: [0, .14],   size: 1,   tall1: .7, tilt: [.1, .16], spin: 0, hot: .6, flat: 1, line: 1 },
    at:      { wide: [.6, .4],   tall: [0, .56],   size: .6,  tall1: .42, tilt: [.1, -.3], spin: 0, hot: .9, sway: .5, flat: 1 },
    ball:    { wide: [.4, .16],  tall: [0, .4],    size: .9,  tall1: .5, tilt: [.24, 0], spin: .3, hot: 1 },
    face:    { wide: [.42, .2],  tall: [0, .38],   size: .98, tall1: .58, tilt: [0, 0], spin: 0, hot: .75, flat: 1, gaze: 1 },
    live:    { wide: [0, 0],     tall: [0, 0],     size: 1,   tilt: [0, 0], spin: 0, hot: .9, flat: 1, fixed: 1 },
  };
  // the same shapes at the top of the page. site.js finds the empty part of the screen and fit() puts them in it
  const HALF_OF = { tj: [1.68, .95], kidney: [1, 1.02], hand: [.95, 1.36], capitol: [1.46, 1.12], ball: [1, 1.04], face: [1.25, 1.36] }, TOP = [];
  for (const k in HALF_OF) { const n = k === 'face' ? k : 'top-' + k; LOOK[n] = { ...LOOK[k], of: k, hot: .9 }; TOP.push([n, HALF_OF[k]]); }
  function fit(x, y, w, h) {
    const [cx, cy] = ndc(x, y), px = H / (10 * Math.tan(.305));
    for (const [n, [rx, ry]] of TOP) {
      const l = LOOK[n], s = min(1.05, w / rx / px, h / ry / px);
      l.wide = l.tall = [cx, cy + (n === 'top-hand' ? .24 * s / 1.57 : n === 'face' ? .16 * s / 1.57 : n === 'top-capitol' ? -.06 * s : 0)]; l.size = l.tall1 = s;
    }
  }
  // the timeline gets the band between the title and the text under it, with room for the labels
  function band(y0, y1) {
    const l = LOOK.line, s = clamp((y1 - y0 - 92) / (1.94 * H / (10 * Math.tan(.305))), .3, 1.1);
    l.wide = l.tall = [0, ndc(0, (y0 + y1) / 2)[1] - .02]; l.size = l.tall1 = s;
  }
  const kind = k => LOOK[k].of || k;

  let dots, bg, seeds, quad, shapes, trail, W = 1, H = 1, dpr = 1, wide = true, on = true, last = 0, time = 0, frames = 0, slow = 0, cut = 1;
  const state = { from: 'top-tj', to: 'top-tj', mix: 0, alt: 0, altNow: 0, pan: 0, glow: null };
  const mouse = { x: 9, y: 9, z: 0, tx: 9, ty: 9, tz: 0 }, drag = { x: 0, y: 0, vx: 0, vy: 0, down: false };
  const burst = { x: 0, y: 0, r: 9, a: 0 };
  const hooks = [], BEND = .085;
  let VP = null, sway = [0, 0];
  const game = { spot: { x: 0, z: 1.4 }, eye: { x: 0, z: 1.4 }, ball: [0, .68, 1.4], roll: 0, net: 0, shot: null, trail: [] };

  function init(spots, years) {
    dots = program(VS, FS); bg = program(BVS, BFS);
    const kinds = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) kinds.set([rnd(), rnd(), rnd(), i < NB ? 1 : i < NB + NN ? 2 : 0], i * 4);
    seeds = buffer(kinds); quad = buffer(new Float32Array([-1, -1, 3, -1, -1, 3]));
    const make = c => ({ p: buffer(new Float32Array(c.p)), m: buffer(new Float32Array(c.m)) });
    // TJ first, the rest one at a time so the page never locks up
    const first = make(tj()), later = Object.entries({ kidney, hand, capitol, ball, votes, court: () => court(spots), line: () => line(years), at });
    shapes = { tj: first };
    const build = () => {
      const [k, f] = later.shift() || []; if (k) shapes[k] = make(f());
      else { liveHand(); shapes.live = { p: buffer(live.p, gl.DYNAMIC_DRAW), m: buffer(live.m) }; if (live.L) pose(live.L); return; }
      setTimeout(build, 30);
    };
    setTimeout(build, 60);
    canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.add('no-gl'));
    trail = { p: gl.createBuffer(), m: gl.createBuffer(), s: buffer(new Float32Array(60 * 4)) };
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    resize(); addEventListener('resize', resize);
    requestAnimationFrame(frame);
  }
  function resize() {
    dpr = min(devicePixelRatio || 1, small ? 1.75 : 1.6) * cut;
    W = canvas.clientWidth; H = canvas.clientHeight; wide = W >= 900;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  /* ---------- matrices ---------- */
  const rot = (rx, ry, s) => { const a = cos(rx), b = sin(rx), c = cos(ry), d = sin(ry); return [c * s, b * d * s, -a * d * s, 0, a * s, b * s, d * s, -b * c * s, a * c * s]; };
  function camera(eye, at, fov) {
    const sub = (a, b) => a.map((v, i) => v - b[i]), norm = a => { const l = hypot(...a); return a.map(v => v / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = norm(sub(eye, at)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(fov / 2), fx = f / (W / H), n = .02, q = 40, A = (q + n) / (n - q), B = 2 * q * n / (n - q);
    const V = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], T = [-dot(x, eye), -dot(y, eye), -dot(z, eye)];
    return [V[0] * fx, V[1] * f, V[2] * A, -V[2], V[3] * fx, V[4] * f, V[5] * A, -V[5], V[6] * fx, V[7] * f, V[8] * A, -V[8], T[0] * fx, T[1] * f, T[2] * A + B, -T[2]];
  }
  // spins, but slows down when the ball looks best
  const linger = p => p - .42 * sin(2 * p) - .35;
  const lean = (m, a) => { const c = cos(a), d = sin(a); for (let i = 0; i < 9; i += 3) { const x = m[i], y = m[i + 1]; m[i] = c * x - d * y; m[i + 1] = d * x + c * y; } return m; };
  const turn = (k, mx, my) => {
    const l = LOOK[k]; if (l.court || l.fixed) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const calm = still.matches ? 0 : 1, fit = min(.7, .3 + W / H * .72);
    const f = l.follow ? 1 : .22, size = wide ? l.size : l.tall1 || l.size * fit;
    // the timeline slides, it doesn't turn
    if (l.line) return rot(l.tilt[0] - my * .06, l.tilt[1] + mx * .1, size);
    // the portrait looks at the cursor
    if (l.gaze) { const s = wide ? l.wide : l.tall; return rot(clamp(-(sway[1] - s[1]) * .2, -.16, .2) + drag.x * .4, clamp((sway[0] - s[0]) * .34, -.34, .2) + drag.y, size); }
    return lean(rot(l.tilt[0] + drag.x * (l.follow ? .4 : 1) + -my * .5 * f, l.tilt[1] + linger(time * l.spin * calm) * (l.spin ? 1 : 0) + (l.sway ? sin(time * .25) * l.sway * calm : 0) + drag.y + mx * .75 * f, size), l.spin ? -.38 : 0);
  };

  /* ---------- the shot ---------- */
  function shoot(result, done) {
    const from = [game.spot.x, .68, game.spot.z], far = hypot(from[0], from[2]);
    const ux = from[0] / far, uz = from[2] / far, side = rnd() < .5 ? 1 : -1;
    const short = result.off < 0, reach = result.make ? 0 : short ? .11 : -.1;
    game.trail = [];
    game.shot = { t: 0, from, to: [ux * reach, 1.015, uz * reach], h: .24 + far * .17, T: .72 + far * .13, make: result.make, done, told: false,
      v: result.make ? [ux * -.05, -.5, uz * -.05] : [ux * (short ? .8 : .45) + -uz * side * .35, 1.15, uz * (short ? .8 : .45) + ux * side * .35] };
    if (still.matches) { game.shot = null; game.net = 0; done(); }
  }
  function play(dt) {
    const g = game, s = g.shot;
    g.eye.x += (g.spot.x - g.eye.x) * min(1, dt * 3.2); g.eye.z += (g.spot.z - g.eye.z) * min(1, dt * 3.2);
    g.net *= Math.exp(-dt * 4.2);
    if (!s) { const hold = g.charge || 0; g.ball = [g.eye.x, .66 - hold * .07, g.eye.z]; g.roll += dt * .5; return; }
    s.t += dt; g.roll += dt * 7;
    const u = s.t / s.T;
    if (u < 1) g.ball = [lerp(s.from[0], s.to[0], u), lerp(s.from[1], s.to[1], u) + 4 * s.h * u * (1 - u), lerp(s.from[2], s.to[2], u)];
    else {
      if (!s.told) { s.told = true; s.p = [...s.to]; if (s.make) g.net = 1; s.done(); }
      s.v[1] -= 3.1 * dt; for (let i = 0; i < 3; i++) s.p[i] += s.v[i] * dt;
      if (s.p[1] < .062) { s.p[1] = .062; s.v[1] = abs(s.v[1]) * .62; }
      g.ball = [...s.p];
      if (s.t > s.T + 1.7) { g.shot = null; g.trail = []; if (g.next) { g.spot = g.next; g.next = null; } }
    }
    if (g.shot && u < 1) { g.trail.push([...g.ball]); if (g.trail.length > 60) g.trail.shift(); } else if (g.trail.length) g.trail.shift();
  }

  /* ---------- draw ---------- */
  const attr = (prog, name, buf, size) => { const l = prog.a(name); if (l < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = min(.05, (now - last) / 1000 || .016), real = now - last; last = now;
    if (!on || document.hidden) return;
    // drop the resolution once if the device can't keep up
    if (frames++ > 30 && cut === 1) { slow = real > 34 ? slow + 1 : max(0, slow - 1); if (slow > 45) { cut = .7; resize(); } }
    time += dt;
    const e = 1 - Math.exp(-dt * 7);
    mouse.x += (mouse.tx - mouse.x) * e; mouse.y += (mouse.ty - mouse.y) * e; mouse.z += (mouse.tz - mouse.z) * e;
    if (!drag.down) { drag.y += drag.vy * dt; drag.x += drag.vx * dt; drag.vx *= Math.exp(-dt * 2); drag.vy *= Math.exp(-dt * 1.1); drag.x *= Math.exp(-dt * .9);
      // only the ball keeps spinning, everything else turns back to face you
      if (!LOOK[state.mix > .5 ? state.to : state.from].spin) { const full = Math.round(drag.y / (2 * PI)) * 2 * PI; drag.y += (full - drag.y) * (1 - Math.exp(-dt * 1.1)); } }
    for (const h of hooks) h(dt, now);
    if (!shapes) return;
    // where the portrait looks: the cursor, or around the room if there isn't one
    const look = mouse.tz || still.matches ? (mouse.tz ? [mouse.x, mouse.y] : [0, 0]) : [sin(time * .4) * .9, sin(time * .27) * .3];
    sway = sway.map((v, i) => v + (look[i] - v) * (1 - Math.exp(-dt * 3.4)));
    burst.r += dt * 1.9; burst.a *= Math.exp(-dt * 2.4);
    state.altNow += (state.alt - state.altNow) * (1 - Math.exp(-dt * 5));
    const { from, to } = state, A = LOOK[from], B = LOOK[to], m = state.mix, k = m * m * (3 - 2 * m);
    if (A.court || B.court) play(dt);

    // camera, going from "looking at a shape" to "standing on the court"
    const c = A.court && B.court ? 1 : A.court ? 1 - k : B.court ? k : 0;
    const g = game, far = hypot(g.eye.x, g.eye.z) || 1, ex = g.eye.x / far, ez = g.eye.z / far, back = wide ? 1.05 : 1.35;
    const mx = clamp(mouse.x, -1, 1) * (mouse.tz ? 1 : 0), my = clamp(mouse.y, -1, 1) * (mouse.tz ? 1 : 0);
    const eye = [lerp(0, g.eye.x + ex * back + ez * mx * .16, c), lerp(0, .84 + my * .06, c), lerp(5, g.eye.z + ez * back - ex * mx * .16, c)];
    VP = camera(eye, [0, lerp(0, .9, c), 0], lerp(.61, wide ? .66 : .84, c));
    const shift = [0, 1].map(i => lerp((wide ? A.wide : A.tall)[i], (wide ? B.wide : B.tall)[i], k)), hot = lerp(A.hot, B.hot, k);

    gl.useProgram(bg.p); gl.blendFunc(gl.ONE, gl.ZERO); attr(bg, 'a', quad, 2);
    const lit = LOOK[k > .5 ? to : from].fixed && state.glow; gl.uniform2f(bg.u.uC, ...(lit ? state.glow : shift)); gl.uniform1f(bg.u.uAspect, W / H); gl.uniform1f(bg.u.uHot, wide ? hot : hot * .62); gl.uniform1f(bg.u.uFloor, c);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(dots.p); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const u = dots.u, s0 = shapes[kind(from)] || shapes.tj, s1 = shapes[kind(to)] || s0;
    attr(dots, 'aP0', s0.p, 3); attr(dots, 'aM0', s0.m, 3); attr(dots, 'aP1', s1.p, 3); attr(dots, 'aM1', s1.m, 3); attr(dots, 'aSeed', seeds, 4);
    gl.uniformMatrix4fv(u.uVP, false, VP);
    gl.uniformMatrix3fv(u.uR0, false, turn(from, mx, my)); gl.uniformMatrix3fv(u.uR1, false, turn(to, mx, my));
    gl.uniformMatrix3fv(u.uSpin, false, rot(-g.roll, .5, 1));
    gl.uniform4f(u.uKind, A.court ? 1 : 0, B.court ? 1 : 0, A.court || A.flat ? 0 : 1, B.court || B.flat ? 0 : 1);
    gl.uniform4f(u.uLine, A.line ? 1 : 0, B.line ? 1 : 0, state.pan, BEND);
    const own = A.fixed && B.fixed ? 1 : A.fixed ? 1 - k : B.fixed ? k : 0;
    gl.uniform4f(u.uMouse, mouse.x, mouse.y, mouse.z * (1 - c) * (1 - own), 0); gl.uniform4f(u.uBurst, burst.x, burst.y, burst.r, burst.a);
    gl.uniform3f(u.uBall, ...g.ball); gl.uniform3f(u.uEye, ...eye); gl.uniform2f(u.uShift, ...shift); gl.uniform2f(u.uAlt, from === 'kidney' ? state.altNow : 0, to === 'kidney' ? state.altNow : 0);
    gl.uniform1f(u.uMix, m); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uPx, H * dpr * lerp(.0072, .0021, c) * (small ? 1.15 : 1)); gl.uniform1f(u.uAspect, W / H);
    gl.uniform1f(u.uNet, g.net); gl.uniform1f(u.uFocus, lerp(4.4, far + back, c)); gl.uniform1f(u.uDof, lerp(.5, .28, c)); gl.uniform1f(u.uCalm, still.matches ? 0 : 1);
    gl.drawArrays(gl.POINTS, 0, N);

    if (g.trail.length && c > .9) {
      const t = g.trail, n = t.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, trail.p); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(t.flat()), gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, trail.m); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(t.flatMap((_, i) => [1, 1.3 * i / n, 1])), gl.DYNAMIC_DRAW);
      for (const i of [0, 1]) { attr(dots, 'aP' + i, trail.p, 3); attr(dots, 'aM' + i, trail.m, 3); }
      attr(dots, 'aSeed', trail.s, 4); gl.uniform1f(u.uPx, H * dpr * .007);
      gl.drawArrays(gl.POINTS, 0, n);
    }
  }

  /* ---------- what the page can do with it ---------- */
  const ndc = (x, y) => [x / W * 2 - 1, 1 - y / H * 2];
  return {
    init, state, game, hooks, fit, band, pose, HAND,
    has: k => !!shapes?.[kind(k)],
    face(data) { const c = portrait(data); shapes.face = { p: buffer(new Float32Array(c.p)), m: buffer(new Float32Array(c.m)) }; },
    // where a shape sits, in the units the points use: middle x, middle y, size, and how far the edge of the screen is
    room(k) { const l = LOOK[k], t = 5 * Math.tan(.305), s = wide ? l.wide : l.tall; return { x: s[0] * t * W / H, y: s[1] * t, size: wide ? l.size : l.tall1 || l.size, w: t * W / H, h: t, wide }; },
    // where a point on the timeline is on screen
    spot(x, y) {
      if (!VP) return null;
      const d = x - state.pan, R = turn('line', clamp(mouse.x, -1, 1) * (mouse.tz ? 1 : 0), clamp(mouse.y, -1, 1) * (mouse.tz ? 1 : 0)), z = -d * d * BEND, s = wide ? LOOK.line.wide : LOOK.line.tall;
      const p = [0, 1, 2].map(i => R[i] * d + R[i + 3] * y + R[i + 6] * z), q = i => VP[i] * p[0] + VP[i + 4] * p[1] + VP[i + 8] * p[2] + VP[i + 12], w = q(3);
      return [((q(0) / w + s[0]) + 1) / 2 * W, (1 - (q(1) / w + s[1])) / 2 * H];
    },
    get unit() { return H / (10 * Math.tan(.305)) * (wide ? LOOK.line.size : LOOK.line.tall1); },
    show(from, to, mix) { state.from = from; state.to = to; state.mix = mix; },
    pointer(x, y, active) { const [a, b] = ndc(x, y); if (mouse.z < .02) { mouse.x = a; mouse.y = b; } mouse.tx = a; mouse.ty = b; mouse.tz = active ? 1 : 0; },
    burst(x, y, power = 1) { if (still.matches) return; [burst.x, burst.y] = ndc(x, y); burst.r = 0; burst.a = power; },
    grab(d) { drag.down = d; if (d) drag.vx = drag.vy = 0; },
    spin(dx, dy, dt) { drag.y += dx * .007; drag.x = clamp(drag.x + dy * .005, -.9, .9); if (dt > 0) { drag.vy = clamp(dx * .007 / dt, -9, 9); drag.vx = clamp(dy * .005 / dt, -4, 4); } },
    pause(p) { on = !p; }, shoot,
  };
})();
