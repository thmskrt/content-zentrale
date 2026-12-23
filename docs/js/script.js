// Step "Skript": the script set like a screenplay. On the left what is spoken, on the right what one sees and hears.
// The sections and everything one can do to them come from secs.js. The engine writes a whole script as a proposal, reads it through, and talks about it (main/engine/parts/script.js).
'use strict'; // so that the functions in the block below stay in it
{
const TARGET = { long: 480, clip: 35 }, LENGTHS = { long: [300, 480, 600, 900, 1200, 1800], clip: [20, 35, 50, 90] }, targetOf = i => i.target || TARGET[i.kind] || TARGET.long;
const HINT = { text: 'Was wird gesprochen?', bild: 'Was sieht man?', ton: 'Was hört man?' }, NAME = { text: 'Sprechtext', bild: 'Bild', ton: 'Ton' }, KINDS = { hook: 'Einstieg', faden: 'Roter Faden', laenge: 'Länge', wiederholung: 'Wiederholung', fakt: 'Ohne Quelle', werbung: 'Werbung' };
// "8" and "8:30" are minutes, for a Short a single number is seconds
const seconds = (t, i) => { const m = /^\s*(\d+)(?:[:.,](\d\d?))?/.exec(t); if (!m) return null; const n = m[2] != null || i.kind !== 'clip' ? +m[1] * 60 + +(m[2] || 0) : +m[1]; return n >= 5 && n <= 7200 ? n : null; };
const claudeOn = () => canEngine() && S.engine.claude.on, about = n => `ungefähr ${num(Math.round(n / 60 * WPM / 10) * 10)} Wörter`;

/* ---------- working on the sections ---------- */

// While there is no section yet, an empty one stands there to type into. It becomes real with the first letter
const first = new Map(), empty = id => ({ id, text: '', bild: '', ton: '' });
const list = i => { const l = Secs.secsOf(i); if (l.length) return l; if (!first.has(i.id)) first.set(i.id, Secs.newId()); return [empty(first.get(i.id))]; };
const put = (i, secs, typing) => { first.delete(i.id); Secs.put(i, secs); save(i, typing); draw(); };
const type = (i, id, f, v) => { here().view = 'mine'; put(i, list(i).map(s => s.id === id ? { ...s, [f]: v } : s), true); };
let caret = null; // where the cursor goes after the next drawing: { id, f, at, to, mid } or { id, nr: true }
const placeCaret = () => {
  const c = caret, e = c && document.getElementById(c.nr ? 'sk-nr-' + c.id : `sk-${c.f || 'text'}-${c.id}`); if (!e) return; caret = null; e.focus({ preventScroll: true });
  if (!c.nr) e.setSelectionRange(c.at ?? e.value.length, c.to ?? c.at ?? e.value.length); const show = () => (e.closest('.sk-sec') || e).scrollIntoView({ block: c.mid ? 'center' : 'nearest' }); show(); if (c.mid) requestAnimationFrame(() => requestAnimationFrame(show)); // what lay far away has its true height only now
};
// Cutting, joining, moving and deleting can be taken back with Cmd+Z, as long as nothing was typed since. Typing itself has the undo of the field
const past = [], print = l => JSON.stringify(l);
const change = (i, secs, spot) => { const was = list(i), now = print(secs); if (now === print(was)) return; past.push({ i: i.id, was, now, spot: caretNow() }); if (past.length > 60) past.shift(); caret = spot || null; put(i, secs); };
const takeBack = i => { const p = past.at(-1); if (p?.i !== i.id || p.now !== print(list(i))) return false; past.pop(); caret = p.spot; put(i, p.was); return true; };
const caretNow = () => { const e = document.activeElement, m = /^sk-(text|bild|ton|nr)-(\w+)$/.exec(e?.id || ''); return !m ? null : m[1] === 'nr' ? { id: m[2], nr: true } : { id: m[2], f: m[1], at: e.selectionStart }; };

const add = (i, to, side) => { const s = empty(Secs.newId()); change(i, Secs.add(list(i), s, to, side), { id: s.id }); };
const cut = (i, id) => { const e = document.getElementById('sk-text-' + id), at = e?.selectionStart ?? 0, n = Secs.newId(), l = Secs.cut(list(i), id, at, n); change(i, l, { id: l.findIndex(s => s.id === n) < l.findIndex(s => s.id === id) ? id : n, at: 0 }); };
const join = (i, id) => { const r = Secs.join(list(i), id); if (r) change(i, r.secs, { id: r.id, at: r.at }); };
const step = (i, id, d) => { const c = caretNow(); change(i, Secs.step(list(i), id, d), c?.id === id ? c : { id, nr: true }); };
function drop(i, id) {
  const was = list(i), k = was.findIndex(s => s.id === id), s = Secs.numbered(was)[k], next = was[k + 1] || was[k - 1]; change(i, Secs.drop(was, id), next && { id: next.id, nr: true });
  if (!Secs.blank([s])) toast(`${s.name} gelöscht`, () => { caret = { id, nr: true }; put(i, Secs.undrop(list(i), was, id)); });
}
const part = (i, id, name) => change(i, Secs.part(list(i), id, name), name == null ? { id } : { id, f: 'part' });
// Several paragraphs at once become several sections
function paste(e, i, id) {
  const l = Secs.split(e.clipboardData?.getData('text/plain')).map(s => s.text); if (l.length < 2) return; e.preventDefault();
  const { selectionStart: a, selectionEnd: b, value: v } = e.currentTarget, more = l.slice(1).map(text => ({ ...empty(Secs.newId()), text })), end = v.slice(b).trim(), at = more.at(-1).text.length; if (end) more.at(-1).text += ' ' + end;
  let secs = list(i).map(s => s.id === id ? { ...s, text: v.slice(0, a) + l[0] } : s), to = id; for (const s of more) { secs = Secs.add(secs, s, to); to = s.id; } change(i, secs, { id: to, at });
}
function keys(e, i, id, f) {
  const cmd = e.metaKey || e.ctrlKey, t = e.currentTarget, v = t.value ?? '', a = t.selectionStart, one = a === t.selectionEnd, does = fn => { e.preventDefault(); e.stopPropagation(); fn(); };
  if (e.isComposing) return;
  if (cmd && (e.altKey || (e.metaKey && e.ctrlKey)) && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) return does(() => step(i, id, e.key === 'ArrowUp' ? -1 : 1));
  if (cmd && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && takeBack(i)) return e.preventDefault();
  if (!f) return;
  if (cmd && e.key === 'Enter') return does(() => f === 'text' ? cut(i, id) : add(i, id, 'after'));
  if (cmd || e.shiftKey || e.altKey || !one) return;
  if (e.key === 'Backspace' && a === 0 && f === 'text' && list(i)[0].id !== id) return does(() => join(i, id));
  // At the edge of a field the arrows go on into the next section
  const up = a === 0 && e.key === 'ArrowUp', down = a === v.length && e.key === 'ArrowDown'; if (!up && !down) return;
  const l = list(i), next = l[l.findIndex(s => s.id === id) + (up ? -1 : 1)]; if (next) does(() => { caret = { id: next.id, f, at: up ? null : 0 }; placeCaret(); });
}

/* ---------- moving with the mouse or a finger ---------- */

// A section is held by its number. A line shows where it would land, at the edge of the window the page moves along
let pulled = false; // then the click that follows does not open the menu
function pull(e, i, s) {
  pulled = false; if (e.button) return; const chip = e.currentTarget, own = chip.closest('.sk-sec'), all = chip.closest('.sk-list'), page = chip.closest('.pane, #main') || document.scrollingElement, x0 = e.clientX, y0 = e.clientY; let x = x0, y = y0, ghost = null, raf = 0, goal = null;
  const unmark = () => { goal?.[0].removeAttribute('data-drop'); goal = null; }, follow = () => {
    const f = page.getBoundingClientRect(), top = Math.max(0, f.top), end = Math.min(innerHeight, f.bottom), by = y < top + 70 ? y - top - 70 : y > end - 70 ? y - end + 70 : 0; if (by) page.scrollTop += Math.max(-24, Math.min(24, by / 3));
    ghost.style.transform = `translate(${x + 12}px, ${y - 18}px)`; const l = [...all.children], li = l.find(e => y < e.getBoundingClientRect().bottom) || l.at(-1), b = li.getBoundingClientRect(), side = y < b.top + b.height / 2 ? 'before' : 'after';
    if (goal?.[0] !== li || goal[1] !== side) { unmark(); if (li !== own) { goal = [li, side]; li.dataset.drop = side; } } raf = requestAnimationFrame(follow);
  };
  const move = e => { x = e.clientX; y = e.clientY; if (ghost || Math.hypot(x - x0, y - y0) < 5) return; pulled = true; ghost = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'sk-ghost' })); ghost.append(Object.assign(document.createElement('b'), { textContent: s.name }), ' ' + (s.text || s.bild).slice(0, 80)); own.dataset.held = ''; follow(); };
  const end = done => { for (const [n, f] of on) removeEventListener(n, f, true); cancelAnimationFrame(raf); ghost?.remove(); delete own.dataset.held; const g = done && goal; unmark(); if (g) change(i, Secs.move(list(i), s.id, g[0].dataset.id, g[1]), { id: s.id, nr: true }); };
  const on = [['pointermove', move], ['pointerup', () => end(true)], ['pointercancel', () => end(false)], ['keydown', e => { if (e.key === 'Escape' && ghost) { e.preventDefault(); e.stopPropagation(); end(false); } }]]; for (const [n, f] of on) addEventListener(n, f, true);
}

