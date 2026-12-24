// Numbers that come from YouTube, TikTok and Instagram by themselves: joins them with the person's own entries.

S.yt = { client: false, signed: false, busy: false, trouble: null, mine: null, watched: {}, net: {}, radar: null };
const live = { days: [], net: {}, curves: new Map() };
const NETS = ['tt', 'ig'], netOf = c => S.mode === 'own' && c?.own && NETS.includes(c.p) ? S.yt.net[c.p] : null;
const isLive = c => !!(S.mode === 'own' && c?.own && (c.p === 'yt' ? c.yt && S.yt.mine?.channel.id === c.yt : c.net && netOf(c)?.mine?.channel.id === c.net));
const daysOf = c => (c.p === 'yt' ? live.days : live.net[c.p]) || [];
const plainId = (k, vid) => k + [...vid].map(x => x.charCodeAt(0).toString(36)).join('');
const plain = t => (t || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// The Mac also tells when it starts and stops fetching. Only an answer with something new in it is worked through.
const taken = {}, fresh = (k, x) => { const t = x ? JSON.stringify(x) : null; if (taken[k] === t) return false; taken[k] = t; return !!x; };
function takeYt(y) {
  S.yt = y;
  if (S.own.state === 'ok') {
    const out = [], keep = (kind, o, was) => { if (JSON.stringify(o) !== was) out.push([kind, o.id, o]); };
    // On the iPhone the entries arrive joined, only the days are missing
    const days = m => m.days.map(r => ({ ...r, d: midnight(r.d + 'T00:00') }));
    if (S.phone) { live.days = y.mine ? days(y.mine) : []; for (const p of NETS) live.net[p] = y.net[p]?.mine ? days(y.net[p].mine) : []; }
    else { if (fresh('yt', y.mine)) joinOwn(y.mine, keep); for (const p of NETS) if (fresh(p, y.net[p]?.mine)) joinNet(p, y.net[p].mine, keep); }
    for (const c of S.own.channels) if (!c.own && fresh(c.id, y.watched[c.id])) joinWatched(c, y.watched[c.id], keep);
    if (out.length && !S.phone) own.many(out);
    seriesCache.clear();
  }
  draw();
}

const byVid = c => { const m = new Map(); for (const i of S.own.items) for (const p of i.posts) if (p.ch === c.id && p.vid && !m.has(p.vid)) m.set(p.vid, i); return m; };
// The entry a published video belongs to: known already, same title, planned here for that day,
// or a clip of the same length that came out elsewhere around the same time. Only a clear match counts.
function entryFor(c, v, kind, by) {
  const known = by.get(v.vid); if (known) return known;
  const free = S.own.items.filter(x => x.kind === kind && x.state !== 'idea' && !x.posts.some(p => p.ch === c.id && p.vid)), t = plain(v.title), T = new Date(v.at);
  const named = t && free.find(x => [x.title, ...(x.titles || [])].map(plain).some(o => o === t || (kind === 'clip' && Math.min(o.length, t.length) > 9 && (o.startsWith(t + ' ') || t.startsWith(o + ' ')))));
  if (named) return named;
  const only = l => l.length === 1 ? l[0] : null, near = (p, d) => p.at && Math.abs(new Date(p.at) - T) < d * DAY;
  return only(free.filter(x => x.state === 'online' && x.posts.some(p => p.ch === c.id && near(p, 1.5)))) || (kind === 'clip' && v.dur ? only(free.filter(x => x.dur && Math.abs(x.dur - v.dur) <= 1 && x.posts.some(p => p.vid && near(p, 2)))) : null);
}
function fill(p, v, list) { p.vid = v.vid; p.at = iso(new Date(v.at)); p.auto = []; for (const [k, x] of list) if (x != null) { p[k] = Math.round(x * 100) / 100; p.auto.push(k); } }

// Words and number of videos of a channel. An answer without them changes nothing.
const told = ({ bio, count }) => ({ ...(bio != null && { bio }), ...(count != null && { count }) });

// TikTok and Instagram: account and clips. Words and pictures the person chose stay as they are.
function joinNet(p, m, keep) {
  const mine = S.own.channels.filter(c => c.own && c.p === p);
  let c = mine.find(x => x.net === m.channel.id) || mine.find(x => !x.net), was = JSON.stringify(c);
  if (!c) { const kin = S.own.channels.find(x => x.own && x.brand && !S.own.channels.some(y => y.own && y.brand === x.brand && y.p === p)); c = { id: 'k' + uid().slice(1), p, own: true, open: true, takt: 3, ...(kin && { brand: kin.brand }), n: S.own.channels.length + 1 }; S.own.channels.push(c); }
  Object.assign(c, { net: m.channel.id, name: m.channel.name, handle: m.channel.handle || c.handle, fans: m.channel.fans, ...told(m.channel), ...(m.channel.face?.id && { cover: m.channel.face.id }) }); keep('channels', c, was);
  live.net[p] = m.days.map(r => ({ ...r, d: midnight(r.d + 'T00:00') }));
  const by = byVid(c);
  for (const v of m.videos) {
    const when0 = iso(new Date(v.at)), title = v.title || `Clip vom ${fDate(v.at)}`; let i = entryFor(c, v, 'clip', by); const was = i && JSON.stringify(i);
    if (!i) { i = { id: plainId(p, v.vid), kind: 'clip', title, titles: [title], cover: null, state: 'online', posts: [], tasks: tasksFor('clip', true), premise: '', why: '', script: '', note: '', desc: '', moments: [], made: when0, home: c.id }; S.own.items.push(i); }
    let q = i.posts.find(x => x.ch === c.id); if (!q) i.posts.push(q = { ch: c.id });
    fill(q, v, [['views', v.views], ['likes', v.likes], ['stay', v.stay]]);
    i.state = 'online'; i.dur ||= v.dur; if (v.cover && (!i.cover || isDrawn(i))) setCover(i, v.cover);
    keep('items', i, was);
  }
}

function joinOwn(m, keep) {
  const mine = S.own.channels.filter(c => c.own && c.p === 'yt');
  let c = mine.find(x => x.yt === m.channel.id) || mine.find(x => !x.yt), was = JSON.stringify(c);
  if (!c) { c = { id: 'k' + uid().slice(1), p: 'yt', own: true, open: true, takt: 1, goals: { fans: 1000, hours: 8000 }, n: S.own.channels.length + 1 }; S.own.channels.push(c); }
  Object.assign(c, { yt: m.channel.id, name: m.channel.name, handle: m.channel.handle || c.handle, fans: m.channel.fans, ...told(m.channel), ...(m.channel.face?.id && { cover: m.channel.face.id }) }); keep('channels', c, was);
  live.days = m.days.map(r => ({ ...r, d: midnight(r.d + 'T00:00') }));

  const by = byVid(c);
  for (const v of m.videos) {
    const kind = v.clip ? 'clip' : 'long', when0 = iso(new Date(v.at)); let i = entryFor(c, v, kind, by);
    const was = i && JSON.stringify(i);
    if (!i) { i = { id: plainId('y', v.vid), kind, title: v.title, titles: [v.title], cover: null, state: 'online', posts: [], tasks: tasksFor(kind, true), premise: '', why: '', script: '', note: '', desc: '', moments: [], made: when0, home: c.id }; S.own.items.push(i); }
    let p = i.posts.find(x => x.ch === c.id); if (!p) i.posts.push(p = { ch: c.id });
    fill(p, v, [['views', v.views], ['likes', v.likes], ['fans', v.fans], [kind === 'clip' ? 'seen' : 'hold', v.hold], ['ctr', v.ctr]]);
    i.state = 'online'; i.dur = v.dur || i.dur;
    if (i.title !== v.title) { i.title = v.title; if (!(i.titles ||= []).includes(v.title)) i.titles.push(v.title); }
    if (v.cover && (!i.cover || isDrawn(i) || i.cover.startsWith('https:'))) setCover(i, v.cover);
    keep('items', i, was);
  }
}

// Videos of watched channels are drawn from the latest answer. Only those that became an idea are stored.
function joinWatched(c, w, keep) {
  const was = JSON.stringify(c);
  if (w.missing) { c.missing = true; keep('channels', c, was); return; }
  delete c.missing; Object.assign(c, { name: w.name, fans: w.fans, usual: w.usual, ...told(w), ...(w.face?.id && { cover: w.face.id }) }); keep('channels', c, was);
  const ids = new Set(w.videos.map(v => plainId('r', v.vid)));
  S.own.radar = S.own.radar.filter(r => r.ch !== c.id || !r.auto || r.kept || ids.has(r.id));
  for (const v of w.videos) {
    const id = plainId('r', v.vid), old = S.own.radar.find(r => r.id === id), o = { id, vid: v.vid, ch: c.id, title: v.title, cover: v.cover, at: iso(new Date(v.at)), views: v.views, auto: true };
    if (!old) S.own.radar.push(o); else { const w0 = JSON.stringify(old); Object.assign(old, o); if (old.kept) keep('radar', old, w0); }
  }
}

// The curve of one video, asked for when its page opens
function useCurve(i) {
  const vid = S.mode === 'own' && i.kind === 'long' && i.posts.find(p => p.vid)?.vid, [, set] = useState(0);
  useEffect(() => { if (!vid || live.curves.has(vid)) return; live.curves.set(vid, null); zentrale.retention(vid).then(l => { live.curves.set(vid, l?.length > 10 ? l.map(v => Math.min(1, v)) : null); set(n => n + 1); }, () => live.curves.delete(vid)); }, [vid]);
  return vid ? live.curves.get(vid) || null : null;
}

// How a channel came here: through a connection, or only added by name. { on, bad, text } or null for the examples and for other people's channels
const wayOfChannel = c => { if (S.mode !== 'own' || !c.own) return null; const y = WANTS[c.p] ? stateOf(c.p) : {}; return isLive(c) ? y.trouble?.kind === 'login' ? { bad: true, text: 'Neu anmelden' } : { on: true, text: 'Verbunden' } : y.signed && !y.mine && !y.trouble && D().channels.find(x => x.own && x.p === c.p) === c ? { on: true, text: 'Verbunden, lädt' } : { text: 'Nur hinzugefügt' }; };
const How = ({ c }) => { const w = wayOfChannel(c); return w && html`<span class=${'how' + (w.on ? ' on' : w.bad ? ' bad' : '')} title=${w.on || w.bad ? `Die Zahlen kommen über die Verbindung mit ${PLATFORMS[c.p].name}` : 'Ohne Verbindung, die Zahlen trägst du von Hand ein'}><${Icon} n=${w.on ? 'check-circle-fill' : w.bad ? 'warning-circle' : 'pencil-simple'} s=${13} />${w.text}</span>`; };

/* ---------- connection ---------- */

const say = e => toast(e.message.replace(/^Error invoking.*?Error: /, ''));
function signIn() { S.asking = true; draw(); zentrale.signIn().then(() => toast('Verbunden. Deine Zahlen werden geladen.'), e => { if (e.kind !== 'cancelled') say(e); }).finally(() => { S.asking = false; draw(); }); }
const Out2 = ({ to, children }) => html`<button type="button" class="pill small ghost" onClick=${() => zentrale.open(to).catch(say)}>${children}<${Icon} n="arrow-right" s=${16} /></button>`;
const CONSOLE = 'https://console.cloud.google.com/';

// Google wants everyone who reads their numbers with an own app to register it once. The way there, step by step.
function Connect({ onSkip }) {
  if (S.phone) return html`<${AtMac} p="yt" onSkip=${onSkip} />`;
  const file = useRef(), [over, setOver] = useState(false), y = S.yt;
  const take = async f => { if (!f) return; try { if (f.size > 1e5) throw new Error('Das ist nicht die Datei von Google. Sie heißt client_secret_….json.'); await zentrale.client(await f.text()); } catch (e) { say(e); } };
  if (y.client) return html`<section class="connect done"><${Medal}><${Mark} p="yt" s=${34} /></${Medal}><h1>Noch einmal anmelden, dann läuft es.</h1>
    <p>Dein Browser öffnet sich. Wähle dort das Konto deines Kanals und erlaube beide Zugriffe. Google warnt vor einer nicht überprüften App, das ist deine eigene: „Erweitert“ oder „Weiter“ führt dich durch. Solange dein Zugang bei Google im Testmodus ist, fragt es alle sieben Tage neu.</p>
    <footer><button class="pill" disabled=${S.asking} onClick=${signIn}>${S.asking ? 'Warte auf deinen Browser' : 'Mit Google anmelden'}</button>${S.asking && html`<button class="pill ghost" onClick=${signIn}>Browser noch einmal öffnen</button>`}<button class="quiet" onClick=${() => file.current.click()}>Andere Datei wählen</button></footer>
    <input ref=${file} type="file" accept=".json,application/json" class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { take(e.currentTarget.files[0]); e.currentTarget.value = ''; }} /></section>`;
  const steps = [
    ['Projekt anlegen', 'Melde dich mit dem Google-Konto deines Kanals an. Der Name ist egal.', CONSOLE + 'projectcreate'],
    ['YouTube-Zugriff einschalten', 'Drei Schnittstellen auf einmal: YouTube Data, YouTube Analytics und YouTube Reporting.', CONSOLE + 'flows/enableapi?apiid=youtube.googleapis.com,youtubeanalytics.googleapis.com,youtubereporting.googleapis.com'],
    ['Dich selbst eintragen', 'App-Name und deine E-Mail genügen, als Zielgruppe „Extern“. Danach unter „Zielgruppe“ deine eigene Adresse als Testnutzer hinzufügen.', CONSOLE + 'auth/overview'],
    ['Zugang erstellen', 'Anwendungstyp „Desktop-App“, dann „JSON herunterladen“.', CONSOLE + 'auth/clients/create'],
  ];
  return html`<section class="connect"><${Medal}><${Mark} p="yt" s=${24} /></${Medal}><h1>Deine Zahlen, von selbst aktuell.</h1><p>Einmal einrichten, etwa zehn Minuten. Danach holt die Zentrale alle paar Minuten den neuen Stand direkt von YouTube.</p>
    <ol>${steps.map(([t, d, to]) => html`<li key=${t}><div><h2>${t}</h2><p>${d}</p></div><${Out2} to=${to}>Öffnen</${Out2}></li>`)}
      <li class=${'drop' + (over ? ' over' : '')} onDragOver=${e => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)} onDrop=${e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}><div><h2>Datei hier ablegen</h2><p>Sie heißt client_secret_….json und bleibt verschlüsselt auf diesem Mac.</p></div>
        <button type="button" class="pill small" onClick=${() => file.current.click()}>Datei wählen</button><input ref=${file} type="file" accept=".json,application/json" class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { take(e.currentTarget.files[0]); e.currentTarget.value = ''; }} /></li></ol>
    ${onSkip && html`<button class="quiet" onClick=${onSkip}>Lieber von Hand eintragen</button>`}</section>`;
}

const ADDRESS = 'http://127.0.0.1:*/callback/', TT = 'https://developers.tiktok.com/', META = 'https://developers.facebook.com/';
const link = (p, input) => { S.asking = p; draw(); return zentrale.connect(p, input).then(() => { toast('Verbunden. Deine Zahlen werden geladen.'); return true; }, e => { if (!/Abgebrochen$/.test(e.message)) say(e); }).finally(() => { S.asking = false; draw(); }); };
const Copy = ({ text }) => html`<button type="button" class="copy" title="Kopieren" onClick=${() => zentrale.copy(text).then(() => toast('Kopiert'), say)}><code>${text}</code>Kopieren</button>`;
const NET = {
  tt: { fields: [['key', 'Client Key'], ['secret', 'Client Secret']], last: 'Schlüssel einsetzen', lastText: 'Beide stehen in deiner Sandbox unter „Credentials“. Danach öffnet sich TikTok und fragt dich einmal um Erlaubnis.',
    steps: [
      ['App mit Sandbox anlegen', 'Melde dich an und wähle „Connect an app“, der Name ist egal. Stelle oben von „Production“ auf „Sandbox“ und lege eine an. So bleibt alles bei dir und TikTok muss nichts prüfen.', TT + 'apps'],
      ['Zugriff einschalten', html`Füge das Produkt „Login Kit“ hinzu, Plattform Desktop, mit dieser Rückadresse: <${Copy} text=${ADDRESS} /> Unter „Scopes“ kommen user.info.stats und video.list dazu. Dann „Apply changes“.`],
      ['Dein Konto eintragen', 'In den Sandbox-Einstellungen unter „Target users“ dein TikTok-Konto hinzufügen. Es kann bis zu einer Stunde dauern, bis es dort steht.'],
    ] },
  ig: { fields: [['token', 'Zugangsschlüssel']], last: 'Schlüssel einsetzen', lastText: 'Meta zeigt ihn nur einmal. Er bleibt verschlüsselt auf diesem Mac.',
    steps: [
      ['Creator-Konto einschalten', 'In der Instagram-App: Einstellungen, Kontotyp und Tools, zu professionellem Konto wechseln. Kostenlos und jederzeit umkehrbar. Nur solche Konten geben Zahlen heraus.'],
      ['App bei Meta anlegen', 'Du brauchst ein Facebook-Login. Wähle den Anwendungsfall „Manage messaging & content on Instagram“ und füge darin das Recht instagram_manage_insights hinzu. Fragt Meta nach einem Unternehmensportfolio, lege dort eins an, das kostet nichts.', META + 'apps/creation/'],
      ['Schlüssel erzeugen', 'Im selben Anwendungsfall: „API setup“, dann „Generate access tokens“ und „Add account“. Nimm die Einladung auf instagram.com an, unter Einstellungen, Website-Berechtigungen, Apps und Websites, Tester-Einladungen. Danach „Generate token“.', META + 'apps/'],
    ] },
};
function ConnectNet({ p, onSkip }) {
  if (S.phone) return html`<${AtMac} p=${p} onSkip=${onSkip} />`;
  const n = NET[p], y = S.yt.net[p] || {}, name = PLATFORMS[p].name, [f, setF] = useState({}), [again, setAgain] = useState(false), full = n.fields.every(([k]) => f[k]?.trim());
  if (y.client && p === 'tt' && !again) return html`<section class="connect done"><${Medal}><${Mark} p=${p} s=${34} /></${Medal}><h1>Noch einmal erlauben, dann läuft es.</h1><p>Dein Browser öffnet sich. Melde dich mit dem Konto an, das du als „Target user“ eingetragen hast, und erlaube alle Zugriffe.</p>
    <footer><button class="pill" disabled=${S.asking === p} onClick=${() => link(p)}>${S.asking === p ? 'Warte auf deinen Browser' : 'Mit TikTok anmelden'}</button>${S.asking === p && html`<button class="pill ghost" onClick=${() => link(p)}>Browser noch einmal öffnen</button>`}<button class="quiet" onClick=${() => setAgain(true)}>Andere Schlüssel einsetzen</button></footer></section>`;
  return html`<section class="connect"><${Medal}><${Mark} p=${p} s=${24} /></${Medal}><h1>${name}, von selbst aktuell.</h1><p>Einmal einrichten, etwa ${p === 'tt' ? 'zehn' : 'fünfzehn'} Minuten. Danach holt die Zentrale alle paar Minuten Follower, Aufrufe und Likes aller Clips direkt von ${name}.</p>
    <ol>${n.steps.map(([t, d, to]) => html`<li key=${t}><div><h2>${t}</h2><p>${d}</p></div>${to && html`<${Out2} to=${to}>Öffnen</${Out2}>`}</li>`)}
      <li class="drop keys"><form onSubmit=${e => { e.preventDefault(); if (full) link(p, f); }}><h2>${n.last}</h2><p>${n.lastText}</p>
        <div>${n.fields.map(([k, t]) => html`<label key=${k} for=${'key-' + k}><span class="sr">${t}</span><input id=${'key-' + k} type="password" autocomplete="off" spellcheck=${false} placeholder=${t} value=${f[k] || ''} onInput=${e => setF({ ...f, [k]: e.currentTarget.value })} /></label>`)}<button class="pill" disabled=${!full || S.asking === p}>${S.asking === p ? (p === 'tt' ? 'Warte auf deinen Browser' : 'Wird geprüft') : 'Verbinden'}</button></div></form></li></ol>
    ${onSkip && html`<button class="quiet" onClick=${onSkip}>Lieber von Hand eintragen</button>`}</section>`;
}

const WANTS = { yt: 'Google', tt: 'TikTok', ig: 'Instagram' }, stateOf = p => p === 'yt' ? S.yt : S.yt.net[p] || {};
const renew = p => p === 'yt' ? signIn() : p === 'tt' ? link('tt') : openSheet({ type: 'connect', p, fresh: true });
// One line under the numbers: how fresh they are, or what is in the way
function Fresh({ p = 'yt' }) {
  const y = stateOf(p), m = y.mine, last = p === 'yt' && live.days.at(-1); if (!m) return null;
  const at0 = new Date(m.at), t = y.trouble;
  return html`<p class="fresh" role="status">${t ? html`<b>${t.kind === 'login' ? `${WANTS[p]} möchte, dass du dich neu ${S.phone ? 'am Mac ' : ''}anmeldest.` : t.text}</b> ` : ''}${y.busy ? 'Neue Zahlen werden geladen.' : `Abgerufen ${dayDiff(at0) === 0 ? 'heute' : when(at0).toLowerCase()} um ${fTime(at0)}.`}${last && !y.busy ? ` YouTube liefert die Tageswerte bis zum ${fDate(last.d)}.` : ''}
    ${S.phone ? null : t?.kind === 'login' ? html`<button class="pill small" disabled=${!!S.asking} onClick=${() => renew(p)}>Anmelden</button>` : html`<button class="quiet" disabled=${y.busy} onClick=${() => zentrale.sync(p)}>Aktualisieren</button>`}</p>`;
}
// One place in the list. bad: it does not work until something is done there
const LinkRow = ({ on, bad, sign, name, says, to }) => { const inner = html`<${Medal} on=${on && !bad}>${sign}</${Medal}><span><b>${name}</b><em>${says}</em></span>`; return html`<li class=${bad ? 'bad' : null}>${to ? html`<button type="button" onClick=${to}>${inner}<${Icon} n="caret-right" s=${16} /></button>` : html`<div>${inner}</div>`}</li>`; };
function ConnectSheet() {
  const p = S.sheet.p, y = p && !PLACES[p] && stateOf(p), to = s => () => { S.sheet = { ...s, back: S.sheet }; draw(); }, pick = p => to({ type: 'connect', p }), g = S.pair, off = g.trouble && g.trouble.kind !== 'offline';
  if (!p) return html`<${Sheet} label="Verbindungen" cls="connect-sheet all"><section class="connect"><h1>Verbindungen</h1><div class="groups">
    <section><h2>Kanäle</h2><ul class="links">${['yt', ...NETS].map(p => { const y = stateOf(p), bad = y.trouble?.kind === 'login'; return html`<${LinkRow} key=${p} on=${y.signed} bad=${bad} sign=${html`<${Mark} p=${p} s=${20} />`} name=${PLATFORMS[p].name} says=${bad ? 'Bitte neu anmelden' : y.signed ? y.mine ? y.mine.channel.handle || y.mine.channel.name : 'Verbunden' : 'Noch nicht verbunden'} to=${pick(p)} />`; })}
      <${LinkRow} sign=${html`<${Mark} p="sc" s=${20} />`} name="Snapchat" says="Von Hand gepflegt" /></ul><p>${SNAP}</p></section>
    ${!S.phone && html`<section><h2>Engine</h2><ul class="links"><${EngineLinks} pick=${pick} /><${ImagesLink} pick=${pick} /></ul><p>Alle Schlüssel liegen verschlüsselt auf diesem Mac.</p></section>`}
    <section class="wide"><h2>Geräte</h2><ul class="links"><${LinkRow} on=${g.on} bad=${g.on && off} sign=${html`<${Icon} n="device-mobile" s=${22} />`} name="iPhone" says=${g.on ? off ? g.trouble.text : g.at ? `Abgeglichen ${syncedAt(g.at)}` : 'Verbunden' : 'Noch nicht verbunden'} to=${to({ type: 'phone' })} /></ul></section></div></section></${Sheet}>`;
  if (p === 'bilder') return html`<${Sheet} label="Bilder" cls="connect-sheet"><${ConnectImages} /></${Sheet}>`;
  if (PLACES[p]) return html`<${Sheet} label=${PLACES[p].name} cls="connect-sheet">${p === 'abo' ? html`<${ConnectAbo} />` : html`<${ConnectPlace} key=${p} p=${p} />`}</${Sheet}>`;
  const name = y.mine?.channel.name || PLATFORMS[p].name, login = y.trouble?.kind === 'login';
  return html`<${Sheet} label=${PLATFORMS[p].name + '-Verbindung'} cls="connect-sheet">${y.signed && !S.sheet.fresh ? html`<section class="connect done"><${Medal} on=${!login}><${Mark} p=${p} s=${34} /></${Medal}><h1>${login ? `${WANTS[p]} möchte, dass du dich neu anmeldest.` : `${name} ist verbunden.`}</h1><p>${login ? 'Deine bisherigen Zahlen bleiben erhalten.' : y.trouble?.text || (p === 'yt' && y.mine?.reachOff ? `Die Klickrate fehlt noch. ${y.mine.reachOff}` : 'Die Zahlen kommen alle paar Minuten neu, solange die Zentrale läuft.')}</p>
    <footer><button class="pill" data-focus onClick=${closeSheet}>Fertig</button><button class="pill ghost" disabled=${!!S.asking} onClick=${() => renew(p)}>Neu anmelden</button><button class="quiet" onClick=${() => { (p === 'yt' ? zentrale.signOut() : zentrale.disconnect(p)).catch(say); closeSheet(); }}>Trennen</button></footer></section>` : p === 'yt' ? html`<${Connect} />` : html`<${ConnectNet} p=${p} />`}</${Sheet}>`;
}
const SNAP = 'Snapchat gibt Zahlen nur an Apps heraus, die es einzeln freischaltet. Bis dahin trägst du den Stand selbst ein.';
