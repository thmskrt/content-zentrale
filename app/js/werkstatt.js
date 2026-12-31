// The workshop of an app: on the left its screens, layers and orders, in the middle the real app running in the device, on the right
// what is chosen, below the code, the history and the errors. Only on the Mac (main/werkstatt.js reads, serves and writes).
// A change is written into the app's own source and can be taken back. Whatever comes from the app is put on the page as text.

const W = { id: null, look: null, frame: null, reloads: 0 };
const werkAsk = (what, x) => zentrale.werkstatt(what, { id: W.id, ...x });
const werkFails = e => toast(saidBy(e));
const werkProject = id => areaOf(APPS_AREA)?.projects.find(p => p.id === id);
const toWerk = id => toWorld('werk', id);

function werkReset(id) {
  Object.assign(W, { id, look: null, failed: null, ready: false, screens: [], ground: null, picked: null, match: null, key: null, draft: null, saving: false,
    errors: [], tab: null, back: null, find: null, pick: false, color: null, live: null, source: null, lang: 'de', theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' });
  try { const t = localStorage['werkTheme:' + id]; if (t === 'dark' || t === 'light') W.theme = t; } catch { /* first visit */ }
}
async function werkLoad() {
  const id = W.id;
  try { const look = await werkAsk('look'); if (W.id !== id) return; W.look = look; W.failed = null; }
  catch (e) { if (W.id !== id) return; W.failed = saidBy(e); }
  draw();
}
// The preview is loaded anew: after a change of its own, after a change from outside, or when asked
function werkReload() { W.back = W.screens.find(s => s.current)?.name || null; W.reloads++; W.ready = false; W.errors = []; draw(); }

/* ---------- talking with the app in the device ---------- */

const werkPost = x => W.frame?.contentWindow?.postMessage({ werkstatt: 1, ...x }, `zentrale://${W.id}.vorschau`);
addEventListener('message', e => {
  if (!W.id || e.origin !== `zentrale://${W.id}.vorschau` || e.source !== W.frame?.contentWindow || !e.data?.werkstatt) return;
  const m = e.data;
  if (m.type === 'ready') {
    W.ready = true; werkPost({ type: 'palette', names: (W.look?.colors || []).map(c => c.name) }); werkPost({ type: 'pick', on: W.pick });
    if (W.live) werkPost({ type: 'colors', list: W.live });
    const back = W.back ? W.screens.findIndex(s => s.name === W.back) : -1, find = W.find; W.back = null; W.find = null;
    if (back >= 0 && !W.screens[back].current) werkPost({ type: 'go', index: back });
    if (find) setTimeout(() => werkPost({ type: 'find', text: find }), back >= 0 ? 260 : 0);
  } else if (m.type === 'screens') { W.screens = Array.isArray(m.screens) ? m.screens.slice(0, 8) : []; W.ground = typeof m.ground === 'string' && /^rgba?\([\d.,\s/%]+\)$/.test(m.ground) ? m.ground : W.ground; }
  else if (m.type === 'picked') werkPicked(m.info, m.why);
  else if (m.type === 'lost') { if (W.picked) { W.picked = null; W.match = null; W.key = null; } }
  else if (m.type === 'escape') { werkClear(); W.frame?.focus(); }
  else if (m.type === 'key') { if (m.key === 'v') werkTool(true); else if (m.key === 'b') werkTool(false); }
  else if (m.type === 'error') { if (W.errors.length < 40) W.errors.push({ at: new Date(), text: String(m.message || '').slice(0, 400) }); }
  draw();
});
if (STATION) zentrale.on('werkstatt', x => { if (x?.id !== W.id || W.saving) return; werkLoad(); werkReload(); });

async function werkPicked(info, why) {
  if (!info || typeof info !== 'object') return;
  W.picked = info; W.match = null; W.key = null; W.draft = null; W.color = null; draw();
  if (why !== 'find') requestAnimationFrame(() => document.querySelector('.wk-inspect h2')?.focus({ preventScroll: true }));
  if (W.lang !== 'de' || !W.look?.texts || W.look.texts.state === 'none') return;
  const asked = info;
  try {
    const m = await werkAsk('match', { seen: info.seen });
    if (W.picked !== asked) return;
    W.match = m; if (m.found.length === 1) werkChoose(m.found[0].key);
  } catch (e) { if (W.picked === asked) W.match = { state: 'error', error: saidBy(e), found: [] }; }
  draw();
}
function werkChoose(key) {
  const f = W.match?.found.find(x => x.key === key); if (!f) return;
  W.key = key; W.draft = f.value; W.tab = 'code'; werkSource({ key });
}
function werkClear() { W.picked = null; W.match = null; W.key = null; W.draft = null; werkPost({ type: 'clear' }); draw(); }
async function werkSource(what) {
  const asked = JSON.stringify(what); W.sourceFor = asked;
  try { const s = await werkAsk('source', what); if (W.sourceFor === asked) { W.source = s; draw(); } } catch { if (W.sourceFor === asked) { W.source = null; draw(); } }
}
// Choosing and using: the choice stays when one goes back to using the app, as in a drawing program
function werkTool(on) { W.pick = on; werkPost({ type: 'pick', on }); draw(); }

/* ---------- changing ---------- */

async function werkSaveText() {
  const f = W.match?.found.find(x => x.key === W.key); if (!f || W.saving || W.draft === f.value) return;
  W.saving = true; draw();
  try {
    const c = await werkAsk('setText', { key: f.key, from: f.value, to: W.draft });
    W.find = c.to; toast('Im Code gespeichert · ' + 'src/de.ts', () => werkUndo(c.id));
    f.value = c.to; await werkLoad(); werkReload(); werkSource({ key: f.key });
  } catch (e) { toast(saidBy(e)); }
  W.saving = false; draw();
}
async function werkSaveColor(name, mode, to) {
  if (W.saving) return; W.saving = true; draw();
  try {
    const c = await werkAsk('setColor', { name, mode, from: W.look.colors.find(x => x.name === name)[mode], to });
    toast('Im Code gespeichert · src/index.css', () => werkUndo(c.id));
    W.live = null; await werkLoad(); werkReload(); werkSource({ color: name, dark: mode === 'dark' });
  } catch (e) { W.live = null; werkPost({ type: 'colors', list: [] }); toast(saidBy(e)); }
  W.saving = false; draw();
}
async function werkUndo(change) {
  if (W.saving) return; W.saving = true; draw();
  try {
    const c = await werkAsk('undo', change ? { change } : {});
    toast(c.kind === 'text' ? `Zurückgenommen · „${c.from}“ steht wieder im Code` : 'Zurückgenommen · die Farbe ist wieder ' + c.from);
    if (c.kind === 'text') { W.find = c.from; if (W.match) { const f = W.match.found.find(x => x.key === c.key); if (f) { f.value = c.from; if (W.key === c.key) W.draft = c.from; } } }
    await werkLoad(); werkReload();
  } catch (e) { toast(saidBy(e)); }
  W.saving = false; draw();
}

addEventListener('keydown', e => {
  if (S.world.kind !== 'werk' || S.sheet || e.altKey) return;
  const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); werkUndo(); return; }
  if (typing || e.metaKey || e.ctrlKey) return;
  if (e.key.toLowerCase() === 'v') { e.preventDefault(); werkTool(true); }
  else if (e.key.toLowerCase() === 'b') { e.preventDefault(); werkTool(false); }
  else if (e.key === 'Escape' && W.picked) { e.preventDefault(); werkClear(); }
});

