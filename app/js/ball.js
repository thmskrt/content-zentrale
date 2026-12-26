// The pointer on the Mac is a ball that turns round what lies below it and hangs a little behind the hand. At a button it spreads into its shape and dissolves in it, until only the button's own hover is left, and on the way out it draws itself together again. Over a field it is a stroke, over a large card a larger ball. And the wheel: every turn sets a new goal, the page runs there and comes to rest softly. The iPhone does not get this file (build/phone.mjs).

const Ball = (() => {
  const HIT = 'a[href], button, input, textarea, select, summary, label:has(input:is([type="checkbox"], [type="radio"], [type="file"])), [role="button"], [role="tab"], [role="radio"], [role="option"], [role="checkbox"], [role="menuitem"], [role="switch"], [draggable="true"], [data-press], .pick, .cut span', OWN = '.ag-grip, .pk-box, .agent-pull'; // OWN: there the arrow says in which direction something can be pulled
  const WRITE = 'textarea, input:not([type="range"], [type="checkbox"], [type="radio"], [type="file"], [type="color"], [type="button"], [type="submit"])';
  const root = document.documentElement, el = document.createElement('div'); el.className = 'ball-hand'; el.popover = 'manual'; el.ariaHidden = 'true'; document.body.append(el);
  const LAG = .055, hand = { x: 0, y: 0 }, me = { x: 0, y: 0, w: 15, h: 15 }; // me: the free ball, which follows the hand
  let down = false, on = false, hit = null, is = 'ball', line = 22, into = null, raf = 0, last = 0; // is: 'ball', 'big', 'line' or 'in'. into: the button it is dissolving in, and its place
  const mix = Motion.spring(0, { rest: .002 }); // 0 is the free ball, 1 has become the button
  const place = () => { const e = into.e; if (e.isConnected) { const r = e.getBoundingClientRect(); if (r.width) into.r = r; } return into.r; };
  function paint() {
    const m = into ? Math.max(0, Math.min(1, mix.x)) : 0, k = down ? .86 : 1, w = me.w * k, h = me.h * k, s = el.style; let x = me.x - w / 2, y = me.y - h / 2, W = w, H = h, q = Math.min(w, h) / 2;
    if (m) { const r = place(); x += (r.x - x) * m; y += (r.y - y) * m; W += (r.width - W) * m; H += (r.height - H) * m; q += (Math.min(into.q, r.width / 2, r.height / 2) - q) * m; }
    s.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`; s.width = W.toFixed(2) + 'px'; s.height = H.toFixed(2) + 'px'; s.borderRadius = q.toFixed(2) + 'px'; s.cornerShape = `superellipse(${(1 + m * .5).toFixed(3)})`;
    s.backdropFilter = `invert(${((1 - m) ** 3).toFixed(3)})`; s.visibility = m > .985 ? 'hidden' : ''; // it thins out faster than it spreads, so it never covers what is written on the button
  }
  function frame(t) {
    const k = 1 - Math.exp(-Math.min(.05, Math.max(.001, (t - last) / 1000)) / LAG); last = t; const [w, h] = is === 'big' ? [35, 35] : is === 'line' ? [2.5, line] : [15, 15], to = { x: hand.x, y: hand.y, w, h }; let near = true;
    for (const n in to) { me[n] += (to[n] - me[n]) * k; if (Math.abs(to[n] - me[n]) < .05) me[n] = to[n]; else near = false; }
    if (into && is !== 'in' && !mix.moving && !mix.x) into = null; paint(); raf = !on || (!mix.moving && (near || is === 'in')) ? 0 : requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const jump = () => { me.x = hand.x; me.y = hand.y; };
  const show = yes => { if (yes === on) return; on = yes; if (yes) { into = null; mix.set(0); is = 'ball'; hit = null; me.w = me.h = 15; jump(); paint(); wake(); } el.toggleAttribute('data-on', yes); };
  function be(k, e) {
    if (k === 'in') { const v = into && into.e !== e && mix.x < .9 ? mix.x : null; if (into?.e !== e) { const cs = getComputedStyle(e), q = cs.borderTopLeftRadius; into = { e, q: q.endsWith('%') ? 1e3 : Math.max(8, parseFloat(q) || 0), r: e.getBoundingClientRect() }; if (v != null) mix.set(0); } if (is !== 'in' || v != null) mix.to(1, { response: .34, damping: 1 }); }
    else if (is === 'in') { if (mix.x > .5) jump(); mix.to(0, { response: .32, damping: 1 }); }
    is = k; wake();
  }
  const kind = e => { if (e.matches(WRITE)) { const cs = getComputedStyle(e), l = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; line = Math.min(e.offsetHeight, Math.max(18, l + 2)); return 'line'; } const r = e.getBoundingClientRect(); return e.matches('input') || r.width > 680 || r.height > 116 ? 'big' : 'in'; };
  function over(t) {
    const e = t instanceof Element ? t : null; if (e?.closest(OWN)) { show(false); return; } show(true);
    let h = e?.closest(HIT) || null; if (h?.matches(':disabled, [aria-disabled="true"]')) h = null; if (h === hit) return; hit = h; const k = h ? kind(h) : 'ball'; be(k, k === 'in' ? h.closest('.ev') || h : null);
  }

  /* ---------- the hand ---------- */

  const mouse = e => !e.pointerType || e.pointerType === 'mouse', away = () => { down = false; show(false); };
  // What opens later in the top layer would lie over it, so it goes up once more
  const rise = () => { if (!root.classList.contains('balled')) return; el.hidePopover(); el.showPopover(); };
  const use = () => { const yes = !calm.matches; root.classList.toggle('balled', yes); if (yes) rise(); else { away(); el.hidePopover(); } };
  const P = { passive: true, capture: true }, at = e => { hand.x = e.clientX; hand.y = e.clientY; over(e.target); wake(); };
  addEventListener('pointermove', e => { if (mouse(e) && !calm.matches) at(e); }, P);
  addEventListener('pointerover', e => { if (mouse(e) && on) at(e); }, P); // the page moved below a hand that rests
  const press = yes => { if (down !== yes) { down = yes; wake(); } }; addEventListener('pointerdown', e => { if (mouse(e)) press(true); }, P); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (mouse(e)) press(false); }, P);
  root.addEventListener('pointerleave', away); addEventListener('blur', away); addEventListener('dragstart', away, P);
  addEventListener('input', e => { if (e.target.matches?.(WRITE)) show(false); }, P); // whoever writes does not want it in the way, as everywhere on the Mac
  document.addEventListener('beforetoggle', e => { if (e.target !== el && e.newState === 'open' && e.target.popover) queueMicrotask(rise); }, true); document.addEventListener('fullscreenchange', rise);
  calm.addEventListener('change', use); use();
  return { el, get is() { return on ? is : 'gone'; }, get mix() { return into ? mix.x : 0; } };
})();

const Glide = (() => {
  const SECS = 1.2, ease = t => Math.min(1, 1.001 - 2 ** (-10 * t)); let run = null;
  const room = (e, d) => { const o = getComputedStyle(e).overflowY; if (o !== 'auto' && o !== 'scroll') return false; const max = e.scrollHeight - e.clientHeight, at = run?.box === e ? run.to : e.scrollTop; return max > 1 && (run?.box === e || (d < 0 ? at > 0 : at < max - 1)); };
  const stop = () => { if (run) cancelAnimationFrame(run.raf); run = null; };
  function frame(now) {
    const r = run; if (!r) return; if (!r.box.isConnected || Math.abs(r.box.scrollTop - r.set) > 1) { stop(); return; } // somebody else has moved it, the page or the bar at its side
    const t = Math.min(1, Math.max(0, now - r.t) / 1000 / SECS); r.at = r.from + (r.to - r.from) * ease(t); r.box.scrollTop = r.at; r.set = r.box.scrollTop; if (t < 1) r.raf = requestAnimationFrame(frame); else run = null;
  }
  addEventListener('wheel', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || calm.matches || document.hidden || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const d = e.deltaMode === 1 ? e.deltaY * 100 / 6 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY; let box = e.target instanceof Element ? e.target : null;
    while (box && !(box instanceof HTMLElement && room(box, d))) { if (box.scrollHeight > box.clientHeight + 1 && getComputedStyle(box).overscrollBehaviorY !== 'auto' && /auto|scroll/.test(getComputedStyle(box).overflowY)) return; box = box.parentElement; } if (!box) return;
    e.preventDefault(); if (run?.box !== box) { stop(); run = { box, at: box.scrollTop, to: box.scrollTop, set: box.scrollTop }; }
    const to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, run.to + d)); if (to === run.to && run.raf) return;
    run.from = run.at; run.to = to; run.t = performance.now(); run.raf ||= requestAnimationFrame(frame);
  }, { passive: false });
  return { stop, moves: box => run?.box === box, up: box => run?.box === box && run.to < run.from };
})();
