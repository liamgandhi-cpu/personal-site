/*
  Your hand as the cursor, the way AdaptCursor does it.
  Nothing here loads until someone turns the camera on. The tracker is
  MediaPipe Hands (Apache 2.0, see hands/LICENSE) and it runs on their device.
  The video isn't recorded or sent anywhere.
*/
const Hand = (() => {
  const HOLD = 900, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let tracker, video, stream, on = false, goal = null, now = null, seen = -1e9, pinched = false, over = null, since = 0, spent = null, ring;
  const listeners = new Set(), tell = (state, why) => listeners.forEach(f => f(state, why));

  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s); });

  async function start() {
    if (on || start.busy) return;
    if (!navigator.mediaDevices?.getUserMedia) return tell('error', 'secure');
    start.busy = true;
    try {
      tell('asking');
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      tell('loading');
      video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
      await video.play();
      if (!tracker) {
        await load('hands/hands.js');
        const t = new Hands({ locateFile: f => 'hands/' + f });
        t.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: .6, minTrackingConfidence: .5 });
        t.onResults(read);
        await t.initialize();
        tracker = t;
      }
      on = true; seen = -1e9; tell('looking');
      stream.getVideoTracks()[0].addEventListener('ended', stop);
      watch();
    } catch (e) {
      release();
      tell('error', { NotAllowedError: 'blocked', SecurityError: 'blocked', NotFoundError: 'none', OverconstrainedError: 'none', NotReadableError: 'busy' }[e.name] || 'load');
    } finally { start.busy = false; }
  }
  function release() { stream?.getTracks().forEach(t => t.stop()); stream = null; if (video) video.srcObject = null; }
  function stop() {
    if (!on) return;
    on = false; goal = now = null; release(); leave(); if (ring) ring.hidden = true;
    tell('off');
  }
  async function watch() {
    while (on) {
      if (!document.hidden && video.readyState >= 2) try { await tracker.send({ image: video }); } catch { stop(); tell('error', 'load'); return; }
      await new Promise(r => document.hidden ? setTimeout(r, 300) : requestAnimationFrame(r));
    }
  }

  // camera points to page points. the middle of the camera covers the whole page, so you don't have to reach
  function read({ multiHandLandmarks: found }) {
    const h = found?.[0]; if (!h || !on) return;
    const { w, h: tall, wide } = Scene.room('live'), wide43 = video.videoWidth / video.videoHeight;
    const X = clamp((.5 - h[8].x) / .34, -1.02, 1.02), Y = clamp((.44 - h[8].y) / .32, -1.02, 1.02);
    const span = Math.hypot((h[0].x - h[9].x) * wide43, h[0].y - h[9].y, (h[0].z - h[9].z) * wide43) || .1;
    const size = clamp(span * 2.6, .42, .85) * (wide ? 1 : .62) / span, L = new Float32Array(63);
    for (let i = 0; i < 21; i++) {
      L[i * 3] = X * w - (h[i].x - h[8].x) * wide43 * size;
      L[i * 3 + 1] = Y * tall - (h[i].y - h[8].y) * size;
      L[i * 3 + 2] = -(h[i].z - h[8].z) * wide43 * size;
    }
    const first = performance.now() - seen > 1200;
    goal = L; seen = performance.now();
    if (first) tell('tracking');
    const d = (a, b) => Math.hypot((h[a].x - h[b].x) * wide43, h[a].y - h[b].y), close = d(4, 8) / d(0, 9);
    if (!pinched && close < .24) { pinched = true; const [x, y] = tip(); Scene.burst(x, y, 1.6); } else if (close > .4) pinched = false;
  }

  // the drawn hand, sitting where the page would put it
  function rest() {
    const q = Scene.room(scrollY < innerHeight * .6 ? 'top-hand' : 'hand'), L = new Float32Array(63);
    Scene.HAND.forEach((p, i) => { L[i * 3] = q.x + p[0] * q.size; L[i * 3 + 1] = q.y + p[1] * q.size; L[i * 3 + 2] = p[2] * q.size; });
    return L;
  }
  const tip = () => { const { w, h } = Scene.room('live'); return now ? [(now[24] / w + 1) / 2 * innerWidth, (1 - now[25] / h) / 2 * innerHeight] : [0, 0]; };

  function step(dt, time) {
    if (!on) return;
    const lost = time - seen > 900, to = lost ? rest() : goal || rest();
    if (!now) now = rest();
    // follow fast moves closely, smooth out small shakes
    const far = Math.hypot(to[24] - now[24], to[25] - now[25]), k = 1 - Math.exp(-dt * (lost ? 4 : 7 + Math.min(22, far * 60)));
    for (let i = 0; i < 63; i++) now[i] += (to[i] - now[i]) * k;
    Scene.pose(now);
    const { w, h } = Scene.room('live'); Scene.state.glow = [now[27] / w, now[28] / h];
    ring ||= document.getElementById('tip');
    ring.hidden = lost;
    if (lost) { if (seen > 0) { seen = -1e9; tell('looking'); } leave(); Hand.move?.(0, 0, false); return; }
    const [x, y] = tip();
    ring.style.transform = `translate(${x}px,${y}px)`;
    Hand.move?.(x, y, true);
    dwell(x, y, time);
  }

  // hold still on something for almost a second and it clicks
  function dwell(x, y, time) {
    const el = document.elementFromPoint(clamp(x, 1, innerWidth - 2), clamp(y, 1, innerHeight - 2))?.closest('a[href^="#"],button') || null;
    if (el !== spent) spent = null;
    if (el !== over) { leave(); over = el; since = time; el?.classList.add('over'); }
    const p = over && !spent ? Math.min(1, (time - since) / HOLD) : 0;
    ring.style.setProperty('--p', p);
    if (p === 1) { spent = over; Scene.burst(x, y, 1); over.dwell ? over.dwell() : over.click(); }
  }
  function leave() { over?.classList.remove('over'); over = null; ring?.style.setProperty('--p', 0); }

  return { start, stop, step, listen: f => listeners.add(f), get on() { return on; }, move: null };
})();
