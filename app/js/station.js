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

// The last open video is also the destination of the Content button.
function ContentSummary() {
  const view = S.at[S.tab], video = view?.v === 'video' && item(view.id);
  if (video) return html`<span class="st-detail"><${Icon} n="play-fill" s=${15} /><span>Weiter mit „${video.title}“</span></span>`;
  if (S.mode === 'own' && S.own.state !== 'ok') return S.own.state === 'lost' ? 'Einträge nicht verfügbar' : 'Einträge werden geladen …';
  const ideas = D().items.filter(i => i.state === 'idea').length, work = D().items.filter(i => i.state === 'work').length;
  return html`<span class="st-detail"><${Icon} n="film-strip" s=${18} />${work} in Arbeit</span>
    <span class="st-detail"><${Icon} n="lightbulb" s=${18} />${ideas} ${ideas === 1 ? 'Idee' : 'Ideen'}</span>`;
}

function AreaTile({ a }) {
  const content = a.id === CONTENT_AREA, apps = a.id === APPS_AREA;
  const projects = apps && a.projects.map(p => p.name).join(' · ');
  const icon = content ? 'content' : apps ? 'apps' : null;
  const pending = a.open === 1 ? '1 offener Auftrag' : `${a.open} offene Aufträge`;
  return html`<button class=${'st-tile st-area' + (icon ? ' st-' + icon : '')} onClick=${() => content ? enterContent() : toWorld('area', a.id)}>
    <span class="st-symbol"><${Icon} n=${content ? 'film-strip' : apps ? 'squares-four' : 'folder-open'} s=${25} /></span>
    <span class="st-text"><h2>${a.name}</h2>${a.says && html`<span class="st-desc">${firstSentence(a.says)}</span>`}</span>
    <span class="st-details">
      ${content ? html`<${ContentSummary} />` : apps ? html`<span class="st-detail"><${Icon} n="app-window" s=${18} /><span title=${projects}>${projects || 'Noch keine Apps'}</span></span>`
        : html`<span class="st-detail"><${Icon} n="list-checks" s=${18} />${a.orders.length} ${a.orders.length === 1 ? 'Auftrag' : 'Aufträge'}</span>`}
    </span>
    <span class="st-go">
      ${a.open > 0 && html`<span class="st-pending" title=${pending}><b class="st-count">${a.open}</b> ${a.open === 1 ? 'Auftrag offen' : 'Aufträge offen'}</span>`}
      <span class="st-arrow"><${Icon} n="arrow-right" s=${20} /></span>
    </span>
  </button>`;
}

// The overview also works while a folder is missing, or when the artwork cannot load.
function hasWorkbench() {
  return !S.benchUnavailable && (!S.station || (S.station.ok && areaOf(APPS_AREA)));
}

function StationBench() {
  const ref = useRef();
  useLayoutEffect(() => {
    const fallback = () => { S.benchUnavailable = true; draw(); };
    return stationBench(ref.current, i => {
      if (i === 0) enterContent();
      else if (i === 1 && areaOf(APPS_AREA)) toWorld('area', APPS_AREA);
      else if (i === 2 && S.station?.ok) openSheet({ type: 'new', kind: 'area' });
      else { S.stationOverview = true; draw(); }
    }, fallback);
  }, []);
  return html`<section class="st-home st-bench" aria-label="Werkbank" ref=${ref}>
    <canvas class="st-machine" width="1672" height="941" aria-hidden="true" />
    <button class="st-key st-content" data-work="content">Content</button>
    <button class="st-key st-apps" data-work="apps">Apps</button>
    <button class="st-key st-new" data-work="new">Neues Programm</button>
    <button class="st-sound" aria-pressed="true" aria-label="Geräusche" title="Geräusche ein oder aus">
      <${Icon} n="speaker-high" s=${17} />
    </button>
  </section>`;
}

function StationGreeting() {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const update = () => setHour(new Date().getHours()), timer = setInterval(update, 60000);
    addEventListener('focus', update);
    return () => { clearInterval(timer); removeEventListener('focus', update); };
  }, []);
  return html`<header class="st-welcome">
    <h1>${hour < 5 || hour >= 18 ? 'Guten Abend' : hour < 12 ? 'Guten Morgen' : 'Guten Tag'}</h1>
    <p>${fFull(TODAY)} ${TODAY.getFullYear()}</p>
  </header>`;
}

function StationHome() {
  const x = S.station, content = areaOf(CONTENT_AREA) || { id: CONTENT_AREA, name: 'Content', says: 'Videos planen, produzieren und auswerten' };
  const [list, setList] = useState(() => { try { return localStorage.stationView === 'list'; } catch { return false; } });
  const switchView = next => {
    setList(next);
    try { localStorage.stationView = next ? 'list' : 'grid'; } catch { /* still works for this visit */ }
  };
  if (!S.stationOverview && hasWorkbench()) return html`<${StationBench} />`;
  return html`<div class="st-home">
    <${StationGreeting} />
    <div class="st-tools">
      <h2 id="st-areas">Arbeitsbereiche</h2>
      <div class="st-switch" role="group" aria-label="Ansicht">
        ${['Kachelansicht', 'Listenansicht'].map((name, i) => html`<button key=${name} aria-label=${name} title=${name} aria-pressed=${list === !!i} onClick=${() => switchView(!!i)}><${Icon} n=${i ? 'rows' : 'squares-four'} s=${19} /></button>`)}
      </div>
      ${x?.ok && html`<button class="st-new" onClick=${() => openSheet({ type: 'new', kind: 'area' })}><${Icon} n="plus" s=${17} />Neues Programm</button>`}
    </div>
    <div class=${'st-tiles' + (list ? ' st-rows' : '')} role="group" aria-labelledby="st-areas">
      <${AreaTile} a=${content} />
      ${x?.areas.filter(a => a.id !== CONTENT_AREA).map(a => html`<${AreaTile} key=${a.id} a=${a} />`)}
      ${!x && html`<div class="st-loading" role="status">Arbeitsbereiche werden geladen …</div>`}
      ${x && !x.ok && html`<div class="st-lost" role="status"><${Icon} n="folder-open" s=${32} /><p>Der Ordner „Central Station“ wurde nicht gefunden.</p><button onClick=${chooseFolder}>Central-Station-Ordner wählen</button></div>`}
    </div>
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
    ${!app && html`<p class="st-none">Du startest mit einem leeren Arbeitsbereich. Über Aufträge kannst du ihn ausbauen.</p>`}
    <label for="st-name">Name</label><input id="st-name" required data-focus autocomplete="off" maxlength="80" value=${s.name || ''} onInput=${e => { s.name = e.currentTarget.value; draw(); }} />
    <label for="st-purpose">Zweck <span>(optional)</span></label><textarea id="st-purpose" rows="3" maxlength="2000" value=${s.purpose || ''} onInput=${e => { s.purpose = e.currentTarget.value; }} />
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
