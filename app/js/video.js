// The page of one video. Before release it is the workbench, afterwards it shows how the video did.

function Video() {
  const h = here(), i = item(h.id);
  if (!i) { queueMicrotask(() => { delete h.id; h.v = 'start'; draw(); }); return null; }
  const online = i.state === 'online', steps = stepsOf(i);
  const step = steps.some(s => s.id === h.step) ? h.step : (stepNow(i) || steps.at(-1)).id; h.step = step;
  const near = scoped().filter(x => x !== i && x.state === (online ? 'online' : 'work') && (!online || x.kind === i.kind)), others = (online ? byNew : byDate)(near).slice(0, 8);
  const drop = () => { closeVideo(); removeItem(i); };
  return html`<div class="page video">
    <div class="stage-wrap" onDragOver=${e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop=${e => { if (e.dataTransfer.files[0]) { e.preventDefault(); takePicture(i, e.dataTransfer.files[0]); } }}>
      ${online ? html`<${Watch} i=${i} />` : step === 'stimme' ? html`<${Prompter} key=${i.id} i=${i} />` : html`<${Stage} key=${i.id} i=${i} work />`}
      <button class="round glass back" aria-label="Zurück" title="Zurück ( Esc )" onClick=${closeVideo}><${Icon} n="caret-left" s=${20} /></button>
 ${!online && step === 'verpackung' && html`<${PicturePick} key=${i.id} i=${i} />`}
      ${!i.posts.some(p => p.vid) && html`<button class="round glass del" aria-label="Video löschen" title="Löschen" onClick=${drop}><${Icon} n="trash" s=${20} /></button>`}
    </div>
    <div class="desk">
      <div class="tool" key=${i.id + step + online}>${online ? html`<${Result} i=${i} />` : html`<${Step} i=${i} step=${step} />`}</div>
      ${others.length > 0 && html`<aside class="queue" aria-label=${online ? 'Weitere Videos' : 'Als Nächstes'}><h2>${!online ? 'Als Nächstes' : i.kind === 'clip' ? 'Weitere Clips' : 'Weitere Videos'}</h2>
        ${others.map(x => html`<article key=${x.id} class=${'row' + (x.kind === 'clip' ? ' v' : '')} data-card=${x.id}><button class="card-hit" onClick=${e => openVideo(x.id, null, e.currentTarget)}><span class="thumb"><${Pic} i=${x} pos=${x.pos} />${online && x.kind === 'long' && x.dur && html`<span class="dur">${clock(x.dur)}</span>`}</span><span class="card-title">${x.title}</span></button><${Meta} i=${x} brief /></article>`)}
      </aside>`}
    </div>
  </div>`;
}

/* ---------- steps ---------- */

function Tasks({ i, step }) {
  const l = (i.tasks ||= {})[step] ||= [], [t, setT] = useState('');
  const flip = x => { x.done = !x.done; save(i); draw(); };
  const add = e => { e.preventDefault(); if (!t.trim()) return; l.push({ t: t.trim(), done: false }); setT(''); save(i); draw(); };
  return html`<ul class="tasks">${l.map((x, k) => html`<li key=${x.t + k}><button class="task" role="checkbox" aria-checked=${x.done} onClick=${() => flip(x)}><i><${Icon} n="check" s=${14} /></i>${x.t}</button><button class="task-x" aria-label=${`Aufgabe „${x.t}“ entfernen`} onClick=${() => { l.splice(k, 1); save(i); draw(); toast('Aufgabe entfernt', () => { l.splice(k, 0, x); save(i); }); }}><${Icon} n="x" s=${12} /></button></li>`)}
    <li><form onSubmit=${add}><label class="sr" for="task-in">Weitere Aufgabe</label><input id="task-in" class="task-in" placeholder="Weitere Aufgabe" autocomplete="off" value=${t} onInput=${e => setT(e.currentTarget.value)} /></form></li></ul>`;
}

const PANELS = { idee: IdeaStep, verpackung: PackStep, skript: ScriptStep, stimme: VoiceStep, schnitt: CutStep, upload: UploadStep, moment: MomentStep };
function Step({ i, step }) {
  const steps = stepsOf(i), k = steps.findIndex(s => s.id === step), next = steps[k + 1], ready = share(i, step) === 1, Panel = PANELS[step];
  return html`<header class="tool-head"><h2>${steps[k].name}</h2>${ready && next && html`<button class="pill" onClick=${() => { here().step = next.id; draw(); }}>Weiter zu ${next.name}<${Icon} n="arrow-right" s=${18} /></button>`}</header>
    <${Tasks} key=${i.id + step} i=${i} step=${step} /><${Panel} i=${i} />`;
}

