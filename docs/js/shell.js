// The surface on the iPhone. Four sections lie side by side and follow the finger, sheets and videos are things
// one can grab and throw, and the logo flies from the page into the header. Everything moves on springs from motion.js.

const SECT = ['start', 'plan', 'analyse', 'radar'], VIEW = { start: Start, plan: Plan, analyse: Analyse, radar: Radar };
// The four sections are about all channels and lie in the house. A channel is a page of its own
const sectionsOf = tab => chan(tab) ? ['start'] : SECT;
const section = (h = here()) => { const v = h.v === 'video' ? h.back || 'start' : h.v; return sectionsOf(S.tab).includes(v) ? v : 'start'; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), soft = t => t * t * (3 - 2 * t);
const $ = s => document.querySelector(s);
// The whole screen. innerHeight is too short on the home screen, by the height of the status bar
const high = () => document.getElementById('app').clientHeight || innerHeight;
// Preact takes a page apart at once. Here it is put together again for the moment it needs to leave.
function leave(node, into, play) {
  const kids = [node, ...node.querySelectorAll('*')].map(e => [e, [...e.childNodes]]);
  const tops = [...node.querySelectorAll('.pane, main, .rail-in')].map(e => [e, e.scrollTop, e.scrollLeft]);
  queueMicrotask(() => { if (node.isConnected || S.gate) return; for (const [e, k] of kids) if (k.length !== e.childNodes.length) e.replaceChildren(...k); for (const e of node.querySelectorAll('input[id], textarea[id], select[id]')) e.removeAttribute('id'); node.inert = true; node.classList.add('leaving'); into(node); for (const [e, t, l] of tops) { e.scrollTop = t; e.scrollLeft = l; } play(node, () => node.remove()); });
}
// Something under the finger that scrolls sideways itself, and still can in this direction
function scrollsX(el, dx, end) { for (; el && el !== end; el = el.parentElement) if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX) && (dx < 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 1)) return true; return false; }
const KEEPS = '.plot, .ret, .z-room, input[type="range"], .prompt';

/* ---------- the page behind ---------- */

// Steps back when something lies in front of it: a sheet a little, a video further
const Deck = (() => {
  const by = { sheet: 0, video: 0 };
  function show() {
    const d = $('#deck'); if (!d) return; const s = clamp(by.sheet, 0, 1.2), v = clamp(by.video, 0, 1.1), k = 1 - s * .075 - v * .08;
    d.style.transform = s || v ? `translate3d(0,${(s * 12).toFixed(2)}px,0) scale(${k.toFixed(4)})` : ''; d.style.borderRadius = s || v ? `${Math.min(44, Math.max(s, v) * 60)}px` : ''; d.style.opacity = v ? (1 - v * .55).toFixed(3) : ''; d.classList.toggle('back', s > 0 || v > 0); d.style.visibility = by.covered ? 'hidden' : '';
  }
  return { set(k, x) { by[k] = x; show(); }, show };
})();

/* ---------- the keyboard ---------- */

const Keys = (() => {
  let open = 0, known = 336; const hear = new Set(), s = Motion.spring(0, { response: .36, damping: 1, rest: .3, on: x => { for (const f of hear) f(x); } });
  const vv = window.visualViewport, look = () => { const h = Math.max(0, Math.round(high() - vv.height - vv.offsetTop)); const n = h > 120 ? h : 0; if (n === open) return; open = n; if (n) known = n; document.documentElement.classList.toggle('typing', n > 0); s.to(n); };
  vv?.addEventListener('resize', look); vv?.addEventListener('scroll', look);
  // Bring the field above the keyboard before iOS moves the whole app to do it
  addEventListener('focusin', e => {
    const f = e.target, p = f.closest?.('.pane, #main'); if (!p || !f.matches('input:not([type="range"], [type="file"]), textarea')) return;
    p.style.setProperty('--under', known + 'px'); const form = f.closest('form'), r = (form?.offsetHeight < 260 ? form : f).getBoundingClientRect(), low = high() - known - 28, over = Math.min(r.bottom - low, r.top - 90); if (over > 0) p.scrollTop += over;
  });
  addEventListener('focusout', e => { const p = e.target.closest?.('.pane, #main'); setTimeout(() => { if (p && !p.contains(document.activeElement)) p.style.removeProperty('--under'); if (!document.activeElement?.matches('input, textarea')) scrollTo(0, 0); }, 60); });
  return { hear(f) { hear.add(f); return () => hear.delete(f); }, get x() { return s.x; } };
})();
Keys.hear(x => { const d = $('.dock-row'); if (d) d.style.transform = x ? `translate3d(0,${Math.min(170, x * .6).toFixed(1)}px,0)` : ''; });

/* ---------- sections side by side ---------- */

