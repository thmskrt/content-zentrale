// The tabs on the Mac. Each one is a channel with its face. Behind the current one lies a drop of chrome:
// it flows from tab to tab, its front edge first, and grows thin in the middle while it is stretched.

const TabRow = (() => {
  const H = 42, FACE = 30, PAD = 6, GAP = 4, LINE = 15, SPOT = 32, quick = { response: .3, damping: .9 }, slow = { response: .5, damping: .9 };
  let box, flow, glow, born = false, over = null, due = false, taken = 0, tight = {};
  const show = () => { if (due) return; due = true; queueMicrotask(() => { due = false; paint(); }); };
  const L = Motion.spring(0, { rest: .1, on: show }), R = Motion.spring(0, { rest: .1, on: show });
  const G = Motion.group({ x: 0, w: 60, a: 0 }, { response: .28, damping: .86, on: v => { if (glow) { glow.style.width = Math.max(0, v.w).toFixed(1) + 'px'; glow.style.transform = `translate3d(${v.x.toFixed(1)}px,0,0)`; glow.style.opacity = clamp(v.a, 0, 1).toFixed(3); } } });
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), all = () => box ? [...box.querySelectorAll('.tab:not(.going)')] : [], current = () => box?.querySelector('.tab.on:not(.going)');
  const me = el => el.me ||= { w: Motion.spring(0, { response: .42, damping: .82, rest: .1, on: w => { el.style.width = Math.max(0, w).toFixed(2) + 'px'; } }), x: Motion.spring(0, { response: .36, damping: .8, rest: .1, on: () => { pose(el); show(); } }), up: Motion.spring(0, { response: .3, damping: .7, rest: .002, on: () => pose(el) }), l: 0, goal: 0 };
  const pose = el => { const { x, up } = el.me; el.style.transform = x.x || up.x ? `translate3d(${x.x.toFixed(2)}px,${(-1.5 * up.x).toFixed(2)}px,0) scale(${(1 + .045 * up.x).toFixed(4)})` : ''; };

  // How wide a tab wants to be. When it gets tight, first the counters go (1), then the names of one's own tabs (2), then all names (3)
  function want(el, level, on = el.classList.contains('on')) {
    const id = el.dataset.id, named = el.classList.contains('named'), bare = !on && (id === 'neu' || id !== 'alle' && (level > 2 || level > 1 && !named));
    const [who, where] = el.querySelector('.tab-text').children, extra = !on && level < 1 && el.querySelector('.tab-new'), text = on && who.textContent ? Math.max(who.offsetWidth, where.offsetWidth * .8) : named ? who.offsetWidth : where.offsetWidth;
    return { bare, short: !extra, text, w: Math.ceil(PAD * 2 + FACE + (bare ? 0 : 5 + text + 9 + (extra ? extra.offsetWidth + 7 : 0) + (on && id !== 'alle' && id !== 'neu' ? 25 : 0))) };
  }
  // There is always room for the widest tab to be the current one, so the others keep their size when it changes
  const need = (l, level) => { const quiet = l.map(el => want(el, level, false).w); return quiet.reduce((s, w) => s + w + GAP, 0) + Math.max(...l.map((el, k) => want(el, level, true).w - quiet[k])); };
  // Drawing happens with every key, measuring only when a tab really looks different
  const looks = l => l.map(el => el.dataset.id + el.className + el.textContent).join('|'); let known = '';
  function fit(jump) {
    if (!box) return; const l = all(); if (!jump && known === looks(l)) return; const room = box.clientWidth, spare = box.querySelectorAll('.tab-gap').length * (LINE + GAP); const now = room + ' ' + l.length; if (tight.at !== now) tight = { at: now, level: 0 }; let level = tight.level; // what had to go comes back only with more room or fewer tabs, not with every click
    while (level < 3 && need(l, level) + spare > room) level++; tight.level = level; const plan = l.map(el => want(el, level));
    let x = 0; for (const el of box.children) {
      if (el.classList.contains('tab-gap')) { x += LINE + GAP; continue; } const k = l.indexOf(el); if (k < 0) continue;
      const p = plan[k], m = me(el), first = !el.met; el.met = true; m.l = x; m.goal = p.w; x += p.w + GAP; el.classList.toggle('bare', p.bare); el.classList.toggle('short', p.short); el.style.setProperty('--text', p.text.toFixed(1) + 'px');
      if (jump || !born) m.w.set(p.w); else { if (first) m.w.set(0); if (m.w.goal !== p.w) m.w.to(p.w); }
    }
    known = looks(l); box.classList.toggle('over', x - GAP > room + 1); const on = current(), was = place(jump || !born); born = true;
    if (on && was && box.classList.contains('over')) { const m = me(on); box.scrollTo({ left: m.l - (room - m.goal) / 2, behavior: Motion.still.matches ? 'auto' : 'smooth' }); }
  }
  function place(jump) {
    const on = current(); if (!on) return false; const m = me(on), l = m.l, r = m.l + m.goal; if (jump) { L.set(l); R.set(r); return true; }
    if (L.goal === l && R.goal === r) return false; const right = l + r > L.goal + R.goal; L.to(l, right ? slow : quick); R.to(r, right ? quick : slow); return true;
  }
  function paint() {
    if (!flow) return; const on = current(), dx = on ? me(on).x.x : 0, up = on ? me(on).up.x : 0, l = L.x + dx, w = Math.max(H * .7, R.x - L.x), rest = Math.max(H, R.goal - L.goal), more = Math.max(0, w - rest);
    // the same amount of metal: what it gains in length it loses in height, most of all in the middle
    const thin = Math.min(5, more * .035), h = H - thin * 2, dip = Math.min(h * .3, more * .075), r = h / 2, c = Math.min(r * 1.12, w / 2), t = thin;
    flow.style.width = w.toFixed(2) + 'px'; flow.style.transform = `translate3d(${l.toFixed(2)}px,${(-1.5 * up).toFixed(2)}px,0) scale(${(1 + .045 * up).toFixed(4)})`; const i = flow.firstElementChild, n = v => v.toFixed(2);
    i.style.clipPath = `path('M${n(r)} ${n(t)}C${n(c * 1.6)} ${n(t)} ${n(w * .36)} ${n(t + dip)} ${n(w / 2)} ${n(t + dip)}S${n(w - c * 1.6)} ${n(t)} ${n(w - r)} ${n(t)}A${n(r)} ${n(r)} 0 0 1 ${n(w - r)} ${n(t + h)}C${n(w - c * 1.6)} ${n(t + h)} ${n(w * .64)} ${n(t + h - dip)} ${n(w / 2)} ${n(t + h - dip)}S${n(c * 1.6)} ${n(t + h)} ${n(r)} ${n(t + h)}A${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(t)}Z')`;
    i.style.setProperty('--glint', (l * .9 + R.v * .02).toFixed(1) + 'px');
    // letters turn dark exactly as far as the metal lies under them
    let at = 0; for (const el of box.children) {
      if (el.classList.contains('tab-gap')) { at += LINE + GAP; continue; } if (!el.classList.contains('tab')) continue; if (el.classList.contains('going')) { at += el.offsetWidth + (parseFloat(el.style.marginRight) || 0) + GAP; continue; }
      const m = me(el), x = at + m.x.x, a = clamp(l - x, -9, m.w.x + 9), b = clamp(l + w - x, -9, m.w.x + 9), key = a.toFixed(1) + ' ' + b.toFixed(1); at += m.w.x + GAP; if (el.lit === key) continue; el.lit = key;
      el.style.setProperty('--a', a.toFixed(1) + 'px'); el.style.setProperty('--b', b.toFixed(1) + 'px'); el.style.setProperty('--on', (clamp((SPOT - a) / 6 + .5, 0, 1) * clamp((b - SPOT) / 6 + .5, 0, 1)).toFixed(3));
    }
  }

  // Light that follows the pointer from tab to tab
  function hover(el) {
    if (el === over) return; const was = over; over = el; if (!el || el.classList.contains('on')) { G.to({ a: 0 }); return; }
    const m = me(el); if (!was || G.parts.a.x < .05) { G.parts.x.set(m.l); G.parts.w.set(m.goal); } G.to({ x: m.l, w: m.goal, a: 1 });
  }

  // A tab can be taken along the row, the others make room
  function hold(e, c) {
    if (e.button || !c || e.target.closest('.tab-x')) return; const el = e.currentTarget, m = me(el), x0 = e.clientX, tr = Motion.track(), peers = all().filter(o => o !== el && o.dataset.kind === el.dataset.kind); let on = false; tr.add(x0, e.timeStamp);
    const ends = [el, ...peers].map(o => me(o)), lo = Math.min(...ends.map(o => o.l)) - m.l, hi = Math.max(...ends.map(o => o.l + o.goal)) - m.l - m.goal;
    const move = q => {
      let d = q.clientX - x0; tr.add(q.clientX, q.timeStamp); if (!on) { if (Math.abs(d) < 6) return; on = true; el.classList.add('held'); el.setPointerCapture(q.pointerId); m.up.to(1); hover(null); }
      d = d < lo ? lo + Motion.rubber(d - lo, 90) : d > hi ? hi + Motion.rubber(d - hi, 90) : d; m.x.set(d); const mid = m.l + d + m.goal / 2;
      for (const o of peers) { const p = me(o), half = p.l + p.goal / 2, to = p.l > m.l && mid > half ? -(m.goal + GAP) : p.l < m.l && mid < half ? m.goal + GAP : 0; if (p.x.goal !== to) p.x.to(to); }
    };
    const end = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!on) return;
      taken = performance.now(); el.classList.remove('held'); m.up.to(0); const v = tr.v, line = [el, ...peers].sort((a, b) => me(a).l + me(a).x.goal - me(b).l - me(b).x.goal), old = new Map([el, ...peers].map(o => [o, me(o).l + me(o).x.x])), mid = m.l + m.x.x + m.goal / 2;
      line.splice(line.indexOf(el), 1); line.splice(line.filter(o => me(o).l + me(o).x.goal + me(o).goal / 2 < mid).length, 0, el);
      const ids = line.map(o => o.dataset.id), l = D().channels, spots = l.map((x, k) => ids.includes(x.id) ? k : -1).filter(k => k >= 0), by = ids.map(id => l.find(x => x.id === id)); spots.forEach((k, n) => { l[k] = by[n]; });
      saveChannels(); draw(); fit(true); for (const [o, was] of old) { const p = me(o); p.x.set(was - p.l); p.x.to(0, o === el ? { velocity: v, response: .4, damping: .72 } : {}); }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }

  // A closed tab draws itself together
  function gone(el) {
    if (Motion.still.matches || !box?.isConnected) return; const copy = el.cloneNode(true), next = el.nextElementSibling, w = el.me?.w.x || el.offsetWidth; copy.removeAttribute('data-id'); copy.inert = true; copy.classList.add('going'); copy.classList.remove('on'); for (const x of copy.querySelectorAll('[id]')) x.removeAttribute('id');
    queueMicrotask(() => { if (!box?.isConnected || !next?.isConnected) return; box.insertBefore(copy, next); const s = Motion.spring(w, { response: .3, damping: 1, rest: .3, on: x => { copy.style.width = Math.max(0, x).toFixed(1) + 'px'; copy.style.marginRight = (GAP * (x / w - 1)).toFixed(2) + 'px'; copy.style.opacity = clamp(x / w * 1.4 - .4, 0, 1).toFixed(3); } }); s.to(0, { done: () => copy.remove() }); });
  }
  return {
    fit, hover, hold, gone, get taken() { return performance.now() - taken < 80; },
    ready(b, f, g) { box = b; flow = f; glow = g; const o = new ResizeObserver(() => fit(true)); o.observe(b); document.fonts?.ready.then(() => fit(true)); return () => o.disconnect(); },
  };
})();

