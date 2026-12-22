// Building blocks: icons, pictures, the progress bar, cards, shelves, the tab strip and the guide.

const { html, render, useState, useEffect, useLayoutEffect, useRef } = htmPreact;

const Icon = ({ n, s = 24 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 256 256" aria-hidden="true"><path d=${ICONS[n]} /></svg>`;
const Mark = ({ p, s = 18 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" aria-hidden="true"><path d=${MARKS[p]} /></svg>`;
// A channel's face: its own picture, else that of its brand, else its first letter. The platform sits in a notch at the edge
const faceOf = c => coverUrl(c.cover || (c.own && D().channels.find(x => x.own && x.brand && x.brand === c.brand && x.cover)?.cover), false, 96) || (c.own && brandOf(c)?.logo) || null;
const Face = ({ c, s = 30 }) => { const src = faceOf(c); return html`<span class="face" style=${`--s:${s}px`}><span class="face-pic">${src ? html`<img src=${src} alt="" draggable=${false} />` : html`<b>${(c.name || '?').replace('@', '')[0]?.toUpperCase()}</b>`}</span><${Mark} p=${c.p} s=${Math.round(s * .47)} /></span>`; };
const Logo = ({ src, s = 26 }) => html`<img class="logo" src=${src} width=${s} height=${s} alt="" />`;

// Picture of a video. Without one, the title is the picture.
function Pic({ i, big, pos }) {
  const src = coverUrl(i.cover, big), light = !big && !S.phone && i.cover?.startsWith('asset:');
  return src
    ? html`<img loading=${big ? 'eager' : 'lazy'} sizes=${light ? 'auto' : null} srcset=${light ? `${coverUrl(i.cover, false, 480)} ${i.kind === 'clip' ? 480 : 853}w, ${src} 1280w` : null} src=${src} alt="" decoding="async" draggable=${false} onError=${e => { e.currentTarget.style.visibility = 'hidden'; }} onLoad=${e => { e.currentTarget.style.visibility = ''; }} style=${pos ? `object-position:${pos}` : ''} />`
    : html`<span class="nopic"><b>${i.title}</b></span>`;
}

// The blurred ground behind an upright clip: made small once and stretched. A real blur would be worked out anew with every movement.
function Blur({ src }) {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current, i = new Image(); let off = false; if (!src) return; i.src = src;
    i.decode().then(() => {
      if (off) return; const W = 128, H = 72, g = c.getContext('2d'), k = Math.max(W / i.naturalWidth, H / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k;
      const paper = (w, h) => { const x = document.createElement('canvas'); x.width = w; x.height = h; const g = x.getContext('2d'); g.imageSmoothingQuality = 'high'; return [x, g]; };
      let [a, b] = paper(W, H); b.drawImage(i, (W - w) / 2, (H - h) * .42, w, h);
      for (const f of [2, 4, 8, 16, 8, 4, 2]) { const [x, y] = paper(W / f, H / f); y.drawImage(a, 0, 0, x.width, x.height); a = x; }
      c.width = W; c.height = H; g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, W, H); g.fillStyle = 'rgb(0 0 0 / .64)'; g.fillRect(0, 0, W, H);
    }, () => {}); return () => { off = true; };
  }, [src]);
  return html`<canvas class="blur" width="1" height="1" ref=${ref} aria-hidden="true" />`;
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

// Long lists grow while one moves along them. What lies far away is neither built nor loaded.
// How far a list has grown is kept with the tab, so the way back leads to the same place.
function useSome(name, list, step = 24) {
  if (S.phone) step /= 2;
  const h = here(), n = Math.max(step, h.many?.[name] || 0), more = list.length > n, end = useRef(), [, set] = useState(0);
  useEffect(() => {
    const e = end.current; if (!e) return;
    const row = e.closest('.rail-in, .grid.three'), root = row && /auto|scroll/.test(getComputedStyle(row).overflowX) ? row : e.closest('.pane, #main');
    const o = new IntersectionObserver(l => { if (l.at(-1).isIntersecting) { (h.many ||= {})[name] = n + step; set(n + step); } }, { root, rootMargin: '1000px' }); o.observe(e); return () => o.disconnect();
  }, [n, more, h]);
  return [more ? list.slice(0, n) : list, more && html`<i key="end" class="end" ref=${end} />`];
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
