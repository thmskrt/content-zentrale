// Runs inside the preview of an app (zentrale://<app>.vorschau/), before the app itself. It never reaches the station's data:
// it only talks to the page that holds it, and only with plain messages. It lets the app run as it is, until "Auswählen" is on.
(() => {
  if (window.parent === window) return;
  const HOME = 'zentrale://app', tell = x => parent.postMessage({ werkstatt: 1, ...x }, HOME);
  const q = new URL(document.currentScript.src).searchParams;
  // Keep the app in place: a denied navigation would otherwise replace it with an error page.
  addEventListener('click', e => {
    const link = e.target.closest?.('a[href]');
    if (link && !link.getAttribute('href').startsWith('#')) e.preventDefault();
  }, true);

  // What the app remembers and the preview may set, before it starts: its language and its look
  try {
    const key = q.get('key');
    if (key && (q.get('lang') || q.get('theme'))) {
      const s = JSON.parse(localStorage.getItem(key) || '{}');
      if (s && typeof s === 'object') { if (q.get('lang')) s.lang = q.get('lang'); if (q.get('theme')) s.theme = q.get('theme'); localStorage.setItem(key, JSON.stringify(s)); }
    }
  } catch { /* the app starts with what it knows */ }
  // nothing that would outlive the preview
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); } catch { /* not there */ }

  /* ---------- errors, as the app has them ---------- */
  const said = new Set();
  const error = m => { const t = String(m || 'Unbekannter Fehler').slice(0, 400); if (said.has(t) || said.size > 40) return; said.add(t); tell({ type: 'error', message: t }); };
  addEventListener('error', e => error(e.message || (e.target?.src ? 'Nicht geladen: ' + e.target.src.replace(location.origin, '') : '')), true);
  addEventListener('unhandledrejection', e => error(e.reason?.message || e.reason));
  const real = console.error.bind(console);
  console.error = (...a) => { real(...a); error(a.map(x => x?.message || (typeof x === 'string' ? x : '')).filter(Boolean).join(' ')); };

  /* ---------- what an element is, in words a person uses ---------- */
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const own = el => clean([...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' '));
  function kind(el) {
    const tag = el.tagName.toLowerCase(), role = el.getAttribute('role');
    if (tag === 'button' || role === 'button' || role === 'tab' || (tag === 'a' && el.hasAttribute('href'))) return 'Knopf';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return 'Eingabe';
    if (tag === 'img' || tag === 'svg' || tag === 'picture' || tag === 'canvas' || role === 'img') return 'Bild';
    if (/^h[1-6]$/.test(tag)) return 'Überschrift';
    if (tag === 'nav') return 'Leiste';
    if (tag === 'li') return 'Eintrag';
    if (own(el) && el.children.length < 3) return 'Text';
    return 'Bereich';
  }
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const name = el => clean(el.getAttribute('aria-label')) || clean(el.innerText).slice(0, 60) || clean(el.getAttribute('alt')) || clean(el.getAttribute('placeholder')) || '';
  const item = el => {
    const type = kind(el);
    return { kind: type, name: type === 'Bereich' ? clean(el.getAttribute('aria-label')) || own(el).slice(0, 60) : name(el) };
  };

  // The colours of the app as they are right now, to say which of them an element uses
  let palette = [];
  const probe = document.createElement('i');
  function shade(v) { probe.style.color = ''; probe.style.color = v; document.documentElement.appendChild(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }
  const resolved = () => palette.map(n => [n, shade(`var(--${n})`)]);
  function uses(el) {
    const s = getComputedStyle(el), out = [], list = resolved();
    for (const [role, v] of [['Schrift', s.color], ['Fläche', s.backgroundColor], ['Rand', s.borderTopWidth !== '0px' ? s.borderTopColor : '']]) {
      if (!v || v === 'rgba(0, 0, 0, 0)') continue;
      for (const [n, c] of list) if (c === v) out.push({ role, name: n });
    }
    return out;
  }

  function info(el) {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    const seen = [], add = (source, value) => { value = clean(value); if (value && value.length <= 600 && !seen.some(x => x.value === value)) seen.push({ source, value }); };
    add('text', own(el)); add('label', el.getAttribute('aria-label')); add('placeholder', el.getAttribute('placeholder')); add('title', el.getAttribute('title'));
    if (!seen.length || el.children.length) add('text', el.innerText);
    const chain = []; for (let e = el; e && e !== document.body && chain.length < 14; e = e.parentElement) chain.unshift(e);
    const kids = [...el.children].filter(visible).slice(0, 30);
    path = chain; children = kids;
    return {
      ...item(el), seen, uses: uses(el),
      size: { w: Math.round(r.width), h: Math.round(r.height) },
      font: own(el) ? { size: parseFloat(s.fontSize), weight: +s.fontWeight || 400 } : null,
      radius: Math.min(r.width / 2, r.height / 2, parseFloat(s.borderTopLeftRadius) || 0),
      chain: chain.map(item), kids: kids.map(item)
    };
  }

  /* ---------- choosing ---------- */
  let picking = false, chosen = null, path = [], children = [], hover = null;
  const layer = (color, dashed) => { const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;border-radius:3px;box-sizing:border-box;display:none;border:${dashed ? '1.5px dashed' : '2px solid'} ${color};transition:none`; return d; };
  const ring = layer('#ff8248'), near = layer('rgba(255,130,72,.75)', true), tag = document.createElement('div');
  tag.setAttribute('aria-hidden', 'true');
  tag.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;display:none;padding:2px 6px;border-radius:5px;background:#ff8248;color:#1a0d06;font:600 11px/16px -apple-system,system-ui,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums';
  const mount = () => { if (!ring.isConnected) document.documentElement.append(near, ring, tag); };
  const place = (d, el) => { if (!el?.isConnected) { d.style.display = 'none'; return null; } const r = el.getBoundingClientRect(); Object.assign(d.style, { display: 'block', left: r.left - 1 + 'px', top: r.top - 1 + 'px', width: r.width + 2 + 'px', height: r.height + 2 + 'px' }); return r; };
  let frame = 0;
  function follow() {
    frame = 0; mount();
    const r = place(ring, chosen); place(near, picking && hover !== chosen ? hover : null);
    if (r) { tag.textContent = `${kind(chosen)} · ${Math.round(r.width)} × ${Math.round(r.height)}`; const below = r.bottom + 22 < innerHeight; Object.assign(tag.style, { display: 'block', left: Math.max(2, Math.min(r.left - 1, innerWidth - tag.offsetWidth - 2)) + 'px', top: (below ? r.bottom + 4 : Math.max(2, r.top - 22)) + 'px' }); }
    else tag.style.display = 'none';
    if (chosen || hover) frame = requestAnimationFrame(follow);
  }
  const redraw = () => { if (!frame) frame = requestAnimationFrame(follow); };
  const ours = el => el === ring || el === near || el === tag;
  function choose(el, why) {
    if (!el || ours(el) || el === document.documentElement || el === document.body) return;
    chosen = el; redraw(); tell({ type: 'picked', why, info: info(el) });
  }
  const target = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && !ours(el) ? el : null; };
  // While choosing, the app does not see the pointer at all: nothing is bought, sent or opened by a click meant to choose
  for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchend']) {
    addEventListener(t, e => { if (!picking) return; e.preventDefault(); e.stopImmediatePropagation(); if (t === 'click') choose(target(e), 'pointer'); }, { capture: true, passive: false });
  }
  addEventListener('pointermove', e => { if (!picking) return; const el = target(e); if (el !== hover) { hover = el; redraw(); } }, { capture: true, passive: true });
  addEventListener('pointerleave', () => { hover = null; redraw(); }, true);
  // With the keyboard: Tab goes through the app as always, Return chooses what has the focus
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && (picking || chosen)) { e.preventDefault(); e.stopImmediatePropagation(); tell({ type: 'escape' }); return; }
    // the keys of the workshop also work while the focus is in the app, but never while something is typed into it
    const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
    if (!typing && !e.altKey && !e.shiftKey) {
      const k = e.key.toLowerCase();
      if (!e.metaKey && !e.ctrlKey && (k === 'v' || k === 'b')) { e.preventDefault(); e.stopImmediatePropagation(); tell({ type: 'key', key: k }); return; }
    }
    if (!picking) return;
    if (e.key === 'Enter' || e.key === ' ') { const el = document.activeElement; if (el && el !== document.body) { e.preventDefault(); e.stopImmediatePropagation(); choose(el, 'key'); } }
  }, true);

  /* ---------- the screens: the places of the app's own bar ---------- */
  function bar() {
    const navs = [...document.querySelectorAll('nav, [role=tablist]')].filter(visible);
    for (const n of navs) {
      const l = [...n.querySelectorAll('button, a[href], [role=tab]')].filter(visible).filter(b => name(b));
      if (l.length >= 2 && l.length <= 8) return l;
    }
    return [];
  }
  let screens = [], last = '';
  function look() {
    screens = bar();
    const now = screens.map(b => ({ name: clean(b.getAttribute('aria-label')) || name(b), current: b.getAttribute('aria-current') === 'page' || b.getAttribute('aria-selected') === 'true' }));
    const bg = [document.body, document.documentElement].map(e => getComputedStyle(e).backgroundColor).find(c => c && c !== 'rgba(0, 0, 0, 0)') || '';
    const key = JSON.stringify([now, bg]); if (key !== last) { last = key; tell({ type: 'screens', screens: now, ground: bg }); }
    if (chosen && !chosen.isConnected) { chosen = null; tell({ type: 'lost' }); redraw(); }
  }
  let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(look, 160); };

  /* ---------- what the page asks ---------- */
  let live = null; const cross = document.createElement('style');
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== HOME || !e.data?.werkstatt) return;
    const m = e.data;
    if (m.type === 'pick') {
      picking = !!m.on; hover = null; redraw();
      if (picking) { cross.textContent = '*{cursor:crosshair!important}'; document.head.append(cross); } else cross.remove();
    }
    else if (m.type === 'palette') { palette = (m.names || []).filter(n => /^[\w-]{1,60}$/.test(n)); }
    else if (m.type === 'clear') { chosen = null; redraw(); }
    else if (m.type === 'layer') { const el = m.from === 'chain' ? path[m.index] : children[m.index]; if (el) choose(el, 'layer'); }
    else if (m.type === 'go') { const b = screens[m.index]; if (b) { const was = picking; picking = false; b.click(); picking = was; chosen = null; redraw(); later(); } }
    // while typing: the chosen element shows the new words at once. The file decides after the next reload
    else if (m.type === 'text' && chosen && clean(m.from) && clean(m.to)) {
      for (const n of [chosen, ...chosen.querySelectorAll('*')]) {
        for (const t of n.childNodes) if (t.nodeType === 3 && clean(t.textContent) === m.from) t.textContent = t.textContent.replace(m.from, m.to);
        for (const a of ['aria-label', 'placeholder', 'title']) if (clean(n.getAttribute(a)) === m.from) n.setAttribute(a, m.to);
      }
      m.from = m.to; redraw();
    }
    // while a colour is moved: laid over the app in the same order as its CSS, so dark still wins over light
    else if (m.type === 'colors') {
      if (!live) { live = document.createElement('style'); live.id = 'station-live'; }
      const ok = v => /^#[0-9a-f]{6}$/i.test(v), part = mode => (m.list || []).filter(c => /^[\w-]{1,60}$/.test(c.name) && ok(c[mode])).map(c => `--${c.name}:${c[mode]}`).join(';');
      live.textContent = `:root{${part('light')}}.dark{${part('dark')}}`; document.head.append(live); redraw();
    }
    // after a reload: the element that shows these words again
    else if (m.type === 'find') {
      const want = clean(m.text);
      const seen = el => { const r = el.getBoundingClientRect(), x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)), top = document.elementFromPoint(x, y); return !!top && (el === top || el.contains(top) || top.contains(el)); };
      const all = [...document.querySelectorAll('body *')].filter(el => !ours(el) && visible(el) && (own(el) === want || clean(el.getAttribute('aria-label')) === want) && seen(el));
      if (all.length) choose(all.at(-1), 'find');
    }
  });

  const start = () => {
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'class'] });
    addEventListener('resize', redraw); addEventListener('scroll', redraw, true);
    look(); tell({ type: 'ready', title: document.title });
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => setTimeout(start, 60)); else setTimeout(start, 60);
})();