// A text field that grows with its text
function Grow({ id, value, onInput, placeholder, cls = '', rows = 2 }) {
  return html`<div class=${'grow ' + cls}><div aria-hidden="true">${(value || placeholder || '') + '\n'}</div><textarea id=${id} rows=${rows} placeholder=${placeholder} value=${value || ''} onInput=${e => onInput(e.currentTarget.value)} /></div>`;
}
const set = (i, k) => v => { i[k] = v; save(i, true); draw(); };

function IdeaStep({ i }) {
  const r = i.from && D().radar.find(x => x.id === i.from);
  return html`<div class="fields">
    <label for="f-premise">Worum geht es?</label><${Grow} id="f-premise" cls="big" value=${i.premise} placeholder="Ein Satz, den auch ein Zehnjähriger versteht" onInput=${set(i, 'premise')} />
    <label for="f-why">Warum klickt jemand darauf?</label><${Grow} id="f-why" cls="big" value=${i.why} placeholder="Weil …" onInput=${set(i, 'why')} />
    ${r && html`<div class="ref"><span class="thumb"><${Pic} i=${r} /></span><p><b>Ausgelöst von</b>${r.title}<span>${chan(r.ch)?.name || r.who}</span></p></div>`}
    <div class="acts">${i.state === 'idea' ? html`<button class="pill" onClick=${() => { const b = beginItem(i); draw(); toast(i.posts[0] ? `Geplant für ${fFull(i.posts[0].at)}` : 'In Arbeit', () => { Object.assign(i, b); save(i); }); }}>Beginnen</button>` : html`<button class="pill ghost" onClick=${() => { const b = { state: i.state, posts: i.posts }; i.state = 'idea'; i.posts = []; save(i); closeVideo(); toast('Zurück bei den Ideen', () => { Object.assign(i, b); save(i); }); }}>Zurück zu den Ideen</button>`}</div>
  </div>`;
}

// The stage shows title and picture, below stand the title variants and the test between other videos
function PackStep({ i }) {
  const [t, setT] = useState('');
  const add = e => { e.preventDefault(); const v = t.trim(); if (!v) return; i.titles = [...(i.titles || [i.title]), v]; setT(''); save(i); draw(); };
  const edit = (k, v) => { const was = i.titles[k]; i.titles[k] = v; if (was === i.title) i.title = v; save(i, true); draw(); };
  const rivals = D().radar.filter(r => r.cover && chan(r.ch)).slice(0, 3), b = brandOf(chan(homeOf(i)));
  const feed = rivals.map(r => ({ cover: r.cover, title: r.title, who: chan(r.ch).name, sub: `${short(r.views)} Aufrufe · ${ago(r.at)}` }));
  feed.splice(1, 0, { cover: i.cover, title: i.title || 'Ohne Titel', who: b?.name || chan(homeOf(i))?.name || '', logo: b?.logo, sub: 'gerade eben' });
  return html`<div class="titles" role="radiogroup" aria-label="Titel">${(i.titles ||= [i.title]).map((x, k) => html`<div key=${k} class=${'title-row' + (x === i.title ? ' on' : '')}>
      <button role="radio" aria-checked=${x === i.title} aria-label=${`„${x}“ verwenden`} onClick=${() => { i.title = x; save(i); draw(); }}><i /></button><label class="sr" for=${'t-' + k}>Titelvariante ${k + 1}</label>
      <${Grow} id=${'t-' + k} rows=${1} value=${x} onInput=${v => edit(k, v.replace(/\n/g, ''))} />
      ${i.titles.length > 1 && x !== i.title && html`<button class="task-x show" aria-label="Variante entfernen" onClick=${() => { i.titles.splice(k, 1); save(i); draw(); toast('Variante entfernt', () => { i.titles.splice(k, 0, x); save(i); }); }}><${Icon} n="x" s=${14} /></button>`}</div>`)}
    <form class="title-row add" onSubmit=${add}><i class="ghost-dot" /><label class="sr" for="t-new">Weitere Variante</label><input id="t-new" autocomplete="off" placeholder="Weitere Variante" value=${t} onInput=${e => setT(e.currentTarget.value)} /></form>
  </div>
  <h3 class="sub">${rivals.length ? 'Fällt es zwischen den anderen auf?' : 'So steht es im Feed'}</h3>
  <div class="feed">${feed.map(f => html`<div class="fc"><span class="thumb"><${Pic} i=${f} /></span><div><span class="av">${f.logo ? html`<img src=${f.logo} alt="" />` : f.who?.[0]}</span><p><b>${f.title}</b><span>${f.who}</span><span>${f.sub}</span></p></div></div>`)}</div>`;
}
// Choosing the picture happens on the stage, by button or by dropping a file on it
async function takePicture(i, f) {
  if (!f?.type.startsWith('image/')) return;
  try { const id = await storePicture(f), old = { cover: i.cover, drawn: i.drawn }; setCover(i, id); save(i); toast(old.cover && old.drawn !== old.cover ? 'Bild ersetzt' : 'Bild gewählt', () => { Object.assign(i, old); save(i); }); } catch { toast('Das Bild ließ sich nicht speichern.'); }
}
function PicturePick({ i }) {
  const file = useRef(), [busy, setBusy] = useState(false);
  const take = async f => { setBusy(true); await takePicture(i, f); setBusy(false); };
  return html`<span class="pick"><${Painted} i=${i} /><input ref=${file} type="file" accept="image/*" class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { take(e.currentTarget.files[0]); e.currentTarget.value = ''; }} />
    <button class="pill small light" disabled=${busy} onClick=${() => file.current.click()}><${Icon} n="image" s=${18} />${busy ? 'Wird gespeichert' : i.cover && !isDrawn(i) ? 'Bild ersetzen' : 'Bild wählen'}</button></span>`;
}

