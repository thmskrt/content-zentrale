// The Engine page: what the engine is taught, once for all channels, because they are one brand. On the left its parts, each with what is there and what is missing, beside them the one that is open.
// One says how it shall be, shows it pieces, and sees which rules have come out of that.
// Everything lies on the Mac (main/engine/parts/teach.js), the page only shows it and sends every change right away.

// What the engine has learned: { look, voice, … }, asked for when somebody needs it. The Mac keeps one record under this name, whichever own channel somebody means
const BRAND = 'alle'; S.style = {};
let askedStyle = false;
const styleOf = c => { if (c && !c.own) return {}; if (!S.style.words && canEngine() && !askedStyle) { askedStyle = true; engine('teach', 'get', BRAND).then(x => { S.style = x; draw(); }, () => { askedStyle = false; }); } return S.style; };
// The part of the page a job belongs to, for whoever comes from the list of what is being worked on (openErrand in ui.js)
const enginePart = j => ({ lernen: 'rules', probe: 'probe' })[j?.kind] || 'feed';
// news: a rule has been proposed. It is said wherever the person is right now, unless they are looking at it. The page opens there the next time
zentrale.on('style', x => {
  S.style = x; const o = x.news && x.offers.find(o => o.id === x.news), at = S.at[BRAND], there = S.tab === BRAND && here().v === 'engine';
  if (o && !(there && at.part === 'rules')) { if (at && !there) at.part = 'rules'; toast(`Neuer Vorschlag unter „Engine“: ${o.text.length > 48 ? o.text.slice(0, 46).trim() + '…' : o.text}`); } draw();
});

Object.assign(ICONS, { 'globe-simple': 'M128,20A108,108,0,1,0,236,128,108.12,108.12,0,0,0,128,20Zm83.13,96H179.56a144.3,144.3,0,0,0-21.35-66.36A84.22,84.22,0,0,1,211.13,116ZM128,207c-9.36-10.81-24.46-33.13-27.45-67h54.94a119.74,119.74,0,0,1-17.11,52.77A108.61,108.61,0,0,1,128,207Zm-27.45-91a119.74,119.74,0,0,1,17.11-52.77A108.61,108.61,0,0,1,128,49c9.36,10.81,24.46,33.13,27.45,67ZM97.79,49.64A144.3,144.3,0,0,0,76.44,116H44.87A84.22,84.22,0,0,1,97.79,49.64ZM44.87,140H76.44a144.3,144.3,0,0,0,21.35,66.36A84.22,84.22,0,0,1,44.87,140Zm113.34,66.36A144.3,144.3,0,0,0,179.56,140h31.57A84.22,84.22,0,0,1,158.21,206.36Z' });

