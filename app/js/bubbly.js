// Everything on the Mac is a little soft: letters jump in and burst, the page trails behind the wheel and gives way at its ends, whatever appears grows out of its place and whatever leaves draws itself together.
// All of it lies on top of what the page does anyway. If one of these movements does not run, nothing is missing. The iPhone does not get this file (build/phone.mjs).

const Bubbly = (() => {
  const soft = Motion.curve(.42, .5, .9), off = () => calm.matches || document.hidden;

  /* ---------- letters ---------- */

  // A field cannot move its letters one by one. So for the blink in which some of them move, the same text lies exactly over it and the field itself is transparent. Then the field takes over again
  const LONG = 4000, MANY = 60, REST = 520, KIND = /^(text|search|url|email|)$/;
  const LOOK = ['font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-optical-sizing', 'font-feature-settings', 'font-variation-settings', 'font-variant-numeric', 'letter-spacing', 'word-spacing', 'line-height', 'text-transform', 'text-indent', 'text-align', 'text-rendering', 'tab-size', 'overflow-wrap', 'word-break', 'direction', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left'];
  const field = e => (e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && KIND.test(e.getAttribute('type') || ''))) && !e.readOnly && !e.disabled ? e : null, cut = new Intl.Segmenter('de', { granularity: 'grapheme' });
  let top = null, was = null, busy = false; // was: what stood in the field before the key. busy: the keyboard puts a character together (´ and then e)
  const seenBy = el => { const l = []; for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) { if (getComputedStyle(p).overflowY !== 'visible') l.push(p); if (p.matches('[popover]')) break; } return l; };
  const shown = c => { const m = /[\d.]+(?=\)$)/.exec(c); return !/^rgba|\/ /.test(c) || (m && +m[0] > .05); };

  function lay(el) {
    if (top?.el === el) return top; top?.end();
    const cs = getComputedStyle(el), ink = cs.webkitTextFillColor; if (!shown(ink)) return null; // whoever writes over a text of its own (stage directions) does so on purpose
    const box = document.createElement('div'), page = document.createElement('div'), text = document.createTextNode(''), over = document.createElement('span'), bar = document.createElement('i');
    box.className = 'bub'; box.popover = 'manual'; box.ariaHidden = 'true'; box.inert = true; page.className = 'bub-page' + (el.localName === 'input' ? ' one' : ''); over.className = 'bub-over'; bar.className = 'bub-bar';
    for (const k of LOOK) page.style.setProperty(k, cs.getPropertyValue(k)); box.style.color = ink; bar.style.background = cs.caretColor === 'auto' ? ink : cs.caretColor;
    const p = document.createElement('p'); p.append(text, over); page.append(p); over.append(bar); over.style.color = ink; box.append(page); document.body.append(box); box.showPopover();
    const around = seenBy(el), glyphs = new Set(), spot = Motion.group({ x: 0, y: 0, h: 0 }, { response: .16, damping: .62, on: v => { const s = spot.parts.x, by = Math.min(1.6, Math.abs(s.v) / 1400); bar.style.transform = `translate(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px) scale(${(1 + by).toFixed(3)},${(1 - by * .12).toFixed(3)})`; bar.style.height = v.h.toFixed(1) + 'px'; } });
    let raf = 0, till = 0, first = true, at = '', clear = false;
    const s = {
      el, get text() { return text.data.slice(0, -1); },
      set(v) { text.data = v + '\u200b'; }, // something has to stand behind the last line break, otherwise there is no line
      rects(a, b) { const r = document.createRange(), o = p.getBoundingClientRect(); r.setStart(text, a); r.setEnd(text, b); const l = [...r.getClientRects()], q = l.find(x => x.width) || l.at(-1); return q && { x: q.x - o.x, y: q.y - o.y, w: q.width, h: q.height }; },
      follow() {
        const r = el.getBoundingClientRect(); let a = r.y, b = r.bottom, c = r.x, d = r.right; for (const e of around) { const q = e.getBoundingClientRect(); a = Math.max(a, q.y); b = Math.min(b, q.bottom); c = Math.max(c, q.x); d = Math.min(d, q.right); }
        // letters jump a little beyond the field, but never beyond what the field itself is cut by
        const x = r.x + el.clientLeft, y = r.y + el.clientTop, key = [x, y, el.clientWidth, el.clientHeight, a, b, c, d, el.scrollLeft, el.scrollTop].join(); if (key === at) return; at = key;
        box.style.transform = `translate(${x}px,${y}px)`; box.style.width = el.clientWidth + 'px'; box.style.height = el.clientHeight + 'px'; box.style.clipPath = `inset(${a - y - (a === r.y && !el.scrollTop ? 12 : 0)}px ${x + el.clientWidth - d}px ${y + el.clientHeight - b - 4}px ${c - x}px)`;
        page.style.transform = `translate(${-el.scrollLeft}px,${-el.scrollTop}px)`;
      },
      // Which of the letters are in the air. Their place in the line stays empty meanwhile
      paint() { const l = [...glyphs].filter(g => g.i != null); CSS.highlights.set('bub', new Highlight(...l.map(g => { const r = document.createRange(); r.setStart(text, g.i); r.setEnd(text, g.i + g.n); return r; }))); const on = l.length > 0; if (on !== clear) { clear = on; el.toggleAttribute('data-bub', on); box.toggleAttribute('data-on', on); } },
      glyph(t, r, i = null) { const g = { i, n: t.length, r, el: document.createElement('b') }; g.el.textContent = t; g.put = q => { g.r = q; g.el.style.cssText = `left:${q.x}px;top:${q.y}px;height:${q.h}px;line-height:${q.h}px`; }; g.put(r); over.append(g.el); glyphs.add(g); return g; },
      drop(g) { glyphs.delete(g); g.el.remove(); },
      burst(g, k = 0) { g.i = null; g.run?.cancel(); const side = (k % 2 ? 1 : -1) * (4 + k * 7 % 9); g.run = g.el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${side * .2}px,-.12em) scale(1.32,1.2) rotate(${side}deg)`, opacity: 1, offset: .32 }, { transform: `translate(${side * .8}px,.3em) scale(.1) rotate(${side * 3}deg)`, opacity: 0 }], { duration: 270, delay: k * 9, easing: 'ease-out', fill: 'both' }); g.run.finished.then(() => s.drop(g), () => {}); },
      jump(g, k = 0) { g.run = g.el.animate([{ transform: 'translateY(.5em) scale(.2,.45)', opacity: 0 }, { opacity: 1, offset: .16 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: k * 12, easing: soft, fill: 'both' }); g.run.finished.then(() => { s.drop(g); s.paint(); }, () => {}); },
      caret(from) { // from: where it stood before, for the first time
        const on = document.activeElement === el && el.selectionStart === el.selectionEnd; bar.hidden = !on; el.toggleAttribute('data-bubbar', on); if (!on) return; const i = Math.min(from ?? el.selectionStart, text.length - 1), r = s.rects(i, i + 1); if (!r) return;
        const to = { x: r.x - 1, y: r.y, h: r.h }; first ? spot.set(to) : spot.to(to); first = false;
      },
      wake() { till = performance.now() + REST; raf ||= requestAnimationFrame(s.tick); },
      tick() { raf = 0; if (!el.isConnected || el.value !== s.text || busy || (performance.now() > till && !glyphs.size)) { s.end(); return; } s.follow(); raf = requestAnimationFrame(s.tick); },
      end() { cancelAnimationFrame(raf); for (const k in spot.parts) spot.parts[k].stop(); CSS.highlights.delete('bub'); el.removeAttribute('data-bub'); el.removeAttribute('data-bubbar'); box.remove(); if (top === s) top = null; },
      glyphs,
    };
    return top = s;
  }

  function typed(el, old, now, from) {
    if (old === now || old.length > LONG || now.length > LONG) { top?.end(); return; }
    let a = 0, z = 0; const n = Math.min(old.length, now.length), caret = el.selectionEnd; // the same letter twice: the one before the caret is the new one
    const till = now.length > old.length ? Math.min(n, Math.max(0, caret - (now.length - old.length))) : Math.min(n, caret); while (a < till && old[a] === now[a]) a++; while (z < n - a && old[old.length - 1 - z] === now[now.length - 1 - z]) z++;
    const gone = old.slice(a, old.length - z), come = now.slice(a, now.length - z), fresh = top?.el !== el, s = lay(el); if (!s) return;
    if (fresh || s.text !== old) { s.set(old); s.follow(); }
    const parts = (t, f) => { let k = 0; for (const x of cut.segment(t)) if (x.segment.trim() && k < MANY) f(x.segment, x.index, k++); };
    if (gone && gone.length <= MANY) { const up = new Map([...s.glyphs].filter(g => g.i != null).map(g => [g.i, g])), l = []; parts(gone, (t, i, k) => { const had = up.get(a + i), r = had || s.rects(a + i, a + i + t.length); if (r) l.push([had || s.glyph(t, r), k]); }); const last = l.length - 1; for (const [g, k] of l) s.burst(g, last - k); }
    if (fresh) s.caret(from); s.set(now);
    for (const g of [...s.glyphs]) if (g.i != null) { if (g.i >= a + gone.length) g.i += come.length - gone.length; else if (g.i >= a) { s.drop(g); continue; } const r = s.rects(g.i, g.i + g.n); if (r) g.put(r); }
    if (come && come.length <= MANY) parts(come, (t, i, k) => { const r = s.rects(a + i, a + i + t.length); if (r) s.jump(s.glyph(t, r, a + i), k); });
    s.paint(); s.follow(); s.caret(); s.wake();
  }
  addEventListener('compositionstart', () => { busy = true; }, true); addEventListener('compositionend', () => { busy = false; }, true);
  addEventListener('beforeinput', e => { const el = field(e.target); was = el && { el, v: el.value, at: el.selectionEnd }; }, true);
  addEventListener('input', e => { const el = field(e.target), w = was; was = null; if (!el || !w || w.el !== el || e.isComposing || off()) { if (top && top.el === e.target) top.end(); return; } typed(el, w.v, el.value, w.at); });
  // The bar slides to where one clicks or goes with the arrows
  document.addEventListener('selectionchange', () => { const el = field(document.activeElement); if (!el || off() || !top || top.el !== el || top.text !== el.value) return; top.caret(); top.wake(); });

  /* ---------- scrolling ---------- */

  // The blocks of a page hang together like beads on a rubber band: what comes in at the edge arrives a little late and swings into place. At the end the whole page gives way
  const FAR = 54, GIVE = 110; let run = null;
  const scrolls = e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1; };
  function beads(box) {
    const H = box.clientHeight, view = box.getBoundingClientRect(), l = [];
    const take = (e, deep) => {
      if (l.length > 70 || !(e instanceof HTMLElement)) return; const r = e.getBoundingClientRect(); if (!r.height || r.bottom < view.y - H || r.y > view.bottom + H) return;
      const cs = getComputedStyle(e); if (cs.position === 'fixed' || cs.position === 'sticky' || cs.display === 'contents' || e.popover) return;
      // Something large is not one bead but a string of them, unless it cannot be taken apart
      const kids = e.children; if (r.height > H * .42 && deep < 7 && kids.length && !e.matches('table, svg, canvas, form, .lit, [data-whole]') && cs.position !== 'absolute') { for (const k of kids) take(k, deep + 1); return; }
      if (cs.translate === 'none' && cs.position !== 'absolute') l.push({ e, y: r.y - view.y + box.scrollTop, h: r.height });
    };
    for (const k of box.children) take(k, 0); return l;
  }
  function loose(box) {
    if (run?.box === box) return run; run?.end();
    let l = [], from = 1e9, due = false; const s = { box, at: hand.box === box ? hand.at : box.scrollTop, t: performance.now() - 16 };
    const show = () => { if (due) return; due = true; queueMicrotask(() => {
      due = false; if (run !== s) return; const H = box.clientHeight, up = box.scrollTop, L = lag.x, R = Motion.rubber(end.x, GIVE), left = Math.min(1, Math.max(0, box.scrollHeight - H - up) / 160);
      for (const b of l) { const y = b.y - up, d = L > 0 ? Math.max(0, Math.min(1.3, y / H)) * left : Math.max(0, Math.min(1.3, 1 - (y + b.h) / H)), v = L * d + R; b.e.style.translate = Math.abs(v) < .05 ? '' : `0 ${v.toFixed(2)}px`; }
    }); };
    const rest = () => { clearTimeout(s.bye); s.bye = setTimeout(() => { if (run === s && !lag.moving && !end.moving) s.end(); }, 160); }; // the wheel may go on at once
    const lag = Motion.spring(0, { rest: .08, on: show }), end = Motion.spring(0, { rest: .08, on: show });
    Object.assign(s, {
      gather() { if (Math.abs(box.scrollTop - from) < box.clientHeight * .6) return; const old = new Set(l.map(b => b.e)); for (const e of old) e.style.translate = ''; from = box.scrollTop; l = beads(box); for (const b of l) { b.e.style.willChange = 'translate'; old.delete(b.e); } for (const e of old) e.style.willChange = ''; show(); },
      moved() {
        const t = performance.now(), dt = Math.max(8, t - s.t), v = (box.scrollTop - s.at) / dt; s.at = box.scrollTop; s.t = t; s.gather(); if (!v) { rest(); return; }
        lag.to(Math.sign(v) * FAR * (1 - Math.exp(-Math.abs(v) / 2.6)), { response: .2, damping: 1 }); clearTimeout(s.off); s.off = setTimeout(() => lag.to(0, { response: .46, damping: .42, done: rest }), 70);
      },
      pull(by) { s.t = performance.now(); s.gather(); end.to(0, { response: .5, damping: .6, velocity: Math.max(-2600, Math.min(2600, end.v - by * 26)), done: rest }); },
      end() { clearTimeout(s.off); clearTimeout(s.bye); lag.stop(); end.stop(); for (const b of l) { b.e.style.translate = ''; b.e.style.willChange = ''; } if (run === s) run = null; },
    });
    return run = s;
  }
  const hand = { t: 0, box: null, at: 0 }; // when the wheel was last turned, over what, and where that stood. What the app scrolls by itself stays as it is
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented || off() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; hand.t = performance.now();
    let box = e.target instanceof Element ? e.target : null; while (box && !(box instanceof HTMLElement && scrolls(box))) box = box.parentElement; if (!box || field(box)) return;
    if (!run) { hand.box = box; hand.at = box.scrollTop; } const d = e.deltaMode ? e.deltaY * 16 : e.deltaY, end = d < 0 ? box.scrollTop <= 0 : box.scrollTop >= box.scrollHeight - box.clientHeight - 1; if (end) loose(box).pull(Math.max(-60, Math.min(60, d)));
  }, { passive: true });
  addEventListener('scroll', e => { const box = e.target; if (!(box instanceof HTMLElement) || field(box) || performance.now() - hand.t > 250 || off() || box.scrollHeight <= box.clientHeight + 1) return; loose(box).moved(); }, { capture: true, passive: true });

  /* ---------- what appears and what leaves ---------- */

  const POP = '.pop:not(.bub)', NEW = 'li, .ag-me, .ag-card, .task, [role="row"]';
  // A small window grows out of the button it belongs to
  const root = e => { const by = [...document.querySelectorAll('[aria-expanded="true"]')].filter(b => !b.closest('.guide') && !e.contains(b)).map(b => b.getBoundingClientRect()).filter(r => r.width), r = e.getBoundingClientRect(), near = b => Math.hypot(b.x + b.width / 2 - r.x - r.width / 2, b.y + b.height / 2 - r.y - r.height / 2), b = by.sort((x, y) => near(x) - near(y))[0]; return b ? `${Math.max(0, Math.min(r.width, b.x + b.width / 2 - r.x))}px ${b.y + b.height / 2 < r.y + r.height / 2 ? 0 : r.height}px` : '50% 0'; };
  const leave = (e, inn, frames, o) => { if (e.isConnected) return; e.classList.add('gone'); e.inert = true; for (const x of [e, ...e.querySelectorAll('[id]')]) x.removeAttribute('id'); inn.append(e); if (e.popover) e.showPopover(); (o.of || e).animate(frames, { fill: 'forwards', ...o.with }).finished.then(() => e.remove(), () => e.remove()); };
  const small = [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.03,.97)', opacity: 1, offset: .3 }, { transform: 'scale(.72,.6)', opacity: 0 }];
  let quiet = 0; // a new page brings its own movement
  // Where the neighbours were, so that they glide together or apart
  const glide = (l, before) => l.forEach((e, k) => { const r = e.getBoundingClientRect(), x = before[k].x - r.x, y = before[k].y - r.y; if (Math.abs(x) + Math.abs(y) > 1 && Math.abs(y) < innerHeight) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 700, delay: Math.min(k, 8) * 14, easing: soft, fill: 'backwards' }); });
  const after = e => { const l = []; for (let x = e; x && l.length < 14; x = x.nextElementSibling) l.push(x); return l; };
  const seen = new MutationObserver(list => {
    if (off()) return; const come = [], gone = [];
    for (const m of list) { for (const e of m.addedNodes) if (e instanceof HTMLElement && e.isConnected && !e.matches('.gone, .bub')) come.push(e); for (const e of m.removedNodes) if (e instanceof HTMLElement && !e.isConnected && !e.matches('.gone, .bub')) gone.push([e, m]); }
    if (come.some(e => e.parentElement?.id === 'main')) quiet = performance.now() + 700;
    for (const [e, m] of gone) {
      if (!e.matches('.veil, .toast, ' + POP)) continue;
      // Preact takes signs and pictures out of what it lets go. The record of it, read backwards, puts them back
      for (let k = list.length - 1; k >= 0; k--) { const q = list[k]; if (!e.contains(q.target)) continue; for (const x of [...q.removedNodes].reverse()) if (!x.isConnected && !x.parentNode && !x.contains(e)) q.target.insertBefore(x, q.nextSibling?.parentNode === q.target ? q.nextSibling : null); }
      if (e.matches('.veil')) { if (S.sheet) continue; const sheet = e.querySelector('.sheet'); leave(e, document.body, [{ opacity: 1 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { with: { duration: 280 } }); sheet?.animate([{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.012)', offset: .28 }, { transform: 'translateY(54px) scale(.86)' }], { duration: 280, easing: 'ease-in', fill: 'forwards' }); }
      else if (e.matches(POP)) leave(e, m.target.isConnected ? m.target : document.body, small, { with: { duration: 190, easing: 'ease-in-out' } });
      else if (e.matches('.toast')) leave(e, document.body, [{ transform: 'translateX(-50%)', opacity: 1 }, { transform: 'translate(-50%,-10px) scale(1.03)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,70px) scale(.8)', opacity: 0 }], { with: { duration: 300, easing: 'ease-in' } });
    }
    for (const e of come) if (e.matches(POP)) requestAnimationFrame(() => { if (!e.isConnected) return; e.style.transformOrigin = root(e); e.animate([{ transform: 'scale(.5,.36)', opacity: 0 }, { opacity: 1, offset: .14 }, { transform: 'none', opacity: 1 }], { duration: 760, easing: soft }); });
    // One thing more or less in a list: it jumps in, and the others make room. A whole list that comes anew just stands there
    if (performance.now() < quiet) return; const one = come.filter(e => e.matches(NEW)), less = gone.filter(([e, m]) => e.matches(NEW) && m.target.isConnected);
    if (one.length && one.length < 5) {
      const l = one.flatMap(e => after(e.nextElementSibling)).filter((e, k, all) => all.indexOf(e) === k && !one.includes(e)); one.forEach(e => { e.style.display = 'none'; }); const before = l.map(e => e.getBoundingClientRect()); one.forEach(e => { e.style.display = ''; }); glide(l, before);
      one.forEach((e, k) => { if (e.offsetHeight && e.offsetHeight < innerHeight * .7) e.animate([{ transform: 'translateY(18px) scale(.8)', opacity: 0 }, { opacity: 1, offset: .16 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: k * 45, easing: soft, fill: 'backwards' }); });
    } else if (!one.length && less.length === 1) { const [e, m] = less[0], l = after(m.nextSibling?.parentNode === m.target ? m.nextSibling.nodeType === 1 ? m.nextSibling : m.nextSibling.nextElementSibling : null); if (l.length) { m.target.insertBefore(e, l[0]); const before = l.map(x => x.getBoundingClientRect()); e.remove(); seen.takeRecords(); glide(l, before); } }
  });
  // Text of an answer that is just coming in stays out of it: it is written, not dealt
  const watch = e => seen.observe(e, { childList: true, subtree: true }); watch(document.getElementById('app'));

  return { soft, watch, beads, get typing() { return !!top; }, get scrolling() { return !!run; } };
})();
