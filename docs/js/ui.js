// Building blocks: icons, pictures, the progress bar, cards, shelves, the tab strip and the guide.

const { html, render, useState, useEffect, useLayoutEffect, useRef } = htmPreact;

const Icon = ({ n, s = 24 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 256 256" aria-hidden="true"><path d=${ICONS[n]} /></svg>`;
const Mark = ({ p, s = 18 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" aria-hidden="true"><path d=${MARKS[p]} /></svg>`;
const Logo = ({ src, s = 26 }) => html`<img class="logo" src=${src} width=${s} height=${s} alt="" />`;

// Picture of a video. Without one, the title is the picture.
function Pic({ i, big, pos }) {
  const src = coverUrl(i.cover, big);
  return src
    ? html`<img src=${src} alt="" loading=${big ? 'eager' : 'lazy'} decoding="async" draggable=${false} onError=${e => { e.currentTarget.style.visibility = 'hidden'; }} onLoad=${e => { e.currentTarget.style.visibility = ''; }} style=${pos ? `object-position:${pos}` : ''} />`
    : html`<span class="nopic"><b>${i.title}</b></span>`;
}

// The progress bar: one chapter per production step, as wide as its share of the work
function Scrub({ i, now, onPick }) {
  const cur = now ?? stepNow(i)?.id;
  if (!onPick) return html`<span class="bar" aria-hidden="true">${stepsOf(i).map(s => html`<i style=${`flex:${s.w}`}><b style=${`width:${share(i, s.id) * 100}%`} /></i>`)}</span>`;
  return html`<div class="scrub" role="group" aria-label="Arbeitsschritte">
    ${stepsOf(i).map(s => { const f = share(i, s.id); return html`<button key=${s.id} class=${'seg' + (s.id === cur ? ' on' : '')} style=${`flex:${s.w}`} aria-current=${s.id === cur ? 'step' : null} aria-label=${`${s.name}, ${Math.round(f * 100)} % fertig`} onClick=${e => onPick(s.id, e.currentTarget)}>
      <i><b style=${`width:${f * 100}%`} />${s.id === cur && html`<u style=${`left:${f * 100}%`} />`}</i><span>${s.name}</span></button>`; })}
  </div>`;
}

const Glyphs = ({ posts }) => html`<span class="glyphs">${posts.map(p => { const c = chan(p.ch); return c && html`<span title=${PLATFORMS[c.p].name}><${Mark} p=${c.p} s=${14} /></span>`; })}</span>`;

// What stands under a picture. In progress: next step and date. Online: views and age.
function Meta({ i, brief }) {
  if (i.state === 'online') {
    const v = viewsOf(i), first = [...postsIn(i)].sort((a, b) => a.at < b.at ? -1 : 1)[0];
    return html`<p class="meta">${v ? `${i.kind === 'clip' ? short(v) : num(v)} Aufrufe` : 'Online'}${i.kind === 'long' && first && !brief ? ` · ${ago(first.at)}` : ''}</p>`;
  }
  const p = nextPost(i), st = stepNow(i);
  return html`<p class="meta">${[st ? st.name : 'Bereit', p && (i.kind === 'clip' ? `${when(p.at)}, ${fTime(p.at)}` : when(p.at))].filter(Boolean).join(' · ')}</p>`;
}

function Card({ i, tall }) {
  return html`<article class=${'card' + (tall ? ' tall' : '')} data-card=${i.id}>
    <button class="card-hit" onClick=${e => openVideo(i.id, null, e.currentTarget)}>
      <span class="thumb"><${Pic} i=${i} pos=${tall ? i.pos : null} />
        ${i.state === 'online' && i.kind === 'long' && i.dur && html`<span class="dur">${clock(i.dur)}</span>`}
      </span>
      ${i.state !== 'online' && html`<${Scrub} i=${i} />`}
      <span class="card-title">${i.title}</span>
    </button>
    <${Meta} i=${i} />
  </article>`;
}

// A row that scrolls sideways, with arrows where there is a mouse
function Rail({ children, cls = '' }) {
  const ref = useRef(), [edge, setEdge] = useState([true, false]);
  const look = () => { const e = ref.current; if (e) { const n = [e.scrollLeft < 4, e.scrollLeft + e.clientWidth > e.scrollWidth - 4]; setEdge(o => o[0] === n[0] && o[1] === n[1] ? o : n); } };
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(ref.current); return () => o.disconnect(); }, []);
  const move = d => ref.current.scrollBy({ left: d * ref.current.clientWidth * .8, behavior: calm.matches ? 'auto' : 'smooth' });
  return html`<div class=${'rail ' + cls}>
    <div class="rail-in" ref=${ref} onScroll=${look}>${children}</div>
    ${!edge[0] && html`<button class="rail-btn prev" aria-label="Zurückblättern" onClick=${() => move(-1)}><${Icon} n="caret-left" s=${20} /></button>`}
    ${!edge[1] && html`<button class="rail-btn next" aria-label="Weiterblättern" onClick=${() => move(1)}><${Icon} n="caret-right" s=${20} /></button>`}
  </div>`;
}

const Shelf = ({ title, side, children }) => html`<section class="shelf"><header><h2>${title}</h2>${side}</header>${children}</section>`;

const Seg = ({ label, value, options, onPick }) => html`<div class="seg-ctl" role="group" aria-label=${label}><${Lens} at=${value} />${options.map(([v, t]) => html`<button type="button" key=${v} aria-pressed=${value === v} onClick=${() => onPick(v)}>${t}</button>`)}</div>`;

/* ---------- tab strip ---------- */

// What happened in a tab since it was last opened
function news(c) {
  if (c.seen || S.mode !== 'demo') return '';
  if (!c.own) return c.news ? `${c.news} neu` : '';
  const last = seriesOf(c).at(-1); const v = last ? last.views + last.short : 0;
  return v ? '+' + short(v) : '';
}
const seriesCache = new Map();
function seriesOf(c) {
  const key = c.id + D().items.filter(i => i.state === 'online').length;
  if (S.mode === 'own') return isLive(c) ? daysOf(c) : [];
  if (!seriesCache.has(key)) seriesCache.set(key, demoSeries(S.demo, c));
  return seriesCache.get(key);
}

function closeTab(c) {
  const was = S.tab, order = ['alle', ...openTabs().map(x => x.id)], k = order.indexOf(c.id);
  c.open = false; c.closed = Date.now(); saveChannels();
  if (was === c.id) go({}, order[k - 1] || 'alle'); else draw();
  toast(`${c.own ? PLATFORMS[c.p].name : c.name} geschlossen`, () => { c.open = true; saveChannels(); was === c.id ? go({}, c.id) : draw(); });
}

let dragTab = null;
function Tab({ id, c, label, glyph }) {
  const on = S.tab === id, delta = c && !on ? news(c) : '';
  const drop = e => {
    if (!dragTab || !c || dragTab === c || dragTab.own !== c.own) return; e.preventDefault();
    const l = D().channels, from = l.indexOf(dragTab), to = l.indexOf(c); if (from === to) return;
    l.splice(from, 1); l.splice(to, 0, dragTab); draw();
  };
  return html`<div class=${'tab' + (on ? ' on' : '') + (c && !c.own ? ' named' : '')} draggable=${!!c} onDragStart=${() => dragTab = c} onDragEnd=${() => { dragTab = null; saveChannels(); }} onDragOver=${e => { if (dragTab) { e.preventDefault(); drop(e); } }}>
    <button class="tab-hit" role="tab" id=${'tab-' + id} aria-selected=${on} tabindex=${on ? 0 : -1} title=${on ? null : label} onClick=${() => { if (!on) go({}, id); else restoreScroll(0); }}
      onAuxClick=${e => { if (e.button === 1 && c) closeTab(c); }}>
      ${glyph}<span class="tab-name">${label}</span>${delta && html`<span class="tab-new" title=${c.own ? 'Neue Aufrufe seit deinem letzten Blick' : 'Neue Videos seit deinem letzten Blick'}>${delta}</span>`}
    </button>
    ${c && html`<button class="tab-x" aria-label=${label + ' schließen'} onClick=${() => closeTab(c)}><${Icon} n="x" s=${12} /></button>`}
  </div>`;
}

function Strip() {
  const tabs = openTabs(), seen = tabs.filter(c => !c.own), groups = [];
  // one's own channels stand together by brand, each brand with its picture
  for (const c of tabs) if (c.own) { const key = c.brand || c.name, b = brandOf(c); let g = groups.find(x => x.key === key); if (!g) groups.push(g = { key, name: b?.name || c.name, logo: b?.logo, list: [] }); g.list.push(c); }
  const keys = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    const l = [...e.currentTarget.querySelectorAll('[role=tab]')], k = l.indexOf(document.activeElement); if (k < 0) return;
    e.preventDefault(); l[(k + d + l.length) % l.length].focus();
  };
  // when the row is too long, one's own tabs give up their name first: the platform's mark beside the brand says the same
  const row = useRef(), fit = () => { const el = row.current; if (!el) return; const long = () => el.scrollWidth > el.clientWidth + 1; el.classList.remove('tight', 'over'); if (long()) el.classList.add('tight'); if (long()) el.classList.add('over'); };
  useLayoutEffect(fit);
  useEffect(() => { const o = new ResizeObserver(fit); o.observe(row.current); return () => o.disconnect(); }, []);
  useEffect(() => { document.querySelector('.tab.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); }, [S.tab]);
  return html`<div class="strip">
    <div class="tabs" role="tablist" aria-label="Kanäle" ref=${row} onKeyDown=${keys}>
      <${Tab} id="alle" label="Alle" glyph=${html`<${Icon} n="squares-four-fill" s=${18} />`} />
      ${groups.map(g => html`<span class="tab-group" key=${'g' + g.key} title=${g.name}>${g.logo ? html`<${Logo} src=${g.logo} />` : html`<i>${g.name[0]}</i>`}</span>
        ${g.list.map(c => html`<${Tab} key=${c.id} id=${c.id} c=${c} label=${PLATFORMS[c.p].name} glyph=${html`<${Mark} p=${c.p} />`} />`)}`)}
      ${seen.length > 0 && html`<span class="tab-group" title="Beobachtete Kanäle"><i><${Icon} n="eye-fill" s=${15} /></i></span>`}
      ${seen.map(c => html`<${Tab} key=${c.id} id=${c.id} c=${c} label=${c.name} glyph=${html`<${Mark} p=${c.p} />`} />`)}
      ${S.tab === 'neu'
        ? html`<${Tab} id="neu" label="Neuer Tab" glyph=${html`<${Icon} n="plus" s=${16} />`} />`
        : html`<button class="tab-add" aria-label="Neuer Tab" title="Neuer Tab" onClick=${() => go({}, 'neu', () => document.getElementById('new-handle')?.focus())}><${Icon} n="plus" s=${18} /></button>`}
    </div>
    <div class="strip-end">
      <button class="find" aria-label="Suchen" title="Suchen ( / )" onClick=${() => openSheet({ type: 'search' })}><${Icon} n="magnifying-glass" s=${20} /></button>
      <button class="create" title="Erstellen ( N )" onClick=${() => openSheet({ type: 'create' })}><${Icon} n="plus" s=${18} /><span>Erstellen</span></button>
    </div>
  </div>`;
}
// Outside the tabs, two own channels on the same platform need their name. Otherwise the platform is enough.
const tabName = c => D().channels.filter(x => x.own && x.p === c.p).length > 1 ? `${c.name}, ${PLATFORMS[c.p].name}` : PLATFORMS[c.p].name;

function setMode(m) {
  if (m === S.mode) return;
  keepScroll();
  act(() => { S.mode = m; S.tab = 'alle'; S.at = {}; S.sheet = null; S.toast = null; setHash(); }, 'move', () => restoreScroll(0));
}
const Mode = () => html`<div class="mode" role="group" aria-label="Datenbestand">
  <button aria-pressed=${S.mode === 'demo'} onClick=${() => setMode('demo')}>Beispiel</button>
  <button aria-pressed=${S.mode === 'own'} onClick=${() => setMode('own')}>Meins</button>
</div>`;

/* ---------- guide ---------- */

const SECTIONS = [['start', 'Start', 'house'], ['plan', 'Plan', 'calendar-blank'], ['analyse', 'Analyse', 'chart-line-up'], ['radar', 'Radar', 'binoculars']];
function Guide() {
  const c = chan(S.tab), foreign = c && !c.own;
  const list = foreign ? [['start', 'Videos', 'film-strip']] : SECTIONS;
  const v = here().v === 'video' ? here().back || 'start' : here().v;
  const btn = ([id, t, ic]) => html`<button key=${id} class="g" aria-current=${v === id && S.tab !== 'neu' ? 'page' : null} onClick=${() => { const tab = S.tab === 'neu' ? 'alle' : S.tab; if (here().v === id) restoreScroll(0); else go({ v: id }, tab); }}>
    <${Icon} n=${v === id && S.tab !== 'neu' ? ic + '-fill' : ic} s=${26} /><span>${t}</span></button>`;
  return html`<nav class="guide" aria-label="Bereiche">
    <button class="g-logo" aria-label="Zentrale, alle Kanäle" title="Alle Kanäle" onClick=${e => { e.currentTarget.querySelector('canvas').zeichen.s.to(360 * (Math.round(e.currentTarget.querySelector('canvas').zeichen.spin / 360) + 1), { response: 1.1, damping: .74 }); go({ v: 'start' }, 'alle'); }}><${Zeichen} size=${58} follow /></button>
    <${Lens} pick='[aria-current="page"]' at=${S.tab + v} />
    ${list.map(btn)}
    <button class="g g-link" onClick=${() => MENU.connect()}><${Icon} n="link" s=${24} /><span>Verbinden</span></button>
    ${S.mode === 'demo' && html`<${Mode} />`}
  </nav>`;
}

/* ---------- sheets and toast ---------- */

let sheetFrom = null;
function openSheet(s) { sheetFrom = document.activeElement; S.sheet = s; draw(); }
function closeSheet() { S.sheet = null; draw(); sheetFrom?.isConnected && sheetFrom.focus?.(); }

function Sheet({ label, children, cls = '' }) {
  const ref = useRef();
  useEffect(() => { ref.current.querySelector('[data-focus]')?.focus(); }, []);
  const trap = e => {
    if (e.key === 'Escape') { e.stopPropagation(); closeSheet(); }
    if (e.key !== 'Tab') return;
    const f = [...ref.current.querySelectorAll('button,input,textarea,select,a[href]')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  };
  return html`<div class="veil" onMouseDown=${e => { if (e.target === e.currentTarget) closeSheet(); }}><div class=${'sheet ' + cls} role="dialog" aria-modal="true" aria-label=${label} ref=${ref} onKeyDown=${trap}>${children}</div></div>`;
}

function CreateSheet() {
  const s = S.sheet, c = chan(S.tab), ref = s.from && D().radar.find(r => r.id === s.from);
  const clipOnly = c?.own && !PLATFORMS[c.p].wide;
  const [kind, setKind] = useState(s.kind || (s.date ? (clipOnly ? 'clip' : 'long') : 'idea')), [text, setText] = useState('');
  const kinds = [['idea', 'Idee'], ...(clipOnly ? [] : [['long', 'Video']]), ['clip', c?.own ? { yt: 'Short', ig: 'Reel' }[c.p] || 'Clip' : 'Clip']];
  const submit = e => {
    e.preventDefault(); const title = text.trim(); if (!title) return;
    const isClip = kind === 'clip' || (kind === 'idea' && clipOnly);
    const ch = s.ch || (c?.own ? c.id : D().channels.find(x => x.own && (isClip || PLATFORMS[x.p].wide))?.id);
    const o = addItem({ title, kind: isClip ? 'clip' : 'long', state: kind === 'idea' ? 'idea' : 'work', ch, from: s.from, date: s.date });
    if (kind === 'idea') { closeSheet(); toast('Als Idee gespeichert'); }
    else { if (!o.posts.length) { o.posts = [{ ch, at: freeSlot(ch) }]; save(o); } S.sheet = null; openVideo(o.id); }
  };
  return html`<${Sheet} label="Erstellen" cls="create-sheet">
    <form onSubmit=${submit}>
      ${ref && html`<div class="ref"><span class="thumb"><${Pic} i=${ref} /></span><p>${ref.title}</p></div>`}
      <label class="sr" for="new-title">Arbeitstitel</label>
      <input id="new-title" data-focus class="giant" autocomplete="off" placeholder=${ref ? 'Dein eigener Dreh' : 'Worum geht es?'} value=${text} onInput=${e => setText(e.currentTarget.value)} />
      <footer>
        <${Seg} label="Was entsteht" value=${kind} options=${kinds} onPick=${setKind} />
        ${s.date && html`<p class="sheet-date">${when(s.date, true)}</p>`}
        <button class="pill" disabled=${!text.trim()}>Anlegen</button>
      </footer>
    </form>
  </${Sheet}>`;
}

function SearchSheet() {
  const [q, setQ] = useState(''), [k, setK] = useState(0), t = q.trim().toLowerCase();
  const hit = s => s.toLowerCase().includes(t);
  const list = [
    ...D().items.filter(i => t ? hit(i.title) || i.titles?.some(hit) || hit(i.script || '') : i.state === 'work').sort((a, b) => hit(b.title) - hit(a.title)).map(i => ({ key: i.id, i, run: () => openVideo(i.id) })),
    ...(t ? D().channels.filter(c => hit(c.name) || hit(PLATFORMS[c.p].name) || hit(c.handle || '')).map(c => ({ key: 'c' + c.id, c, run: () => { c.open = true; saveChannels(); go({ v: 'start' }, c.id); } })) : []),
    ...(t ? SECTIONS.filter(s => hit(s[1])).map(s => ({ key: s[0], s, run: () => go({ v: s[0] }, chan(S.tab) && !chan(S.tab).own || S.tab === 'neu' ? 'alle' : S.tab) })) : []),
  ].slice(0, 8);
  const keys = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setK(x => (x + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % (list.length || 1)); }
    if (e.key === 'Enter' && list[k]) { e.preventDefault(); list[k].run(); }
  };
  return html`<${Sheet} label="Suchen" cls="search-sheet">
    <div class="search-top"><${Icon} n="magnifying-glass" s=${24} /><label class="sr" for="find">Videos, Kanäle und Skripte durchsuchen</label><input id="find" data-focus autocomplete="off" placeholder="Videos, Kanäle, Skripte" value=${q} onInput=${e => { setQ(e.currentTarget.value); setK(0); }} onKeyDown=${keys} /></div>
    <ul>${list.map((r, n) => html`<li key=${r.key}><button class=${n === k ? 'on' : ''} onMouseMove=${() => n !== k && setK(n)} onClick=${r.run}>
      ${r.i ? html`<span class=${'thumb' + (r.i.kind === 'clip' ? ' v' : '')}><${Pic} i=${r.i} pos=${r.i.pos} /></span><span class="r-t">${r.i.title}</span><span class="r-s">${{ idea: 'Idee', work: stepNow(r.i)?.name || 'Bereit', online: 'Online' }[r.i.state]}</span>`
      : r.c ? html`<span class="r-ic"><${Mark} p=${r.c.p} s=${20} /></span><span class="r-t">${r.c.own ? PLATFORMS[r.c.p].name : r.c.name}</span><span class="r-s">${r.c.open ? 'Tab' : 'Geschlossen'}</span>`
      : html`<span class="r-ic"><${Icon} n=${r.s[2]} s=${20} /></span><span class="r-t">${r.s[1]}</span><span class="r-s">Bereich</span>`}
    </button></li>`)}</ul>
    ${t && !list.length && html`<p class="none">Nichts gefunden für „${q.trim()}“.</p>`}
  </${Sheet}>`;
}

// A newer version has been fetched. It starts with the app, or at once.
const Newer = () => S.waits && html`<div class="newer" role="status"><span><b>Neue Fassung bereit</b>${S.waits.notes?.[0] ? ' ' + S.waits.notes[0] : ''}</span><button class="pill small" onClick=${() => { own.flush(); zentrale.restart(); }}>Neu starten</button><button class="newer-x" aria-label="Später" title="Später, sie kommt mit dem nächsten Start" onClick=${() => { S.waits = null; draw(); }}><${Icon} n="x" s=${14} /></button></div>`;
const Toast = () => S.toast && html`<div class="toast" role="status"><span>${S.toast.text}</span>${S.toast.undo && html`<button onClick=${() => { const u = S.toast.undo; S.toast = null; u(); draw(); }}>Rückgängig</button>`}</div>`;