// Pictures are made small enough to load fast, then stored with the page. Without storage they stay in the entry itself.
async function storePicture(f) {
  const bmp = await createImageBitmap(f), at2 = max => { const k = Math.min(1, max / bmp.width), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c; };
  if (S.mode === 'demo') return URL.createObjectURL(f);
  if (own.assets) { const blob = await new Promise(r => at2(1600).toBlob(r, 'image/jpeg', .86)); return 'asset:' + (await own.assets.upload(blob)).id; }
  return at2(640).toDataURL('image/jpeg', .8);
}

// The script with a timecode beside every paragraph
function ScriptStep({ i }) {
  const text = i.script || ''; let words = 0;
  const lines = text.split('\n').map(l => { const at0 = words / WPM * 60; words += wordsIn(l); return { l, at: at0 }; }), total = speak(text), target = i.target || 480;
  return html`<div class="script-head"><p><b>${clock(total)}</b> von <label class="sr" for="target">Ziellänge</label><input id="target" value=${clock(target)} onChange=${e => { const m = /^(\d+)(?::(\d\d?))?$/.exec(e.currentTarget.value.trim()); if (m) { i.target = +m[1] * 60 + +(m[2] || 0); save(i); } draw(); }} /></p>
      <span class="reach" aria-hidden="true"><b style=${`width:${Math.min(1, total / target) * 100}%`} /></span></div>
    <div class="script"><div class="mirror" aria-hidden="true">${lines.map(x => html`<div data-t=${x.l.trim() ? clock(x.at) : ''}>${x.l || '\u200b'}</div>`)}</div>
      <label class="sr" for="script">Skript</label><textarea id="script" spellcheck=${false} placeholder="Der erste Satz entscheidet, ob jemand bleibt." value=${text} onInput=${e => set(i, 'script')(e.currentTarget.value)} /></div>`;
}