/* ---------- the parts of the page ---------- */

const werkState = l => {
  if (!l) return ['wait', 'Wird geöffnet …'];
  if (!l.preview) return ['off', 'Keine Vorschau'];
  if (l.texts.state === 'stale') return ['warn', 'Läuft · Build älter als der Code'];
  if (l.texts.state === 'unbuilt' || l.texts.state === 'unreadable') return ['warn', 'Läuft · Texte nur als Auftrag'];
  return ['good', 'Läuft · Texte und Farben aus dem Code'];
};

function WerkBar({ p }) {
  const l = W.look, [tone, said] = werkState(l), seg = (label, list, now, set) => html`<div class="seg-ctl" role="group" aria-label=${label}><${Lens} at=${String(now)} />${list.map(([v, t, ic, key]) =>
    html`<button key=${v} aria-pressed=${now === v} title=${key ? `${t} ( ${key} )` : t} onClick=${() => set(v)}>${ic && html`<${Icon} n=${ic} s=${16} />`}${t}</button>`)}</div>`;
  return html`<header class="wk-bar">
    <button class="wk-back" onClick=${() => toWorld('area', APPS_AREA)}><${Icon} n="caret-left" s=${16} />Apps</button>
    <div class="wk-title"><h1>${p.name}</h1><span class=${'wk-state ' + tone} role="status">${said}</span></div>
    ${l?.preview && html`<div class="wk-tools">
      ${seg('Werkzeug', [[false, 'Bedienen', 'play-fill', 'B'], [true, 'Auswählen', 'target', 'V']], W.pick, werkTool)}
      ${l.settings.includes('theme') && seg('Erscheinungsbild', [['light', 'Hell'], ['dark', 'Dunkel']], W.theme, v => { W.theme = v; try { localStorage['werkTheme:' + W.id] = v; } catch { /* only for now */ } werkClear(); werkReload(); })}
      ${l.settings.includes('lang') && seg('Sprache', [['de', 'Deutsch'], ['en', 'English']], W.lang, v => { W.lang = v; werkClear(); werkReload(); })}
      <button class="round wk-again" aria-label="Vorschau neu laden" title="Vorschau neu laden" onClick=${() => { werkClear(); werkReload(); }}><${Icon} n="arrows-clockwise" s=${18} /></button>
    </div>`}
  </header>`;
}

