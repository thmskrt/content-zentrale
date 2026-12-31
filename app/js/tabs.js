// The tab bar on the Mac, as in every browser: the house, the channels, a plus. How a tab looks and how wide it is
// stands in tabs.css. Here is what css cannot know: opening, closing, and taking a tab along the row.

const tabIds = () => ['alle', ...openTabs().map(c => c.id), ...(S.tab === 'neu' ? ['neu'] : [])];
// Another tab always begins on its first page, Create or Start, wherever one was in it before
const visit = id => go({ v: 'start', shelf: null }, id);
const stepTab = d => { const l = tabIds(), id = l[(l.indexOf(S.tab) + d + l.length) % l.length]; if (id !== S.tab) visit(id); };

// A channel that opens gets its tab at the end of the row, one that already has a tab stays where it is
function openTab(c) {
  const l = D().channels; if (!c.open) { l.splice(l.indexOf(c), 1); l.push(c); }
  c.open = true; saveChannels(); go({ v: 'start' }, c.id);
}
// The next tab moves up to where the closed one was
function closeTab(c) {
  const was = S.tab, l = tabIds(), k = l.indexOf(c.id); c.open = false; c.closed = Date.now(); saveChannels();
  if (was === c.id) visit(l[k + 1] || l[k - 1]); else draw();
  toast(`${c.own ? tabName(c) : c.name} geschlossen`, () => { c.open = true; saveChannels(); was === c.id ? go({}, c.id) : draw(); });
}
let cameFrom = 'alle'; // the new-tab page leads back there
const closeNew = () => go({}, chan(cameFrom)?.open ? cameFrom : 'alle');
const closeCurrent = () => { const c = chan(S.tab); if (S.sheet) closeSheet(); else if (c) closeTab(c); else if (S.tab === 'neu') closeNew(); else window.close(); };

const TabRow = (() => {
  const QUICK = { duration: 180, easing: 'cubic-bezier(.2, 0, 0, 1)' }, none = { width: '0px', minWidth: '0px', opacity: 0 };
  // Only needed when there are more tabs than even the narrowest have room for
  const inView = row => row.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return {
    inView,
    // Tabs that are there from the beginning stand still
    enter(el) { if (el.parentElement.ready && !calm.matches) el.animate([{ ...none, offset: 0 }], QUICK).finished.then(() => el.isConnected && inView(el.parentElement), () => {}); },
    // Preact takes a closed tab away at once, a copy of it draws itself together
    leave(el) {
      const row = el.parentElement, next = el.nextElementSibling, copy = el.cloneNode(true), width = el.offsetWidth + 'px'; if (calm.matches) return;
      copy.className = 'tab going'; copy.inert = true; copy.firstElementChild.removeAttribute('id');
      queueMicrotask(() => { if (!row.isConnected) return; row.insertBefore(copy, next?.isConnected ? next : null); const off = () => copy.remove(); copy.animate([{ width, minWidth: '0px' }, none], QUICK).finished.then(off, off); });
    },
    // The held tab follows the pointer, the others make room as soon as it covers half of them
    hold(e) {
      const el = e.currentTarget, row = el.parentElement, from = e.clientX, off = new AbortController(), on = { signal: off.signal }; let l, k, to;
      const move = q => {
        let d = q.clientX - from;
        if (!l) { if (Math.abs(d) < 5) return; l = [...row.querySelectorAll('.tab.chan:not(.going)')].map(t => ({ t, x: t.offsetLeft, w: t.offsetWidth })); k = l.findIndex(o => o.t === el); el.setPointerCapture(q.pointerId); el.classList.add('held'); row.classList.add('sorting'); }
        const me = l[k], end = l.at(-1); d = Math.max(l[0].x - me.x, Math.min(end.x + end.w - me.x - me.w, d)); el.style.transform = `translateX(${d}px)`; to = k;
        l.forEach((o, n) => { const half = o.x + o.w / 2, by = n > k && me.x + d + me.w > half ? -1 : n < k && me.x + d < half ? 1 : 0; to -= by; if (n !== k) o.t.style.transform = by ? `translateX(${by * me.w}px)` : ''; });
      };
      const drop = () => {
        off.abort(); if (!l) return; const was = l.map(o => o.t.getBoundingClientRect().x), all = D().channels, open = openTabs(), spots = open.map(c => all.indexOf(c));
        open.splice(to, 0, ...open.splice(k, 1)); spots.forEach((s, n) => { all[s] = open[n]; }); // closed channels keep their place in the list
        el.classList.remove('held'); row.classList.remove('sorting'); for (const o of l) o.t.style.transform = ''; saveChannels(); draw();
        if (!calm.matches) l.forEach((o, n) => { const d = was[n] - o.t.getBoundingClientRect().x; if (d) o.t.animate({ transform: [`translateX(${d}px)`, 'none'] }, QUICK); });
      };
      addEventListener('pointermove', move, on); addEventListener('pointerup', drop, on); addEventListener('pointercancel', drop, on);
    },
  };
})();

