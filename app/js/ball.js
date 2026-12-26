// The pointer on the Mac is a ball that turns round what lies below it. It hangs a little behind the hand. At a real button it runs into it and fills it out: that is the hover of the button, its own is switched off for as long, so there is never one on top of the other. It pulls the button along a little; over a field it becomes a stroke; a large picture leans towards it. And the wheel: every turn sets a new goal, the page runs there and comes to rest softly. The iPhone does not get this file (build/phone.mjs).

const Ball = (() => {
  const HIT = 'a[href], button, input, textarea, select, summary, label:has(input:is([type="checkbox"], [type="radio"], [type="file"])), [role="button"], [role="tab"], [role="radio"], [role="option"], [role="checkbox"], [role="menuitem"], [role="switch"], [draggable="true"], [data-press], .pick, .cut span', OWN = '.ag-grip, .pk-box, .agent-pull'; // OWN: there the arrow says in which direction something can be pulled
  const WRITE = 'textarea, input:not([type="range"], [type="checkbox"], [type="radio"], [type="file"], [type="color"], [type="button"], [type="submit"])', LAG = .055, EDGES = ['l', 't', 'r', 'b'];
  const root = document.documentElement, el = document.createElement('div'); el.className = 'ball-hand'; el.popover = 'manual'; el.ariaHidden = 'true'; document.body.append(el);
  const hand = { x: 0, y: 0 }, ball = { x: 0, y: 0 }; // where the mouse is, and the ball behind it
  let tone = 255, down = false, shown = false, raf = 0, last = 0, till = 0, on = null, now = null; // on: what it is at. now: what is painted
  // What is still missing to the shape it is going to have, per edge. So it stays exactly on a button that itself moves, and flows from one shape into the next
  const rest = {}; for (const k of [...EDGES, 'q', 'i', 'c', 'f']) rest[k] = Motion.spring(0, { rest: k === 'i' || k === 'c' || k === 'f' ? .002 : .04 });

  /* ---------- things that are pulled along ---------- */

  const pulled = new WeakMap();
  const pull = e => { let g = pulled.get(e); if (!g) { g = { own: getComputedStyle(e).translate === 'none', x: 0, y: 0 }; g.s = Motion.group({ x: 0, y: 0 }, { rest: .03, on: v => { g.x = v.x; g.y = v.y; e.style.translate = v.x || v.y ? `${v.x.toFixed(2)}px ${v.y.toFixed(2)}px` : ''; } }); pulled.set(e, g); } return g; };
  const lean = (o, x, y) => { if (!o?.pull) return; const g = pull(o.pull); if (!g.own) return; g.s.to({ x, y }, x || y ? { response: .24, damping: 1 } : { response: .42, damping: .9 }); };

  /* ---------- what it is at ---------- */

  // The fill has the tone of what is written on the button, so the writing stays as clear as it was. Dark on light is seen sooner than light on dark
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const ink = e => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = '#000'; pen.fillStyle = getComputedStyle(e).color; pen.fillRect(0, 0, 1, 1); const [a, b, c] = pen.getImageData(0, 0, 1, 1).data; return a * .3 + b * .6 + c * .1 > 118 ? [255, .17] : [0, .1]; };
  const look = from => {
    const hit = from.closest('.ev') || from; // there the button is only a part of what one sees
    const cs = getComputedStyle(hit), w = hit.offsetWidth || hit.getBoundingClientRect().width, h = hit.offsetHeight || hit.getBoundingClientRect().height;
    if (hit.matches(WRITE)) { const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; return { hit, from, kind: 'line', h: Math.min(h, Math.max(18, line + 2)) }; }
    if (hit.matches('input') || w > 680 || h > 116) { const box = hit.closest('li, .card, .spark, .thought') || hit, pic = hit.matches('input') ? null : box.querySelector('.thumb'); return { hit, from, kind: 'big', pull: pic }; } // a large one it does not cover, it only draws its picture towards itself
    const bare = cs.backgroundImage === 'none' && /^rgba\(.*, 0\)$|transparent/.test(cs.backgroundColor) && cs.boxShadow === 'none'; if (!solid(hit, bare)) { const pic = hit.closest('li, .card, .spark')?.querySelector('.thumb'); return pic ? { hit, from, kind: 'big', pull: pic } : { hit, from, kind: 'dot' }; } const r = parseFloat(cs.borderTopLeftRadius) || 0, round = cs.borderTopLeftRadius.endsWith('%'), mere = bare && !r, px = mere && parseFloat(cs.paddingLeft) < 5 ? w > h * 1.6 ? 8 : 4 : 0, py = mere && parseFloat(cs.paddingTop) < 4 && h < 40 ? 4 : 0; // mere writing gets some room around it. What has corners has a shape of its own, and that is the one to fill
    const by = []; for (let p = hit.parentElement; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).overflow !== 'visible') by.push(p); if (p.matches('[popover]') || getComputedStyle(p).position === 'fixed') break; }
    return { hit, from, kind: 'in', px, py, by, tone: hit.closest('.guide')?.querySelector('.g-tone'), q: round ? 1e3 : Math.max(r, 8) + Math.min(px, py), c: round || cs.cornerShape === 'round' ? 1 : 1.5, ink: ink(hit), pull: cs.display === 'inline' || hit.matches('[aria-selected="true"], [aria-pressed="true"], [aria-current]') ? null : hit, far: w > 160 ? 1.4 : 4 };
  };
  // Only a real button is filled out: one that has a ground, or gets one when the mouse is on it. What one ticks, a line of text or a link stays as it is, with its own hover, and the ball stays a ball
  const TICK = '[role="checkbox"], [role="radio"], [role="switch"], label, .cut span, .mark', grounds = ['.seg-ctl button'];
  const solid = (e, bare) => !e.matches(TICK) && (!bare || grounds.some(q => e.matches(q)));
  const bounds = o => o.hit.getBoundingClientRect(); // with everything that moves it, so also with being pulled
  function goal() {
    const o = on;
    if (o?.kind === 'in') { let { left: l, top: t, right: r, bottom: b } = bounds(o); l -= o.px; r += o.px; t -= o.py; b += o.py; const q = Math.min(o.q, (r - l) / 2, (b - t) / 2); for (const e of o.by) { const c = e.getBoundingClientRect(); l = Math.max(l, c.left); t = Math.max(t, c.top); r = Math.min(r, c.right); b = Math.min(b, c.bottom); } if (o.tone) r = Math.min(r, o.tone.getBoundingClientRect().right - 8); /* the guide shows only a part of its buttons while it is shut */ return { l, t, r: Math.max(l, r), b: Math.max(t, b), q, i: 0, c: o.c, f: o.ink[1] * (down ? 1.6 : 1) }; }
    const w = (o?.kind === 'line' ? 2.5 : o && o.kind !== 'dot' ? 35 : 15) / 2 * (down ? .86 : 1), h = o?.kind === 'line' ? o.h / 2 * (down ? .86 : 1) : w; return { l: ball.x - w, r: ball.x + w, t: ball.y - h, b: ball.y + h, q: w, i: 1, c: 1, f: 0 };
  }
  // From the shape it has into another one. The edges that go out run ahead, those that follow take their time: that is how it stretches and draws itself together
  function flow(change) {
    const was = now || goal(), v = was.v || {}; change(); const g = goal(), out = { l: g.l < was.l, t: g.t < was.t, r: g.r > was.r, b: g.b > was.b };
    for (const k in rest) { rest[k].set(was[k] - g[k], v[k] || 0); rest[k].to(0, k in out ? { response: out[k] ? .24 : .36, damping: out[k] ? .86 : .94 } : { response: k === 'i' ? on?.kind === 'in' ? .17 : .3 : k === 'f' ? .24 : .3, damping: 1 }); } wake();
  }
  function paint() {
    const g = goal(), n = { v: {} }; for (const k in rest) { n[k] = g[k] + rest[k].x; n.v[k] = rest[k].v; } if (n.r < n.l + 1) n.r = n.l + 1; if (n.b < n.t + 1) n.b = n.t + 1; now = n; const s = el.style;
    s.transform = `translate3d(${n.l.toFixed(2)}px, ${n.t.toFixed(2)}px, 0)`; s.width = (n.r - n.l).toFixed(2) + 'px'; s.height = (n.b - n.t).toFixed(2) + 'px'; s.borderRadius = Math.max(0, Math.min(n.q, (n.r - n.l) / 2, (n.b - n.t) / 2)).toFixed(2) + 'px'; s.cornerShape = `superellipse(${Math.max(1, n.c).toFixed(3)})`; s.backdropFilter = `invert(${Math.max(0, Math.min(1, n.i)).toFixed(3)})`; s.backgroundColor = `rgb(${tone} ${tone} ${tone} / ${Math.max(0, n.f).toFixed(3)})`;
    if (on?.kind === 'in') { s.setProperty('--x', (hand.x - n.l).toFixed(1) + 'px'); s.setProperty('--y', (hand.y - n.t).toFixed(1) + 'px'); }
  }
  function frame(t) {
    const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)), k = 1 - Math.exp(-dt / LAG); last = t; ball.x += (hand.x - ball.x) * k; ball.y += (hand.y - ball.y) * k; const near = Math.abs(hand.x - ball.x) + Math.abs(hand.y - ball.y) < .06; if (near) { ball.x = hand.x; ball.y = hand.y; }
    if (on && !on.hit.isConnected) at(document.elementFromPoint(hand.x, hand.y)); paint();
    raf = near && t > till && !Object.values(rest).some(s => s.moving) && !(on?.pull && Object.values(pulled.get(on.pull)?.s.parts || {}).some(s => s.moving)) ? 0 : requestAnimationFrame(frame);
  }
  const wake = (ms = 60) => { till = Math.max(till, performance.now() + ms); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  setInterval(() => { if (on?.kind !== 'in' || !shown || raf || document.hidden || !now) return; const g = goal(); if (!on.hit.isConnected || Math.abs(g.l - now.l) + Math.abs(g.t - now.t) + Math.abs(g.r - now.r) + Math.abs(g.b - now.b) > .5) wake(); }, 200); // the page has shifted by itself

  // Which button it fills. In the style sheets every hover that paints a ground is made to leave out whatever carries this mark
  const mark = o => { const e = o?.kind === 'in' ? o.hit : null; if (e === marked) return; marked?.removeAttribute('data-ball'); marked = e; e?.setAttribute('data-ball', ''); }; let marked = null;
  const NOT = ':not([data-ball], [data-ball] *)', PAINT = ['background', 'background-color', 'background-image', 'filter', 'box-shadow'];
  function yieldTo(rules) {
    for (const q of rules) { if (q.cssRules?.length) yieldTo(q.cssRules); if (!q.selectorText?.includes(':hover') || !PAINT.some(k => q.style.getPropertyValue(k)) && !(q.style.opacity && /::(before|after)\s*(,|$)/.test(q.selectorText))) continue; // or one that fades in a ground drawn behind it
      const l = []; let deep = 0, t = ''; const paints = ['background', 'background-color', 'background-image', 'opacity'].some(k => q.style.getPropertyValue(k)); for (const c of q.selectorText) { if (c === '(') deep++; if (c === ')') deep--; if (c === ',' && !deep) { l.push(t); t = ''; } else t += c; } l.push(t); if (paints) for (const x of l) { const y = x.trim(), layer = /::[\w-]+$/; if (y.includes(':hover') && (!layer.test(y) || !q.style.background)) grounds.push(y.replace(layer, '').replaceAll(':hover', '').replace(/:not\([^()]*\)/g, '')); } // the chosen one has no hover, but is a button like its neighbours
      q.selectorText = l.map(x => { x = x.trim(); if (!x.includes(':hover')) return x; const k = x.search(/::[\w-]+$/); return k < 0 ? x + NOT : x.slice(0, k) + NOT + x.slice(k); }).join(', '); }
  }
  for (const s of document.styleSheets) try { yieldTo(s.cssRules); } catch { /* one from elsewhere */ }

  const show = yes => { if (yes === shown) return; shown = yes; el.toggleAttribute('data-on', yes); if (yes && !on) { ball.x = hand.x; ball.y = hand.y; now = null; for (const k in rest) rest[k].set(0); } if (!yes) loose(); };
  const loose = () => { if (!on) return; lean(on, 0, 0); flow(() => { on = null; }); mark(null); el.removeAttribute('data-in'); };
  function at(t) {
    const e = t instanceof Element ? t : null, own = !!e?.closest(OWN), hit = own ? null : e?.closest(HIT), live = hit && !hit.matches(':disabled, [aria-disabled="true"]') ? hit : null; show(!own); if (own) return;
    if (live !== (on?.from || null)) { if (!live) loose(); else { const o = look(live); if (on && on.pull !== o.pull) lean(on, 0, 0); if (o.kind === 'in') tone = o.ink[0]; flow(() => { on = o; }); mark(o); el.toggleAttribute('data-in', o.kind === 'in'); } }
  }
  function draws() { // the thing at which it is comes a little towards the hand
    const o = on; if (!o?.pull) return; const r = o.pull.getBoundingClientRect(), g = pull(o.pull), x = (hand.x - (r.x - g.x + r.width / 2)) / (r.width / 2 || 1), y = (hand.y - (r.y - g.y + r.height / 2)) / (r.height / 2 || 1), c = n => Math.max(-1, Math.min(1, n)), far = o.far || 6; lean(o, c(x) * far, c(y) * Math.min(far, o.far ? r.height * .07 : 6));
  }

  /* ---------- the hand ---------- */

  const mouse = e => !e.pointerType || e.pointerType === 'mouse', gone = () => { down = false; show(false); };
  // What opens later in the top layer would lie over it, so it goes up once more
  const rise = () => { if (!root.classList.contains('balled')) return; el.hidePopover(); el.showPopover(); };
  const use = () => { const yes = !calm.matches; root.classList.toggle('balled', yes); if (yes) rise(); else { gone(); el.hidePopover(); } };
  const P = { passive: true, capture: true };
  addEventListener('pointermove', e => { if (!mouse(e) || calm.matches) return; hand.x = e.clientX; hand.y = e.clientY; at(e.target); if (!down) draws(); wake(); }, P);
  addEventListener('pointerover', e => { if (mouse(e) && shown) { hand.x = e.clientX; hand.y = e.clientY; at(e.target); wake(); } }, P); // the page moved below a hand that rests
  const press = yes => { if (down === yes) return; flow(() => { down = yes; }); wake(500); };
  addEventListener('pointerdown', e => { if (mouse(e)) press(true); }, P); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (mouse(e)) press(false); }, P);
  for (const t of ['scroll', 'transitionrun', 'animationstart']) addEventListener(t, () => { if (shown && on?.kind === 'in') wake(500); }, P);
  root.addEventListener('pointerleave', gone); addEventListener('blur', gone); addEventListener('dragstart', gone, P);
  addEventListener('input', e => { if (e.target.matches?.(WRITE)) show(false); }, P); // whoever writes does not want it in the way, as everywhere on the Mac
  document.addEventListener('beforetoggle', e => { if (e.target !== el && e.newState === 'open' && e.target.popover) queueMicrotask(rise); }, true); document.addEventListener('fullscreenchange', rise);
  calm.addEventListener('change', use); use();
  return { el, get at() { return on; } };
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