/* ---------- one section ---------- */

const Field = ({ i, s, f, mark }) => html`<div class=${'grow sk-' + f}><div aria-hidden="true">${(s[f] || mark || HINT[f]) + '\n'}</div><textarea id=${`sk-${f}-${s.id}`} rows="1" aria-label=${`${NAME[f]}, ${s.name}`} spellcheck=${false} placeholder=${mark || HINT[f]} value=${s[f]} onInput=${e => type(i, s.id, f, e.currentTarget.value)} onKeyDown=${e => keys(e, i, s.id, f)} onPaste=${f === 'text' ? e => paste(e, i, s.id) : null} /></div>`;
function Menu({ i, s, k, n, close }) {
  const ref = useRef(), own = f => () => { close(); f(); }, sign = t => !S.phone && html`<kbd>${t}</kbd>`;
  useEffect(() => { ref.current.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); ref.current.scrollIntoView({ block: 'nearest' }); const out = e => { if (!ref.current?.parentNode.contains(e.target)) close(); }; addEventListener('pointerdown', out, true); return () => removeEventListener('pointerdown', out, true); }, []);
  const move = e => {
    const l = [...ref.current.querySelectorAll('button:not(:disabled)')], at = l.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.stopPropagation(); close(); document.getElementById('sk-nr-' + s.id)?.focus(); } else if (e.key === 'Tab') close();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); l[(at + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); }
  };
  return html`<div class="sk-menu" role="menu" aria-label=${s.name} ref=${ref} onKeyDown=${move}>
    <button role="menuitem" disabled=${!k} onClick=${own(() => step(i, s.id, -1))}>Nach oben${sign('⌃⌘↑')}</button><button role="menuitem" disabled=${k === n - 1} onClick=${own(() => step(i, s.id, 1))}>Nach unten${sign('⌃⌘↓')}</button><hr />
    <button role="menuitem" onClick=${own(() => cut(i, s.id))} disabled=${!s.text.trim()}>An der Schreibmarke teilen${sign('⌘↩')}</button><button role="menuitem" disabled=${!k} onClick=${own(() => join(i, s.id))}>Mit dem vorigen verbinden${sign('⌫')}</button><hr />
    <button role="menuitem" onClick=${own(() => add(i, s.id, 'before'))}>Davor einfügen</button><button role="menuitem" onClick=${own(() => add(i, s.id, 'after'))}>Danach einfügen</button>
    ${k > 0 && s.chap != null ? html`<button role="menuitem" onClick=${own(() => part(i, s.id, null))}>Teil auflösen</button>` : (k > 0 || s.chap == null) && html`<button role="menuitem" onClick=${own(() => part(i, s.id, ''))}>${k ? 'Neuer Teil ab hier' : 'Teil benennen'}</button>`}<hr />
    <button role="menuitem" onClick=${own(() => drop(i, s.id))}>Löschen</button></div>`;
}
const talk = (i, s) => { here().sec = s.id; draw(); document.getElementById('chat-in')?.focus({ preventScroll: innerWidth > 760 }); };
// What the reading has found here. What was counted has no words yet, they are put together where it is shown
function Note({ i, s, n, name }) {
  const at = id => name(id) || 'einer anderen Stelle', says = n.text ? n.text.replace(/\[\[(\w+)\]\]/g, (_, id) => at(id)) : n.kind === 'laenge' ? `Zu lang für ein einziges Bild, das sind ${Math.round(s.dur)} Sekunden.` : `„${n.quote}“ kommt schon in ${at(n.with)} vor.`;
  const wish = n.wish || (n.text ? n.text.replace(/\[\[(\w+)\]\]/g, (_, id) => at(id)) : n.kind === 'laenge' ? 'Teile diesen Abschnitt in zwei, jeder mit seinem eigenen Bild.' : `Sag das hier anders: „${n.quote}“ kommt schon in ${at(n.with)} vor.`);
  return html`<div class="sk-note"><p><b>${KINDS[n.kind] || 'Hinweis'}</b> ${says}</p>${claudeOn() && (n.asked ? html`<span>Im Gespräch</span>` : html`<button class="quiet ask" onClick=${() => { here().sec = s.id; please('script', 'ask', i.id, n.id, wish, { id: s.id, label: s.name }); }}>Ändern lassen</button>`)}<button class="quiet" onClick=${() => please('script', 'settle', i.id, n.id)}>Erledigt</button></div>`;
}
// A section draws itself anew only when something in it has changed. With eighty of them that is what keeps typing light
function Sec({ i, s, k, n, many, open, setOpen, notes, name }) {
  const kept = useRef({}), on = canEngine(), ai = claudeOn(), mine = here().sec === s.id, rate = on && workOf(i).rates.find(r => r.ref === s.id && r.step === 'skript'), key = print([s.text, s.bild, s.ton, s.chap, s.name, clock(s.at), k === n - 1, !k, many, open, on, ai, mine, rate?.v, notes, notes.map(n => name(n.with)), S.phone]);
  if (kept.current.key === key && kept.current.i === i) return kept.current.v;
  const v = html`<li class=${'sk-sec' + (open ? ' open' : '') + (mine && on ? ' mine' : '')} data-id=${s.id}>
    ${k > 0 && html`<button class="sk-gap" tabindex="-1" aria-label=${`Abschnitt vor ${s.name} einfügen`} title="Abschnitt einfügen" onClick=${() => add(i, s.id, 'before')}><${Icon} n="plus" s=${14} /></button>`}
    ${s.first && (many || s.chap != null) && html`<input id=${'sk-part-' + s.id} class="sk-chap" aria-label=${`Name von Teil ${s.part}`} placeholder=${`Teil ${s.part}`} autocomplete="off" value=${s.chap || ''} onInput=${e => put(i, Secs.part(list(i), s.id, e.currentTarget.value), true)}
      onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); caret = { id: s.id, at: 0 }; placeCaret(); } else if (e.key === 'Backspace' && !e.currentTarget.value && k) { e.preventDefault(); part(i, s.id, null); } else keys(e, i, s.id); }} />`}
    <div class="sk-row"><div class="sk-num"><button id=${'sk-nr-' + s.id} class="sk-nr" aria-haspopup="menu" aria-expanded=${open} title="Ziehen verschiebt, ein Klick zeigt mehr" onPointerDown=${e => pull(e, i, s)} onClick=${() => { if (!pulled) setOpen(open ? null : s.id); pulled = false; }} onKeyDown=${e => keys(e, i, s.id)}>${s.name}</button><span>${clock(s.at)}</span>
        ${open && html`<${Menu} i=${i} s=${s} k=${k} n=${n} close=${() => setOpen(null)} />`}</div>
      <div class="sk-left"><${Field} i=${i} s=${s} f="text" mark=${n === 1 && 'Der erste Satz entscheidet, ob jemand bleibt.'} />${notes.map(x => html`<${Note} key=${x.id} i=${i} s=${s} n=${x} name=${name} />`)}
        ${on && !Secs.blank([s]) && html`<div class="sk-tools"><${Rate} i=${i} step="skript" id=${s.id} what=${`${s.name}: „${s.text.slice(0, 300)}“${s.bild ? ` Bild: ${s.bild.slice(0, 200)}` : ''}`} />${ai && html`<button class="quiet" aria-pressed=${mine} onClick=${() => talk(i, s)}>${notes.length ? 'Etwas anderes ändern lassen' : 'Ändern lassen'}</button>`}</div>`}</div>
      <div class="sk-right"><${Field} i=${i} s=${s} f="bild" /><div class="sk-sound"><${Icon} n="speaker-high" s=${15} /><${Field} i=${i} s=${s} f="ton" /></div></div></div></li>`;
  kept.current = { key, i, v }; return v;
}
// The same page to read, for a script that is being written or waits for a yes
const Read = ({ secs, many }) => html`<ol class="sk-list read">${Secs.timed(secs).map(s => html`<li key=${s.id} class="sk-sec">${s.first && many && s.chap && html`<h3 class="sk-chap">${s.chap}</h3>`}
  <div class="sk-row"><div class="sk-num"><b class="sk-nr">${s.name}</b><span>${clock(s.at)}</span></div><div class="sk-left"><p class="sk-text">${s.text}</p></div><div class="sk-right">${s.bild && html`<p class="sk-bild">${s.bild}</p>`}${s.ton && html`<div class="sk-sound"><${Icon} n="speaker-high" s=${15} /><p class="sk-ton">${s.ton}</p></div>`}</div></div></li>`)}</ol>`;

