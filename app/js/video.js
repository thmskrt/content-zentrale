// The page of one video. Before release it is the workbench, afterwards it shows how the video did.

function Video() {
  const h = here(), i = item(h.id), online = i?.state === 'online', steps = i ? stepsOf(i) : [], step = i && (steps.some(s => s.id === h.step) ? h.step : (stepNow(i) || steps.at(-1)).id);
  // Whoever is at a step has seen what is done there
  const done = !!i && canEngine() && S.jobs.some(j => j.state === 'ready' && j.item === i.id && (online || j.step === step)); useEffect(() => { if (done) please('jobs', 'seen', h.id, online ? null : step); }, [done, h.id, step]);
  if (!i) { queueMicrotask(() => { delete h.id; h.v = 'start'; draw(); }); return null; }
  h.step = step;
  const near = scoped().filter(x => x !== i && x.state === (online ? 'online' : 'work') && (!online || x.kind === i.kind)), others = (online ? byNew : byDate)(near).slice(0, 8);
  const drop = () => { closeVideo(); removeItem(i); }, desk = online ? {} : DESKS[step], Aside = canEngine() && desk.Aside;
  return html`<div class="page video">
    <div class="stage-wrap" onDragOver=${e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop=${e => { if (e.dataTransfer.files[0]) { e.preventDefault(); takePicture(i, e.dataTransfer.files[0]); } }}>
      ${online ? html`<${Watch} i=${i} />` : desk.Stage ? html`<${desk.Stage} key=${i.id} i=${i} />` : html`<${Stage} key=${i.id} i=${i} work />`}
      <button class="round glass back" aria-label="Zurück" title="Zurück ( Esc )" onClick=${closeVideo}><${Icon} n="caret-left" s=${20} /></button>
 ${desk.Pick && html`<${desk.Pick} key=${i.id} i=${i} />`}
      ${!i.posts.some(p => p.vid) && html`<button class="round glass del" aria-label="Video löschen" title="Löschen" onClick=${drop}><${Icon} n="trash" s=${20} /></button>`}
    </div>
    <div class="desk">
      <div class="tool" key=${i.id + step + online}>${online ? html`<${Result} i=${i} />` : html`<${Step} i=${i} step=${step} />`}</div>
      <div class="side">${Aside ? html`<${Aside} key=${i.id + step} i=${i} />` : others.length > 0 && html`<aside class="queue" aria-label=${online ? 'Weitere Videos' : 'Als Nächstes'}><h2>${!online ? 'Als Nächstes' : i.kind === 'clip' ? 'Weitere Clips' : 'Weitere Videos'}</h2>
        ${others.map(x => html`<article key=${x.id} class=${'row' + (x.kind === 'clip' ? ' v' : '')} data-card=${x.id}><button class="card-hit" onClick=${e => openVideo(x.id, null, e.currentTarget)}><span class="thumb"><${Pic} i=${x} pos=${x.pos} />${online && x.kind === 'long' && x.dur && html`<span class="dur">${clock(x.dur)}</span>`}</span><span class="card-title">${x.title}</span></button><${Meta} i=${x} brief /></article>`)}
      </aside>`}${!online && html`<${Quotas} uses=${USES[step] || []} />`}</div>
    </div>
  </div>`;
}

/* ---------- steps ---------- */

function Tasks({ i, step }) {
  const l = tasksOf(i, step), [t, setT] = useState('');
  const keep = () => { (i.tasks ||= {})[step] = l; save(i); draw(); }, flip = x => { x.done = !x.done; keep(); };
  const add = e => { e.preventDefault(); if (!t.trim()) return; l.push({ t: t.trim(), done: false }); setT(''); keep(); };
  return html`<ul class="tasks">${l.map((x, k) => html`<li key=${x.t + k}><button class="task" role="checkbox" aria-checked=${x.done} onClick=${() => flip(x)}><i><${Icon} n="check" s=${14} /></i>${x.t}</button><button class="task-x" aria-label=${`Aufgabe „${x.t}“ entfernen`} onClick=${() => { l.splice(k, 1); keep(); toast('Aufgabe entfernt', () => { l.splice(k, 0, x); save(i); }); }}><${Icon} n="x" s=${12} /></button></li>`)}
    <li><form onSubmit=${add}><label class="sr" for="task-in">Weitere Aufgabe</label><input id="task-in" class="task-in" placeholder="Weitere Aufgabe" autocomplete="off" value=${t} onInput=${e => setT(e.currentTarget.value)} /></form></li></ul>`;
}

// What stands in each step comes from its own file (idea.js, pack.js, script.js, voice.js, cut.js, upload.js), registered in DESKS (engine.js)
function Step({ i, step }) {
  const steps = stepsOf(i), k = steps.findIndex(s => s.id === step), next = steps[k + 1], ready = share(i, step) === 1, { Panel } = DESKS[step];
  return html`<header class="tool-head"><h2>${steps[k].name}</h2><${Approve} i=${i} step=${step} />${ready && next && html`<button class=${'pill' + (GATES[step] && engineOn() && !approved(i, GATES[step].gate) ? ' ghost' : '')} onClick=${() => { here().step = next.id; draw(); }}>Weiter zu ${next.name}<${Icon} n="arrow-right" s=${18} /></button>`}</header>
    <${Tasks} key=${i.id + step} i=${i} step=${step} /><${Panel} i=${i} />`;
}

// A text field that grows with its text
function Grow({ id, value, onInput, placeholder, cls = '', rows = 2 }) {
  return html`<div class=${'grow ' + cls}><div aria-hidden="true">${(value || placeholder || '') + '\n'}</div><textarea id=${id} rows=${rows} placeholder=${placeholder} value=${value || ''} onInput=${e => onInput(e.currentTarget.value)} /></div>`;
}
const set = (i, k) => v => { i[k] = v; save(i, true); draw(); };

/* ---------- after release ---------- */

function Watch({ i }) {
  const p = i.posts.find(q => q.hold), real = useCurve(i), curve = real && i.dur ? real : S.mode === 'demo' && i.kind === 'long' && p && i.dur ? retention(i) : null, [ref, w] = useWidth(), [k, setK] = useState(null), clip = i.kind === 'clip', H = w < 560 ? 130 : 190;
  const X = n => n / (curve.length - 1) * w, Y = v => 8 + (1 - v) * (H - 8), pts = curve?.map((v, n) => [X(n), Y(v)]);
  const move = e => { const b = ref.current.getBoundingClientRect(); setK(Math.min(curve.length - 1, Math.max(0, Math.round((e.clientX - b.left) / w * (curve.length - 1))))); };
  const first = nextPost(i);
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