function WerkLeft({ p }) {
  const c = W.picked, open = p.orders.filter(o => o.status !== 'Fertig');
  const layer = (from, list) => list.map((x, i) => html`<li key=${from + i}><button class=${'wk-layer' + (from === 'chain' && i === list.length - 1 ? ' on' : '')}
    style=${from === 'chain' ? `--d:${Math.min(i, 9)}` : `--d:${Math.min(c.chain.length, 9)}`} aria-current=${from === 'chain' && i === list.length - 1 ? 'true' : null}
    onClick=${() => werkPost({ type: 'layer', from, index: i })}><span class="wk-kind">${x.kind}</span><span class="wk-name">${x.name || '—'}</span></button></li>`);
  return html`<aside class="wk-left" aria-label="Aufbau der App">
    <section><h2>Bildschirme</h2>
      ${!W.look?.preview ? html`<p class="wk-none">Erscheinen, sobald die App läuft.</p>`
        : !W.ready && !W.screens.length ? html`<p class="wk-none" role="status">Wird gelesen …</p>`
        : W.screens.length ? html`<ul class="wk-screens">${W.screens.map((s, i) => html`<li key=${i}><button aria-current=${s.current ? 'page' : null} onClick=${() => { werkClear(); werkPost({ type: 'go', index: i }); }}><${Icon} n="device-mobile" s=${16} />${s.name}</button></li>`)}</ul>`
        : html`<p class="wk-none">Diese App hat keine Leiste mit Bildschirmen. Bediene sie direkt im Gerät.</p>`}
    </section>
    <section class="wk-tree"><h2>Ebenen</h2>
      ${c ? html`<ul>${layer('chain', c.chain)}${layer('kids', c.kids)}</ul>` : html`<p class="wk-none">${W.look?.preview ? 'Wähle etwas im Gerät aus, dann siehst du hier, woraus es besteht.' : 'Erscheinen, sobald die App läuft.'}</p>`}
    </section>
    <section><header><h2>Aufträge</h2><button class="wk-add" aria-label="Neuer Auftrag" title="Neuer Auftrag" onClick=${() => stationOrder('app', p)}><${Icon} n="plus" s=${16} /></button></header>
      ${p.orders.length ? html`<ul class="wk-orders">${p.orders.slice(0, 12).map(o => html`<li key=${o.file}><button onClick=${() => stationOrder('app', p, { file: o.file })}>
        <span>${o.name}</span><em class=${o.status === 'Fertig' ? 'done' : o.status === 'Offene Frage' ? 'asks' : ''}>${stationStatus(o.status)}</em></button></li>`)}</ul>`
        : html`<p class="wk-none">Noch keine Aufträge.</p>`}
      ${open.length > 0 && html`<p class="wk-count">${open.length} offen</p>`}
    </section>
  </aside>`;
}