// The page moves in the direction of the tab, the old one gives way. Both movements are handed over to the browser whole:
// they run beside the page's own work, nothing is drawn anew for them. Of the old page only what was in view is kept.
const GLIDE = Motion.curve(.42, .96, .62);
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
    // What stands further down comes from further away, so the page unfolds instead of arriving as one board
    const parts = [...now.children].filter(e => e.offsetHeight && e.getBoundingClientRect().top < innerHeight).slice(0, 7), many = parts.length > 1 ? parts : [now];
    many.forEach((e, k) => e.animate([{ transform: by(dir * (36 + k * 14)) }, { transform: 'none' }], { duration: 620, easing: GLIDE }));
    now.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: 20, easing: 'ease-out', fill: 'backwards' });
  };
}

function Tab({ id, c }) {
  const ref = useRef(), on = S.tab === id, name = c ? c.own ? tabName(c) : c.name : id === 'alle' ? 'Start' : 'Neuer Tab', close = () => c ? closeTab(c) : closeNew();
  const show = () => { if (S.tab !== id || (id === 'alle' && here().v !== 'start')) visit(id); }; // the house is the way home, whatever stood there last
  useLayoutEffect(() => { const el = ref.current; TabRow.enter(el); return () => TabRow.leave(el); }, []);
  // As in a browser, a tab changes when the button goes down. The click is there for the keyboard and for VoiceOver
  return html`<div class=${`tab ${c ? 'chan' : id}${on ? ' on' : ''}`} data-id=${id} data-kind=${c ? c.own ? 'own' : 'seen' : id} ref=${ref}
    onPointerDown=${e => { if (e.button || e.target.closest('.tab-x')) return; show(); if (c) TabRow.hold(e); }} onAuxClick=${e => { if (e.button === 1 && id !== 'alle') close(); }}>
    <button class="tab-hit" role="tab" data-still id=${'tab-' + id} aria-selected=${on} aria-label=${c && !c.own ? `${name}, beobachtet` : name} title=${name} tabindex=${on ? 0 : -1} onClick=${show}>
      ${c ? html`<${Face} c=${c} s=${24} />` : id === 'alle' && html`<${Icon} n="nav-start" s=${19} />`}${id !== 'alle' && html`<span>${name}</span>`}</button>
    ${id !== 'alle' && html`<button class="tab-x" data-still aria-label=${name + ' schließen'} tabindex=${on ? 0 : -1} onClick=${close}><${Icon} n="x" s=${11} /></button>`}
  </div>`;
}

function TabBar() {
  const row = useRef();
  const keys = e => {
    const l = [...row.current.querySelectorAll('.tab:not(.going) .tab-hit')], k = l.indexOf(document.activeElement), to = { ArrowRight: k + 1, ArrowLeft: k - 1, Home: 0, End: -1 }[e.key];
    if (k >= 0 && to != null) { e.preventDefault(); l.at(to % l.length).focus(); }
  };
  useLayoutEffect(() => { row.current.ready = true; });
  useLayoutEffect(() => TabRow.inView(row.current), [S.tab]);
  return html`
    <div class="tabs" role="tablist" aria-label="Tabs" key=${S.mode + S.own.state} ref=${row} onKeyDown=${keys}>
      ${tabIds().map(id => html`<${Tab} key=${id} id=${id} c=${chan(id)} />`)}
    </div>
    <button class="strip-btn" aria-label="Neuer Tab" title="Neuer Tab" onClick=${() => MENU.tab()}><${Icon} n="plus" s=${15} /></button>
    <button class="strip-btn find" aria-label="Suchen" title="Suchen" onClick=${() => openSheet({ type: 'search' })}><${Icon} n="magnifying-glass" s=${17} /></button><${Agent.Button} />`;
}

// The Z: in the Central Station it leads to the home page, else to the start of Content
function Strip() {
  if (S.tab !== 'neu') cameFrom = S.tab;
  const name = STATION ? 'Central Station' : 'Start';
  const home = STATION && S.world.kind === 'home';
  const logo = e => {
    // On the start page the canvas already spins on release, including a throw.
    if (!home || !e.detail) {
      const z = e.currentTarget.querySelector('canvas').zeichen;
      z.s.to(360 * (Math.round(z.spin / 360) + 1), { response: 1.1, damping: .74 });
    }
    if (home) {
      document.getElementById('main').scrollTop = 0;
      if (S.stationOverview) { S.stationOverview = false; draw(); }
    }
    else if (STATION) toHome();
    else go({ v: 'start' }, 'alle');
  };
  return html`<div class="strip">
    <button class="g-logo" aria-label=${name} title=${name} onClick=${logo}><${Zeichen} key=${home} size=${64} follow hold=${home} /></button>
    ${inContent() ? html`<${TabBar} />` : html`<div class="strip-name">${stationName()}</div>`}
    ${home && hasWorkbench() && html`<button class="st-overview" aria-pressed=${!!S.stationOverview}
      onClick=${() => { S.stationOverview = !S.stationOverview; draw(); document.getElementById('main').scrollTop = 0; }}>
      <${Icon} n=${S.stationOverview ? 'caret-left' : 'rows'} s=${17} />${S.stationOverview ? 'Werkbank' : 'Alle Bereiche'}
    </button>`}
    ${home && html`<button class="st-search" onClick=${() => command('search')} aria-keyshortcuts="Meta+k"><${Icon} n="magnifying-glass" s=${17} />Content durchsuchen<kbd>⌘ K</kbd></button>`}
  </div>`;
}
