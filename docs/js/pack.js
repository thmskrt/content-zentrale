// Step "Verpackung": the thumbnail and the title, and how they stand between other videos. And the text below the video, in the step "Upload".
// On the Mac with Claude the stage is the thumbnail itself. One talks about it, chooses between versions, or changes words, light and crop by hand right on it.
// What the engine does for it stands in main/engine/parts/pack.js, how it is drawn in draw/thumb.js. Without a connection the step is what it was: choose a picture, write titles.

/* ---------- choosing a picture of one's own ---------- */

// Choosing the picture happens on the stage, by button or by dropping a file on it
async function takePicture(i, f) {
  if (!f?.type.startsWith('image/')) return;
  try { const id = await storePicture(f), old = { cover: i.cover, drawn: i.drawn, base: i.base }; setCover(i, id); delete i.base; save(i); toast(old.cover && old.drawn !== old.cover ? 'Bild ersetzt' : 'Bild gewählt', () => { Object.assign(i, old); save(i); }); } catch { toast('Das Bild ließ sich nicht speichern.'); }
}
// Pictures are made small enough to load fast, then stored with the page. Without storage they stay in the entry itself.
async function storePicture(f) {
  const bmp = await createImageBitmap(f), at2 = max => { const k = Math.min(1, max / bmp.width), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c; };
  if (S.mode === 'demo') return URL.createObjectURL(f);
  if (own.assets) { const blob = await new Promise(r => at2(1600).toBlob(r, 'image/jpeg', .86)); return 'asset:' + (await own.assets.upload(blob)).id; }
  return at2(640).toDataURL('image/jpeg', .8);
}

Object.assign(ICONS, { sliders: 'M40,76H130.34a32,32,0,0,1,59.32,0H216a12,12,0,0,1,0,24H189.66a32,32,0,0,1-59.32,0H40a12,12,0,0,1,0-24ZM160,78a10,10,0,1,0,0,20a10,10,0,0,0,0-20ZM40,156H66.34a32,32,0,0,1,59.32,0H216a12,12,0,0,1,0,24H125.66a32,32,0,0,1-59.32,0H40a12,12,0,0,1,0-24ZM96,158a10,10,0,1,0,0,20a10,10,0,0,0,0-20Z' });

