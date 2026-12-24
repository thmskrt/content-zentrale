// Step "Idee": the topic, a title for it, what the video is about and why somebody clicks, and what its claims stand on.
// On the iPhone, with the examples and without a connection it is a page with three fields.

const { IdeaStep, BackToIdeas, pitch, takeTitle } = (() => {
const same = t => (t || '').replace(/\s+/g, ' ').trim();
// Older entries have no topic, there the title says it. undecided: nobody has chosen a title yet, the topic only stands in for it
const topicOf = i => i.topic ?? i.title, undecided = i => i.topic != null && i.title === i.topic && !i.ok?.idee && !(i.titles?.length > 1 && i.titles.includes(i.title)) && !tasksOf(i, 'verpackung').some(t => t.t === 'Titel gewählt' && t.done);
// While the engine is at work here, every letter goes to the Mac at once, so that it never fills a field somebody is writing in
const keep = i => save(i, !jobsOf(i, 'idee').some(isWorking));
const undo = (i, text) => v => v && toast(text, () => please('work', 'back', i.id, 'idee', v));

// Lets the engine find titles for a topic. Also called from the Create page. Without a connection it leads there, and goes on by itself afterwards
function pitch(i) {
  if (!canEngine()) return; if (!same(topicOf(i))) { document.getElementById('f-topic')?.focus(); return; }
  const p = please('idea', 'titles', i.id); if (!writes()) openSheet({ type: 'connect', p: writerPlace() }); return p;
}
// What the step asks for without a connection waits as a job, the way to connect opens at once
const askFor = (i, what, ...a) => { please('idea', what, i.id, ...a); if (!writes()) openSheet({ type: 'connect', p: writerPlace() }); };

/* ---------- fields ---------- */

// One field with its name, and on the Mac the pen beside it. more: what stands at the right above it, below: what belongs under it, go: the pen is what comes next here
function Field({ id, label, value, onInput, placeholder, pen, busy, onPen, more, below, go, cls = 'big', rows, ...rest }) {
  const text = html`<${Grow} id=${id} cls=${cls} rows=${rows} value=${value} placeholder=${placeholder} onInput=${onInput} />`; if (!canEngine()) return html`<label for=${id}>${label}</label>${Object.keys(rest).length ? html`<div class="idea-bare" ...${rest}>${text}</div>` : text}`;
  return html`<div class=${`idea-f ${id}${go ? ' go' : ''}`} ...${rest}><div class="idea-l"><label for=${id}>${label}</label>${more}</div>${text}
    ${pen && html`<${Pen} label=${pen} busy=${busy} onClick=${onPen} />`}${below && html`<div class="idea-below">${below}</div>`}</div>`;
}

// As long as there is no title, topic and title are one and change together
function Topic({ i }) {
  const from = useRef(null), begin = () => { from.current ||= { topic: i.topic, both: undecided(i) }; };
  const put = v => { begin(); v = v.replace(/\s*\n\s*/g, ' '); if (from.current.both) { const k = (i.titles ||= [i.title]).indexOf(i.title); i.titles[Math.max(0, k)] = v; i.title = v; } i.topic = v; keep(i); draw(); };
  // An empty topic is none: what stood there comes back
  const end = () => { const f = from.current; from.current = null; if (!f || same(i.topic ?? i.title)) return; if (f.topic == null) delete i.topic; else { i.topic = f.topic; if (f.both) { i.title = f.topic; i.titles = [f.topic]; } } save(i); draw(); };
  const j = jobFor(i, 'titles'), n = workOf(i).titles?.length;
  return html`<${Field} id="f-topic" label="Thema" go rows=${1} value=${topicOf(i)} placeholder="Law of Attraction" onInput=${put} pen=${n ? 'Neue Titel vorschlagen' : 'Titel vorschlagen'} busy=${j && isWorking(j)} onPen=${() => pitch(i)}
    onFocusCapture=${begin} onBlurCapture=${end} onKeyDown=${e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } }} below=${j && html`<${JobLine} j=${j} />`} />`;
}

// The text of the engine that stands in a field word for word, with the title it was written for. null when the person has written it
const wrote = (i, k) => { const w = workOf(i), t = same(i[k]); if (!t) return null; const l = (w.titles || []).flatMap(r => r.list.map(x => ({ id: x.id, title: x.title, text: x.texts[k] }))).concat((w.idea?.words || []).filter(x => x.k === k)).filter(x => same(x.text) === t); return l.find(x => x.title === i.title) || l[0] || null; };
function Words({ i, k, label, placeholder }) {
  const by = canEngine() && wrote(i, k), other = by && !undecided(i) && by.title !== i.title, o = canEngine() && workOf(i).idea?.offers?.[k], j = jobFor(i, 'words', k), answer = yes => engine('idea', 'offer', i.id, k, yes).then(undo(i, 'Übernommen'), say);
  return html`<${Field} id=${'f-' + k} label=${label} go=${other} value=${i[k]} placeholder=${placeholder} onInput=${v => { i[k] = v; keep(i); draw(); }} pen=${same(i[k]) ? `„${label}“ neu schreiben` : `„${label}“ schreiben`} busy=${j && isWorking(j)} onPen=${() => askFor(i, 'words', k)}
    more=${by && html`${other && html`<span class="idea-has">Gehört zu einem anderen Titel</span>`}<${Rate} key=${by.id} i=${i} step="idee" id=${`${by.id}-${k}`} what=${`${label} „${same(i[k])}“`} />`}
    below=${(j && isStuck(j) || o) && html`${j && isStuck(j) && html`<${JobLine} j=${j} />`}${o && html`<div class="idea-o" role="group" aria-label=${`Vorschlag für „${label}“`}><p>${o.text}</p><footer><button class="pill small" onClick=${() => answer(true)}>Übernehmen</button><button class="pill small ghost" onClick=${() => answer(false)}>Verwerfen</button></footer></div>`}`} />`;
}

/* ---------- titles ---------- */

const EARNS = { yes: 'Ja', limited: 'Eingeschränkt', no: 'Nein' }, HOW = 'Eine Einschätzung der Engine, keine Vorhersage. Neugier zählt 45 Prozent, Klarheit 30, Zielgruppe 25.';
const takeTitle = (i, x) => engine('idea', 'take', i.id, x.id).then(undo(i, 'Titel übernommen'), say);
const TitleRate = ({ i, x }) => html`<${Rate} key=${x.id} i=${i} step="idee" id=${x.id} what=${`Titel „${x.title}“`} />`;
const tooLong = x => x.title.length > 60 && html`<p class="idea-long">${x.title.length} Zeichen, auf dem Handy wird das Ende oft abgeschnitten.</p>`;

// Why this one, and the values the score is made of
const Merits = ({ x }) => html`<p class="idea-say">${x.say}</p>${tooLong(x)}
  <dl class="idea-v"><div class="s" title=${HOW}><dt>Catching Score</dt><dd>${x.score}</dd><dd class="n">Einschätzung</dd></div><div><dt>Neugier</dt><dd>${x.curiosity}</dd></div><div><dt>Klarheit</dt><dd>${x.clarity}</dd></div><div><dt>Zielgruppe</dt><dd>${x.fit}</dd></div>
    <div class="a"><dt>Monetarisierbar</dt><dd>${EARNS[x.ads]}</dd>${x.note && html`<dd class="n">${x.note}</dd>`}</div></dl>`;

// A title that is not chosen: smaller, with everything needed to change one's mind
function Other({ i, x, best }) {
  const has = i.titles?.includes(x.title), mark = () => { const was = i.titles; i.titles = [...(undecided(i) ? (was || []).filter(t => t !== i.title) : was || [i.title]), x.title]; save(i); draw(); toast('Als Variante gemerkt', () => { i.titles = was; save(i); }); };
  return html`<li class="idea-x"><p class="idea-a">${best ? 'Empfehlung' : x.angle}</p><h4>${x.title}</h4><p class="idea-say">${x.say}</p>${tooLong(x)}
    <p class="idea-q" title=${HOW}><b>${x.score}</b><span>Catching Score<small>Neugier ${x.curiosity}, Klarheit ${x.clarity}, Zielgruppe ${x.fit}</small></span></p>
    <p class="idea-m">Monetarisierbar: ${EARNS[x.ads].toLowerCase()}${x.note && html`<span>${x.note}</span>`}</p>
    <footer><button class="pill small ghost" aria-label=${`„${x.title}“ nehmen`} onClick=${() => takeTitle(i, x)}>Nehmen</button>${has ? html`<span class="idea-has">Steht bei den Varianten</span>` : html`<button class="quiet" onClick=${mark}>Als Variante merken</button>`}<${TitleRate} i=${i} x=${x} /></footer></li>`;
}

// The title itself, by the engine or by hand. Left empty, the topic stands in for it again. mine: the person is writing it, then every letter stands there as it is, also when it reads like the topic for a moment
function Title({ i, x, mine, setMine }) {
  const typed = useRef(false), blank = undecided(i) || i.topic == null, put = v => { typed.current = true; if (!mine) setMine(true); v = v.replace(/\s*\n\s*/g, ' '); i.topic ??= i.title; const l = (i.titles ||= [i.title]), k = l.indexOf(i.title); if (k < 0) l.push(v); else l[k] = v; i.title = v; keep(i); draw(); };
  const end = () => {
    if (!typed.current) return; typed.current = false; // the field stays where it is, otherwise the next click would miss
    if (!same(i.title)) { const l = (i.titles || []).filter(same); i.title = topicOf(i); i.titles = l.length ? l : [i.title]; save(i); draw(); }
    else if (undecided(i)) { const l = tasksOf(i, 'verpackung'), t = l.find(t => t.t === 'Titel gewählt'); if (t) { t.done = true; (i.tasks ||= {}).verpackung = l; save(i); draw(); } } // the topic itself is to be the title
  };
  return html`<${Field} id="f-title" label="Titel" cls="big idea-t" rows=${1} value=${blank && !typed.current ? '' : i.title} placeholder=${workOf(i).titles?.length ? 'Dein eigener Titel' : 'Der Stift beim Thema macht dir Vorschläge'} onInput=${put} onBlurCapture=${end}
    onKeyDown=${e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } }} more=${x && html`<${TitleRate} i=${i} x=${x} />`} below=${x && html`<${Merits} x=${x} />`} />`;
}

// Without a decision the recommendation stands large and the alternatives small. Once one is taken, its reasons stand below the title and the others stay within reach
function Titles({ i }) {
  const w = workOf(i), [r, ...old] = w.titles || [], [open, setOpen] = useState(false), [mine, setMine] = useState(false), all = (w.titles || []).flatMap(r => r.list), x = all.find(y => y.title === i.title) || null, took = !!r?.list.some(y => y === x || y.id === w.idea?.took), [best] = r?.list || [];
  const rest = !r ? [] : r.list.filter(y => y !== (took ? x : best)), past = old.flatMap(o => o.list).filter(y => y !== x);
  const shown = mine || (i.topic != null && (took || !r || !undecided(i))), write = () => { setMine(true); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('f-title')?.focus())); };
  return html`${shown && html`<${Title} i=${i} x=${x} mine=${mine} setMine=${setMine} />`}
    ${r && html`<section class="idea-r" aria-label="Vorschläge">
      ${!took && html`<article class="idea-best"><p class="idea-a"><b>Empfehlung</b>${best.angle}</p><h3>${best.title}</h3><${Merits} x=${best} /><footer><button class="pill" onClick=${() => takeTitle(i, best)}>Titel nehmen</button>${!shown && html`<button class="quiet" onClick=${write}>Selbst schreiben</button>`}<${TitleRate} i=${i} x=${best} /></footer></article>`}
      ${rest.length > 0 && html`<h3 class="sr">${took ? 'Andere Vorschläge' : 'Alternativen'}</h3><ul class="idea-xs">${rest.map(y => html`<${Other} key=${y.id} i=${i} x=${y} best=${y === best} />`)}</ul>`}
      ${same(r.topic) !== same(topicOf(i)) && html`<p class="idea-for">Vorgeschlagen für „${r.topic}“.</p>`}
    </section>`}
    ${(past.length > 0 || w.past.idee?.length > 0) && html`<div class="idea-old">${past.length > 0 && html`<button class="quiet" aria-expanded=${open} onClick=${() => setOpen(!open)}>Frühere Vorschläge<${Icon} n=${open ? 'caret-up' : 'caret-down'} s=${14} /></button>`}<${Versions} i=${i} step="idee" />
      ${open && past.length > 0 && html`<ul>${past.map(y => html`<li key=${y.id}><b>${y.score}</b><p>${y.title}</p><button class="pill small ghost" aria-label=${`„${y.title}“ nehmen`} onClick=${() => takeTitle(i, y)}>Nehmen</button></li>`)}</ul>`}</div>`}`;
}

