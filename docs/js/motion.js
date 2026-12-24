// Movement: springs that can be caught, thrown and turned around at any moment, and the logo that turns with them.
// A spring is described the way one feels it: response = seconds to get there, damping = 1 no bounce, below 1 some.

const Motion = (() => {
  const live = new Set(); let raf = 0, last = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function frame(t) {
    const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); last = t; // raf stays set while the springs run, one that wakes another must not start a second clock
    for (const s of [...live]) if (live.has(s)) s.step(dt);
    raf = live.size ? requestAnimationFrame(frame) : 0;
  }
  const wake = s => { live.add(s); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function spring(x = 0, { response = .42, damping = .86, rest = .01, on } = {}) {
    const s = {
      x, v: 0, goal: x, response, damping, on,
      get moving() { return live.has(s); },
      // Sets it by hand, as a finger does
      set(v, speed = 0) { live.delete(s); s.x = s.goal = v; s.v = speed; s.on?.(s.x, s.v); return s; },
      to(goal, o = {}) {
        s.goal = goal; s.r = o.response ?? s.response; s.z = o.damping ?? s.damping; if (o.velocity != null) s.v = o.velocity;
        const before = s.end; s.end = o.done; before?.(false);
        if (still.matches || document.hidden) { s.x = goal; s.v = 0; live.delete(s); s.on?.(s.x, 0); s.finish(); } else wake(s);
        return s;
      },
      finish() { const f = s.end; s.end = null; f?.(true); },
      stop() { live.delete(s); s.goal = s.x; s.end = null; },
      // Exact solution of the damped spring, so it does not depend on the frame rate
      step(dt) {
        const w = 2 * Math.PI / s.r, z = s.z, d = s.x - s.goal, v = s.v;
        if (z < 1) {
          const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), n = Math.sin(wd * dt);
          s.x = s.goal + e * (d * c + (v + z * w * d) / wd * n); s.v = e * (v * c - (z * w * v + w * w * d) / wd * n);
        } else { const e = Math.exp(-w * dt), k = v + w * d; s.x = s.goal + (d + k * dt) * e; s.v = (v - w * k * dt) * e; }
        if (Math.abs(s.x - s.goal) < rest && Math.abs(s.v) < rest * 12) { s.x = s.goal; s.v = 0; live.delete(s); s.on?.(s.x, 0); s.finish(); } else s.on?.(s.x, s.v);
      },
    };
    return s;
  }

  // Several values that move as one thing
  function group(from, o = {}) {
    const parts = {}, g = { parts, on: o.on }; let due = false;
    const show = () => { if (due) return; due = true; queueMicrotask(() => { due = false; g.on?.(g.now()); }); };
    for (const k in from) parts[k] = spring(from[k], { rest: k === 's' ? .0004 : .05, ...o, on: show });
    g.now = () => Object.fromEntries(Object.entries(parts).map(([k, s]) => [k, s.x]));
    g.set = v => { for (const k in v) parts[k].set(v[k]); };
    g.to = (v, q = {}) => { let left = Object.keys(v).length; for (const k in v) parts[k].to(v[k], { ...q, velocity: q.velocity?.[k], done: ok => { if (!ok) left = -1; else if (--left === 0) q.done?.(); } }); };
    return g;
  }

  // Where a thrown thing would come to rest, and how a border gives way
  const project = (v, rate = .994) => v / 1000 * rate / (1 - rate);
  const rubber = (d, size, c = .55) => Math.sign(d) * (1 - 1 / (Math.abs(d) * c / size + 1)) * size;

  // The same spring as a curve for CSS and element.animate, over secs seconds
  function curve(response, damping, secs) { const w = 2 * Math.PI / response, d = w * Math.sqrt(1 - damping * damping), l = []; for (let k = 0; k <= 36; k++) { const t = k / 36 * secs; l.push(k === 36 ? 1 : +(1 - Math.exp(-damping * w * t) * (Math.cos(d * t) + damping * w / d * Math.sin(d * t))).toFixed(4)); } return `linear(${l.join()})`; }

  // Speed of a finger, from its last tenth of a second
  function track() { let l = []; return { add(x, t) { l.push([x, t]); while (l.length > 2 && t - l[0][1] > 100) l.shift(); }, get v() { const a = l[0], b = l.at(-1); return l.length < 2 || b[1] - a[1] < 1 ? 0 : (b[0] - a[0]) / (b[1] - a[1]) * 1000; } }; }

  // Everything one can press gives way a little and springs back, like jelly: while it gets wider it gets flatter
  const press = new WeakMap(), HIT = 'button, [data-press], summary, .pick';
  function give(el) { let s = press.get(el); if (!s) press.set(el, s = spring(1, { rest: .0006, on: (x, v) => { const k = Math.max(-.05, Math.min(.05, v * .011)); el.style.scale = x === 1 && !v ? '' : `${(x + k).toFixed(4)} ${(x - k).toFixed(4)}`; } })); return s; }
  let down = null;
  addEventListener('pointerdown', e => {
    const el = e.button ? null : e.target.closest?.(HIT); if (!el || el.disabled || el.closest('[data-still]')) return;
    const w = Math.max(el.offsetWidth, el.offsetHeight); down = { el, x: e.clientX, y: e.clientY }; give(el).to(w > 400 ? .975 : w > 200 ? .96 : w > 90 ? .92 : .86, { response: .16, damping: 1 });
  }, { passive: true });
  const up = () => { if (down) { give(down.el).to(1, { response: .42, damping: .36 }); down = null; } };
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, up, { passive: true });
  addEventListener('pointermove', e => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) up(); }, { passive: true });

  return { spring, curve, group, project, rubber, track, still };
})();