function VoiceStep({ i }) { return wordsIn(i.script) ? null : html`<p class="hint">Der Teleprompter zeigt dein Skript, sobald etwas darin steht.</p>`; }
function Prompter({ i }) {
  const box = useRef(), clockEl = useRef(), [run, setRun] = useState(false), [wpm, setWpm] = useState(i.wpm || WPM), words = wordsIn(i.script), total = words / wpm * 60;
  const show = () => { const e = box.current, max = e.scrollHeight - e.clientHeight; if (clockEl.current) clockEl.current.textContent = clock(max ? e.scrollTop / max * total : 0); };
  useEffect(() => {
    if (!run) return; const e = box.current; let raf, last = performance.now(), pos = e.scrollTop;
    const f = now => { const max = e.scrollHeight - e.clientHeight; if (Math.abs(e.scrollTop - pos) > 3) pos = e.scrollTop; pos += (now - last) / 1000 * max / total; last = now; e.scrollTop = pos; if (pos >= max) return setRun(false); raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [run, total]);
  useEffect(() => { const k = e => { if (e.code === 'Space' && !e.target.closest('input,textarea,button,select')) { e.preventDefault(); setRun(r => !r); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  if (!words) return html`<${Stage} i=${i} work />`;
  return html`<${Stage} i=${i} work cls="prompting"><div class="prompt" ref=${box} onScroll=${show} tabindex="0" role="region" aria-label="Teleprompter">${i.script.split('\n').filter(l => l.trim()).map(l => html`<p>${l}</p>`)}</div>
    <div class="prompt-ctl"><button class="round light" aria-label=${run ? 'Anhalten' : 'Abspielen'} onClick=${() => { const e = box.current; if (!run && e.scrollTop >= e.scrollHeight - e.clientHeight - 2) e.scrollTop = 0; setRun(!run); }}><${Icon} n=${run ? 'pause-fill' : 'play-fill'} s=${20} /></button>
      <p><span ref=${clockEl}>0:00</span> / ${clock(total)}</p>
      <label for="wpm">Tempo</label><input id="wpm" type="range" min="100" max="200" step="5" value=${wpm} onInput=${e => { const v = +e.currentTarget.value; setWpm(v); i.wpm = v; save(i, true); }} /><output for="wpm">${wpm} Wörter pro Minute</output></div></${Stage}>`;
}

// The script as something to cut from: a click on a sentence marks it for a clip
const sentences = l => l.match(/[^.!?]+[.!?]+[”’"]*\s*|[^.!?]+$/g) || [l];
function CutStep({ i }) {
  if (i.kind === 'clip') return html`<${ClipPreview} i=${i} />`;
  const marks = i.moments ||= [], flip = s => { const k = marks.indexOf(s); k < 0 ? marks.push(s) : marks.splice(k, 1); save(i); draw(); };
  if (!wordsIn(i.script)) return html`<p class="hint">Steht das Skript, kannst du hier Sätze anklicken und daraus Clips machen.</p>`;
  const list = [...marks].map(t => ({ t, at: lineAt(i.script, t) ?? 0, clip: D().items.find(x => x.kind === 'clip' && x.parent === i.id && x.quote === t) })).sort((a, b) => a.at - b.at);
  const make = m => {
    const chs = D().channels.filter(c => c.own && c.open), base = nextPost(i)?.at || iso(addDays(TODAY, 2));
    const o = addItem({ title: m.t, kind: 'clip', state: 'work', cover: isDrawn(i) ? null : i.cover }); Object.assign(o, { parent: i.id, quote: m.t, pos: i.pos || '66% 50%', posts: chs.map((c, k) => ({ ch: c.id, at: iso(at(addDays(new Date(base), 1 + D().items.filter(x => x.parent === i.id && x !== o).length), ['12:00', '18:00', '11:00', '19:00'][k % 4])) })) });
    o.tasks.moment.forEach(t => t.done = true); save(o); draw(); toast('Clip angelegt', () => { D().items.splice(D().items.indexOf(o), 1); own.drop('items', o.id); });
  };
  return html`<h3 class="sub">Stellen für Clips</h3>
    ${list.length > 0 && html`<ul class="moments">${list.map(m => html`<li key=${m.t}><span>${clock(m.at)}</span><p>${m.t}</p>${m.clip ? html`<button class="pill small ghost" onClick=${() => openVideo(m.clip.id)}>Clip öffnen</button>` : html`<button class="pill small" onClick=${() => make(m)}><${Icon} n="scissors" s=${16} />Clip anlegen</button>`}</li>`)}</ul>`}
    <div class="cut" role="group" aria-label="Sätze im Skript">${i.script.split('\n').filter(l => l.trim()).map(l => html`<p>${sentences(l).map(s => { const t = s.trim(); return html`<span role="button" tabindex="0" aria-pressed=${marks.includes(t)} onClick=${() => flip(t)} onKeyDown=${e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(t); } }}>${t}</span> `; })}</p>`)}</div>`;
}

function MomentStep({ i }) {
  const p = item(i.parent);
  return html`<div class="fields"><label for="f-quote">Satz oder Szene, mit der der Clip beginnt</label><${Grow} id="f-quote" cls="big" value=${i.quote ?? i.title} placeholder="Die stärkste Stelle zuerst" onInput=${v => { if (i.title === (i.quote ?? i.title)) i.title = v; set(i, 'quote')(v); }} />
    ${p && html`<div class="ref"><span class="thumb"><${Pic} i=${p} /></span><p><b>Aus dem Video</b>${p.title}</p><button class="pill small ghost" onClick=${() => openVideo(p.id)}>Öffnen</button></div>`}</div>`;
}
// How the clip sits on a phone. The covered edges are rules of thumb in percent (top, bottom, right), the platforms name none for normal clips.
const COVERED = { tt: [5.6, 16.7, 11.1], ig: [10.9, 16.1, 7.8], yt: [6.3, 15.6, 8.9] };
function ClipPreview({ i }) { return html`<h3 class="sub">Was die Apps ungefähr verdecken</h3><div class="phones">${i.posts.map(p => { const c = chan(p.ch); if (!c) return null; const [t, b, r] = COVERED[c.p] || [13.5, 16.7, 8.3]; return html`<figure class="phone"><${Pic} i=${i} big pos=${i.pos} /><span class="safe" style=${`inset:0 0 auto;height:${t}%`} /><span class="safe" style=${`inset:auto 0 0;height:${b}%`} /><span class="safe" style=${`inset:${t}% 0 ${b}% auto;width:${r}%`} /><p>${i.quote ?? i.title}</p><figcaption><${Mark} p=${c.p} s=${16} />${PLATFORMS[c.p].clip}</figcaption></figure>`; })}</div>`; }

function UploadStep({ i }) {
  const fits = D().channels.filter(c => c.own && (i.kind === 'clip' || PLATFORMS[c.p].wide)), left = stepsOf(i).filter(s => share(i, s.id) < 1);
  const flip = c => { const k = i.posts.findIndex(p => p.ch === c.id); if (k < 0) i.posts.push({ ch: c.id, at: nextPost(i, 'alle')?.at || freeSlot(c.id, i.kind) }); else i.posts.splice(k, 1); save(i); draw(); };
  const publish = () => { const b = { state: i.state, posts: structuredClone(i.posts) }, now = iso(new Date()); i.state = 'online'; i.dur ||= i.kind === 'long' ? Math.round(speak(i.script)) || null : null; i.posts.forEach(p => { if (p.at > now) p.at = now; }); save(i); act(() => {}, 'move', () => restoreScroll(0)); toast('Ist online', () => { Object.assign(i, b); save(i); }); };
  return html`<div class="fields"><div class="places">${fits.map(c => { const p = i.posts.find(x => x.ch === c.id); return html`<div key=${c.id} class="place"><button class="switch" role="switch" aria-checked=${!!p} aria-label=${tabName(c)} onClick=${() => flip(c)}><i /></button><p><${Mark} p=${c.p} s=${18} />${i.kind === 'clip' ? PLATFORMS[c.p].clip : tabName(c)}</p>
      ${p && html`<label class="sr" for=${'at-' + c.id}>Termin auf ${tabName(c)}</label><input id=${'at-' + c.id} type="datetime-local" value=${p.at} onChange=${e => { if (e.currentTarget.value) { p.at = e.currentTarget.value; save(i); draw(); } }} />`}</div>`; })}</div>
    <label for="f-desc">${i.kind === 'clip' ? 'Text zum Clip' : 'Beschreibung'}</label><${Grow} id="f-desc" value=${i.desc} rows=${4} placeholder=${i.kind === 'clip' ? 'Ein Satz reicht' : 'Die ersten zwei Zeilen sieht man, bevor jemand aufklappt'} onInput=${set(i, 'desc')} />
    <div class="acts"><button class="pill" disabled=${!i.posts.length} onClick=${publish}>Ist online</button>${left.length > 0 && html`<p>Noch offen: ${left.map(s => s.name).join(', ')}</p>`}</div></div>`;
}

/* ---------- after release ---------- */

function Watch({ i }) {
  const p = i.posts.find(q => q.hold), real = useCurve(i), curve = real && i.dur ? real : S.mode === 'demo' && i.kind === 'long' && p && i.dur ? retention(i) : null, [ref, w] = useWidth(), [k, setK] = useState(null), clip = i.kind === 'clip', H = w < 560 ? 130 : 190;
  const X = n => n / (curve.length - 1) * w, Y = v => 8 + (1 - v) * (H - 8), pts = curve?.map((v, n) => [X(n), Y(v)]);
  const move = e => { const b = ref.current.getBoundingClientRect(); setK(Math.min(curve.length - 1, Math.max(0, Math.round((e.clientX - b.left) / w * (curve.length - 1))))); };
  const first = [...postsIn(i)].sort((a, b) => a.at < b.at ? -1 : 1)[0];
  return html`<section class=${`stage work online${clip ? ' clip' : ''}${i.cover ? '' : ' bare'}`} data-id=${i.id}>
    ${i.cover && html`<div class="stage-pic">${clip && html`<${Blur} src=${coverUrl(i.cover, false, 480)} />`}<${Pic} i=${i} big pos=${clip ? i.pos : FOCUS[i.cover]} /></div>`}
    <div class="stage-in"><p class="stage-when">${first ? `Seit ${fDate(first.at)} online` : 'Online'}</p><h1>${i.title}</h1></div>
    <div class="ret" ref=${ref}>${curve && w > 0 && html`<svg width=${w} height=${H} role="img" tabindex="0" aria-label="Anteil der Zuschauer, die noch dabei sind" onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setK(null)} onBlur=${() => setK(null)} onKeyDown=${e => { const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (d) { e.preventDefault(); setK(n => Math.min(curve.length - 1, Math.max(0, (n ?? 0) + d))); } }}>
        <path class="ret-a" d=${curveOf(pts) + `L${w} ${H}L0 ${H}Z`} /><path class="ret-l" d=${curveOf(pts)} />${k != null && html`<line x1=${X(k)} x2=${X(k)} y1="0" y2=${H} /><circle cx=${X(k)} cy=${Y(curve[k])} r="6" />`}</svg>
      ${k != null && html`<div class="ret-tip" style=${`left:${Math.min(w - 96, Math.max(96, X(k)))}px`}><b>${Math.round(curve[k] * 100)} %</b> bei ${clock(k / (curve.length - 1) * i.dur)}</div>`}`}</div>
    ${curve && html`<p class="ret-x"><span>0:00</span><span>So viele sind noch dabei</span><span>${clock(i.dur)}</span></p>`}
  </section>`;
}

function Figure({ id, name, v, fmt, sub, onSet, auto }) {
  if (S.mode === 'own' && !auto) return html`<label class="fact in" for=${id}><span>${name}</span><input id=${id} inputmode="decimal" autocomplete="off" placeholder="–" value=${v != null ? fmt(v) : ''} onChange=${e => { onSet(e.currentTarget.value.trim() ? parseNum(e.currentTarget.value.replace('%', '')) : null); }} /></label>`;
  return html`<div class="fact"><span>${name}</span><b>${v != null ? fmt(v) : '–'}</b><em>${sub || ' '}</em></div>`;
}
// Other caption, same clip: two entries become one, so that its numbers stand side by side
function SameClip({ i }) {
  const T = new Date(nextPost(i, 'alle')?.at), has = new Set(i.posts.map(p => p.ch)), list = byNew(D().items.filter(x => x !== i && x.kind === 'clip' && x.state === 'online' && !x.posts.some(p => has.has(p.ch)) && Math.abs(new Date(nextPost(x, 'alle')?.at) - T) < 30 * DAY));
  if (!list.length) return null;
  const join = x => {
    const was = structuredClone(i), items = D().items, k = items.indexOf(x);
    i.posts.push(...x.posts); i.titles = [...new Set([...(i.titles || [i.title]), x.title])]; if (x.cover && !isDrawn(x) && (!i.cover || isDrawn(i))) setCover(i, x.cover); i.dur ||= x.dur; i.note ||= x.note; i.parent ||= x.parent; items.splice(k, 1); own.drop('items', x.id); save(i); draw();
    toast('Zusammengelegt', () => { for (const q in i) delete i[q]; Object.assign(i, was); items.splice(k, 0, x); save(i); save(x); });
  };
  return html`<p class="same"><label for="same">Derselbe Clip wie</label><select id="same" onChange=${e => { const x = item(e.currentTarget.value); if (x) join(x); }}><option value="">Auswählen</option>${list.map(x => html`<option value=${x.id}>${PLATFORMS[chan(x.posts[0].ch)?.p]?.clip || ''}: ${x.title}</option>`)}</select></p>`;
}
function Result({ i }) {
  const clips = D().items.filter(x => x.parent === i.id), put = (p, k) => v => { if (v == null) delete p[k]; else p[k] = v; save(i); draw(); };
  const p = i.posts[0], mates = D().items.filter(x => x.kind === 'long' && x.state === 'online');
  const rank = k => { const l = mates.map(x => +x.posts[0]?.[k] || 0).sort((a, b) => b - a); return p?.[k] != null && l.length > 2 ? `Platz ${l.indexOf(+p[k]) + 1} von ${l.length}` : null; };
  const whole = v => num(v) + ' %', auto = k => !!p?.auto?.includes(k);
  // connected platforms fill themselves, so a column that none of them knows is left out
  const cols = [['views', num, 'Aufrufe'], ['stay', whole, 'Bleiben nach 3 Sek.'], ['full', whole, 'Bis zum Ende'], ['likes', num, 'Likes']].filter(([k]) => S.mode !== 'own' || i.posts.some(q => q[k] != null || !isLive(chan(q.ch))));
  return html`${i.kind === 'long' ? p && html`<div class="facts result">
      <${Figure} id="r-views" name="Aufrufe" v=${p.views} fmt=${num} auto=${auto('views')} sub=${rank('views')} onSet=${put(p, 'views')} /><${Figure} id="r-ctr" name="Klickrate" v=${p.ctr} fmt=${pct} auto=${auto('ctr')} sub=${rank('ctr')} onSet=${put(p, 'ctr')} />
      <${Figure} id="r-hold" name="Angesehen" v=${p.hold} fmt=${whole} auto=${auto('hold')} sub=${rank('hold')} onSet=${put(p, 'hold')} /><${Figure} id="r-fans" name="Neue Abos" v=${p.fans} fmt=${num} auto=${auto('fans')} sub=${rank('fans')} onSet=${put(p, 'fans')} /></div>`
    : html`<div class="clip-res" style=${`--n:${cols.length}`} role="table" aria-label="Zahlen je Plattform"><div role="row"><span role="columnheader" />${cols.map(x => html`<span role="columnheader">${x[2]}</span>`)}</div>
      ${i.posts.map(q => { const c = chan(q.ch); return c && html`<div role="row"><span role="rowheader"><${Mark} p=${c.p} s=${18} />${PLATFORMS[c.p].clip}</span>${cols.map(([k, f]) => html`<span role="cell">${S.mode === 'own' && !isLive(c) && !q.auto?.includes(k) ? html`<input id=${`q-${q.ch}-${k}`} aria-label=${`${k} ${PLATFORMS[c.p].name}`} inputmode="decimal" placeholder="–" value=${q[k] != null ? f(q[k]) : ''} onChange=${e => put(q, k)(e.currentTarget.value.trim() ? parseNum(e.currentTarget.value.replace('%', '')) : null)} />` : q[k] != null ? f(q[k]) : '–'}</span>`)}</div>`; })}</div>`}
    <${Deep} key=${i.id} i=${i} />
    ${S.mode === 'own' && i.kind === 'clip' && html`<${SameClip} i=${i} />`}
    <div class="fields"><label for="f-note">${i.kind === 'clip' ? 'Für den nächsten Clip' : 'Für das nächste Video'}</label><${Grow} id="f-note" cls="big" value=${i.note} placeholder="Was hat funktioniert, was machst du anders?" onInput=${set(i, 'note')} /></div>
    ${i.kind === 'clip' && item(i.parent) && html`<div class="ref"><span class="thumb"><${Pic} i=${item(i.parent)} /></span><p><b>Aus dem Video</b>${item(i.parent).title}</p><button class="pill small ghost" onClick=${() => openVideo(i.parent)}>Öffnen</button></div>`}
    ${clips.length > 0 && html`<h3 class="sub">Clips daraus</h3><${Rail} cls="clips">${clips.map(x => html`<${Card} key=${x.id} i=${x} tall />`)}</${Rail}>`}`;
}