// The page moves in the direction of the tab, the old one gives way. Both movements are handed over to the browser whole:
// they run beside the page's own work, nothing is drawn anew for them. Of the old page only what was in view is kept.
const GLIDE = (() => { const w = 2 * Math.PI / .46, z = .84, d = w * Math.sqrt(1 - z * z), l = []; for (let k = 0; k <= 24; k++) { const t = k / 24 * .62; l.push(k === 24 ? 1 : +(1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t))).toFixed(4)); } return `linear(${l.join()})`; })();
function turnPage() {
  const main = document.getElementById('main'), page = main?.firstElementChild; if (!page || Motion.still.matches || document.hidden) return null;
  document.querySelector('.page-old')?.remove();
  const at = main.getBoundingClientRect(), seen = e => { const r = e.getBoundingClientRect(); return r.bottom > at.top && r.top < at.bottom && r.right > at.left && r.left < at.right; };
  // What lay outside keeps its place and nothing else
  const take = (e, deep) => {
    if (e.localName === 'img') { const c = e.cloneNode(false); if (e.currentSrc) { c.removeAttribute('srcset'); c.src = e.currentSrc; } return c; }
    if (e.localName === 'canvas') { const c = e.cloneNode(false); if (e.width) c.getContext('2d').drawImage(e, 0, 0); return c; }
    const c = e.cloneNode(false); for (const x of e.childNodes) { if (x.nodeType !== 1) { c.append(x.cloneNode()); continue; } if (!deep || seen(x)) { c.append(take(x, Math.max(0, deep - 1))); continue; } const s = x.cloneNode(false); s.style.cssText += `;width:${x.offsetWidth}px;height:${x.offsetHeight}px;visibility:hidden`; c.append(s); } return c;
  };
  const old = document.createElement('div'), copy = take(page, 4); old.className = 'page-old'; old.inert = true;
  old.style.cssText = `left:${at.x}px;top:${at.y}px;width:${main.clientWidth}px;height:${at.height}px;padding:${getComputedStyle(main).padding}`; copy.style.marginTop = -main.scrollTop + 'px';
  for (const x of copy.querySelectorAll('[id], [style*=view-transition], img')) { x.removeAttribute('id'); x.style.viewTransitionName = 'none'; if (x.localName === 'img') { x.removeAttribute('srcset'); x.loading = 'eager'; x.decoding = 'sync'; } }
  old.append(copy);
  // Tabs lie side by side and sections below each other, so that is how their pages come in
  return (dir, down) => {
    const now = main.firstElementChild, by = n => down ? `translate3d(0,${n * .55}px,0)` : `translate3d(${n}px,0,0)`; if (!now) return; document.body.append(old); const off = () => old.remove();
    old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: by(-dir * 18) }], { duration: 110, easing: 'ease-out', fill: 'forwards' }).finished.then(off, off);
    now.animate([{ transform: by(dir * 64) }, { transform: 'none' }], { duration: 620, easing: GLIDE }); now.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: 20, easing: 'ease-out', fill: 'backwards' });
  };
}