/* ---------- sources ---------- */

const siteOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function Sources({ i }) {
  const l = i.sources || [], j = jobFor(i, 'sources'), s = workOf(i).idea || {}, doubt = s.doubt?.of === [i.title, i.premise].join('\n') && s.doubt.text, lost = writes() && !S.engine.writer.search; if (!l.length && !j && !same(i.premise)) return null;
  const drop = (x, k) => { i.sources = l.filter(y => y !== x); save(i); draw(); toast('Quelle entfernt', () => { i.sources = i.sources.toSpliced(k, 0, x); save(i); }); };
  return html`<section class="idea-f idea-s" aria-labelledby="idea-s"><p class="idea-l"><b id="idea-s">Quellen</b></p>
    <div class="idea-sl">${l.length ? html`<ul>${l.map((x, k) => html`<li key=${x.url + k}><div><p>${x.claim}</p><button onClick=${() => zentrale.open(x.url).catch(say)} title=${x.url}>${x.title || siteOf(x.url)}<span>${siteOf(x.url)}</span></button></div><button class="job-x" aria-label=${`Quelle „${x.title || siteOf(x.url)}“ entfernen`} title="Entfernen" onClick=${() => drop(x, k)}><${Icon} n="x" s=${14} /></button></li>`)}</ul>`
      : (!j || isStuck(j)) && html`<p class="idea-none">${s.none ? 'Die Suche hat nichts Verlässliches gefunden.' : lost ? 'Quellen im Netz sucht nur Claude. Bei Google ist das nicht kostenlos.' : 'Was im Video behauptet wird, bekommt hier seinen Beleg.'}</p>`}
      ${s.none && l.length > 0 && !j && html`<p class="idea-none">Mehr hat die Suche nicht gefunden.</p>`}${doubt && html`<p class="idea-d"><${Icon} n="warning-circle" s=${20} /><span>${doubt}</span></p>`}${j && html`<${JobLine} j=${j} />`}</div>
    ${!lost && html`<${Pen} label=${l.length ? 'Weitere Quellen suchen' : 'Quellen suchen'} busy=${j && isWorking(j)} onClick=${() => askFor(i, 'sources')} />`}</section>`;
}