// The device keeps its real size and is scaled into the room there is
function WerkStage({ p }) {
  const room = useRef(), l = W.look;
  useLayoutEffect(() => {
    const el = room.current; if (!el) return;
    const fit = () => { const r = el.getBoundingClientRect(); el.style.setProperty('--fit', Math.min(1, (r.height - 48) / 882, (r.width - 48) / 423).toFixed(4)); };
    const o = new ResizeObserver(fit); o.observe(el); fit(); return () => o.disconnect();
  }, [!!l?.preview]);
  if (W.failed) return html`<section class="wk-stage"><div class="wk-empty" role="alert"><${Icon} n="warning-circle" s=${34} /><h2>Die App lässt sich gerade nicht öffnen</h2><p>${W.failed}</p><button class="pill small" onClick=${werkLoad}>Erneut versuchen</button></div></section>`;
  if (!l) return html`<section class="wk-stage"><div class="wk-empty" role="status"><p>Die App wird geöffnet …</p></div></section>`;
  if (!l.preview) return html`<section class="wk-stage"><div class="wk-empty">
    <${Icon} n="device-mobile" s=${38} />
    ${l.code ? html`<h2>Für diese App gibt es noch keine Vorschau</h2><p>Die Werkstatt zeigt den fertigen Web-Build einer App aus „code/dist“. Sobald er dort liegt, läuft ${p.name} hier im Gerät.</p>
      <button class="pill small" onClick=${() => stationOrder('app', p, { name: 'Vorschau für die Werkstatt bauen', goal: 'Die App läuft in der Werkstatt der Central Station im Gerät, mit einem aktuellen Web-Build in code/dist.' })}>Vorschau als Auftrag festhalten</button>`
      : html`<h2>Hier entsteht ${p.name}</h2><p>Noch liegt kein Code im Projekt. Beschreib den ersten Bildschirm, so wie du ihn dir vorstellst. Daraus wird der erste Auftrag.</p>
      <button class="pill small" onClick=${() => stationOrder('app', p, { name: 'Erster Bildschirm' })}>Ersten Bildschirm beschreiben</button>`}
  </div></section>`;
  const q = new URLSearchParams({ lang: W.lang, n: W.reloads }); if (l.settings.includes('theme')) q.set('theme', W.theme); if (l.storage) q.set('key', l.storage);
  return html`<section class="wk-stage" ref=${room} aria-label="Vorschau">
    <div class=${'wk-device' + (W.theme === 'dark' ? ' dark' : '')} style=${W.ground ? `--ground:${W.ground}` : ''}>
      <div class="wk-screen">
        <div class="wk-status" aria-hidden="true"><b>${fTime(new Date())}</b><i class="wk-island" /><span /></div>
        <iframe key=${W.id + ':' + W.reloads + W.lang + W.theme} ref=${el => { W.frame = el; }} class=${W.ready ? 'on' : ''} title=${'Vorschau von ' + p.name}
          src=${`zentrale://${W.id}.vorschau/?${q}`} sandbox="allow-scripts allow-same-origin allow-forms" />
        <i class="wk-home" aria-hidden="true" />
      </div>
    </div>
    ${!W.ready && html`<p class="wk-loading" role="status">Die App startet …</p>`}
  </section>`;
}

const werkSwatch = (c, mode) => html`<i class="wk-swatch" style=${`--c:${c[mode] || c.light}`} />`;
function WerkColors() {
  const list = W.look?.colors || []; if (!list.length) return null;
  const named = list.filter(c => c.what), rest = list.filter(c => !c.what);
  const row = c => {
    const open = W.color === c.name, label = c.what || c.name;
    const live = (mode, v) => { const now = (W.live || list.map(x => ({ name: x.name, light: x.light, dark: x.dark }))).map(x => x.name === c.name ? { ...x, [mode]: v } : x); W.live = now; werkPost({ type: 'colors', list: now }); };
    return html`<li key=${c.name} class=${open ? 'open' : ''}>
      <button class="wk-color" aria-expanded=${open} onClick=${() => { W.color = open ? null : c.name; if (!open) { W.tab = 'code'; werkSource({ color: c.name, dark: W.theme === 'dark' && !!c.dark }); } draw(); }}>
        <span class="wk-pair">${werkSwatch(c, 'light')}${c.dark && werkSwatch(c, 'dark')}</span><span class="wk-name">${label}</span><code>${(W.theme === 'dark' && c.dark) || c.light}</code></button>
      ${open && html`<div class="wk-pick">${[['light', 'Hell'], ['dark', 'Dunkel']].filter(([m]) => c[m]).map(([m, t]) => html`<label key=${m}>
        <input type="color" value=${c[m].length === 4 ? '#' + [...c[m].slice(1)].map(h => h + h).join('') : c[m]} disabled=${W.saving} onInput=${e => live(m, e.currentTarget.value)} onChange=${e => werkSaveColor(c.name, m, e.currentTarget.value)} />
        <span>${t}</span><code>${c[m]}</code></label>`)}
        <p class="wk-none">Gilt überall in der App, wo diese Farbe benutzt wird${c.what ? ', und steht so auch in der Beschreibung' : ''}.</p></div>`}
    </li>`;
  };
  return html`<section class="wk-palette"><h3>Farben der App</h3><ul>${named.map(row)}</ul>
    ${rest.length > 0 && html`<details><summary>Weitere Farben (${rest.length})</summary><ul>${rest.map(row)}</ul></details>`}</section>`;
}

function WerkText() {
  const m = W.match, c = W.picked;
  if (W.lang !== 'de') return html`<section><h3>Text</h3><p class="wk-none">Texte änderst du auf Deutsch. Die englischen stehen direkt im Code.</p><button class="pill small ghost" onClick=${() => { W.lang = 'de'; werkClear(); werkReload(); }}>Auf Deutsch umschalten</button></section>`;
  if (!c.seen.length) return null;
  if (!m) return html`<section><h3>Text</h3><p class="wk-none" role="status">Wird im Code gesucht …</p></section>`;
  if (m.state === 'error') return html`<section><h3>Text</h3><p class="wk-none" role="alert">${m.error}</p></section>`;
  if (!m.found.length) return html`<section><h3>Text</h3><p class="wk-none">„${c.seen[0].value.slice(0, 80)}“ steht nicht in der Textliste der App. Beschreib die Änderung unten als Auftrag.</p></section>`;
  if (!W.key) return html`<section><h3>Welcher Text ist gemeint?</h3><p class="wk-none">Derselbe Text steht mehrmals im Code, jeweils für etwas anderes.</p>
    <ul class="wk-choices">${m.found.map(f => html`<li key=${f.key}><button onClick=${() => { werkChoose(f.key); draw(); }}><span>„${f.value}“</span><small>im Code „${f.key}“ · ${f.uses.length === 1 ? '1 Stelle' : f.uses.length + ' Stellen'}</small></button></li>`)}</ul></section>`;
  const f = m.found.find(x => x.key === W.key), changed = W.draft !== f.value, bad = W.draft != null && f.slots.join() !== [...W.draft.matchAll(/\{(\w+)\}/g)].map(x => x[1]).sort().join();
  const type = e => { const was = W.draft; W.draft = e.currentTarget.value; if (!f.slots.length) werkPost({ type: 'text', from: was, to: W.draft }); draw(); };
  return html`<section><h3><label for="wk-text">Text</label></h3>
    <textarea id="wk-text" rows=${Math.min(5, Math.max(2, Math.ceil(W.draft.length / 30)))} maxlength="600" value=${W.draft} disabled=${W.saving} onInput=${type}
      onKeyDown=${e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (!bad) werkSaveText(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (changed) { werkPost({ type: 'text', from: W.draft, to: f.value }); W.draft = f.value; draw(); } else werkClear(); } }} />
    ${f.slots.length > 0 && html`<p class=${'wk-slots' + (bad ? ' bad' : '')}>${f.slots.map(s => html`<code key=${s}>{${s}}</code>`)} ${bad ? 'muss genau so bleiben, die App füllt es selbst.' : 'füllt die App selbst, zum Beispiel mit einer Zahl.'}</p>`}
    <p class="wk-none">Gilt überall, wo die App diesen Text zeigt${f.uses.length ? ` · ${f.uses.length === 1 ? '1 Stelle' : f.uses.length + ' Stellen'} im Code` : ''}.${m.state === 'stale' ? ' Neue Texte erscheinen erst nach dem nächsten Build.' : ''}</p>
    <footer><button class="pill small" disabled=${!changed || bad || W.saving} onClick=${werkSaveText} title="Übernehmen ( ⌘ Return )">${W.saving ? 'Wird gespeichert …' : 'Übernehmen'}</button>
      ${changed && html`<button class="quiet" onClick=${() => { werkPost({ type: 'text', from: W.draft, to: f.value }); W.draft = f.value; draw(); }}>Verwerfen</button>`}
      ${m.found.length > 1 && html`<button class="quiet" onClick=${() => { W.key = null; draw(); }}>Anderen wählen</button>`}</footer>
  </section>`;
}

function WerkInspect({ p }) {
  const c = W.picked, l = W.look;
  const where = c && [W.screens.find(s => s.current)?.name && 'Bildschirm: ' + W.screens.find(s => s.current).name, `Ausgewählt: ${c.kind}${c.name ? ` „${c.name.slice(0, 80)}“` : ''}`, W.key && `Text im Code: „${W.key}“ in src/de.ts`].filter(Boolean).join('\n');
  return html`<aside class="wk-right wk-inspect" aria-label="Eigenschaften">
    ${!l?.preview ? html`<section><h2 tabindex="-1">${p.name}</h2>${p.says ? html`<p class="wk-says">${p.says}</p>` : html`<p class="wk-none">Noch ohne Beschreibung.</p>`}</section>`
      : !c ? html`<section><h2 tabindex="-1">Nichts ausgewählt</h2><p class="wk-none">${W.pick ? 'Klick auf etwas in der App.' : 'Schalte oben auf „Auswählen“ ( V ) und klick auf etwas in der App.'} Dann kannst du Text und Farben direkt ändern.</p></section>`
      : html`<section class="wk-head"><small>${c.kind}</small><h2 tabindex="-1">${c.name || 'Ohne Text'}</h2>
          <p class="wk-measure">${c.size.w} × ${c.size.h} Punkte${c.font ? ` · Schrift ${Math.round(c.font.size)} pt, ${c.font.weight >= 650 ? 'fett' : c.font.weight >= 550 ? 'halbfett' : 'normal'}` : ''}${c.radius ? ` · Ecken ${Math.round(c.radius)}` : ''}</p>
          <button class="wk-x" aria-label="Auswahl aufheben" title="Auswahl aufheben ( Esc )" onClick=${werkClear}><${Icon} n="x" s=${14} /></button></section>
        <${WerkText} />
        ${c.uses.length > 0 && html`<section><h3>Farben hier</h3><ul class="wk-uses">${c.uses.map(u => { const col = l.colors.find(x => x.name === u.name); return col && html`<li key=${u.role + u.name}><button onClick=${() => { W.color = u.name; draw(); requestAnimationFrame(() => document.querySelector('.wk-palette li.open')?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' })); }}>
          ${werkSwatch(col, W.theme === 'dark' && col.dark ? 'dark' : 'light')}<span>${u.role}</span><span class="wk-name">${col.what || col.name}</span></button></li>`; })}</ul></section>`}
        <section class="wk-ask"><h3>Etwas anderes ändern?</h3><p class="wk-none">Beschreib es in deinen Worten. Der Auftrag merkt sich, worauf du gezeigt hast.</p>
          <button class="pill small ghost" onClick=${() => stationOrder('app', p, { where })}><${Icon} n="list-checks" s=${16} />Als Auftrag festhalten</button></section>`}
    ${l?.preview && html`<${WerkColors} />`}
  </aside>`;
}

function WerkDock({ p }) {
  const h = W.look?.history || [], tabs = [['code', 'Code', 'file-text'], ['verlauf', 'Verlauf', 'clock-counter-clockwise'], ['fehler', W.errors.length ? `Fehler (${W.errors.length})` : 'Fehler', 'warning-circle']];
  const s = W.source, f = W.match?.found.find(x => x.key === W.key);
  const say = c => c.kind === 'text' ? html`Text <b>„${c.from}“</b> → <b>„${c.to}“</b>` : html`Farbe <b>${c.what || c.name}</b> (${c.mode === 'dark' ? 'dunkel' : 'hell'}) <code>${c.from}</code> → <code>${c.to}</code>`;
  return html`<section class="wk-dock" aria-label="Code, Verlauf und Fehler">
    <div class="wk-tabs" role="tablist">${tabs.map(([k, t, ic]) => html`<button key=${k} role="tab" aria-selected=${W.tab === k} onClick=${() => { W.tab = W.tab === k ? null : k; draw(); }}><${Icon} n=${ic} s=${15} />${t}</button>`)}
      <button class="wk-finder quiet" onClick=${() => zentrale.station('show', { kind: 'code', id: p.id }).catch(stationFails)}>Code im Finder</button></div>
    ${W.tab && html`<div class="wk-panel" role="tabpanel">
      ${W.tab === 'code' && (s?.lines?.length ? html`<div class="wk-code"><p class="wk-file">${s.file} · Zeile ${s.at}</p><pre>${s.lines.map(x => html`<span key=${x.n} class=${x.n === s.at ? 'at' : ''}><i>${x.n}</i>${x.text}\n</span>`)}</pre>
          ${f?.uses.length > 0 && html`<p class="wk-file">Benutzt in ${f.uses.slice(0, 6).map(u => `${u.file} · Zeile ${u.line}`).join(', ')}${f.uses.length > 6 ? ' …' : ''}</p>`}</div>`
        : html`<p class="wk-none">Wähle einen Text oder eine Farbe, dann steht hier die Stelle im Code, die du gerade änderst.</p>`)}
      ${W.tab === 'verlauf' && (h.length ? html`<ul class="wk-history">${h.map(c => html`<li key=${c.id} class=${c.undone ? 'undone' : ''}><span>${say(c)}</span><time>${when(new Date(c.at), true)}</time>
          ${c.undone ? html`<em>Zurückgenommen</em>` : html`<button class="quiet" disabled=${W.saving} onClick=${() => werkUndo(c.id)}><${Icon} n="arrow-counter-clockwise" s=${15} />Zurücknehmen</button>`}</li>`)}</ul>`
        : html`<p class="wk-none">Noch keine Änderungen. Was du hier änderst, steht danach in dieser Liste und lässt sich zurücknehmen, auch nach einem Neustart.</p>`)}
      ${W.tab === 'fehler' && (W.errors.length ? html`<ul class="wk-errors">${W.errors.map((x, i) => html`<li key=${i}><time>${fTime(x.at)}</time><span>${x.text}</span></li>`)}</ul>`
        : html`<p class="wk-none">${W.look?.preview ? 'Keine Fehler seit dem letzten Laden.' : 'Erscheinen, sobald die App läuft.'}</p>`)}
    </div>`}
  </section>`;
}

function WerkPage({ p }) {
  useEffect(() => {
    werkReset(p.id); werkLoad(); zentrale.werkstatt('watch', { id: p.id }).catch(() => {});
    return () => { zentrale.werkstatt('unwatch', {}).catch(() => {}); W.id = null; W.frame = null; };
  }, [p.id]);
  if (W.id !== p.id) return html`<p class="wk-none" role="status">Die Werkstatt wird geöffnet …</p>`;
  return html`<div class=${'wk' + (W.pick ? ' picking' : '')}>
    <${WerkBar} p=${p} /><${WerkLeft} p=${p} /><${WerkStage} p=${p} /><${WerkInspect} p=${p} /><${WerkDock} p=${p} />
  </div>`;
}
