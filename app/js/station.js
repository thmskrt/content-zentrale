// The home page of the Central Station and its areas. Only the Mac has them (main/station.js reads and makes the folders).
// Whatever comes out of a file is put on the page as text, never as markup.

const APPS_AREA = 'app-creation-central', CONTENT_AREA = 'content-central';
let stationAsked = 0;
// Read anew every time, so that what Claude Code and Codex have changed is there
async function loadStation() {
  const n = ++stationAsked; let x;
  try { x = await zentrale.station('look'); } catch { x = { ok: false, areas: [] }; }
  if (n !== stationAsked) return; S.station = x;
  // an address that leads nowhere leads home
  if (S.world.kind === 'area' && !areaOf(S.world.id)) { S.world = { kind: 'home' }; setHash(); }
  draw();
}
const areaOf = id => S.station?.areas.find(a => a.id === id);
const stationName = () => S.world.kind === 'area' ? areaOf(S.world.id)?.name || S.world.id : 'Central Station';
const stationFails = e => toast(saidBy(e));
addEventListener('focus', () => { if (STATION && !inContent()) loadStation(); });

const firstSentence = t => (t || '').split(/(?<=[.!?])\s/)[0];
const chooseFolder = () => zentrale.station('choose').then(x => { if (x) { S.station = x; draw(); } }, stationFails);

function AreaTile({ name, says, names, open, onPick, cls = '' }) {
  return html`<button class=${'st-tile ' + cls} onClick=${onPick}><span class="st-tile-top"><h2>${name}</h2>${open > 0 && html`<b class="st-count" title=${open === 1 ? 'Ein offener Auftrag' : `${open} offene Aufträge`}>${open}</b>`}</span>
    ${says && html`<p>${firstSentence(says)}</p>`}${names?.length > 0 && html`<p class="st-names">${names.join(', ')}</p>`}</button>`;
}

function StationHome() {
  const x = S.station, content = areaOf(CONTENT_AREA);
  return html`<div class="st-home">
    <${Zeichen} size=${180} big hold follow cls="st-z" />
    <h1>Central Station</h1>
    <div class="st-tiles">
      <${AreaTile} cls="st-content" name="Content" says=${content?.says || 'Videos planen, produzieren und auswerten'} open=${content?.open} onPick=${() => enterContent()} />
      ${x?.areas.filter(a => a.id !== CONTENT_AREA).map(a => html`<${AreaTile} key=${a.id} name=${a.name} says=${a.says} open=${a.open} names=${a.id === APPS_AREA && a.projects.map(p => p.name)} onPick=${() => toWorld('area', a.id)} />`)}
      ${x?.ok && html`<button class="st-tile st-new" onClick=${() => openSheet({ type: 'new', kind: 'area' })}><${Icon} n="plus" s=${28} /><h2>Neues Programm</h2></button>`}
    </div>
    ${x && !x.ok && html`<div class="st-lost"><p>Der Ordner „Central Station“ wurde nicht gefunden.</p><button class="pill ghost" onClick=${chooseFolder}>Central-Station-Ordner wählen</button></div>`}
  </div>`;
}

// What one app, or an area without apps, has: its orders, its last commit, its folder
function Unit({ u, kind, head }) {
  const at = u.last && new Date(u.last.at);
  return html`<article class="st-unit" data-id=${u.id} tabindex="-1">
    ${head && html`<h2>${u.name}</h2>${u.says && html`<p class="st-says">${u.says}</p>`}`}
    ${u.orders.length > 0 ? html`<ul class="st-orders">${u.orders.map(o => html`<li key=${o.file}><span>${o.name}</span><em class=${o.status === 'Fertig' ? 'done' : o.status === 'Offene Frage' ? 'asks' : ''}>${o.status}</em></li>`)}</ul>`
      : html`<p class="st-none">${kind === 'area' ? 'Dieser Arbeitsbereich ist noch leer. Eine eigene Oberfläche entsteht über Aufträge, der erste gehört in orders/.' : 'Noch keine Aufträge.'}</p>`}
    <footer>${at && !isNaN(at) && html`<p class="st-commit">Letzter Commit: ${fDate(at)}, ${fTime(at)} · ${u.last.text}</p>`}<button class="pill small ghost" onClick=${() => zentrale.station('show', { kind, id: u.id }).catch(stationFails)}>Im Finder zeigen</button></footer>
  </article>`;
}