/* ---------- how good it is ---------- */

// The number from the cards, here with its reason. A video in the making only shows what was judged before
function Potential({ i }) {
  const p = potOf(i); if (!p && i.state !== 'idea') return null;
  return html`<section class="idea-p" aria-label="Potential"><b>${p ? p.v : '–'}</b><div><h3>Potential</h3><p>${p ? p.why : judging() ? 'wird bewertet' : canEngine() && !writes() ? 'Eine Zahl von 1 bis 100, sobald Google oder Claude verbunden ist.' : 'Noch nicht bewertet'}</p></div></section>`;
}

/* ---------- the step ---------- */

function IdeaStep({ i }) {
  const r = i.from && D().radar.find(x => x.id === i.from), on = canEngine(), done = on && jobsOf(i, 'idee').some(j => j.state === 'ready');
  useEffect(() => { if (done) please('jobs', 'seen', i.id, 'idee'); }, [done, i.id]);
  // On the left what it is called, on the right what it is about, so that the whole idea can be seen at once
  return html`<div class=${'halves fields' + (on ? ' idea' : '')}><div>
      <${Topic} key=${'t' + i.id} i=${i} />
      ${on && html`<${Titles} key=${i.id} i=${i} />`}
      ${r && html`<div class="ref"><span class="thumb"><${Pic} i=${r} /></span><p><b>Ausgelöst von</b>${r.title}<span>${chan(r.ch)?.name || r.who}</span></p></div>`}
    </div><div>
      <${Potential} i=${i} />
      <${Words} i=${i} k="premise" label="Worum geht es?" placeholder="Ein Satz, den auch ein Zehnjähriger versteht" />
      <${Words} i=${i} k="why" label="Warum klickt jemand darauf?" placeholder="Weil …" />
      ${on && html`<${Sources} i=${i} /><${Quotas} uses=${USES.idee} />`}
    </div></div>`;
}
// Not now after all: the video goes back to the ideas, with everything that is done
function BackToIdeas({ i }) {
  if (i.state !== 'work') return null;
  return html`<span class="pick"><button class="pill small glass" title="Zurück zu den Ideen" onClick=${() => { const b = { state: i.state, posts: i.posts }; i.state = 'idea'; i.posts = []; save(i); closeVideo(); toast('Zurück bei den Ideen', () => { Object.assign(i, b); save(i); }); }}><${Icon} n="lightbulb" s=${18} /><span>Zurück zu den Ideen</span></button></span>`;
}
return { IdeaStep, BackToIdeas, pitch, takeTitle };
})();

DESKS.idee = { Panel: IdeaStep, Pick: BackToIdeas, wide: true };