/* ---------- having it written ---------- */

const PLAN = [['question', 'Frage'], ['promise', 'Einstieg'], ['form', 'Bauart'], ['turn', 'Wendung'], ['ending', 'Ende'], ['motif', 'In den Bildern'], ['different', 'Anders als zuletzt']];
const Plan = ({ p, open }) => p?.question && html`<details class="sk-plan" open=${open}><summary>Aufbau<${Icon} n="caret-right" s=${16} /></summary><dl>${PLAN.map(([k, name]) => p[k] && html`<div key=${k}><dt>${name}</dt><dd>${p[k]}</dd></div>`)}</dl>
  ${p.parts?.length > 1 && html`<ol>${p.parts.map((x, k) => html`<li key=${k}><span>${x.seconds > 0 && clock(x.seconds)}</span><p><b>${x.name}</b>${x.what}</p></li>`)}</ol>`}</details>`;
// How long, what matters this time, and off it goes
function Ask({ i, again }) {
  const h = here(), key = 'wish-' + i.id, t = targetOf(i), opts = LENGTHS[i.kind] || LENGTHS.long, unit = i.kind === 'clip' ? 1 : 60, close = () => { delete h.again; draw(); }, setT = n => { if (n) { i.target = n; save(i); } draw(); };
  const go = e => { e.preventDefault(); h.view = 'new'; please('script', 'write', i.id, { target: t, wish: h[key] || '' }).then(id => { if (id) { delete h[key]; close(); } }); };
  return html`<form class="sk-ask" onSubmit=${go}><h3>${again ? 'Ein neuer Anlauf' : 'Wie lang soll es werden?'}</h3>
    <div class="sk-len"><${Seg} label="Länge" value=${t} options=${opts.map(n => [n, String(n / unit)])} onPick=${setT} /><label class="sr" for="sk-other">Andere Länge</label><input id="sk-other" autocomplete="off" placeholder="Andere" value=${opts.includes(t) ? '' : clock(t)} onChange=${e => setT(seconds(e.currentTarget.value, i))} /><span>${unit === 1 ? 'Sekunden' : 'Minuten'}, ${about(t)}</span></div>
    <label class="sr" for="sk-wish">Was ist dir dabei wichtig?</label><${Grow} id="sk-wish" value=${h[key]} placeholder=${again ? 'Was soll diesmal anders sein?' : 'Was ist dir dabei wichtig? Kann auch leer bleiben.'} onInput=${v => { h[key] = v; draw(); }} />
    <footer><button class="pill">Skript schreiben</button>${again && html`<button type="button" class="pill ghost" onClick=${close}>Abbrechen</button>`}<p>${again ? 'Dein Skript bleibt, bis du das neue übernimmst.' : !approved(i, 'idee') ? 'Es geht los, sobald Idee, Titel und Thumbnail freigegeben sind.' : ''}</p></footer></form>`;
}
// What is finished of a new script, and what is just coming in
function draftOf(d, live) {
  const many = (d.plan?.parts.length || 0) > 1, now = live?.parts && live.n === d.parts.length ? live.parts.map((p, k) => ({ name: p?.name, secs: (p?.sections || []).filter(s => s?.text).map((s, j) => ({ ...empty(`n${k}x${j}`), ...s })) })) : [];
  return { many, secs: [...d.parts, ...now].flatMap(p => p.secs.map((s, k) => k || !many ? s : { ...s, chap: p.name || '' })) };
}
const takeDraft = i => engine('script', 'take', i.id).then(v => { here().view = 'mine'; draw(); if (v) toast('Übernommen', () => { here().view = 'new'; please('work', 'back', i.id, 'skript', v); }); }, say);
const dropDraft = i => please('script', 'drop', i.id).then(() => toast('Verworfen', () => { please('script', 'undrop', i.id); }));