const Pager = (() => {
  let box, track, list = SECT, w = 390;
  const pos = Motion.spring(0, { response: .44, damping: .86, rest: .0008, on: (p, v) => { if (track) track.style.transform = `translate3d(${(-p * w).toFixed(2)}px,0,0)`; dusk(p); Bar.show(p, v); Logo3.show(); } });
  // The header takes on the night of the radar as it comes nearer. Somebody else's channel is such a page as a whole
  const dusk = p => $('.hd')?.style.setProperty('--night', (list.length === 1 ? 1 : clamp(1 - Math.abs(p - list.indexOf('radar')))).toFixed(3));
  const pane = (k = list.indexOf(section())) => track?.children[k];
  // Only the section in view can be read aloud or reached with the keyboard
  const quietly = () => { if (track) [...track.children].forEach((e, k) => { e.inert = k !== list.indexOf(section()); }); };
  function settle(k, velocity) { here().v !== 'video' && (here().v = list[k]); setHash(); quietly(); Bar.mark(); pos.to(k, { velocity }); }
  const go = v => { const k = Math.max(0, list.indexOf(v)); quietly(); Bar.mark(); if (pos.goal !== k || pos.moving) pos.to(k); else pos.on(pos.x, 0); };

  // Pulling the page down asks the Mac's storage for news
  const pull = Motion.spring(0, { response: .42, damping: .84, rest: .2, on: y => { const p = pane(); if (p) p.firstElementChild.style.transform = y ? `translate3d(0,${y.toFixed(2)}px,0)` : ''; Logo3.show(); } });
  let busy = false;
  async function fetchNews() {
    if (busy) return; busy = true; pull.to(74); const stop = Logo3.motor();
    await Promise.all([zentrale.sync().catch(() => {}), new Promise(ok => setTimeout(ok, 900))]); busy = false; stop(); pull.to(0); if (S.pair?.trouble) toast(S.pair.trouble.text);
  }

  function touch(el) {
    let a = null;
    const start = e => {
      if (e.touches.length > 1) { if (a?.mode === 'x') end(e); a = null; return; }
      const t = e.touches[0], caught = pos.moving && Math.abs(pos.x - pos.goal) > .004; if (caught) pos.set(pos.x);
      a = { x: t.clientX, y: t.clientY, p: pos.x, at: Math.round(pos.x), el: e.target, tr: Motion.track(), ty: Motion.track(), mode: caught ? 'x' : null, caught, keep: !!e.target.closest?.(KEEPS) || e.target === document.activeElement, top: (pane()?.scrollTop ?? 1) <= 0, py: pull.x }; a.tr.add(t.clientX, e.timeStamp); a.ty.add(t.clientY, e.timeStamp);
    };
    const move = e => {
      if (!a) return; const t = e.touches[0], dx = t.clientX - a.x, dy = t.clientY - a.y; a.tr.add(t.clientX, e.timeStamp); a.ty.add(t.clientY, e.timeStamp);
      if (!a.mode) {
        if (a.top && dy > 0 && dy > Math.abs(dx) && !busy && e.cancelable) e.preventDefault();
        if (Math.hypot(dx, dy) < 7) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.1) { a.mode = a.keep || scrollsX(a.el, dx, el) ? 'none' : 'x'; if (a.mode === 'x') Late.now(); a.slip = Math.sign(dx) * 7; if (a.mode === 'x' && document.activeElement?.matches('input, textarea')) document.activeElement.blur(); }
        else a.mode = a.top && dy > 0 && !busy ? 'pull' : 'none';
      }
      if (a.mode === 'x') { if (e.cancelable) e.preventDefault(); let p = a.p - (dx - (a.slip || 0)) / w; const n = list.length - 1; if (p < 0) p = -Motion.rubber(-p, 1, .5); if (p > n) p = n + Motion.rubber(p - n, 1, .5); pos.set(p, -a.tr.v / w); }
      if (a.mode === 'pull') { if (e.cancelable) e.preventDefault(); pull.set(a.py + Motion.rubber(Math.max(0, dy - 7), high(), .55)); }
    };
    const end = () => {
      if (!a) return; const b = a; a = null;
      if (b.mode === 'x') { const v = -b.tr.v, aim = pos.x + Motion.project(v) / w; const flick = Math.abs(v) > 260 && v * (pos.x - b.at) > 0; settle(clamp(flick ? b.at + Math.sign(v) : Math.round(aim), Math.max(0, b.at - 1), Math.min(list.length - 1, b.at + 1)), v / w); }
      else if (b.mode === 'pull') { if (pull.x > 78) { pull.v = b.ty.v * .4; fetchNews(); } else pull.to(0, { velocity: b.ty.v * .4 }); }
    };
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }

  // A new channel: the old pages give way to the side, the new ones come after
  let came = 0;
  function attach(el, l) {
    box = el; track = el.querySelector(':scope > .track'); list = l; w = el.clientWidth || innerWidth; touch(el); pull.set(0);
    const o = new ResizeObserver(() => { const n = el.clientWidth; if (n && n !== w) { w = n; pos.set(pos.goal); } }); o.observe(el);
    pos.set(clamp(pos.goal, 0, l.length - 1)); quietly();
    if (came) { const d = came; came = 0; slide(el, d * 52, 0, 0, 1); }
    return () => { o.disconnect(); if (gone) { const d = gone; gone = 0; leave(el, n => $('#deck').prepend(n), (n, done) => slide(n, 0, -d * 52, 1, 0, done)); } };
  }
  let gone = 0;
  function slide(el, x0, x1, o0, o1, done) { const q = Motion.spring(0, { response: .4, damping: .84, rest: .002, on: t => { el.style.transform = t === 1 && !x1 ? '' : `translate3d(${lerp(x0, x1, t).toFixed(2)}px,0,0) scale(${(1 - .03 * Math.abs(lerp(x0, x1, t)) / 52).toFixed(4)})`; el.style.opacity = o1 && t === 1 ? '' : clamp(lerp(o0, o1, t * 1.25)).toFixed(3); } }); q.set(0); q.to(1, { done }); }
  const turn = d => { came = gone = d; Logo3.kick(-d * 520); };
  return { attach, pane, go, settle, pos, pull, turn, get list() { return list; }, get w() { return w; }, get busy() { return busy; }, set(v) { pos.set(Math.max(0, list.indexOf(v))); } };
})();