function Tab({ id, c }) {
  const ref = useRef(), on = S.tab === id, twin = c?.own && D().channels.some(x => x !== c && x.own && x.open && x.p === c.p), named = !!c && (!c.own || twin), delta = c ? news(c) : '';
  const who = c ? c.name : '', where = c ? PLATFORMS[c.p].name : id === 'alle' ? 'Alle' : 'Neuer Tab', label = c ? (c.own ? `${c.name}, ${where}` : `${c.name}, beobachtet`) : where;
  useLayoutEffect(() => { const el = ref.current; return () => TabRow.gone(el); }, []);
  const press = () => { if (TabRow.taken) return; if (on) { restoreScroll(0); return; } go({}, id, id === 'neu' ? () => document.getElementById('new-handle')?.focus() : undefined); };
  return html`<div class=${'tab' + (on ? ' on' : '') + (named ? ' named' : '')} data-id=${id} data-kind=${c ? c.own ? 'own' : 'seen' : id} ref=${ref} onPointerDown=${e => TabRow.hold(e, c)} onPointerEnter=${() => TabRow.hover(ref.current)}>
    <button class="tab-hit" role="tab" id=${'tab-' + id} aria-selected=${on} aria-label=${label} tabindex=${on ? 0 : -1} title=${on ? null : label} onClick=${press} onAuxClick=${e => { if (e.button === 1 && c) closeTab(c); }}>
      ${c ? html`<${Face} c=${c} s=${30} />` : html`<span class="tab-sign"><${Icon} n=${id === 'alle' ? 'squares-four-fill' : 'plus'} s=${18} /></span>`}
      <span class="tab-say"><span class="tab-text"><b>${who}</b><em>${where}</em></span>${delta && html`<span class="tab-new" aria-hidden=${on}>${delta}</span>`}</span>
    </button>
    ${c && on && html`<button class="tab-x" aria-label=${label + ' schließen'} title="Schließen" onClick=${() => closeTab(c)}><${Icon} n="x" s=${12} /></button>`}
  </div>`;
}