/* ---------- the step ---------- */

function ScriptStep({ i }) {
  const h = here(), [open, setOpen] = useState(null), w = canEngine() ? workOf(i) : {}, x = w.script || {}, secs = list(i), blank = Secs.blank(secs), ai = claudeOn(), job = canEngine() && jobFor(i, 'script'), live = job && S.live[job.id], d = canEngine() && x.draft && (job || x.draft.plan) ? x.draft : null, busy = !!job && isWorking(job);
  useLayoutEffect(placeCaret); const news = canEngine() && jobsOf(i, 'skript').some(j => j.state === 'ready'); useEffect(() => { if (news) please('jobs', 'seen', i.id, 'skript'); }, [news]);
  const fresh = d && (blank || h.view !== 'mine'), draft = d && draftOf(d, live), l = Secs.timed(fresh ? draft.secs : secs), many = l.at(-1)?.part > 1, total = l.reduce((n, s) => n + s.dur, 0), words = l.reduce((n, s) => n + s.words, 0), target = fresh ? d.target : targetOf(i);
  const names = new Map(l.map(s => [s.id, s.name])), name = id => names.get(id), open_ = (x.notes || []).filter(n => Secs.holds(n, secs)), by = new Map(); for (const n of open_) by.set(n.sec, [...by.get(n.sec) || [], n]);
  const none = [], ask = ai && !d && !job && (blank || h.again), built = fresh ? d.plan : x.plan, plan = (fresh && live?.plan) || built, noBild = secs.filter(s => s.text.trim() && !s.bild.trim()).length, chatting = canEngine() && jobsOf(i, 'skript').some(j => j.kind === 'chat' && isWorking(j)), checking = canEngine() && jobFor(i, 'script-check');
  return html`<div class="sk">
    ${ask && html`<${Ask} i=${i} again=${!blank} />`}<${JobLines} i=${i} step="skript" />
    ${d && !(blank && busy) && html`<div class="sk-new">${!blank ? html`<${Seg} label="Fassung" value=${fresh ? 'new' : 'mine'} options=${[['mine', 'Dein Skript'], ['new', 'Neues Skript']]} onPick=${v => { h.view = v; draw(); }} />` : html`<p>${d.done ? 'Das neue Skript ist fertig.' : d.parts.length ? `${d.parts.length} von ${d.plan.parts.length} Teilen ${d.parts.length === 1 ? 'ist' : 'sind'} geschrieben.` : 'Der Aufbau steht.'}</p>`}
      ${fresh && !busy && html`<div>${!d.done && !job && ai && html`<button class="pill small" onClick=${() => please('script', 'write', i.id, { on: true })}>Weiterschreiben</button>`}${d.parts.length > 0 && html`<button class=${'pill small' + (d.done ? '' : ' ghost')} onClick=${() => takeDraft(i)}>Übernehmen</button>`}<button class="pill small ghost" onClick=${() => dropDraft(i)}>Verwerfen</button></div>`}</div>`}
    ${(!blank || (fresh && words > 0) || !ai) && html`<div class="sk-head"><p><b>${clock(total)}</b> von ${fresh ? clock(target) : html`<label class="sr" for="target">Ziellänge</label><input id="target" autocomplete="off" value=${clock(target)} onChange=${e => { const n = seconds(e.currentTarget.value, i); if (n) { i.target = n; save(i); } else e.currentTarget.value = clock(target); draw(); }} />`}</p>
      <span class="reach" aria-hidden="true"><b style=${`width:${Math.min(1, total / target) * 100}%`} /></span><p>${num(words)} ${words === 1 ? 'Wort' : 'Wörter'}</p>
      ${(fresh ? d.done : !blank && canEngine()) && html`<div class="sk-acts">${built && html`<${Rate} key=${built.at} i=${i} step="skript" id=${'skript' + (built.at || '')} what=${`Das ganze Skript „${i.title}“: ${built.form}`} />`}${ai && !fresh && html`<button class="pill small ghost" disabled=${!!checking} onClick=${() => please('script', 'check', i.id)}>Prüfen</button>${!d && !job && !h.again && html`<button class="pill small ghost" onClick=${() => { h.again = true; draw(); }}>Neu schreiben</button>`}`}</div>`}</div>`}
    <${Plan} p=${plan} open=${!!live?.plan} />
    ${!fresh && !blank && x.checked && !checking && html`<div class="sk-found"><p><b>${open_.length ? open_.length === 1 ? 'Ein Hinweis' : `${open_.length} Hinweise` : x.notes?.length ? 'Alle Hinweise sind erledigt.' : 'Geprüft, nichts gefunden.'}</b></p>
      ${secs.filter(s => by.has(s.id)).map(s => html`<button key=${s.id} class="sk-to" onClick=${() => { const n = by.get(s.id)[0], at = n.quote ? s.text.indexOf(n.quote) : -1; caret = { id: s.id, at: Math.max(0, at), to: at < 0 ? 0 : at + n.quote.length, mid: true }; placeCaret(); }}>${name(s.id)}</button>`)}<button class="quiet" onClick=${() => please('script', 'settle', i.id)}>${open_.length ? 'Alle verwerfen' : 'Ausblenden'}</button></div>`}
    ${!fresh && !blank && ai && noBild > 0 && !chatting && !d && html`<div class="sk-found"><p>${noBild === secs.length ? 'Die Bilder fehlen noch.' : noBild === 1 ? 'Bei einem Abschnitt fehlt noch das Bild.' : `Bei ${noBild} Abschnitten fehlt noch das Bild.`}</p><button class="pill small ghost" onClick=${() => please('chat', 'send', i.id, 'skript', 'Schreib Bild und Ton, wo sie noch fehlen. Der Sprechtext bleibt genau so.')}>Dazuschreiben lassen</button></div>`}
    ${fresh ? html`<${Read} secs=${draft.secs} many=${draft.many} />` : html`<ol class="sk-list">${l.map((s, k) => html`<${Sec} key=${s.id} i=${i} s=${s} k=${k} n=${l.length} many=${many} open=${open === s.id} setOpen=${setOpen} notes=${by.get(s.id) || none} name=${name} />`)}</ol>
      ${!blank && html`<footer class="sk-end"><button class="pill small ghost" onClick=${() => add(i, l.at(-1).id, 'after')}><${Icon} n="plus" s=${15} />Abschnitt</button>${canEngine() && html`<span>${x.dropped?.parts.length > 0 && !d && !job && html`<button class="quiet" onClick=${() => { h.view = 'new'; please('script', 'undrop', i.id); }}>Verworfenes Skript ansehen</button>`}${x.md && html`<button class="quiet" onClick=${() => please('work', 'show', i.id, x.md.file)}>Datei im Finder zeigen</button>`}</span>`}</footer>`}`}
  </div>`;
}