const { PackStep, PackStage, PicturePick, PackOffer, Describe } = (() => {
const W = i => i.kind === 'clip' ? 720 : 1280, H = i => i.kind === 'clip' ? 1280 : 720, covers = i => canEngine() ? workOf(i).covers : [];
// Whether the step is the engine's: connected, or there is something it has made
const mine = i => canEngine() && typeof Thumb === 'object' && !!(writes() || workOf(i).covers.length);
// The version that is in use. was: names its picture had before it was changed by hand
const inUse = i => { const l = i.cover ? covers(i) : []; return l.find(c => c.cover === i.cover) || l.find(c => c.was?.includes(i.cover)) || null; };
const nameOf = c => c.label || c.spec?.name || (c.own ? 'Dein Bild' : 'Fassung'), url = (c, size) => coverUrl(c, true, size);
const lookOf = i => ({ font: 'Playfair Display', ink: '#ffffff', ...(typeof styleOf === 'function' && styleOf(chan(homeOf(i))).look) });
const plain = i => ({ picture: null, crop: { zoom: 100, x: 50, y: 50, flip: false }, light: { bright: 100, contrast: 100, vignette: 0, shade: 0 }, text: { words: '', font: lookOf(i).font, size: 20, align: 'left', valign: 'middle', x: null, y: null, color: lookOf(i).ink } });
// Whether two titles tell something different, as in parts/pack.js
const tokens = t => new Set((t || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []), far = (a, b) => { const x = tokens(a), y = tokens(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n < Math.max(x.size, y.size) / 2; };

/* ---------- by hand ---------- */

// What is going on at the stage, kept with the tab: { id, tools, cid: the version that is changed, spec: how it stands right now, saw: the picture it began with, peek: a proposal somebody looks at }
const desk = i => { const h = here(); return h.pack?.id === i.id ? h.pack : (h.pack = { id: i.id }); };
function load(i, p, c) { Object.assign(p, { cid: c.id, base: c.base, spec: structuredClone(c.spec || plain(i)), saw: i.cover }); }
// Another version has come into use, by a click or in the conversation: the tools go on with that one
function follow(i, p) { const c = inUse(i); if (!c || p.busy || p.timer) return; if (c.id === p.cid) p.saw = i.cover; else if (!p.cid || i.cover !== p.saw) load(i, p, c); }
// Every change is drawn at once, and goes to the Mac when the hand rests. There the first one makes a version of its own
function edit(i, fn) {
  const p = desk(i), s = structuredClone(p.spec); fn(s); p.spec = s; draw(); clearTimeout(p.timer);
  p.timer = setTimeout(() => rest(i, p), 500);
}
// What still waits goes at once. Answers when it has arrived
function rest(i, p) { if (p.timer) { clearTimeout(p.timer); p.timer = null; const last = send(i, p); if (last) p.sent = last; } return p.sent || Promise.resolve(); }
function send(i, p) { if (p.busy) { p.more = true; return null; } p.busy = true; return bring(i, p); }
async function bring(i, p) {
  const { crop, light, text } = p.spec;
  try { p.cid = await engine('pack', 'hand', i.id, p.cid, { crop, light, text }); } catch (e) { say(e); }
  if (p.more) { p.more = false; return bring(i, p); } p.busy = false; draw();
}
const pickUp = i => { const p = desk(i), c = inUse(i); if (!c) return; delete p.peek; p.tools = true; load(i, p, c); draw(); }, putDown = i => { const p = desk(i); p.tools = false; rest(i, p); draw(); };

// The painted picture for the canvas. The last few are kept
const painted = new Map();
function paintingOf(u) { if (!painted.has(u)) { const p = fetch(u).then(r => r.ok ? r.blob() : Promise.reject(new Error('gone'))).then(createImageBitmap); p.catch(() => painted.delete(u)); painted.set(u, p); if (painted.size > 6) painted.delete(painted.keys().next().value); } return painted.get(u); }

// The thumbnail itself, live. The writing can be dragged and made larger at its corner, the picture moves when it is dragged beside it
function Canvas({ i, p }) {
  const ref = useRef(), [bmp, setBmp] = useState(null), [box, setBox] = useState(null), grip = useRef(null), w = W(i), h = H(i), s = p.spec, src = url(p.base);
  useEffect(() => { let on = true; Promise.all([paintingOf(src), Thumb.ready()]).then(([b]) => on && setBmp(b), () => on && toast('Das Bild lässt sich nicht öffnen.')); return () => { on = false; }; }, [src]);
  useEffect(() => { if (!bmp) return; const at = Thumb.draw(ref.current.getContext('2d', { willReadFrequently: true }), w, h, bmp, s); setBox(at && { ...at.box, size: at.size }); }, [bmp, s, w, h]);
  const down = e => {
    if (e.button || !bmp) return; const what = e.target.dataset.grip || 'pan', k = w / e.currentTarget.clientWidth; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
    const cut = Thumb.cut(bmp, w, h, s.crop), half = [cut.w / bmp.width * 50, cut.h / bmp.height * 50], mid = v => (v.x + v.w / 2) / bmp.width * 100; if (what === 'pan' && half[0] > 49.5 && half[1] > 49.5) return;
    grip.current = { what, k, x: e.clientX, y: e.clientY, box, half, crop: { x: s.crop.flip ? 100 - mid(cut) : mid(cut), y: (cut.y + cut.h / 2) / bmp.height * 100 }, align: s.text.align };
  };
  const move = e => {
    const g = grip.current; if (!g) return; const dx = (e.clientX - g.x) * g.k, dy = (e.clientY - g.y) * g.k, clamp = (v, a, b) => Math.min(b, Math.max(a, v)); if (!g.on && Math.hypot(dx, dy) < 4 * g.k) return; g.on = true;
    if (g.what === 'move') { const b = g.box, m = .02 * Math.min(w, h); edit(i, s => Object.assign(s.text, Thumb.hold(w, h, { ...b, x: clamp(b.x + dx, m, Math.max(m, w - m - b.w)), y: clamp(b.y + dy, m, Math.max(m, h - m - b.h)) }))); }
    else if (g.what === 'size') { const f = (g.box.w + (g.align === 'right' ? -dx : g.align === 'center' ? dx * 2 : dx)) / g.box.w; edit(i, s => { s.text.size = Math.round(clamp(g.box.size * f, 6, 60) * 10) / 10; }); }
    else edit(i, s => { s.crop.x = Math.round(clamp(g.crop.x - dx / w * g.half[0] * 2, g.half[0], 100 - g.half[0]) * 10) / 10; s.crop.y = Math.round(clamp(g.crop.y - dy / h * g.half[1] * 2, g.half[1], 100 - g.half[1]) * 10) / 10; });
  };
  const up = () => { const g = grip.current; grip.current = null; if (g?.what === 'move' && !g.on) { const e = document.getElementById('pk-words'); e?.focus(); e?.select(); } }, pc = (v, of) => `${v / of * 100}%`;
  return html`<div class=${'pk-live' + (bmp ? ' on' : '')} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${() => { grip.current = null; }}>
    <canvas ref=${ref} width=${w} height=${h} role="img" aria-label=${s.text.words ? `Thumbnail mit den Worten „${s.text.words.replace(/\s+/g, ' ')}“` : 'Thumbnail ohne Worte'} />
    ${box && html`<div class="pk-box" data-grip="move" style=${`left:${pc(box.x, w)};top:${pc(box.y, h)};width:${pc(box.w, w)};height:${pc(box.h, h)}`}><i data-grip="size" class=${s.text.align === 'right' ? 'l' : ''} /></div>`}</div>`;
}

const SPOTS = ['top', 'middle', 'bottom'].flatMap(v => ['left', 'center', 'right'].map(a => [v, a])), SAYS = { top: 'oben', middle: 'Mitte', bottom: 'unten', left: 'links', center: 'Mitte', right: 'rechts' }, TONES = { '#ffffff': 'Weiß', '#000000': 'Schwarz' };
const spotName = ([v, a]) => v === 'middle' && a === 'center' ? 'Mitte' : `${SAYS[v]} ${SAYS[a]}`;
// One of several, with the arrow keys as well
const pickBy = (n, k, cols, take) => e => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key]; if (!d) return; e.preventDefault(); const to = Math.min(n - 1, Math.max(0, k + d)); take(to); e.currentTarget.children[to]?.focus(); };
function Tools({ i, p }) {
  const { text: t, light: l, crop: c } = p.spec, put = (part, more) => edit(i, s => Object.assign(s[part], more)), look = lookOf(i), tones = [...new Set(['#ffffff', '#000000', look.ink, look.accent, t.color].filter(Boolean).map(x => x.toLowerCase()))].slice(0, 5);
  const font = Thumb.FONTS.indexOf(t.font), spot = SPOTS.findIndex(([v, a]) => v === t.valign && a === t.align), free = t.x != null || t.y != null, setFont = k => put('text', { font: Thumb.FONTS[k] }), setSpot = k => put('text', { valign: SPOTS[k][0], align: SPOTS[k][1], x: null, y: null });
  const range = (label, v, min, max, set, says = `${Math.round(v)} %`) => html`<label class="pk-r"><span>${label}</span><input type="range" min=${min} max=${max} value=${Math.round(v)} aria-valuetext=${says} onInput=${e => set(+e.currentTarget.value)} /></label>`;
  return html`<div class="pk-tools" role="group" aria-label="Von Hand ändern">
    <label class="sr" for="pk-words">Worte im Bild</label><${Grow} id="pk-words" rows=${1} value=${t.words} placeholder="Worte im Bild" onInput=${v => put('text', { words: v })} />
    <div class="pk-fonts" role="radiogroup" aria-label="Schrift" onKeyDown=${pickBy(Thumb.FONTS.length, font, 6, setFont)}>${Thumb.FONTS.map((f, k) => html`<button key=${f} role="radio" aria-checked=${k === font} tabindex=${k === font ? 0 : -1} aria-label=${f} title=${f} style=${`font-family:"${f}"`} onClick=${() => setFont(k)}>Aa</button>`)}</div>
    <div class="pk-two"><div class="pk-spot" role="radiogroup" aria-label="Platz der Worte" onKeyDown=${pickBy(9, Math.max(0, spot), 3, setSpot)}>${SPOTS.map((x, k) => html`<button key=${k} role="radio" aria-checked=${k === spot && !free} tabindex=${k === Math.max(0, spot) ? 0 : -1} aria-label=${spotName(x)} title=${spotName(x)} onClick=${() => setSpot(k)}><i /></button>`)}</div>
      <div class="pk-tones" role="radiogroup" aria-label="Farbe der Worte" onKeyDown=${pickBy(tones.length, Math.max(0, tones.indexOf(t.color)), tones.length, k => put('text', { color: tones[k] }))}>${tones.map(x => html`<button key=${x} role="radio" aria-checked=${x === t.color} tabindex=${x === t.color ? 0 : -1} aria-label=${TONES[x] || x} title=${TONES[x] || x} style=${`--c:${x}`} onClick=${() => put('text', { color: x })} />`)}</div></div>
    ${range('Größe', t.size, 6, 48, v => put('text', { size: v }))}
    ${range('Helligkeit', l.bright, 40, 160, v => put('light', { bright: v }))}
    ${range('Ausschnitt', c.zoom, 100, 220, v => put('crop', { zoom: v }))}
    <div class="pk-end"><button class="pill small glass" aria-pressed=${c.flip} onClick=${() => put('crop', { flip: !c.flip, x: 100 - c.x })}>Spiegeln</button><button class="pill small light" onClick=${() => putDown(i)}>Fertig</button></div></div>`;
}

/* ---------- the stage ---------- */

// The thumbnail as large as it gets, beside it the title it stands with, or the tools
function PackStage({ i }) {
  const on = mine(i), p = desk(i), c = inUse(i), clip = i.kind === 'clip', h = here(), asked = [i.id, writes(), S.images.on].join(); if (on) follow(i, p);
  useEffect(() => { if (canEngine()) engine('pack', 'open', i.id).catch(e => console.error(e)); }, [asked]);
  useEffect(() => { const k = e => { if (e.key === 'Escape' && !S.sheet && !e.isComposing) { const p = desk(i); if (p.tools || p.peek) { e.stopPropagation(); e.preventDefault(); p.tools = false; delete p.peek; draw(); } } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [i.id]);
  if (!on) return html`<${Stage} i=${i} work />`;
  const { at, chs } = placesOf(i), seen = p.peek && workOf(i).chats.verpackung?.find(m => m.id === p.peek)?.offer, peek = seen?.state !== 'taken' && seen, tools = p.tools && !!p.spec && !!c, live = tools || (p.spec && c?.id === p.cid && (p.busy || p.timer)), show = peek?.cover || i.cover, job = jobFor(i, 'cover');
  return html`<section class=${`stage work pack${clip ? ' clip' : ''}${tools ? ' tools' : ''}`} data-id=${i.id}>
    ${show && html`<div class="pk-ground"><${Blur} src=${url(show, show.startsWith('asset:') && 480)} /></div>`}
    <div class="pk-in"><div class="pk-frame">
      ${peek ? html`<img src=${url(peek.cover)} alt=${peek.label} draggable=${false} />`
        : i.cover ? html`<${Pic} key=${i.cover} i=${i} big />${live && html`<${Canvas} key=${i.id} i=${i} p=${p} />`}` : html`<${Plate} i=${i} />${job && isWorking(job) && html`<span class="pk-wait">Das Thumbnail entsteht</span>`}`}
      ${tools && !peek && (clip ? html`<span class="pk-ui" aria-hidden="true"><i /><i /><i /><i /><b /><b /></span>` : html`<span class="dur" aria-hidden="true">${clock(i.dur || i.target || speak(Secs.scriptOf(i)) || 600)}</span>`)}</div>
    ${tools ? html`<${Tools} i=${i} p=${p} />` : html`<div class="stage-in">
      ${peek ? html`<p class="pk-peek"><span>Vorschlag: ${peek.label}</span><button aria-label="Vorschlag schließen" title="Schließen ( Esc )" onClick=${() => { delete p.peek; draw(); }}><${Icon} n="x" s=${14} /></button></p>` : html`<div class="stage-when">${i.state === 'idea' && html`<span>Idee</span>`}${S.tab === 'alle' && html`<${Glyphs} posts=${chs.map(ch => ({ ch }))} />`}<${Termin} at=${at} ch=${chs[0]} kind=${i.kind} label="Wann es erscheint" onPick=${v => { setDate(i, chs, v); draw(); }} /></div>`}
      <h1>${i.title}</h1></div>`}</div>
    <${Scrub} i=${i} now=${h.step} onPick=${id => { h.step = id; draw(); }} />
  </section>`;
}

function PicturePick({ i }) {
  const file = useRef(), [busy, setBusy] = useState(false), on = mine(i), p = on && desk(i), take = async f => { setBusy(true); await takePicture(i, f); setBusy(false); };
  return html`<span class="pick">${on ? isDrawn(i) && !i.base && html`<span class="pick-say">Platzhalter</span>` : !i.base && html`<${Painted} i=${i} />`}
    ${on && inUse(i) && !p.tools && html`<button class="pill small glass" onClick=${() => pickUp(i)}><${Icon} n="sliders" s=${18} />Von Hand</button>`}
    <input ref=${file} type="file" accept="image/*" class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { take(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
    <button class=${'pill small ' + (on || (i.cover && !isDrawn(i)) ? 'glass' : 'light')} disabled=${busy} onClick=${() => file.current.click()}><${Icon} n="image" s=${18} />${busy ? 'Wird gespeichert' : on ? 'Eigenes Bild' : i.cover && !isDrawn(i) ? 'Bild ersetzen' : 'Bild wählen'}</button></span>`;
}

/* ---------- versions ---------- */

function choose(i, c) {
  const was = inUse(i), old = { cover: i.cover, drawn: i.drawn, base: i.base }, p = desk(i); if (was?.id === c.id) return; delete p.peek;
  rest(i, p).then(() => engine('pack', 'choose', i.id, c.id)).then(() => toast('Übernommen', () => { if (was) please('pack', 'choose', i.id, was.id); else { Object.assign(i, old); save(i); } }), say);
}
function Cover({ i, c, on }) {
  const name = nameOf(c), says = c.spec?.idea;
  return html`<li class=${'pk-c' + (on ? ' on' : '')}><button class="pk-pick" aria-pressed=${on} aria-label=${`Fassung ${c.nr} verwenden: ${name}`} onClick=${() => choose(i, c)}><span class="thumb"><${Pic} i=${{ cover: c.cover, kind: i.kind }} /></span>${on && html`<i><${Icon} n="check" s=${14} /></i>`}</button>
    <p><b>${name}</b>${says}</p><${Rate} i=${i} step="verpackung" id=${c.id} what=${`Thumbnail „${name}“${says ? `: ${says}` : ''}${c.spec?.text.words ? ` Worte: ${c.spec.text.words.replace(/\n/g, ' ')}` : ''}`} /></li>`;
}
function Covers({ i }) {
  const [all, setAll] = useState(false), w = workOf(i), l = w.covers.toReversed(), use = inUse(i), j = jobFor(i, 'cover'), busy = !!j && isWorking(j), make = n => please('pack', 'make', i.id, n);
  const soon = busy ? w.making?.[j.id] || Array(/^Drei/.test(j.title) ? 3 : 1).fill(null) : [], list = all ? l : [...new Set([...l.slice(0, 3), use])].filter(Boolean);
  // The engine changes its own picture along with the title. One that was chosen stays, and the person is told
  const cloud = writes() && !S.images.on && html`<p class="pk-note">Die Bilder malt Cloudflare, kostenlos.<button class="pill small ghost" onClick=${() => openSheet({ type: 'connect', p: 'bilder' })}>Verbinden</button></p>`;
  if (!l.length && !busy && writes()) return html`<section class="pk-all"><${JobLines} i=${i} step="verpackung" /><div class="vox-go"><p><b>Die Engine entwirft dir ein Thumbnail</b><span>Passend zum Titel und zum Stil des Kanals. Danach kannst du alles daran ändern.</span></p><button class="pill ghost" onClick=${() => make(3)}>Drei Richtungen</button><button class="pill ghost" onClick=${() => make(1)}>Entwerfen lassen</button></div>${cloud}</section>`;
  const off = use?.spec?.picture && !busy && far(use.title, i.title) && (!isDrawn(i) || l.filter(c => c.auto).length >= 3) && i.title !== i.topic;
  return html`<section class="pk-all"><header><h3 class="sub">Thumbnail</h3>${!busy && writes() && html`${!l.some(c => c.spec) && html`<button class="pill small" onClick=${() => make(1)}>Entwerfen lassen</button>`}<button class="pill small ghost" onClick=${() => make(3)}>Drei neue Richtungen</button>`}</header>
    ${cloud}
    <${JobLines} i=${i} step="verpackung" />
    ${off && html`<p class="pk-note">Dieses Bild entstand für „${use.title}“.<button class="pill small ghost" onClick=${() => make(1)}>Neu entwerfen</button></p>`}
    ${(soon.length > 0 || list.length > 0) && html`<ul class=${'pk-cs' + (i.kind === 'clip' ? ' v' : '')}>
      ${soon.map((x, k) => html`<li key=${x?.id || 'soon' + k} class="pk-c soon"><span class="thumb"><${Plate} i=${{ title: x?.spec.name || i.title + k, kind: i.kind }} /></span><p>${x ? html`<b>${x.spec.name || 'Entsteht'}</b>${x.spec.idea}` : html`<b>Entsteht</b>`}</p></li>`)}
      ${list.map(c => html`<${Cover} key=${c.id} i=${i} c=${c} on=${c === use} />`)}</ul>`}
    ${l.length > list.length || all && l.length > 3 ? html`<button class="quiet" aria-expanded=${all} onClick=${() => setAll(!all)}>${all ? 'Weniger zeigen' : `Alle ${l.length} Fassungen`}</button>` : null}</section>`;
}

// A proposal in the conversation: the new picture, and a click shows it as large as the present one. New titles stand as a list
function PackOffer({ i, m, offer: o }) {
  const p = desk(i), open = p.peek === m.id && o.state !== 'taken';
  return html`${o.cover && html`<button class=${'pk-offer' + (i.kind === 'clip' ? ' v' : '')} aria-pressed=${open} title=${open ? 'Schließen' : 'Groß ansehen'} aria-label=${`Vorschlag „${o.label}“ groß ansehen`} onClick=${() => { if (open) delete p.peek; else { p.peek = m.id; p.tools = false; document.querySelector('#main')?.scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); } draw(); }}><span class="thumb"><${Pic} i=${{ cover: o.cover, kind: i.kind }} /></span></button>`}
    <p><b>${o.label}</b></p>${o.titles?.length > 0 && html`<ul class="pk-titles">${o.titles.map(t => html`<li key=${t}>${t}</li>`)}</ul>`}`;
}

/* ---------- titles and the test ---------- */

// Only the topic stands there so far, nobody has chosen a title
const topical = i => i.topic != null && i.title === i.topic && !i.ok?.idee && !(i.titles?.length > 1 && i.titles.includes(i.title)) && !tasksOf(i, 'verpackung').some(t => t.t === 'Titel gewählt' && t.done);
function Titles({ i }) {
  const [t, setT] = useState(''), none = topical(i), list = i.titles?.length ? i.titles : [i.title], open = none && !list.includes(i.title);
  const add = e => { e.preventDefault(); const v = t.trim(); if (!v || list.includes(v)) return; i.titles = [...(none ? list.filter(x => x !== i.title) : list), v]; setT(''); save(i); draw(); };
  const edit = (k, v) => { const l = i.titles = [...list], was = l[k]; l[k] = v; if (was === i.title) i.title = v; save(i, true); draw(); };
  const take = x => { const was = { title: i.title, titles: i.titles }; if (x === i.title) return; i.title = x; i.titles = list; save(i); draw(); if (open) toast('Titel gewählt', () => { Object.assign(i, was); save(i); }); };
  return html`${open && html`<p class="pk-note">Noch ist kein Titel gewählt, bis dahin steht das Thema „${i.title}“ dort.</p>`}<div class="titles" role="radiogroup" aria-label="Titel">${list.map((x, k) => html`<div key=${k} class=${'title-row' + (x === i.title ? ' on' : '')}>
      <button role="radio" aria-checked=${x === i.title} aria-label=${`„${x}“ verwenden`} onClick=${() => take(x)}><i /></button><label class="sr" for=${'t-' + k}>Titelvariante ${k + 1}</label>
      <${Grow} id=${'t-' + k} rows=${1} value=${x} onInput=${v => edit(k, v.replace(/\n/g, ''))} />
      ${list.length > 1 && x !== i.title && html`<button class="task-x show" aria-label="Variante entfernen" onClick=${() => { i.titles = list.toSpliced(k, 1); save(i); draw(); toast('Variante entfernt', () => { i.titles = i.titles.toSpliced(k, 0, x); save(i); }); }}><${Icon} n="x" s=${14} /></button>`}</div>`)}
    <form class="title-row add" onSubmit=${add}><i class="ghost-dot" /><label class="sr" for="t-new">Weitere Variante</label><input id="t-new" autocomplete="off" placeholder="Weitere Variante" value=${t} onInput=${e => setT(e.currentTarget.value)} /></form>
  </div>`;
}

// Between real videos: as in the feed, and as small as on a phone. An upright one stands between the clips there are
function Test({ i }) {
  const clip = i.kind === 'clip', b = brandOf(chan(homeOf(i))), me = { cover: i.cover, title: i.title || 'Ohne Titel', who: b?.name || chan(homeOf(i))?.name || '', logo: b?.logo, sub: 'gerade eben', kind: i.kind };
  const clips = clip && canEngine() ? D().items.filter(x => x !== i && x.kind === 'clip' && x.cover).slice(0, 3).map(x => ({ cover: x.cover, title: x.title, who: chan(homeOf(x))?.name || '', kind: 'clip' })) : [];
  const feed = clips.length ? clips : D().radar.filter(r => r.cover && chan(r.ch)).slice(0, 3).map(r => ({ cover: r.cover, title: r.title, who: chan(r.ch).name, sub: `${short(r.views)} Aufrufe · ${ago(r.at)}` })), alone = !feed.length; feed.splice(1, 0, me);
  return html`<div class=${'pk-see' + (alone ? ' alone' : '')}><h3 class="sub">${alone ? 'So steht es im Feed' : 'Fällt es zwischen den anderen auf?'}</h3>
  <div class=${'pk-test' + (clip && !S.phone ? ' v' : '')}><div class="feed">${feed.map(f => html`<div class="fc"><span class="thumb"><${Pic} i=${f} /></span><div><span class="av">${f.logo ? html`<img src=${f.logo} alt="" />` : f.who?.[0]}</span><p><b>${f.title}</b><span>${f.who}</span><span>${f.sub}</span></p></div></div>`)}</div>
    ${!S.phone && !clip && html`<ol class="pk-tiny" aria-label="So klein ist es am Handy">${feed.map(f => html`<li><span class="thumb"><${Pic} i=${f} /></span><p><b>${f.title}</b><span>${f.who}</span></p></li>`)}</ol>`}</div></div>`;
}

function PackStep({ i }) {
  // The titles and what they look like in the feed stand side by side, as long as that is only one's own video
  return html`${mine(i) && html`<${Covers} key=${i.id} i=${i} />`}<div class="pk-pair"><div><h3 class="sub">Titel</h3><${Titles} i=${i} /></div><${Test} i=${i} /></div>`;
}

/* ---------- the text below the video, in the step "Upload" (upload.js) ---------- */

function Describe({ i }) {
  const clip = i.kind === 'clip', on = canEngine(), w = on ? workOf(i) : NO_WORK, x = w.text, j = on && jobFor(i, 'describe'), [times, setTimes] = useState(null), name = clip ? 'Text zum Clip' : 'Beschreibung';
  const field = html`<${Grow} id="f-desc" value=${i.desc} rows=${4} placeholder=${clip ? 'Ein Satz reicht' : 'Die ersten zwei Zeilen sieht man, bevor jemand aufklappt'} onInput=${v => { i.desc = v; save(i, !(on && j && isWorking(j))); draw(); }} />`; // at once while the engine is writing it too, so that it never writes over somebody
  // The chapters move when recordings and scenes come in, so their times are looked at anew
  useEffect(() => { if (!on || clip || !x?.chapters?.length) { setTimes(null); return; } const t = setTimeout(() => engine('pack', 'times', i.id).then(setTimes, () => {}), 500); return () => clearTimeout(t); }, [on, i.id, i.desc, w]);
  if (!on) return html`<label for="f-desc">${name}</label>${field}`;
  const ask = () => { please('pack', 'describe', i.id); if (!writes()) openSheet({ type: 'connect', p: writerPlace() }); }, back = was => { if (was != null) toast('Übernommen', () => { i.desc = was; save(i); }); }, answer = yes => engine('pack', 'text', i.id, yes).then(back, say), same = x && (i.desc || '').trim() === x.text.trim();
  return html`<div class="pk-d"><div class="pk-dl"><label for="f-desc">${name}</label>${same && html`<${Rate} key=${x.id} i=${i} step="upload" id=${x.id} what=${`${name} „${x.text.slice(0, 200)}“`} />`}</div>${field}
    <${Pen} label=${i.desc?.trim() ? `${name} neu vorschlagen` : `${name} schreiben lassen`} busy=${j && isWorking(j)} onClick=${ask} />
    <div class="pk-db">${j && html`<${JobLine} j=${j} />`}
      ${x?.open && html`<div class="pk-prop" role="group" aria-label="Vorschlag"><p>${x.text}</p><footer><button class="pill small" onClick=${() => answer(true)}>Übernehmen</button><button class="pill small ghost" onClick=${() => answer(false)}>Verwerfen</button></footer></div>`}
      ${times?.off ? html`<p class="pk-note">Die Kapitel sitzen inzwischen an anderen Stellen.<button class="pill small ghost" onClick=${() => engine('pack', 'retime', i.id).then(was => { back(was); setTimes(null); }, say)}>Zeiten anpassen</button></p>`
        : times?.rough && html`<p class="hint">Die Zeiten der Kapitel sind geschätzt, bis alles aufgenommen ist.</p>`}</div></div>`;
}
return { PackStep, PackStage, PicturePick, PackOffer, Describe };
})();

const PackTalk = ({ i }) => html`<${Chat} i=${i} step="verpackung" Offer=${PackOffer} hints=${i.cover ? ['Weniger Text', 'Dunkler', 'Die Figur größer', 'Etwas ganz anderes'] : ['Eine leere Bühne', 'Nur ein Wort im Bild']} />`;
DESKS.verpackung = { Panel: PackStep, Stage: PackStage, Pick: PicturePick, Aside: PackTalk };