const EnginePage = (() => {
const AREA = { titel: 'Titel', verpackung: 'Thumbnail', skript: 'Skript', stimme: 'Stimme', schnitt: 'Szenen' }, areas = l => !l?.length ? 'Überall' : l.length === 4 ? `Überall außer ${AREA[Object.keys(AREA).find(p => !l.includes(p))]}` : l.map(p => AREA[p]).join(', ');
// The questions stand in the empty fields. They ask, they do not suggest an answer
const WORDS = {
  vibe: ['Vibe', 'Welches Gefühl bleibt, wenn das Video vorbei ist?'], who: ['Zielgruppe', 'Wer sieht zu? Denk an einen einzigen Menschen.'], tone: ['Ton', 'Wie redest du mit diesem Menschen, und wie auf keinen Fall?'], tell: ['Erzählweise', 'Womit beginnt ein Video, was hält es zusammen, wie hört es auf?'],
  never: ['Nie', 'Was darf nicht vorkommen? Eins pro Zeile.'], thumb: ['Thumbnail', 'Was ist zu sehen, wie nah, und wie viel bleibt leer?'], motion: ['Animationen', 'Was bewegt sich, wie schnell, und was bleibt still?'], speak: ['Sprechweise', 'Wie wird gesprochen? Tempo, Pausen, Nähe.'],
};

/* ---------- what is being typed ---------- */

// Kept outside of the page, so that it survives a redraw and a look at another tab. words and look: not sent yet. bag: what is about to be shown. plan: a style in a file, before the yes
const benches = {}, bench = id => benches[id] ||= { words: {}, look: {}, bag: [], text: '', like: true, note: '', rule: '', topic: null, open: null, all: false, plan: null };
const sending = {};
function send(id) {
  const b = bench(id); clearTimeout(sending[id]); for (const k of ['words', 'look']) { const x = { ...b[k] }; if (Object.keys(x).length) engine('teach', k, id, x).then(() => { for (const f in x) if (b[k][f] === x[f]) delete b[k][f]; draw(); }, say); }
}
const type = (id, k, f, v) => { bench(id)[k][f] = v; clearTimeout(sending[id]); sending[id] = setTimeout(() => send(id), 500); draw(); };
addEventListener('pagehide', () => { for (const id in benches) send(id); });

function Word({ c, k }) {
  const [label, hint] = WORDS[k], b = bench(c.id);
  return html`<div class="t-word" onBlurCapture=${() => send(c.id)}><label for=${'t-' + k}>${label}</label><${Grow} id=${'t-' + k} rows=${1} value=${b.words[k] ?? styleOf(c).words?.[k]} placeholder=${hint} onInput=${v => type(c.id, 'words', k, v)} /></div>`;
}
// A small text that is kept when one leaves it. Enter leaves it, Escape takes it back
function Line({ id, label, value, onSave, placeholder, many, cls = '' }) {
  const [t, setT] = useState(null), now = useRef(); now.current = [t, value, onSave];
  const done = () => { const [t, value, onSave] = now.current; now.current = [null]; setT(null); if (t != null && t.trim() !== (value || '').trim()) onSave(t.trim()); };
  useEffect(() => () => { const [t, value, onSave] = now.current; if (t != null && t.trim() !== (value || '').trim()) onSave(t.trim()); }, []);
  const keys = e => { if (e.key === 'Escape' && t != null) { e.stopPropagation(); now.current = [null]; setT(null); queueMicrotask(() => e.target.blur()); } if (e.key === 'Enter' && !e.isComposing && (!many || e.metaKey || e.ctrlKey)) { e.preventDefault(); e.target.blur(); } };
  return html`<div class=${'t-line ' + cls} onBlurCapture=${done} onKeyDown=${keys}><label class="sr" for=${id}>${label}</label><${Grow} id=${id} rows=${1} value=${t ?? value} placeholder=${placeholder} onInput=${v => setT(many ? v : v.replace(/\s*\n\s*/g, ' '))} /></div>`;
}

/* ---------- proposals ---------- */

const origin = o => o.why || (o.from === 'gespräch' ? o.title ? `Aus dem Gespräch über „${o.title}“` : 'Aus einem Gespräch' : 'Aus deinen Bewertungen');
function Offers({ c, l }) {
  const answer = (o, yes) => engine('teach', yes ? 'yes' : 'no', c.id, o.id).then(() => toast(yes ? 'Gilt ab jetzt' : 'Verworfen', () => please('teach', 'undecide', c.id, o)), say);
  return html`<section class="t-offers" aria-labelledby="t-h-offers"><h2 id="t-h-offers">${l.length > 1 ? 'Sollen das Regeln werden?' : 'Soll das eine Regel werden?'}</h2><ul>${l.map(o => html`<li key=${o.id}><p>${o.text}</p><span>${origin(o)}</span>
    <footer><button class="pill small" onClick=${() => answer(o, true)}>Übernehmen</button><button class="pill small ghost" onClick=${() => answer(o, false)}>Verwerfen</button><${Areas} l=${o.for} onPick=${l => please('teach', 'offer', c.id, o.id, l)} /></footer></li>`)}</ul></section>`;
}

/* ---------- where a rule applies ---------- */

function Areas({ l = [], onPick }) {
  const { open, by, close, flip, room } = usePop(), pick = p => onPick(p ? l.includes(p) ? l.filter(x => x !== p) : [...l, p] : []);
  return html`<span class="t-area" ...${room}><button type="button" class="quiet" ref=${by} aria-haspopup="dialog" aria-expanded=${open} aria-label=${`Gilt für: ${areas(l)}`} onClick=${flip}>${areas(l)}<${Icon} n="caret-down" s=${13} /></button>
    ${open && html`<${Pop} by=${by} label="Wofür gilt das?" cls="t-areas" onClose=${() => close()}>${[[null, 'Überall'], ...Object.entries(AREA)].map(([p, name], k) => html`<button key=${name} type="button" role="checkbox" data-first=${k === 0 ? '' : null} aria-checked=${p ? l.includes(p) : !l.length} onClick=${() => pick(p)}><${Icon} n="check" s=${16} />${name}</button>`)}</${Pop}>`}</span>`;
}

/* ---------- pieces ---------- */

const isLink = t => /^(https?:\/\/|www\.)\S+$/i.test(t.trim()), isWords = f => /^text\//.test(f.type) || /\.(txt|md|markdown|srt|vtt|fountain|csv|json|html?)$/i.test(f.name), wordsOf = t => { const n = wordsIn(t); return `${num(n)} ${n === 1 ? 'Wort' : 'Wörter'}`; };
const seen = new Map(); // pictures of the pieces, by id
function PiecePic({ c, p }) {
  const [url, setUrl] = useState(seen.get(p.id) || null);
  useEffect(() => { if (url || !p.file || p.kind === 'pdf') return; let off = false; engine('teach', 'picture', c.id, p.id).then(b => { if (!b) return; const u = URL.createObjectURL(new Blob([b])); seen.set(p.id, u); if (!off) setUrl(u); }, () => {}); return () => { off = true; }; }, [p.id, p.file]);
  return html`<span class="t-pic">${url ? html`<img src=${url} alt="" draggable=${false} />` : html`<${Icon} n=${{ bild: 'image', pdf: 'file-pdf', text: 'file-text' }[p.kind] || 'globe-simple'} s=${24} />`}</span>`;
}
// Any picture the window can show becomes a JPEG of a sensible size, the Mac itself only knows PNG and JPEG
async function smaller(file, side = 2000) {
  const i = await createImageBitmap(file), f = Math.min(1, side / Math.max(i.width, i.height)), e = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(i.width * f)), height: Math.max(1, Math.round(i.height * f)) }), g = e.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, e.width, e.height); g.drawImage(i, 0, 0, e.width, e.height); i.close(); return new Promise((ok, no) => e.toBlob(b => b ? ok(b) : no(new Error('empty')), 'image/jpeg', .88));
}
const bag = (c, x) => { const b = bench(c.id); b.bag = [...b.bag, { id: uid(), ...x }]; draw(); }, unbag = (c, x) => { const b = bench(c.id); b.bag = b.bag.filter(y => y !== x); if (x.pic) URL.revokeObjectURL(x.pic); draw(); };
// A text is either a style somebody has written down, then it is asked about first, or a piece like any other
async function bringText(c, text, name) {
  const s = await engine('teach', 'file', c.id, text).catch(() => null); if (!s) { bag(c, { kind: 'text', text, name: name || text.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0, 80), title: name || '' }); return; }
  bench(c.id).plan = { text, name, s }; draw(); reveal('#t-plan');
}
async function bringFiles(c, files) {
  openPart('feed'); const odd = [];
  for (const f of files) try {
    if (/^image\//.test(f.type)) { const b = await smaller(f); bag(c, { kind: 'bild', blob: b, pic: URL.createObjectURL(b), name: f.name || 'Bild' }); }
    else if (f.type === 'application/pdf') bag(c, { kind: 'pdf', blob: f, name: f.name, title: f.name.replace(/\.pdf$/i, '') });
    else if (isWords(f)) await bringText(c, await f.text(), f.name.replace(/\.\w+$/, '')); else throw 0;
  } catch { odd.push(f.name); }
  if (odd.length) toast(odd.length > 1 ? `${odd.length} Dateien kann ich nicht lesen. Speichere sie als PDF, Text oder Bild.` : `„${odd[0]}“ kann ich nicht lesen. Speichere es als PDF, Text oder Bild.`);
  reach();
}
// Opens a part. Whoever stands further down than its beginning is taken up there
function openPart(id) { const h = here(); if (h.part === id) return; h.part = id; draw(); const m = document.getElementById('main'), e = document.querySelector('.t-desk'); if (m && e) m.scrollTop = Math.min(m.scrollTop, Math.max(0, m.scrollTop + e.getBoundingClientRect().top - m.getBoundingClientRect().top - 24)); }
// Only the page scrolls. scrollIntoView would push the whole window up as well
const reveal = (sel, then) => requestAnimationFrame(() => { const e = document.querySelector(sel), m = document.getElementById('main'); if (!e || !m) return; const r = e.getBoundingClientRect(), q = m.getBoundingClientRect(); if (r.top < q.top + 20 || r.bottom > q.bottom - 20) m.scrollTo({ top: m.scrollTop + r.top - q.top - Math.max(24, (q.height - r.height) / 2), behavior: calm.matches ? 'auto' : 'smooth' }); then?.(); });
const reach = () => reveal('.t-give.full', () => document.getElementById('t-note')?.focus({ preventScroll: true }));
function bringPaste(c, text) { openPart('feed'); const l = text.trim().split(/\s*\n\s*/); if (l.length && l.length <= 20 && l.every(isLink)) { for (const url of l) bag(c, { kind: 'link', url: url.trim(), name: url.trim().replace(/^https?:\/\/(www\.)?/i, '') }); return reach(); } return bringText(c, text).then(reach); }

function Give({ c, empty }) {
  const b = bench(c.id), pick = useRef(), [busy, setBusy] = useState(false), full = b.bag.length > 0 || !!b.text.trim();
  const give = async e => {
    e?.preventDefault(); if (busy) return; setBusy(true); if (b.text.trim()) { const t = b.text; b.text = ''; await bringPaste(c, t); } const { like, note } = b, had = [];
    for (const x of [...b.bag]) try { const r = await engine('teach', 'feed', c.id, { like, note, title: x.title, ...(x.url ? { url: x.url } : x.blob ? { bytes: new Uint8Array(await x.blob.arrayBuffer()) } : { text: x.text }) }); if (r.same) had.push(x.name); unbag(c, x); } catch (e) { say(e); break; }
    if (!b.bag.length) { b.note = ''; b.like = true; } if (had.length) toast(had.length > 1 ? `${had.length} davon kennt die Engine schon.` : `„${had[0]}“ kennt die Engine schon.`); setBusy(false);
  };
  const paste = e => { const t = e.clipboardData.getData('text/plain'); if (e.clipboardData.files.length || !(t.length > 400 || t.trim().split('\n').length > 3)) return; e.preventDefault(); e.stopPropagation(); bringPaste(c, t); };
  return html`<form class=${'t-give' + (full ? ' full' : '')} onSubmit=${give}>
    <div class="t-in" onPaste=${paste}><label class="sr" for="t-give">Link oder Text</label><${Grow} id="t-give" rows=${1} value=${b.text} placeholder=${b.bag.length ? 'Noch etwas dazu' : 'Link oder Text einfügen, Dateien einfach auf die Seite ziehen'} onInput=${v => { b.text = v; draw(); }} />
      <button type="button" class="round" aria-label="Dateien wählen" title="Dateien wählen" onClick=${() => pick.current.click()}><${Icon} n="upload-simple" s=${20} /></button><input ref=${pick} type="file" multiple class="sr" tabindex="-1" aria-hidden="true" accept="image/*,.pdf,.txt,.md,.markdown,.srt,.vtt,.fountain,.html" onChange=${e => { bringFiles(c, [...e.currentTarget.files]); e.currentTarget.value = ''; }} /></div>
    ${b.bag.length > 0 && html`<ul class="t-bag">${b.bag.map(x => html`<li key=${x.id}>${x.pic ? html`<img src=${x.pic} alt=${x.name} title=${x.name} />` : html`<span><${Icon} n=${{ pdf: 'file-pdf', text: 'file-text' }[x.kind] || 'globe-simple'} s=${18} /><b>${x.name}</b>${x.text && html`<em>${wordsOf(x.text)}</em>`}</span>`}<button type="button" aria-label=${`„${x.name}“ weglassen`} title="Weglassen" onClick=${() => unbag(c, x)}><${Icon} n="x" s=${12} /></button></li>`)}</ul>`}
    ${full && html`<footer><${Seg} label="Soll es so werden?" value=${b.like ? 'ja' : 'nein'} options=${[['ja', 'So ja'], ['nein', 'So nicht']]} onPick=${v => { b.like = v === 'ja'; draw(); }} />
      <label class="sr" for="t-note">Worauf kommt es dir an?</label><input id="t-note" autocomplete="off" maxlength="1000" placeholder=${b.like ? 'Was daran gefällt dir? Kann leer bleiben.' : 'Was daran stört dich? Kann leer bleiben.'} value=${b.note} onInput=${e => { b.note = e.currentTarget.value; draw(); }} />
      <button class="pill" disabled=${busy}>Zeigen</button></footer>`}
  </form>${empty && !full && html`<p class="hint">Skripte, Bilder, PDFs, Seiten, Videos: Die Engine liest jedes Stück einmal und schreibt auf, was sie daraus für deinen Stil mitnimmt. Von fremden YouTube-Videos sieht sie Titel, Bild und Zahlen, den Text dazu fügst du selbst ein.</p>`}`;
}

// A style in a file: what would come in, before it does
function Plan({ c }) {
  const b = bench(c.id), { s, text, name } = b.plan, away = () => { b.plan = null; draw(); }, fills = Object.keys(s.words).map(k => WORDS[k][0]), looks = Object.keys(s.look).length, n = s.rules.length, langs = new Map(styleOf(c).langs), new_ = [...fills, looks && 'Schrift und Farben', s.lang && `Sprache ${langs.get(s.lang)}`, n && (n > 1 ? `${n} Regeln` : 'eine Regel')].filter(Boolean);
  const fill = () => engine('teach', 'fill', c.id, text).then(was => { away(); if (was) toast('Eingetragen', () => please('teach', 'unfill', c.id, was)); }, say);
  return html`<div class="t-plan" id="t-plan" role="group" aria-label="Stil eintragen"><h3>${new_.length ? `${name ? `In „${name}“` : 'In diesem Text'} steht, wie deine Videos sein sollen.` : 'Das alles steht hier schon.'}</h3>
    ${new_.length > 0 && html`<p>Neu dabei: ${new_.join(', ')}.</p>`}${s.kept.length > 0 && html`<p>Dein Text bleibt stehen bei: ${s.kept.map(k => WORDS[k][0]).join(', ')}.</p>`}${s.other.length > 0 && html`<p>Damit kann ich nichts anfangen: ${s.other.map(t => `„${t}“`).join(', ')}.</p>`}
    <footer>${new_.length > 0 && html`<button class="pill small" onClick=${fill}>Eintragen</button>`}<button class="pill small ghost" onClick=${() => { away(); bag(c, { kind: 'text', text, name: name || 'Text', title: name || '' }); reach(); }}>Nur als Beispiel zeigen</button><button class="quiet" onClick=${away}>Weglassen</button></footer></div>`;
}

const siteName = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const kindOf = p => p.kind === 'video' ? [p.who || 'YouTube', p.views != null && `${short(p.views)} Aufrufe`] : p.kind === 'link' ? [siteName(p.url)] : p.kind === 'pdf' ? ['PDF', p.pages > 0 && `${p.pages} ${p.pages > 1 ? 'Seiten' : 'Seite'}`] : p.kind === 'bild' ? ['Bild'] : ['Text'];
const factsOf = p => [...kindOf(p), p.words > 0 && `${num(p.words)} Wörter`, p.part && 'zum Teil gelesen'].filter(Boolean).join(', ');
function Piece({ c, p, j, open }) {
  const b = bench(c.id), put = x => please('teach', 'piece', c.id, p.id, x), flip = () => { b.open = open ? null : p.id; draw(); }, bad = j?.state === 'error', busy = j && isWorking(j), off = () => { b.open = null; engine('teach', 'unfeed', c.id, p.id).then(() => toast('Entfernt', () => please('teach', 'refeed', c.id, p.id)), say); };
  const again = () => engine('teach', 'reread', c.id, p.id).then(was => was?.takes && toast('Wird noch einmal gelesen', () => please('teach', 'unread', c.id, p.id, was)), say), mute = p.kind === 'video' || (p.kind === 'link' && bad), id = 't-p-' + p.id;
  return html`<li class=${'t-piece' + (open ? ' open' : '') + (p.like ? '' : ' no')}><button class="t-row" aria-expanded=${open} aria-controls=${id} onClick=${flip}><${PiecePic} c=${c} p=${p} /><span class="t-say"><b>${p.title}</b>${!open && html`<span class=${bad ? 'bad' : ''}>${busy ? j.state === 'running' && j.text || 'Wird gleich gelesen' : bad ? j.error.text : p.takes?.replace(/\s*\n\s*/g, ' ') || p.note || factsOf(p)}</span>`}</span>${busy && j.state === 'running' ? html`<i class="job-spin" />` : !p.like && !open && html`<em>So nicht</em>`}</button>
    ${open && html`<div class="t-more" id=${id}><p class="t-facts">${factsOf(p)}</p>
      <${Seg} label="Soll es so werden?" value=${p.like ? 'ja' : 'nein'} options=${[['ja', 'So ja'], ['nein', 'So nicht']]} onPick=${v => (v === 'ja') !== p.like && put({ like: v === 'ja' })} />
      <h4>${p.like ? 'Was dir daran gefällt' : 'Was dich daran stört'}</h4><${Line} id=${id + '-n'} label="Notiz" many value=${p.note} placeholder="Ein Satz von dir wiegt mehr als alles, was die Engine selbst bemerkt." onSave=${note => put({ note })} />
      <h4>Was die Engine mitnimmt</h4>${busy ? html`<p class="t-soft" role="status">${j.text || 'Wird gleich gelesen'}</p>` : bad && !p.takes ? html`<p class="t-soft">${j.error.text}</p>` : html`<${Line} id=${id + '-t'} label="Was die Engine mitnimmt" many value=${p.takes} placeholder=${p.read ? 'Nichts. Du kannst es selbst aufschreiben.' : 'Noch nicht gelesen. Du kannst es auch selbst aufschreiben.'} onSave=${takes => put({ takes })} />`}
      ${mute && !p.text && html`<h4>${p.kind === 'video' ? 'Was darin gesagt wird' : 'Was auf der Seite steht'}</h4><${Line} id=${id + '-s'} label="Text einfügen" many placeholder=${p.kind === 'video' ? 'Füge den Text oder die Untertitel ein, dann liest die Engine sie mit.' : 'Füge den Text hier ein.'} onSave=${text => text && put({ text })} />`}
      <footer>${!busy && html`<button class="pill small ghost" onClick=${bad ? () => please('jobs', 'again', j.id) : again}>Noch einmal lesen</button>`}${p.kind === 'video' ? html`<button class="pill small ghost" onClick=${() => zentrale.open(p.url).catch(say)}>Ansehen</button>` : html`<button class="pill small ghost" onClick=${() => please('teach', 'show', c.id, p.id)}>Im Finder zeigen</button>`}<button class="quiet" onClick=${off}>Entfernen</button></footer></div>`}</li>`;
}
const SOME = 8;
function Pieces({ c, l }) {
  const b = bench(c.id), jobs = S.jobs.filter(j => j.kind === 'stil' && j.about?.startsWith(c.id + '/')), of = p => jobs.find(j => j.about === `${c.id}/${p.id}`), waits = jobs.filter(j => j.state === 'needs'), e = waits[0]?.error, list = [...l].reverse(), some = b.all || list.length <= SOME + 2 ? list : list.slice(0, SOME);
  return html`${e && html`<div class="job stuck" role="status"><${Icon} n="warning-circle" s=${22} /><p><b>${waits.length > 1 ? `${waits.length} Beispiele werden später gelesen` : 'Wird später gelesen'}</b><span>${e.text}</span></p>${e.service && html`<button class="pill small" onClick=${() => openSheet({ type: 'connect', p: e.service })}>${e.kind === 'login' ? 'Verbinden' : 'Ansehen'}</button>`}</div>`}
    ${l.length > 0 && html`<ul class="t-pieces">${some.map(p => html`<${Piece} key=${p.id} c=${c} p=${p} j=${of(p)} open=${b.open === p.id} />`)}</ul>`}${some.length < list.length && html`<button class="quiet t-all" onClick=${() => { b.all = true; draw(); }}>Alle ${list.length} zeigen</button>`}`;
}

/* ---------- rules ---------- */

function Rules({ c, l }) {
  const b = bench(c.id), [lit, setLit] = useState(null), flash = id => { setLit(id); setTimeout(() => setLit(null), 1600); };
  const add = e => { e.preventDefault(); const text = b.rule.trim(); if (!text) return; b.rule = ''; draw(); engine('teach', 'rule', c.id, { text }).then(r => { if (r?.same) { toast('Diese Regel gibt es schon.'); flash(r.same); reveal('#t-r-' + r.same); } else if (r) flash(r.id); }, e => { b.rule = text; say(e); }); };
  const learns = S.jobs.find(j => j.kind === 'lernen' && j.about === c.id && isStuck(j));
  const off = r => engine('teach', 'unrule', c.id, r.id).then(() => toast('Regel gelöscht', () => please('teach', 'rule', c.id, r, l.indexOf(r))), say);
  return html`<form class="t-add" onSubmit=${add}><label class="sr" for="t-rule">Neue Regel</label><input id="t-rule" autocomplete="off" maxlength="300" placeholder="Neue Regel, ein Satz genügt" value=${b.rule} onInput=${e => { b.rule = e.currentTarget.value; draw(); }} /><button class="round" aria-label="Regel hinzufügen" title="Hinzufügen" disabled=${!b.rule.trim()}><${Icon} n="plus" s=${20} /></button></form>${learns && html`<div class="jobs"><${JobLine} j=${learns} /></div>`}
    ${l.length ? html`<ul class="t-rules">${[...l].reverse().map(r => html`<li key=${r.id} class=${lit === r.id ? 't-new' : null}><${Line} id=${'t-r-' + r.id} label="Regel" value=${r.text} onSave=${text => text ? please('teach', 'rule', c.id, { id: r.id, text }) : off(r)} /><${Areas} l=${r.for} onPick=${l => please('teach', 'rule', c.id, { id: r.id, for: l })} /><button class="t-x" aria-label=${`Regel „${r.text}“ löschen`} title="Löschen" onClick=${() => off(r)}><${Icon} n="x" s=${15} /></button></li>`)}</ul>`
      : html`<p class="hint">Noch keine. Schreib selbst eine, oder rede und bewerte in deinen Videos: Was sich dort wiederholt, schlägt die Engine hier vor, und erst dein Ja macht es zur Regel.</p>`}`;
}

/* ---------- a sample ---------- */

function Thumbs({ c, p }) {
  const [ask, setAsk] = useState(false), [note, setNote] = useState(''), put = (v, note) => please('teach', 'rate', c.id, p.id, v, note), tell = e => { e.preventDefault(); if (!ask) return; setAsk(false); if (note.trim()) put(-1, note.trim()); };
  return html`<span class="rate"><button aria-label="Gefällt mir" title="Gefällt mir" aria-pressed=${p.v === 1} onClick=${() => { setAsk(false); put(p.v === 1 ? 0 : 1); }}><${Icon} n=${p.v === 1 ? 'thumbs-up-fill' : 'thumbs-up'} s=${18} /></button>
    <button aria-label="Gefällt mir nicht" title="Gefällt mir nicht" aria-pressed=${p.v === -1} onClick=${() => { setNote(p.note || ''); setAsk(p.v !== -1); put(p.v === -1 ? 0 : -1); }}><${Icon} n=${p.v === -1 ? 'thumbs-down-fill' : 'thumbs-down'} s=${18} /></button>
    ${ask && html`<form onSubmit=${tell}><label class="sr" for=${'why-' + p.id}>Was stört dich?</label><input id=${'why-' + p.id} autocomplete="off" placeholder="Was stört dich?" value=${note} onInput=${e => setNote(e.currentTarget.value)} onBlur=${tell} ref=${e => e && !e.met && (e.met = true, queueMicrotask(() => e.focus()))} /></form>`}</span>`;
}
const Sample = ({ c, p, name, lang }) => html`<article><header>${name && html`<h3>${name}</h3>`}<${Thumbs} c=${c} p=${p} /></header><p class="t-text" lang=${lang}>${p.text}</p></article>`;
function Probe({ c, s }) {
  const b = bench(c.id), l = s.probes, last = l.at(-1), j = S.jobs.find(j => j.kind === 'probe' && j.about === c.id), busy = j && isWorking(j), topic = b.topic ?? last?.topic ?? '', live = j && S.live[j.id], from = busy ? last : l.at(-2), was = from?.topic === (busy ? b.asked : last?.topic) ? from : null, now = busy ? null : last, on = writes();
  // What has come in between the two, so that one sees what made the difference
  const fresh = (p, q) => p && q ? p.rules.filter(t => !q.rules.includes(t)) : [], gone = (p, q) => p && q ? q.rules.filter(t => !p.rules.includes(t)) : [];
  const go = e => { e.preventDefault(); if (!topic.trim() || busy) return; b.asked = topic.trim(); send(c.id); please('teach', 'probe', c.id, topic); };
  const plus = now && fresh(now, was), less = now && gone(now, was);
  return html`${on && html`<form class="t-add" onSubmit=${go}><label class="sr" for="t-topic">Thema für einen Absatz</label><input id="t-topic" autocomplete="off" maxlength="300" placeholder="Worum soll es gehen?" value=${topic} onInput=${e => { b.topic = e.currentTarget.value; draw(); }} /><button class="pill" disabled=${!topic.trim() || busy}>${busy ? 'Schreibt' : last && topic.trim() === last.topic ? 'Neu schreiben' : 'Schreiben'}</button></form>`}
    ${!on ? html`<div class="vox-off"><p>Verbinde Google, dann liest du hier sofort, wie ein Absatz nach deinen Regeln klingt.</p><button class="pill small" onClick=${() => openSheet({ type: 'connect', p: writerPlace() })}>Verbinden</button></div>`
      : j && isStuck(j) ? html`<div class="jobs"><${JobLine} j=${j} /></div>` : !last && !busy ? html`<p class="hint">Die Engine schreibt den Anfang eines Skripts, so wie sie deinen Stil jetzt versteht. Ändere danach etwas und vergleiche.</p>`
      : s.stale && !busy && html`<p class="t-soft t-stale">Seitdem hast du etwas geändert. Lass den Absatz neu schreiben, dann stehen beide Fassungen nebeneinander.</p>`}
    ${(last || busy) && html`<div class=${'t-pair' + (was && (now || busy) ? ' two' : '')}>${was && html`<${Sample} key=${was.id} c=${c} p=${was} lang=${s.lang} name="Davor" />`}
      ${busy ? html`<article class="now" role="status"><header>${was && html`<h3>Jetzt</h3>`}<i class="job-spin" /><button class="job-x" aria-label="Anhalten" title="Anhalten" onClick=${() => please('jobs', 'stop', j.id)}><${Icon} n="x" s=${14} /></button></header><p class="t-text" lang=${s.lang}>${live || ''}</p></article>` : html`<${Sample} key=${now.id} c=${c} p=${now} lang=${s.lang} name=${was && 'Jetzt'} />`}</div>
      ${plus?.length + less?.length > 0 && html`<p class="t-soft t-diff">${[plus.length && `Neu dabei: ${plus.map(t => `„${t}“`).join(', ')}.`, less.length && `Weg: ${less.map(t => `„${t}“`).join(', ')}.`].filter(Boolean).join(' ')}</p>`}`}`;
}

/* ---------- how it looks ---------- */

const COLOURS = [['paper', 'Grund'], ['ink', 'Schrift'], ['accent', 'Akzent']];
function Look({ c, s }) {
  const b = bench(c.id), l = { ...s.look, ...b.look }, put = (k, v) => type(c.id, 'look', k, v), i = scoped(c.id).filter(i => i.title?.trim()).at(-1), title = i?.title || c.name;
  const faces = (k, label) => html`<div class="t-faces" role="radiogroup" aria-label=${label}><h3>${label}</h3><div>${s.fonts.map(f => html`<button key=${f} type="button" role="radio" aria-checked=${l[k] === f} style=${`font-family:"${f}"`} onClick=${() => { put(k, f); send(c.id); }}>${f}</button>`)}</div></div>`;
  const pic = cls => html`<div class=${'t-look' + cls} style=${`background:${l.paper};color:${l.ink}`}><b style=${`font-family:"${l.font}"`}>${title}</b><span style=${`font-family:"${l.second}";color:${l.accent}`}>${i ? i.topic && i.topic !== title ? i.topic : c.name : 'Zweite Zeile'}</span></div>`, own = ownAll(), wide = own.some(c => PLATFORMS[c.p].wide), tall = own.some(c => !PLATFORMS[c.p].wide);
  return html`<figure class=${'t-looks' + (wide && tall ? ' both' : '')} aria-label=${`Vorschau: ${l.font} und ${l.second}`}>${wide && pic('')}${tall && pic(' tall')}</figure>
    ${faces('font', 'Hauptschrift')}${faces('second', 'Zweitschrift')}
    <div class="t-colours">${COLOURS.map(([k, name]) => html`<label key=${k}><input type="color" value=${l[k]} onInput=${e => put(k, e.currentTarget.value)} onChange=${() => send(c.id)} /><span>${name}</span></label>`)}
      <${Seg} label="Bilder" value=${l.bw ? 'sw' : 'farbe'} options=${[['sw', 'Schwarzweiß'], ['farbe', 'Farbe']]} onPick=${v => { put('bw', v === 'sw'); send(c.id); }} /></div>`;
}

/* ---------- the page ---------- */

// Whatever is dropped or pasted anywhere on the page is meant for the engine, except in a field that takes text itself
function useBring(c) {
  const [over, setOver] = useState(null);
  useEffect(() => {
    if (!c) return; let mine = false, n = 0; const has = e => !mine && !S.sheet && [...e.dataTransfer?.types || []].some(t => t === 'Files' || t === 'text/uri-list' || t === 'text/plain'), field = e => e.target.closest?.('input, textarea') && !e.dataTransfer?.types.includes('Files');
    const start = () => { mine = true; }, end = () => { mine = false; n = 0; setOver(null); }, enter = e => { if (has(e)) { n++; const r = document.getElementById('main').getBoundingClientRect(); setOver([r.left, r.top, r.width, r.height]); } }, leave = e => { if (has(e) && --n <= 0) { n = 0; setOver(null); } }, move = e => { if (has(e) && !field(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
    const drop = e => {
      if (!has(e)) return end(); const d = e.dataTransfer, files = [...d.files], url = d.getData('text/uri-list').split(/\r?\n/).find(l => /^https?:/i.test(l)), text = d.getData('text/plain'); const inside = field(e); end(); if (inside) return;
      e.preventDefault(); if (files.length) bringFiles(c, files); else if (url || text.trim()) bringPaste(c, url || text);
    };
    const paste = e => {
      if (S.sheet) return; const d = e.clipboardData, files = [...d.files], t = d.getData('text/plain'), names = !t.trim() || t.trim().split(/\r?\n/).every(l => files.some(f => f.name === l.trim())); // Finder gives the name of the file along, Word a picture of its text
      if (files.length && names) { e.preventDefault(); bringFiles(c, files); } else if (t.trim() && !e.target.closest?.('input, textarea, select')) { e.preventDefault(); bringPaste(c, t); }
    };
    const on = [['dragstart', start], ['dragend', end], ['dragenter', enter], ['dragleave', leave], ['dragover', move], ['drop', drop], ['paste', paste]]; for (const [t, f] of on) addEventListener(t, f); return () => { for (const [t, f] of on) removeEventListener(t, f); };
  }, [c?.id]);
  return over;
}
// The parts: name, and at a glance what is there and what is missing. p: how much of it is there, 0 to 1. wait: something waits for the person
const several = (n, one, many) => n === 1 ? one : `${num(n)} ${many}`, lacks = l => l.length ? `. Fehlt: ${l.join(', ')}` : '';
const STYLE = ['vibe', 'who', 'tone', 'tell', 'never'], ownAll = () => D().channels.filter(c => c.own);
const PARTS = {
  style: ['Stil', (s, no) => { const l = no(STYLE); return { p: 1 - l.length / 5, says: !l.length ? 'Alles beantwortet' : l.length === 5 ? 'Noch leer' : `${5 - l.length} von 5${lacks(l)}` }; }],
  look: ['Aussehen', (s, no) => { const l = no(['thumb', 'motion']); return { p: (3 - l.length) / 3, says: `${s.look.font}, ${s.look.bw ? 'schwarzweiß' : 'farbig'}${lacks(l)}` }; }],
  voice: ['Stimme', (s, no) => { const v = s.voice, off = v && !S.engine[Spoken.byOf(v)]?.on, l = no(['speak']); return { p: ((v ? 1 : 0) + (l.length ? 0 : 1)) / 2, wait: off, says: !v ? 'Noch keine gewählt' : off ? `${v.name}, aber ${SERVICE[Spoken.byOf(v)]} ist nicht verbunden` : v.name + lacks(l) }; }],
  rules: ['Regeln', s => { const n = s.rules.length, o = s.offers.length; return { p: n ? 1 : 0, wait: o > 0, says: [n ? several(n, 'Eine Regel', 'Regeln') : !o && 'Noch keine', o && several(o, 'ein Vorschlag wartet', 'Vorschläge warten')].filter(Boolean).join(', ').replace(/^e/, 'E') }; }],
  feed: ['Quellen', s => { const n = s.feed.length, stuck = S.jobs.filter(j => j.kind === 'stil' && isStuck(j)).length; return { p: n ? 1 : 0, wait: stuck > 0, says: !n ? 'Noch keine' : several(n, 'Ein Beispiel', 'Beispiele') + (stuck ? `, ${stuck === n ? n > 1 ? 'alle noch ungelesen' : 'noch ungelesen' : `${stuck} noch ungelesen`}` : '') }; }],
  probe: ['Probe', s => { const p = s.probes.at(-1); return { says: !p ? 'Lies, wie es klingt' : s.stale ? 'Älter als deine letzte Änderung' : p.topic }; }],
};
function Overview({ s, now }) {
  const no = l => l.filter(k => !(bench(BRAND).words[k] ?? s.words[k])?.trim()).map(k => WORDS[k][0]);
  return html`<nav class="t-nav" aria-label="Was die Engine weiß">${Object.entries(PARTS).map(([id, [name, glance]]) => { const { p, wait, says } = glance(s, no); return html`<button key=${id} class=${'t-to to-' + id} aria-current=${id === now ? 'true' : null} onClick=${() => openPart(id)}>
    ${p == null ? html`<${Icon} n="pen-nib" s=${20} />` : wait ? html`<i class="t-ring due" />` : p === 1 ? html`<${Icon} n="check-circle-fill" s=${20} />` : html`<i class="t-ring" style=${`--p:${p}`} />`}<b>${name}</b><span>${says}</span></button>`; })}</nav>`;
}
function Panel({ id, c, s }) {
  const b = bench(c.id), word = k => html`<${Word} key=${k} c=${c} k=${k} />`;
  // The voice is tried out with a sentence from a script, so the channel that has one stands in for all
  const own = ownAll(), says = id === 'voice' && (own.find(c => D().items.some(i => voiceHome(i)?.id === c.id && Secs.scriptOf(i))) || own[0]);
  return html`<section class=${`t-part of-${id}`} aria-labelledby=${'t-h-' + id}><header><h2 id=${'t-h-' + id}>${PARTS[id][0]}</h2>${id === 'probe' ? html`<${Quotas} uses=${['writer']} />` : id === 'voice' && html`<${Quotas} uses=${['gemini', 'eleven']} />`}</header><div class="t-body">${{
    style: () => html`${STYLE.map(word)}<div class="t-word t-lang"><label for="t-lang">Sprache der Videos</label><select id="t-lang" value=${s.lang} onChange=${e => please('teach', 'lang', c.id, e.currentTarget.value)}>${s.langs.map(([k, name]) => html`<option key=${k} value=${k} selected=${k === s.lang}>${name}</option>`)}</select></div>`,
    look: () => html`<${Look} c=${c} s=${s} />${word('thumb')}${word('motion')}`,
    voice: () => html`<${VoicePick} c=${says} />${word('speak')}`,
    rules: () => html`${s.offers.length > 0 && html`<${Offers} c=${c} l=${s.offers} />`}<${Rules} c=${c} l=${s.rules} />`,
    feed: () => html`${b.plan && html`<${Plan} c=${c} />`}<${Give} c=${c} empty=${!s.feed.length} /><${Pieces} c=${c} l=${s.feed} />`,
    probe: () => html`<${Probe} c=${c} s=${s} />`,
  }[id]()}</div></section>`;
}
return function EnginePage() {
  const on = canEngine(), own = on ? ownAll() : [], ok = own.length > 0, name = brandOf(own[0])?.name || own[0]?.name, c = { id: BRAND, name, own: true }, over = useBring(ok ? c : null), s = ok ? styleOf() : {}, h = here(); useEffect(() => () => { if (benches[BRAND]) send(BRAND); }, []);
  if (!on) return html`<${Start} />`;
  if (!ok) return html`<div class="page engine-page"><header class="page-head tall"><h1>Engine</h1><p>Füge zuerst einen eigenen Kanal hinzu, dann lernt die Engine hier, wie deine Videos sein sollen.</p><button class="pill" onClick=${() => MENU.tab()}>Kanal hinzufügen</button></header></div>`;
  if (!s.words) return html`<div class="page engine-page" />`; const now = h.part = PARTS[h.part] ? h.part : s.offers.length ? 'rules' : 'style';
  return html`<div class="page engine-page">
    <header class="t-head"><ul aria-label="Kanäle, für die das gilt">${own.map(c => html`<li key=${c.id} title=${tabName(c)}><${Face} c=${c} s=${64} m=${.4} /><span class="sr">${tabName(c)}</span></li>`)}</ul><div><h1>${name}</h1><p>${own.length > 1 ? 'Was die Engine hier lernt, gilt für alle deine Kanäle.' : 'Was die Engine hier lernt, gilt ab ihrem nächsten Vorschlag.'}</p></div></header>
    <div class="t-desk"><${Overview} s=${s} now=${now} /><${Panel} key=${now} id=${now} c=${c} s=${s} /></div>
    ${over && html`<div class="t-over" style=${`left:${over[0]}px;top:${over[1]}px;width:${over[2]}px;height:${over[3]}px`} aria-hidden="true"><p>Loslassen, dann sieht es die Engine</p></div>`}
  </div>`;
};
})();