/* ---------- what the engine proposes in the conversation ---------- */

// What went and what came, word by word. When hardly anything stays, the old and the new stand one after the other
function compare(a, b) {
  const x = a.match(/\S+\s*/g) || [], y = b.match(/\S+\s*/g) || [], t = s => s.trim(), gap = s => /\n/.test(s) ? '\n' : ' '; if (!x.length || !y.length || x.length * y.length > 2e5) return null;
  const L = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1)); for (let k = x.length - 1; k >= 0; k--) for (let j = y.length - 1; j >= 0; j--) L[k][j] = t(x[k]) === t(y[j]) ? L[k + 1][j + 1] + 1 : Math.max(L[k + 1][j], L[k][j + 1]);
  if (L[0][0] < Math.max(x.length, y.length) * .4) return null; const out = [], say = (how, w) => { const s = t(w) + gap(w); out.at(-1)?.[0] === how ? out.at(-1)[1] += s : out.push([how, s]); };
  let k = 0, j = 0; while (k < x.length || j < y.length) if (k < x.length && j < y.length && t(x[k]) === t(y[j])) { say('same', y[j++]); k++; } else if (k < x.length && (j === y.length || L[k + 1][j] >= L[k][j + 1])) say('was', x[k++]); else say('now', y[j++]);
  return out;
}
function Compare({ was, now }) {
  const l = was && now ? compare(was, now) : null; if (!l) return html`${was && html`<p><del>${was}</del></p>`}${now && html`<p><ins>${now}</ins></p>`}`;
  return html`<p>${l.map(([how, w]) => how === 'same' ? w : html`<${how === 'was' ? 'del' : 'ins'}>${w.trim()}</${how === 'was' ? 'del' : 'ins'}>${w.at(-1)}`)}</p>`;
}
function ScriptOffer({ i, offer }) {
  const [all, setAll] = useState(false), secs = Secs.numbered(Secs.secsOf(i)), by = new Map(secs.map(s => [s.id, s])), nr = id => by.get(id)?.name, open = offer.state === 'open', l = offer.changes, full = open || all, shown = !full || all || l.length < 7 ? l : l.slice(0, 5);
  const to = id => () => { here().view = 'mine'; caret = { id, at: 0, mid: true }; draw(); }, Go = ({ id, children }) => by.has(id) ? html`<button class="sk-to" onClick=${to(id)}>${children}</button>` : html`<b>${children}</b>`;
  const head = c => {
    const n = nr(c.id), beside = nr(c.to) && `${c.side === 'before' ? 'vor' : 'nach'} ${nr(c.to)}`;
    if (c.do === 'insert') return html`<${Go} id=${c.id}>${n || 'Neu'}</${Go}> ${n ? 'neu' : beside || ''}${c.chap ? `, damit beginnt „${c.chap}“` : ''}`;
    if (c.do === 'delete') return html`<${Go} id=${c.id}>${n || 'Ein Abschnitt'}</${Go}> ${open ? 'fällt weg' : offer.state === 'taken' && !n ? 'ist gelöscht' : ''}`;
    if (c.do === 'move') return html`<${Go} id=${c.id}>${n || 'Ein Abschnitt'}</${Go}> ${open ? `kommt ${beside || 'an eine andere Stelle'}` : offer.state === 'taken' ? 'ist verschoben' : ''}`;
    if (c.do === 'part') return html`<${Go} id=${c.id}>${n || 'Ein Abschnitt'}</${Go}> ${c.chap == null ? 'gehört zum Teil davor' : `beginnt den Teil „${c.chap}“`}`;
    return html`<${Go} id=${c.id}>${n || 'Ein Abschnitt, den es nicht mehr gibt'}</${Go}>`;
  };
  return html`<p><b>${offer.label}</b></p><ul class=${'sk-offer' + (full ? '' : ' brief')}>${shown.map((c, k) => { const kept = open ? Secs.clash(c, by.get(c.id)).length > 0 || (c.do === 'edit' && !by.has(c.id)) : offer.left?.includes(k); return html`<li key=${k}><h4>${head(c)}</h4>
    ${full && c.do === 'edit' && Secs.FIELDS.filter(f => f in c.now).map(f => html`<div key=${f} class=${'f-' + f}>${f !== 'text' && html`<span>${NAME[f]}</span>`}<${Compare} was=${c.was[f]} now=${c.now[f]} /></div>`)}
    ${full && c.do === 'insert' && Secs.FIELDS.filter(f => c.s[f]).map(f => html`<div key=${f} class=${'f-' + f}>${f !== 'text' && html`<span>${NAME[f]}</span>`}<${Compare} now=${c.s[f]} /></div>`)}${full && c.do === 'delete' && html`<div class="f-text"><${Compare} was=${c.was.text || c.was.bild} /></div>`}
    ${kept && html`<p class="sk-kept">${by.has(c.id) ? 'Das hast du inzwischen selbst geändert. Deins bleibt.' : 'Den gibt es nicht mehr.'}</p>`}</li>`; })}</ul>
    ${(!full || shown.length < l.length) && html`<button class="quiet" onClick=${() => setAll(true)}>${full ? `Noch ${l.length - shown.length} Änderungen zeigen` : 'Änderungen zeigen'}</button>`}`;
}
const HINTS = { long: ['Der Einstieg braucht zu lange', 'In der Mitte mehr Humor', 'Das Ende überrascht noch nicht'], clip: ['Der erste Satz muss sofort treffen', 'Kürzer', 'Das Ende soll wieder am Anfang landen'] };
function Aside({ i }) {
  const h = here(), l = Secs.secsOf(i), s = h.sec && Secs.numbered(l).find(s => s.id === h.sec);
  return html`<${Chat} i=${i} step="skript" about=${s ? { id: s.id, label: s.name } : null} onAbout=${x => { h.sec = x?.id || null; draw(); }} Offer=${ScriptOffer} hints=${Secs.blank(l) ? [] : HINTS[i.kind] || HINTS.long} />`;
}

DESKS.skript = { Panel: ScriptStep, Aside };
}