/* ---------- the logo ---------- */

// 120 pictures of one full turn, three degrees apart, in twelve files. Between two of them the canvas mixes both.
const Turn = (() => {
  const N = 120, PER = 10, BIG = 600, SMALL = 144, files = {}, heard = new Set();
  // Bitmaps stay unpacked. An <img> may be unpacked anew in the middle of a turn, and that shows
  const fetched = async (src, k) => { const r = await fetch(src); if (!r.ok) throw r; return createImageBitmap(await r.blob(), k < 1 ? { resizeWidth: 5 * BIG * k, resizeHeight: 2 * BIG * k, resizeQuality: 'high' } : {}); };
  const drawn = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
  // Only the front is ever looked at closely, everything else rushes past and takes a third of the memory
  const FRONT = ['g0', 'g11'];
  const load = name => files[name] ||= (() => { const src = `img/z/${name}.webp`, f = { ok: false }; f.done = fetched(src, name === 'k' || FRONT.includes(name) ? 1 : .6).catch(() => drawn(src)).then(i => { if (files[name] !== f) { i.close?.(); return; } f.i = i; f.ok = true; for (const h of [...heard]) h(); }, () => { if (files[name] === f) setTimeout(() => delete files[name], 3e3); }); return f; })();
  let filling = false;
  // One sheet after the other, so that nothing stutters meanwhile
  const all = async () => { if (filling) return; filling = true; for (const n of [0, 11, 1, 10, 2, 9, 3, 8, 4, 7, 5, 6]) { if (document.hidden) break; if (files['g' + n]?.ok) continue; await load('g' + n).done; await new Promise(ok => setTimeout(ok, 60)); } filling = false; };
  // In the background only the front view is kept
  document.addEventListener('visibilitychange', () => { if (document.hidden) for (const n in files) if (n !== 'k' && !FRONT.includes(n) && files[n].ok) { files[n].i.close?.(); delete files[n]; } });
  const one = (g, k, big, W, a) => {
    k = (k % N + N) % N; g.globalAlpha = a;
    if (big) { const f = load('g' + Math.floor(k / PER)); if (f.ok) { const n = k % PER; const s = f.i.width / 5; g.drawImage(f.i, n % 5 * s, Math.floor(n / 5) * s, s, s, 0, 0, W, W); return true; } }
    const f = load('k'); if (f.ok) g.drawImage(f.i, k % 12 * SMALL, Math.floor(k / 12) * SMALL, SMALL, SMALL, 0, 0, W, W); return f.ok && !big;
  };
  return {
    // yaw in degrees, 0 is the logo as it stands
    draw(c, yaw, big) {
      const g = c.getContext('2d'), W = c.width, p = ((yaw % 360 + 360) % 360) / 360 * N, k = Math.floor(p), f = p - k;
      g.clearRect(0, 0, W, W); g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'high';
      if (big && f > .02) load('g' + Math.floor((k + 1) % N / PER));
      // two halves that add up to one whole
      if (f < .02 || f > .98) one(g, f > .5 ? k + 1 : k, big, W, 1); else { one(g, k, big, W, 1 - f); g.globalCompositeOperation = 'lighter'; one(g, k + 1, big, W, f); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    },
    ahead() { load('k'); load('g0'); load('g11'); },
    all,
    hear(f) { heard.add(f); return () => heard.delete(f); },
  };
})();

// The logo as a thing on the page. It turns with whatever moves it: pointer, finger, a throw.
// turn = extra degrees from outside (a spring's value), follow = looks after the pointer
function Zeichen({ size, big, follow, hold, cls = '', onSpin }) {
  const ref = useRef(), me = useRef();
  useLayoutEffect(() => {
    const c = ref.current, dpr = Math.min(3, devicePixelRatio || 1); c.width = c.height = Math.min(600, Math.round(size * dpr));
    const st = me.current = { lean: 0, spin: 0 }, paint = () => { st.at = st.spin + st.lean; Turn.draw(c, st.at, big); }, turned = () => { if (Math.abs(st.spin + st.lean - st.at) > .12) paint(); };
    const spin = Motion.spring(0, { response: 1.1, damping: .72, rest: .1, on: x => { st.spin = x; turned(); onSpin?.(x); } });
    const lean = Motion.spring(0, { response: .7, damping: .8, rest: .05, on: x => { st.lean = x; turned(); } }), tilt = Motion.spring(0, { response: .7, damping: .8, rest: .05, on: x => { c.style.transform = x ? `perspective(${size * 4}px) rotateX(${x.toFixed(2)}deg)` : ''; } });
    Object.assign(st, { s: spin, paint }); c.zeichen = st; const off = [Turn.hear(paint)]; Turn.ahead(); paint();
    if (follow) {
      const see = e => { if (e.pointerType === 'touch') return; const r = c.getBoundingClientRect(); lean.to(Math.max(-1, Math.min(1, (e.clientX - r.x - r.width / 2) / (innerWidth * .6))) * 26); tilt.to(Math.max(-1, Math.min(1, -(e.clientY - r.y - r.height / 2) / (innerHeight * .8))) * 12); };
      const away = () => { lean.to(0); tilt.to(0); };
      addEventListener('pointermove', see, { passive: true }); document.documentElement.addEventListener('pointerleave', away); off.push(() => { removeEventListener('pointermove', see); document.documentElement.removeEventListener('pointerleave', away); });
    }
    if (hold) {
      let from = null; const t = [0];
      const start = e => { if (e.button) return; Turn.all(); from = { x: e.clientX, at: spin.x, tr: Motion.track() }; from.tr.add(e.clientX, e.timeStamp); c.setPointerCapture(e.pointerId); spin.set(spin.x); t[0] = 0; };
      const move = e => { if (!from) return; from.tr.add(e.clientX, e.timeStamp); t[0] = Math.max(t[0], Math.abs(e.clientX - from.x)); spin.set(from.at + (e.clientX - from.x) * (200 / size)); };
      const end = () => { if (!from) return; const v = from.tr.v * (200 / size); from = null; if (t[0] < 5) { spin.to(Math.round(spin.x / 360) * 360 + 360, { response: 1.2, damping: .78 }); return; } spin.to(Math.round((spin.x + Motion.project(v, .9965)) / 360) * 360, { velocity: v, response: 1.25, damping: .8 }); };
      c.addEventListener('pointerdown', start); c.addEventListener('pointermove', move); c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    }
    return () => { off.forEach(f => f()); spin.stop(); lean.stop(); tilt.stop(); };
  }, [size]);
  return html`<canvas ref=${ref} class=${'zeichen ' + cls} style=${`width:${size}px;height:${size}px`} aria-hidden="true" />`;
}

/* ---------- the light behind what is chosen ---------- */

// One lens per group. It glides from the old choice to the new one instead of jumping.
function Lens({ pick = '[aria-pressed="true"]', at }) {
  const ref = useRef(), st = useRef();
  const place = first => {
    const i = ref.current, box = i?.parentElement, el = box?.querySelector(pick); if (!i) return; if (!el || !el.offsetWidth) { i.style.opacity = 0; if (st.current) st.current.lost = true; return; } i.style.opacity = '';
    const x = el.offsetLeft, y = el.offsetTop, to = { l: x, r: x + el.offsetWidth, t: y, b: y + el.offsetHeight }; let g = st.current;
    if (!g) g = st.current = Object.assign(Motion.group(to, { on: v => { const w = v.r - v.l, h = v.b - v.t, long = Math.max(0, w - g.w), tall = Math.max(0, h - g.h), dx = Math.min(w * .12, tall * .05), dy = Math.min(h * .16, long * .05); i.style.width = Math.max(4, w - dx * 2).toFixed(2) + 'px'; i.style.height = Math.max(4, h - dy * 2).toFixed(2) + 'px'; i.style.transform = `translate(${(v.l + dx).toFixed(2)}px,${(v.t + dy).toFixed(2)}px)`; } }), { lost: true });
    g.w = to.r - to.l; g.h = to.b - to.t; if (first === true || g.lost) { g.lost = false; g.set(to); return; }
    // The edge in front leaves first, the one behind follows, so it stretches and draws itself together again
    const was = Object.fromEntries(Object.entries(g.parts).map(([k, s]) => [k, s.goal])), go = (k, front) => { if (was[k] !== to[k]) g.parts[k].to(to[k], front ? { response: .3, damping: .66 } : { response: .5, damping: .6 }); };
    const right = to.l + to.r >= was.l + was.r, down = to.t + to.b >= was.t + was.b; go('l', !right); go('r', right); go('t', !down); go('b', down);
  };
  useLayoutEffect(() => { place(); }, [at]); useLayoutEffect(() => { place(); });
  useEffect(() => { let first = true; const o = new ResizeObserver(() => { if (first) { first = false; return; } place(true); }); o.observe(ref.current.parentElement); return () => o.disconnect(); }, []);
  return html`<i class="lens" ref=${ref} aria-hidden="true" />`;
}

/* ---------- the light over dark ground ---------- */

// It goes where the pointer is, a little behind it, and returns to its place when the pointer leaves (.lit in app.css). It has a layer of its own only while it is away, so that pages at rest and pages that slide stay light
(() => {
  const lights = new WeakMap(); let on = null;
  const of = el => { let g = lights.get(el); if (!g) lights.set(el, g = Motion.group({ x: 0, y: 0 }, { rest: .4, on: v => { el.style.setProperty('--lx', v.x.toFixed(1) + 'px'); el.style.setProperty('--ly', v.y.toFixed(1) + 'px'); el.toggleAttribute('data-near', !!(v.x || v.y)); } })); return g; };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || Motion.still.matches) return; const el = e.target.closest?.('.lit') || null;
    if (on && on !== el && on.isConnected) of(on).to({ x: 0, y: 0 }, { response: 1.2, damping: 1 }); on = el; if (!el) return;
    const r = el.getBoundingClientRect(); of(el).to({ x: e.clientX - r.x - r.width * .78, y: e.clientY - r.y }, { response: .5, damping: 1 });
  }, { passive: true });
})();