function StationArea({ a }) {
  return html`<div class="page st-page">
    <header class="page-head tall"><h1>${a.name}</h1>${a.says && html`<p>${a.says}</p>`}</header>
    ${a.projects ? html`<div class="st-list">${a.projects.map(p => html`<${Unit} key=${p.id} u=${p} kind="app" head />`)}<button class="st-tile st-new" onClick=${() => openSheet({ type: 'new', kind: 'app' })}><${Icon} n="plus" s=${24} /><h2>Neue App</h2></button></div>`
      : html`<div class="st-list"><${Unit} u=${a} kind="area" /></div>`}
  </div>`;
}

// Name and purpose of a new program or app. The button is locked while it is made
function NewSheet() {
  const s = S.sheet, app = s.kind === 'app', title = app ? 'Neue App' : 'Neues Programm';
  const make = async e => {
    e.preventDefault(); if (s.busy || !s.name?.trim()) return; s.busy = true; s.error = null; draw();
    try {
      const r = await zentrale.station('create', { kind: s.kind, name: s.name, purpose: s.purpose || '' });
      await loadStation(); if (S.sheet !== s) return;
      const after = () => {
        if (app) { const el = document.querySelector(`.st-unit[data-id="${CSS.escape(r.id)}"]`); el?.scrollIntoView({ block: 'nearest' }); el?.focus({ preventScroll: true }); }
        if (r.missing) openSheet({ type: 'missing', line: r.missing });
      };
      toWorld('area', app ? APPS_AREA : r.id, after);
    } catch (x) { s.busy = false; s.error = saidBy(x); draw(); }
  };
  return html`<${Sheet} label=${title} cls="st-sheet"><form onSubmit=${make}>
    <h2>${title}</h2>
    <label for="st-name">Name</label><input id="st-name" data-focus autocomplete="off" maxlength="80" value=${s.name || ''} onInput=${e => { s.name = e.currentTarget.value; draw(); }} />
    <label for="st-purpose">Zweck</label><textarea id="st-purpose" rows="3" maxlength="2000" value=${s.purpose || ''} onInput=${e => { s.purpose = e.currentTarget.value; }} />
    ${!app && html`<p class="st-none">Ein neues Programm ist zuerst ein leerer Arbeitsbereich.</p>`}
    ${s.error && html`<p class="st-error" role="alert">${s.error}</p>`}
    <footer><button type="submit" class="pill" disabled=${s.busy || !s.name?.trim()}>${s.busy ? 'Wird angelegt …' : 'Anlegen'}</button></footer>
  </form></${Sheet}>`;
}

function MissingSheet() {
  const { line } = S.sheet;
  return html`<${Sheet} label="Zeile im Playbook fehlt" cls="st-sheet"><h2>Angelegt, aber das Playbook ist unverändert</h2><p class="st-none">Diese Zeile fehlt im Baum von playbook.md:</p><code class="st-line">${line}</code>
    <footer><button class="pill ghost" onClick=${() => zentrale.copy(line).then(() => toast('Kopiert'), stationFails)}>Kopieren</button><button class="pill" onClick=${() => closeSheet()}>Fertig</button></footer></${Sheet}>`;
}

function StationPage() {
  useEffect(() => { loadStation(); }, [S.world.kind, S.world.id]);
  const a = S.world.kind === 'area' && areaOf(S.world.id);
  return html`<main id="main" class="station" tabindex="-1">${S.world.kind === 'home' ? html`<${StationHome} />` : a && html`<${StationArea} key=${a.id} a=${a} />`}</main>
    ${S.sheet?.type === 'new' && html`<${NewSheet} />`}${S.sheet?.type === 'missing' && html`<${MissingSheet} />`}`;
}