const Late = (() => {
  const l = new Map(); let t = 0; const one = () => { t = 0; const f = l.entries().next().value; if (!f) return; l.delete(f[0]); f[1](); plan(40); }, plan = ms => { if (!t && l.size) t = setTimeout(one, ms); };
  return { has: k => l.has(k), set(k, f, ms = 220) { l.set(k, f); plan(ms); }, rest(ms) { if (t) { clearTimeout(t); t = 0; plan(ms); } }, delete: k => l.delete(k), now() { clearTimeout(t); t = 0; const all = [...l.values()]; l.clear(); for (const f of all) f(); } };
})();
function Pane({ v }) {
  // Only the section in view is worked out at once, its neighbours a moment later, at the latest when a finger comes
  const ref = useRef(), h = here(), k = useRef({}).current, [, wake] = useState(0);
  const covered = h.v === 'video' && k.view; // while a video lies on top, the page behind waits for a pause
  if ((section() === v && !covered) || k.go) { k.go = false; k.view = html`<${VIEW[v]} />`; Late.delete(k); } else { if (!Late.has(k)) Late.set(k, () => { k.go = true; wake(n => n + 1); }); if (covered) Late.rest(700); }
  useLayoutEffect(() => { if (k.view && !k.placed) { k.placed = true; ref.current.scrollTop = h.tops?.[v] || 0; Logo3.show(); } });
  useEffect(() => () => { Late.delete(k); }, []);
  const on = () => { if (!ref.current) return; (h.tops ||= {})[v] = ref.current.scrollTop; if (v === 'start') Logo3.show(); };
  return html`<section class="pane" data-v=${v} aria-label=${chan(S.tab)?.name || SECTIONS.find(s => s[0] === v)[1]} tabindex="-1" ref=${ref} onScroll=${on}><div class="pane-in">${k.view}</div></section>`;
}
function Pages({ list }) {
  const ref = useRef(); useLayoutEffect(() => Pager.attach(ref.current, list), []);
  return html`<div class=${'pages' + tintOf()} ref=${ref}><${Glow} /><div class="track" style=${`width:${list.length * 100}%`}>${list.map(v => html`<${Pane} key=${v} v=${v} />`)}</div></div>`;
}

/* ---------- the logo between page and header ---------- */