function Strip() {
  const own = openTabs().filter(c => c.own), seen = openTabs().filter(c => !c.own), row = useRef(), flow = useRef(), glow = useRef();
  const keys = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    const l = [...e.currentTarget.querySelectorAll('[role=tab]')], k = l.indexOf(document.activeElement); if (k < 0) return;
    e.preventDefault(); l[(k + d + l.length) % l.length].focus();
  };
  useLayoutEffect(() => TabRow.ready(row.current, flow.current, glow.current), []); useLayoutEffect(() => { TabRow.fit(); });
  return html`<div class="strip">
    <div class="tabs" role="tablist" aria-label="Kanäle" ref=${row} onKeyDown=${keys} onPointerLeave=${() => TabRow.hover(null)}>
      <i class="tab-glow" ref=${glow} aria-hidden="true" /><span class="tab-flow" ref=${flow} aria-hidden="true"><i /></span>
      <${Tab} key="alle" id="alle" />
      ${own.map(c => html`<${Tab} key=${c.id} id=${c.id} c=${c} />`)}
      ${seen.length > 0 && html`<i class="tab-gap" key="gap" aria-hidden="true" />`}
      ${seen.map(c => html`<${Tab} key=${c.id} id=${c.id} c=${c} />`)}
      <${Tab} key="neu" id="neu" />
    </div>
    <div class="strip-end">
      <button class="find" aria-label="Suchen" title="Suchen ( / )" onClick=${() => openSheet({ type: 'search' })}><${Icon} n="magnifying-glass" s=${20} /></button>
      <button class="create" title="Erstellen ( N )" onClick=${() => openSheet({ type: 'create' })}><${Icon} n="plus" s=${18} /><span>Erstellen</span></button>
    </div>
  </div>`;
}