// On an empty Create page it stands large on the page. As one scrolls or swipes on it rolls towards the house in the header
// and is gone when it arrives. Pulling the page down shows it in the gap, it turns while the news come in.
const Logo3 = (() => {
  const SIZE = 252; let fly, house, lean = 0;
  const spin = Motion.spring(0, { response: 1.1, damping: .74, rest: .15, on: () => show() }), weight = Motion.spring(0, { response: .5, damping: .62, rest: .1, on: x => { lean = x; paint(); } }), there = Motion.spring(1, { response: .5, damping: .9, rest: .002, on: () => show() });
  // Turning follows the scrolling. As soon as that stops, the logo swings round until it faces forward
  const roll = Motion.spring(0, { response: .16, damping: 1, rest: .2, on: () => paint() }); let share = -1, calm;
  const follow = e => {
    if (e === share) return; const first = share < 0; share = e; clearTimeout(calm); if (first) { roll.set(360 * e); return; }
    roll.to(360 * e, { response: .16, damping: 1 }); if (e > 0 && e < 1) calm = setTimeout(() => roll.to(Math.round(e) * 360, { response: .75, damping: .66 }), 130);
  };
  let yaw = 0, big = false, lastRoom = null, pose = null;
  const dpr = Math.min(3, devicePixelRatio || 1);
  let due = false; const paint = () => { if (due) return; due = true; queueMicrotask(() => { due = false; if (big && fly) Turn.draw(fly, yaw + roll.x + spin.x + lean, fly.zoomed); }); };
  const spot = (el, end) => { let x = 0, y = 0; for (let e = el; e && e !== end; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
  function show() {
    if (!house?.isConnected) return; const p = Pager.pos.x, v = Pager.pos.v, room = $('.pages:not(.leaving) .z-room'), pane = room?.closest('.pane'), y = Math.max(0, Pager.pull.x);
    if (!!room !== !!lastRoom) { there.to(room ? 0 : 1); if (room && there.x > .98 && !pose) there.set(0); } lastRoom = room;
    const [bx, by] = spot(house, house.closest('.hd')), sx = bx - house.parentElement.scrollLeft + house.offsetWidth / 2, sy = by + house.offsetHeight / 2;
    const W = Pager.w, low0 = sy + 30, small = 38 / SIZE; let f = 1, gap = 0;
    // While the page scrolls the logo stays in the gap between header and headline and shrinks with it, the last bit takes it into the header
    if (room) { gap = spot(room, pane)[1] + room.offsetHeight - low0; f = 1 - (1 - clamp((pane.scrollTop) / gap)) * (1 - clamp(Math.abs(p))); }
    f = Math.max(f, there.x); const e = soft(f), g = f > .999 ? clamp(y / 74) : 0; let X, Y, k;
    if (g) { X = W / 2; Y = low0 + 6 + y * .5; k = lerp(small, 64 / SIZE, soft(g)); }
    else { const d = soft(clamp((f - .66) / .34)); X = lerp(W / 2 - p * W * .12 * (1 - f), sx, e); Y = lerp(low0 + gap * (1 - f) / 2 + y, sy, d); k = Math.max(small, 1 - f) + y / 700; }
    follow(e); yaw = (room && !g ? y * 1.1 : 0) + (g ? y * 3 : 0); const target = clamp(-v * 13, -58, 58); if (Pager.pos.moving || Math.abs(v) > .02) weight.to(target, { response: .22, damping: .9 }); else if (weight.goal) weight.to(0, { response: .8, damping: .5 });
    big = f < .999 || g > 0; pose = { X, Y, k, f, g }; if (fly) { fly.style.visibility = big ? '' : 'hidden'; fly.zoomed = k > .4; if (big) { fly.style.opacity = g ? g : 1 - clamp((f - .7) / .25); fly.style.transform = `translate3d(${(X - SIZE / 2).toFixed(2)}px,${(Y - SIZE / 2).toFixed(2)}px,0) scale(${k.toFixed(4)})`; } }
    paint();
  }
  return {
    show, spin, get pose() { return pose; },
    ready(f, h) { fly = f; house = h; fly.width = fly.height = Math.min(600, Math.round(SIZE * dpr)); Turn.ahead(); show(); return Turn.hear(show); },
    kick(v = 900) { spin.to(Math.round(spin.x / 360) * 360 + (Math.abs(v) > 700 ? Math.sign(v) * 360 : 0), { velocity: v }); },
    // Runs as long as something is loading and comes to rest facing forward
    motor() { let on = true, last = performance.now(), v = Math.max(120, spin.v); const run = t => { if (!on) return; const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; v += (620 - v) * Math.min(1, dt * 4); spin.set(spin.x + v * dt, v); requestAnimationFrame(run); }; requestAnimationFrame(run); return () => { on = false; spin.to(Math.ceil(spin.x / 360 + .35) * 360, { velocity: v, response: 1, damping: .82 }); }; },
    // The large one can be turned by hand and thrown
    hold(room) {
      let a = null; const f = 200 / SIZE;
      const start = e => { Turn.all(); a = { x: e.clientX, at: spin.x, far: 0, tr: Motion.track() }; a.tr.add(e.clientX, e.timeStamp); spin.set(spin.x); };
      const move = e => { if (!a) return; a.tr.add(e.clientX, e.timeStamp); a.far = Math.max(a.far, Math.abs(e.clientX - a.x)); if (a.far > 4) spin.set(a.at + (e.clientX - a.x) * f); };
      const end = e => { if (!a) return; const v = a.tr.v * f, tap = a.far < 5 && e.type === 'pointerup'; a = null; if (tap) Logo3.kick(760); else spin.to(Math.round((spin.x + Motion.project(v, .9965)) / 360) * 360, { velocity: v, response: 1.3, damping: .8 }); };
      room.addEventListener('pointerdown', start); room.addEventListener('pointermove', move); room.addEventListener('pointerup', end); room.addEventListener('pointercancel', end);
    },
  };
})();
function Room() { const ref = useRef(); useLayoutEffect(() => { Logo3.hold(ref.current); const wake = () => document.hidden || Turn.all(), t = setTimeout(wake, 700); document.addEventListener('visibilitychange', wake); return () => { clearTimeout(t); document.removeEventListener('visibilitychange', wake); }; }, []); return html`<div class="z-room" ref=${ref} aria-hidden="true" />`; }

/* ---------- header: whose channel ---------- */

const order = tab => ['alle', ...openTabs().map(c => c.id)].indexOf(tab);
function Head() {
  const house = useRef(), fly = useRef(), row = useRef();
  useEffect(() => Logo3.ready(fly.current, house.current), []);
  useEffect(() => { const r = row.current, el = r.querySelector('[aria-selected="true"]'); if (!el || r.scrollWidth <= r.clientWidth) return; const s = Motion.spring(r.scrollLeft, { response: .45, damping: 1, rest: .3, on: x => { r.scrollLeft = x; } }); s.to(clamp(el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2, 0, r.scrollWidth - r.clientWidth)); return () => s.stop(); }, [S.tab]);
  const edge = () => { const r = row.current; r?.classList.toggle('more', r.scrollLeft + r.clientWidth < r.scrollWidth - 3); }; useLayoutEffect(edge);
  const pick = id => { if (S.tab !== id) go({}, id); else if (section() !== 'start') go({ v: 'start' }); else up(); };
  return html`<header class="hd"><div class="hd-row">
    <div class="chips glass" role="tablist" aria-label="Kanäle" ref=${row} onScroll=${() => { edge(); Logo3.show(); }}>
      <button class="chip z" role="tab" id="tab-alle" aria-selected=${S.tab === 'alle'} aria-label="Start" ref=${house} onClick=${() => pick('alle')}><${Icon} n=${S.tab === 'alle' ? 'house-fill' : 'house'} s=${21} /></button>
      ${openTabs().map(c => html`<button key=${c.id} class="chip" role="tab" id=${'tab-' + c.id} aria-selected=${S.tab === c.id} onClick=${() => pick(c.id)}><${Face} c=${c} s=${28} /><span>${c.own ? tabName(c) : c.name}</span></button>`)}
      <button class="chip add" aria-label="Kanäle bearbeiten" onClick=${() => openSheet({ type: 'neu' })}><${Icon} n="plus" s=${17} /></button>
    </div>
    <button class="rnd glass find" aria-label="Suchen" onClick=${() => openSheet({ type: 'search' })}><${Icon} n="magnifying-glass" s=${20} /></button>
  </div><canvas class="z-fly" ref=${fly} aria-hidden="true" /></header>`;
}
const up = () => { const p = Pager.pane(); if (!p?.scrollTop) return; const s = Motion.spring(p.scrollTop, { response: .5, damping: 1, rest: .4, on: y => { p.scrollTop = y; } }); s.to(0); p.addEventListener('touchstart', () => s.stop(), { once: true, passive: true }); };

/* ---------- bar at the bottom: which section ---------- */

const Bar = (() => {
  let el, a = null; const press = Motion.spring(0, { response: .26, damping: .7, rest: .002, on: () => show(Pager.pos.x, Pager.pos.v) });
  function show(p, v = 0) {
    if (!el?.isConnected || Pager.list.length === 1) return; const n = Pager.list.length, l = el.firstElementChild, cell = (el.clientWidth - 8) / n, k = Math.min(.2, Math.abs(v) / 26), q = clamp(p, -.12, n - .88);
    l.style.width = cell + 'px'; l.style.transform = `translate3d(${(4 + q * cell).toFixed(2)}px,0,0) scale(${(1 + k + press.x * .1).toFixed(4)},${(1 - k * .55 + press.x * .1).toFixed(4)})`;
    [...el.querySelectorAll('.dk')].forEach((b, i) => { const on = clamp(1 - Math.abs(p - i)); b.style.setProperty('--on', on.toFixed(3)); });
  }
  const mark = () => el?.querySelectorAll('.dk').forEach(b => Pager.list.length > 1 && b.dataset.v === section() ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  // The light itself can be dragged along the bar, the pages follow
  function touch(node) {
    el = node; const at = x => { const r = el.getBoundingClientRect(); return clamp((x - r.x - 4) / ((r.width - 8) / Pager.list.length) - .5, -.1, Pager.list.length - .9); };
    el.addEventListener('touchstart', e => { if (Pager.list.length === 1) return; a = { x: e.touches[0].clientX, tr: Motion.track() }; a.tr.add(a.x, e.timeStamp); press.to(1); }, { passive: true });
    el.addEventListener('touchmove', e => { if (!a) return; const x = e.touches[0].clientX; a.tr.add(x, e.timeStamp); if (!a.on && Math.abs(x - a.x) < 8) return; if (!a.on) Late.now(); a.on = true; if (e.cancelable) e.preventDefault(); Pager.pos.to(at(x), { response: .2, damping: 1 }); }, { passive: false });
    const end = e => { press.to(0, { response: .4, damping: .6 }); if (a?.on) { if (e.cancelable) e.preventDefault(); const c = (el.clientWidth - 8) / Pager.list.length; Pager.settle(clamp(Math.round(at(e.changedTouches[0].clientX) + Motion.project(a.tr.v, .99) / c), 0, Pager.list.length - 1), Pager.pos.v); } a = null; };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end); show(Pager.pos.x); mark();
  }
  return { show, touch, mark };
})();
function Dock({ list }) {
  const ref = useRef(); useLayoutEffect(() => { Bar.touch(ref.current); }, []); useLayoutEffect(() => { Bar.show(Pager.pos.x); Bar.mark(); });
  const items = SECT.map(v => SECTIONS.find(s => s[0] === v)), away = list.length === 1; // in a channel the bar leads back to the sections
  return html`<div class="dock-row"><nav class=${'dock glass' + (away ? ' away' : '')} aria-label="Bereiche" ref=${ref} data-still style=${`--n:${items.length}`}><i class="dock-lens" />
      ${items.map(([id, t, ic]) => html`<button key=${id} class="dk" data-v=${id} onClick=${() => { if (!away && section() === id) { up(); return; } go({ v: id }, 'alle'); }}><span class="dk-ic"><${Icon} n=${ic} s=${25} /><${Icon} n=${ic + '-fill'} s=${25} /></span><span>${t}</span></button>`)}</nav>
    ${S.tab !== 'alle' && html`<button class="plus metal" aria-label="Erstellen" onClick=${() => openSheet({ type: 'create' })}><${Icon} n="plus" s=${24} /></button>`}</div>`;
}

/* ---------- a video grows out of its picture ---------- */

const Zoom = (() => {
  let from = null, speed = null; const CORNER = 46;
  const seen = r => r && r.width > 20 && r.bottom > 60 && r.top < high() - 60 && r.right > 0 && r.left < innerWidth;
  // where a picture lies when the page behind is at rest
  const poseOf = el => { if (!el) return null; const d = $('#deck'), was = d.style.transform; d.style.transform = ''; const r = el.getBoundingClientRect(); d.style.transform = was; if (!seen(r)) return null; const s = r.width / innerWidth; return { x: r.x, y: r.y, s, h: r.height / s, r: (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) / s }; };
  const below = () => ({ x: 0, y: high(), s: 1, h: high(), r: CORNER }), full = () => ({ x: 0, y: 0, s: 1, h: high(), r: 0 });
  // The small picture lies over the page and dissolves as the page unfolds
  const veil = (node, el) => { if (!el) return null; const c = document.createElement('div'); c.className = 'zoom-pic'; if (el.matches('.stage')) { const k = el.cloneNode(true); k.style.cssText = `margin:0;height:${el.offsetHeight}px;max-height:none`; k.inert = true; c.append(k); c.fast = 4.5; } else for (const k of el.children) c.append(k.cloneNode(true)); const from = el.querySelectorAll('canvas'); c.querySelectorAll('canvas').forEach((x, n) => { if (from[n].width) x.getContext('2d').drawImage(from[n], 0, 0); }); node.append(c); return c; };
  function mover(node, start, pic) {
    const H = high(), low = start.h * start.s, g = Motion.group(start, { response: .46, damping: .87, on: v => {
      node.style.transform = `translate3d(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px,0) scale(${v.s.toFixed(4)})`; const cut = Math.max(0, H - v.h); node.style.clipPath = cut < .5 && v.r < .5 ? '' : `inset(0 0 ${cut.toFixed(1)}px 0 round ${Math.max(0, v.r).toFixed(1)}px)`;
      const q = low < H - 8 ? clamp((Math.min(H, v.h) * v.s - low) / (H - low)) : clamp(1 - v.y / H); g.q = q; if (g.pic) { g.pic.style.opacity = clamp(1 - q * (g.pic.fast || 2.2)).toFixed(3); g.pic.style.height = v.h + 'px'; } Deck.set('video', q);
    } }); g.pic = pic; return g;
  }
  function open(node) {
    const el = from; from = null; const start = poseOf(el) || below(), g = mover(node, start, start.h < high() - 8 ? veil(node, el) : null); node.zoom = g; if (el) el.style.visibility = 'hidden'; g.home = el;
    Deck.set('covered', false); g.set(start); g.on(start); g.to(full(), { done: () => { if (el) el.style.visibility = ''; g.pic?.remove(); g.pic = null; if (node.isConnected && !node.classList.contains('leaving')) Deck.set('covered', true); } }); drag(node, g);
    return () => {
      const next = here().v === 'video', v = { ...Object.fromEntries(Object.entries(g.parts).map(([k, s]) => [k, s.v])), ...speed }; speed = null; for (const k in g.parts) g.parts[k].stop(); if (el) el.style.visibility = '';
      leave(node, n => $('.over-room').prepend(n), (n, done) => {
        if (next) { setTimeout(done, 480); return; }
        Deck.set('covered', false); const id = n.dataset.id, h = Pager.pane(), t = h?.querySelector(`.stage[data-id="${CSS.escape(id)}"], [data-card="${CSS.escape(id)}"] .thumb`), end = poseOf(t) || below(), now = g.now(), k = mover(n, end, null);
        if (end.h < high() - 8) { k.pic = veil(n, t); t.style.visibility = 'hidden'; } for (const c in k.parts) k.parts[c].x = now[c]; k.on(now); k.to(end, { velocity: v, response: .42, damping: .86, done: () => { if (t) t.style.visibility = ''; Deck.set('video', 0); done(); } });
      });
    };
  }
  function drag(node, g) {
    let a = null; const main = node.firstElementChild;
    node.addEventListener('touchstart', e => { if (e.touches.length > 1) { a = null; return; } const t = e.touches[0], n = g.now(); a = { x: t.clientX, y: t.clientY, el: e.target, top: main.scrollTop <= 0, keep: !!e.target.closest?.(KEEPS) || e.target === document.activeElement, tx: Motion.track(), ty: Motion.track(), n }; a.tx.add(t.clientX, e.timeStamp); a.ty.add(t.clientY, e.timeStamp); }, { passive: true });
    node.addEventListener('touchmove', e => {
      if (!a) return; const t = e.touches[0], dx = t.clientX - a.x, dy = t.clientY - a.y; a.tx.add(t.clientX, e.timeStamp); a.ty.add(t.clientY, e.timeStamp);
      if (!a.mode) {
        const down = a.top && dy > 0 && dy > Math.abs(dx); if (down && !a.keep && e.cancelable) e.preventDefault(); if (Math.hypot(dx, dy) < 8) return;
        a.mode = a.keep ? 'none' : down || (dx > Math.abs(dy) * 1.3 && !scrollsX(a.el, dx, main)) ? 'grab' : 'none'; if (a.mode === 'grab') { Deck.set('covered', false); document.activeElement?.matches('input, textarea') && document.activeElement.blur(); }
      }
      if (a.mode !== 'grab') return; if (e.cancelable) e.preventDefault();
      const far = Math.max(0, Math.hypot(Math.max(0, dx), Math.max(0, dy)) - 8), s = 1 - .3 * (1 - 1 / (far / innerWidth + 1)); g.set({ s, x: dx * .92 + (1 - s) * a.x, y: Math.max(-40, dy) * .92 + (1 - s) * a.y, r: Math.min(CORNER, far * .6), h: high() }); a.far = far;
    }, { passive: false });
    const end = () => { if (!a) return; const b = a; a = null; if (b.mode !== 'grab') return; const vx = b.tx.v, vy = b.ty.v, aim = Math.hypot(Math.max(0, g.parts.x.x + Motion.project(vx, .99)), Math.max(0, g.parts.y.x + Motion.project(vy, .99))); const v = { x: vx, y: vy };
      if (aim > innerWidth * .34) { speed = v; closeVideo(); } else g.to(full(), { velocity: v, done: () => { if (node.isConnected && !node.classList.contains('leaving')) Deck.set('covered', true); } }); };
    node.addEventListener('touchend', end); node.addEventListener('touchcancel', end);
  }
  return { open, set from(el) { from = el; } };
})();
function Over({ id }) {
  const ref = useRef(); useLayoutEffect(() => Zoom.open(ref.current), []);
  // The way back stays in reach. Once the large title has gone under it, the small one stands beside it
  useLayoutEffect(() => {
    const [main, bar] = ref.current.children, on = () => { const t = main.querySelector('.stage h1') || main.querySelector('.stage'), low = t ? t.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom : 0, q = clamp((16 - low) / 44); bar.style.setProperty('--past', q.toFixed(3)); };
    main.addEventListener('scroll', on, { passive: true }); on(); return () => main.removeEventListener('scroll', on);
  }, []);
  return html`<div class="over" data-id=${id} ref=${ref}><main id="main" tabindex="-1"><${Video} /></main><div class="over-bar"><button class="round glass" aria-label="Zurück" onClick=${closeVideo}><${Icon} n="caret-left" s=${20} /></button><b aria-hidden="true">${item(id)?.title}</b></div></div>`;
}

/* ---------- sheets ---------- */

Sheet = function ({ label, children, cls = '' }) {
  const veil = useRef(), box = useRef();
  useLayoutEffect(() => {
    const v = veil.current, b = box.current, H = () => b.offsetHeight + 40; let a = null, kb = 0;
    const y = Motion.spring(0, { response: .44, damping: .84, rest: .2, on: x => { b.style.transform = `translate3d(0,${(x - kb).toFixed(2)}px,0)`; const d = clamp(1 - x / H(), 0, 1.06); v.style.backgroundColor = `rgb(0 0 0 / ${(d * .5).toFixed(3)})`; Deck.set('sheet', d); } });
    const off = Keys.hear(x => { kb = x; b.style.setProperty('--kb', x + 'px'); y.on(y.x); }); y.set(H()); y.to(0);
    const f = b.querySelector('[data-focus]'); if (f?.matches('input, textarea')) f.focus({ preventScroll: true });
    b.addEventListener('touchstart', e => { const t = e.touches[0]; let s = e.target; while (s && s !== b && !(s.scrollHeight > s.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement; a = { x: t.clientX, y: t.clientY, at: y.x, tr: Motion.track(), top: (s || b).scrollTop <= 0, caught: y.moving, el: e.target }; a.tr.add(t.clientY, e.timeStamp); }, { passive: true });
    b.addEventListener('touchmove', e => {
      if (!a) return; const t = e.touches[0], dy = t.clientY - a.y, dx = t.clientX - a.x; a.tr.add(t.clientY, e.timeStamp); const ok = a.top && dy > 0 && dy > Math.abs(dx); if (!a.mode && ok && e.cancelable) e.preventDefault();
      if (!a.mode && Math.hypot(dx, dy) > 6) { a.mode = ok ? 'grab' : 'none'; a.y += Math.sign(dy) * 6; } if (a.mode !== 'grab') return; if (e.cancelable) e.preventDefault(); const p = a.at + t.clientY - a.y; y.set(p < 0 ? -Motion.rubber(-p, 300, .3) : p, a.tr.v);
    }, { passive: false });
    const end = () => { if (!a) return; const m = a.mode, s = a.tr.v; a = null; if (m !== 'grab') return; if (y.x + Motion.project(s, .99) > H() * .42) { y.v = s; closeSheet(); } else y.to(0, { velocity: s }); };
    b.addEventListener('touchend', end); b.addEventListener('touchcancel', end);
    return () => { off(); const s = y.v; leave(v, n => document.body.append(n), (n, done) => { if (S.sheet) Deck.show(); y.to(H() + kb, { velocity: s, response: .36, damping: 1, done }); }); };
  }, []);
  return html`<div class="veil sheet-room" ref=${veil} onClick=${e => { if (e.target === e.currentTarget) closeSheet(); }}><div class=${'sheet ' + cls} role="dialog" aria-modal="true" aria-label=${label} ref=${box}><i class="grab" /><div class="sheet-in">${children}</div></div></div>`;
};
// Channels are opened and closed in one place
const ChannelSheet = () => html`<${Sheet} label="Kanäle" cls="chan-sheet"><${NewTab} />
  ${openTabs().length > 0 && html`<section class="shelf"><header><h2>Offen</h2></header><ul class="opened">${openTabs().map(c => html`<li key=${c.id}><${Face} c=${c} s=${34} /><span>${c.own ? tabName(c) : c.name}</span><button class="pill small ghost" onClick=${() => closeTab(c)}>Schließen</button></li>`)}</ul></section>`}</${Sheet}>`;

/* ---------- moving around ---------- */

go = function (patch, tab = S.tab, after) {
  if (tab === 'neu') { openSheet({ type: 'neu' }); after?.(); return; } [patch, tab] = placeOf(patch, tab);
  const was = S.tab, sec = section(); S.sheet = null;
  if (tab !== was) { const d = Math.sign(order(tab) - order(was)) || 1; S.tab = tab; if (!patch.v) patch = { ...patch, v: sectionsOf(tab).includes(sec) ? sec : 'start' }; Pager.turn(d); }
  const h = here(); Object.assign(h, patch); if (h.v !== 'video') delete h.id;
  setHash(); draw(); Pager.go(section()); after?.();
};
openVideo = function (id, step, el) {
  const h = here(); if (h.v !== 'video') h.back = h.v; const src = el?.closest('.stage') || el?.closest('[data-card]')?.querySelector('.thumb') || document.activeElement?.closest?.('[data-card]')?.querySelector('.thumb');
  Zoom.from = src?.querySelector('img') || src?.querySelector('.nopic') ? src : null; if (document.activeElement?.matches('input, textarea')) document.activeElement.blur();
  Object.assign(h, { v: 'video', id, step: step || null }); S.sheet = null; setHash(); draw();
};
closeVideo = function () { const h = here(); if (h.v !== 'video') return; h.v = h.back || 'start'; delete h.id; setHash(); draw(); Pager.go(section()); };
openSheet = function (s) { S.sheet = s; draw(); };
closeSheet = function () { if (document.activeElement?.matches('input, textarea')) document.activeElement.blur(); S.sheet = null; draw(); };
keepScroll = () => {}; restoreScroll = top => { if (top === 0) up(); };
// Cards that change places walk there, everything else settles in
act = function (change, kind, after) {
  const p = kind === 'move' && !Motion.still.matches && Pager.pane(), all = () => [...p.querySelectorAll('[data-card]')], box = e => { const r = e.getBoundingClientRect(); return [r.x, r.y]; }, was = p && new Map(all().map(e => [e.dataset.card, box(e)]));
  change(); draw(); after?.(); if (!p) return null; let moved = 0;
  for (const e of all()) { const a = was.get(e.dataset.card), b = box(e), d = a ? [a[0] - b[0], a[1] - b[1]] : null; if (d && !d[0] && !d[1]) continue; moved++; const s = Motion.spring(1, { response: .46, damping: .82, rest: .002, on: t => { e.style.transform = t ? d ? `translate(${(d[0] * t).toFixed(1)}px,${(d[1] * t).toFixed(1)}px)` : `scale(${(1 - t * .08).toFixed(3)})` : ''; if (!d) e.style.opacity = t ? (1 - t).toFixed(2) : ''; } }); s.set(1); s.to(0); }
  if (!moved) { const e = p.firstElementChild, s = Motion.spring(1, { response: .4, damping: .8, rest: .003, on: t => { e.style.opacity = t ? (1 - t * .7).toFixed(3) : ''; e.style.transform = t ? `translate3d(0,${(t * 16).toFixed(2)}px,0)` : ''; } }); s.set(1); s.to(0); }
  return null;
};

function Phone() {
  if (S.gate) return html`<${S.gate} />`;
  const list = sectionsOf(S.tab), h = here(), t = S.sheet?.type;
  return html`<div class="deck" id="deck"><${Pages} key=${S.mode + S.tab} list=${list} /><${Head} /><${Dock} key=${list.length} list=${list} /></div>
    <div class="over-room">${h.v === 'video' && h.id && html`<${Over} key=${h.id} id=${h.id} />`}</div>
    ${t === 'create' && html`<${CreateSheet} />`}${t === 'search' && html`<${SearchSheet} />`}${t === 'neu' && html`<${ChannelSheet} />`}${t === 'connect' && html`<${ConnectSheet} />`}${t === 'seen' && html`<${SeenSheet} />`}${t === 'link' && html`<${LinkSheet} />`}
    <${Newer} /><${Toast} />`;
}
S.shell = Phone; S.arrive = () => Pager.set(section());
