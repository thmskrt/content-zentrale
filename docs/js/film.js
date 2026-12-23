// The finished video: one button, how far it is, and the result to watch. Stands at the top of the step "Upload".

// What a film was made of, and what has changed since. The Mac uses this too, so it knows nothing of the page (main/engine/parts/film.js).
const FilmOf = (() => {
  const X = typeof module === 'object' ? require('./secs.js') : Secs;
  // The sections that go into the film: everything with a scene, and everything that needs one. A direction in [brackets] alone is not spoken
  const speaks = s => !!s.text.replace(/\[[^\]]*\]/g, '').trim(), list = (i, w) => X.numbered(X.secsOf(i)).filter(s => X.sceneOf(w, s) || speaks(s) || (s.bild || '').trim());
  const hash = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let k = 0; k < t.length; k++) { const c = t.charCodeAt(k); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ b >>> 16) >>> 0).toString(36) + ((b ^ a >>> 13) >>> 0).toString(36); };
  // Files change their names with the title. In the record they stand under `file`, there the names follow, so they are kept beside the rest and not in it
  const files = o => { const l = []; JSON.stringify(o ?? null, (k, v) => { if (k === 'file' && typeof v === 'string') l.push({ file: v }); return v; }); return l; }, rest = o => JSON.stringify(o ?? null, (k, v) => k === 'file' || k === 'url' ? undefined : v);
  // One entry per section: look (all that decides on the picture), voice and sounds (all that is only heard)
  const of = (i, w) => ({
    clip: i.kind === 'clip', music: (w.sound?.music || []).map(({ file, from, to, gain }) => ({ file, from, to, gain })),
    secs: list(i, w).map(s => { const x = X.sceneOf(w, s), { sounds = [], voice, ...spec } = x?.spec || {}; return { id: s.id, look: hash(rest([spec, x?.dur, x?.take])), files: files(spec), take: w.take?.[s.id] || null, voice: [voice?.at || 0, voice?.gain ?? 1], sounds: sounds.map(({ file, at, gain }) => ({ file, at, gain })) }; }),
  });
  const plain = o => JSON.stringify(o ?? null, (k, v) => k === 'url' ? undefined : v), same = (a, b) => plain(a) === plain(b);
  const seen = (a, b) => a.look === b.look && same(a.files, b.files), heard = (a, b) => a.take === b.take && same(a.voice, b.voice) && same(a.sounds, b.sounds);
  // null when the film is what it would be now, otherwise { secs: the sections that are different now, order, gone: how many are missing, music, kind }
  function changes(i, w, film) {
    const was = film?.of, now = of(i, w); if (!was) return null; const old = new Map(was.secs.map(s => [s.id, s])), here = new Set(now.secs.map(s => s.id));
    const secs = list(i, w).filter((s, k) => { const o = old.get(s.id); return !o || !seen(o, now.secs[k]) || !heard(o, now.secs[k]); }), gone = was.secs.filter(s => !here.has(s.id)).length, order = !same(was.secs.map(s => s.id).filter(id => here.has(id)), now.secs.map(s => s.id).filter(id => old.has(id))), music = !same(was.music, now.music), kind = was.clip !== now.clip;
    return secs.length || gone || order || music || kind ? { secs, gone, order, music, kind } : null;
  }
  const row = l => new Intl.ListFormat('de').format(l), some = l => row(l.length > 4 ? [...l.slice(0, 3), `${l.length - 3} weiteren`] : l);
  // The same in words, for „Seit diesem Film hat sich etwas geändert: …“
  const told = c => row([...(c.secs.length > 5 ? [`${c.secs.length} Abschnitte`] : c.secs.map(s => s.name)), ...(c.gone ? [c.gone > 1 ? `${c.gone} gestrichene Abschnitte` : 'ein gestrichener Abschnitt'] : []), ...(c.order ? ['die Reihenfolge'] : []), ...(c.music ? ['die Musik'] : []), ...(c.kind ? ['das Format'] : [])]);
  // What is missing before a film can be made: { step: where it is made, text }, or null
  function lacks(i, w) {
    const l = list(i, w), miss = (step, what, none) => !none.length ? null : { step, text: none.length === l.length ? `Es fehlen noch die ${what[1]}.` : `Es ${none.length > 1 ? `fehlen noch die ${what[1]}` : `fehlt noch die ${what[0]}`} von ${some(none.map(s => s.name))}.` };
    return !l.length ? { step: 'skript', text: 'Es fehlt noch das Skript.' } : miss('stimme', ['Aufnahme', 'Aufnahmen'], l.filter(s => speaks(s) && !X.takeOf(w, s))) || miss('schnitt', ['Szene', 'Szenen'], l.filter(s => !X.sceneOf(w, s)));
  }
  return { list, of, seen, heard, changes, told, lacks, some, row, same };
})();
if (typeof module === 'object') module.exports = FilmOf;

if (typeof ICONS === 'object') Object.assign(ICONS, {
  'corners-out': 'M220,48V88a12,12,0,0,1-24,0V60H168a12,12,0,0,1,0-24h40A12,12,0,0,1,220,48ZM88,196H60V168a12,12,0,0,0-24,0v40a12,12,0,0,0,12,12H88a12,12,0,0,0,0-24Zm120-40a12,12,0,0,0-12,12v28H168a12,12,0,0,0,0,24h40a12,12,0,0,0,12-12V168A12,12,0,0,0,208,156ZM88,36H48A12,12,0,0,0,36,48V88a12,12,0,0,0,24,0V60H88a12,12,0,0,0,0-24Z',
  'corners-in': 'M148,96V56a12,12,0,0,1,24,0V84h28a12,12,0,0,1,0,24H160A12,12,0,0,1,148,96ZM96,148H56a12,12,0,0,0,0,24H84v28a12,12,0,0,0,24,0V160A12,12,0,0,0,96,148Zm104,0H160a12,12,0,0,0-12,12v40a12,12,0,0,0,24,0V172h28a12,12,0,0,0,0-24ZM96,44A12,12,0,0,0,84,56V84H56a12,12,0,0,0,0,24H96a12,12,0,0,0,12-12V56A12,12,0,0,0,96,44Z',
});

/* ---------- watching it ---------- */

// f: a film of the record. Its controls are those of the step "Stimme": a line in as many pieces as there are sections, the space bar, the arrows
function Cinema({ i, f }) {
  const box = useRef(), film = useRef(), line = useRef(), time = useRef(), said = useRef(), fresh = useRef(true), rest = useRef(), text = useRef([]), [on, setOn] = useState(false), [k, setK] = useState(0), [full, setFull] = useState(false), [idle, setIdle] = useState(false), [bad, setBad] = useState(false), subs = !!f.srt && !!here().subs;
  const marks = f.marks || [], pos = () => fresh.current ? 0 : film.current?.currentTime || 0, at = p => Math.max(0, marks.findLastIndex(m => m.at <= p + .02)), end = k => marks[k + 1]?.at ?? f.dur;
  const paint = () => {
    const p = pos(); if (!line.current) return; line.current.style.setProperty('--p', p / f.dur); line.current.querySelector('input').value = p; time.current.textContent = clock(p); setK(at(p));
    const c = subs && !fresh.current && text.current.find(c => c.from <= p && p < c.to), s = said.current; if (s) { s.hidden = !c; if (c) s.textContent = c.text; }
  };
  // Before it has been played it shows a picture out of the first scene, because films like to begin black
  const flip = () => { const v = film.current; if (!v || bad) return; if (!v.paused) { v.pause(); return; } if (fresh.current || v.ended) { fresh.current = false; v.currentTime = 0; } v.play().catch(() => {}); }, seek = p => { const v = film.current; if (!v || bad) return; fresh.current = false; v.currentTime = Math.min(f.dur - .04, Math.max(0, p)); paint(); };
  const step = d => { const p = pos(), n = at(p); seek(d > 0 ? marks[n + 1]?.at ?? f.dur : p - marks[n].at > 1.5 ? marks[n].at : marks[n - 1]?.at ?? 0); }, wide = () => { if (document.fullscreenElement) document.exitFullscreen(); else box.current.requestFullscreen().catch(() => {}); }, write = () => { here().subs = !here().subs; draw(); };
  const wake = () => { setIdle(false); clearTimeout(rest.current); rest.current = setTimeout(() => setIdle(true), 2400); }; // the controls get out of the way while it plays
  useEffect(() => { if (!subs) return; let off = false; engine('film', 'text', i.id, f.id).then(l => { if (!off) { text.current = l; paint(); } }, () => {}); return () => { off = true; text.current = []; }; }, [subs, f.id]);
  useLayoutEffect(paint);
  useEffect(() => { if (!on) return; let raf; const go = () => { paint(); raf = requestAnimationFrame(go); }; go(); return () => cancelAnimationFrame(raf); }, [on, subs]);
  useEffect(() => {
    const seen = () => setFull(!!document.fullscreenElement), out = e => { if (e.key === 'Escape' && document.fullscreenElement) { e.preventDefault(); e.stopPropagation(); document.exitFullscreen(); } }; // Esc leaves the big picture, not the video
    const keys = e => { const on = x => e.target.closest?.(x); if (e.metaKey || e.ctrlKey || e.altKey || S.sheet || on('input,textarea,select,[role=radio]')) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (e.code === 'Space') { if (on('button,a,[role=button]')) return; e.preventDefault(); flip(); } else if (d) { e.preventDefault(); step(d); } else if (e.key.toLowerCase() === 'f') wide(); else if (e.key.toLowerCase() === 'u' && f.srt) write(); else return; wake(); };
    document.addEventListener('fullscreenchange', seen); addEventListener('keydown', out, true); addEventListener('keydown', keys); return () => { document.removeEventListener('fullscreenchange', seen); removeEventListener('keydown', out, true); removeEventListener('keydown', keys); clearTimeout(rest.current); };
  }, [f.id, bad]);
  const keys = e => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key]; if (d) { e.preventDefault(); seek(pos() + d); } else if (e.code === 'Space') { e.preventDefault(); flip(); } }, segs = () => marks.map((m, k) => html`<i key=${m.id} class=${k && m.nr.split('.')[0] !== marks[k - 1].nr.split('.')[0] ? 'gap' : null} style=${`flex:${end(k) - m.at}`} />`);
  return html`<div class=${`cinema${i.kind === 'clip' ? ' tall' : ''}${on && idle ? ' idle' : ''}`} ref=${box} onPointerMove=${wake} role="group" aria-label="Fertiges Video">
    <video ref=${film} src=${f.url} preload="metadata" playsinline onClick=${flip} onDblClick=${wide} onLoadedMetadata=${e => { if (fresh.current) e.currentTarget.currentTime = Math.min(2, end(0) / 2); }} onPlay=${() => { setOn(true); wake(); }} onPause=${() => setOn(false)} onEnded=${() => setOn(false)} onSeeked=${paint} onError=${() => setBad(true)} />
    ${bad && html`<p class="cinema-bad">Das Video lässt sich hier nicht abspielen. Sieh es dir im Finder an.</p>`}
    ${subs && html`<p class="cinema-sub" ref=${said} hidden />`}
    ${!bad && html`<div class="cinema-ctl"><button class="skip" aria-label="Abschnitt zurück" title="Abschnitt zurück ( ← )" onClick=${() => step(-1)}><${Icon} n="skip-back-fill" s=${20} /></button><button class="round light" aria-label=${on ? 'Anhalten' : 'Abspielen'} title=${on ? 'Anhalten ( Leertaste )' : 'Abspielen ( Leertaste )'} onClick=${flip}><${Icon} n=${on ? 'pause-fill' : 'play-fill'} s=${20} /></button><button class="skip" aria-label="Abschnitt vor" title="Abschnitt vor ( → )" disabled=${k >= marks.length - 1} onClick=${() => step(1)}><${Icon} n="skip-forward-fill" s=${20} /></button>
      <p><span ref=${time}>0:00</span> / ${clock(f.dur)}</p>
      <div class="reel" ref=${line}><span>${segs()}</span><span class="done">${segs()}</span><input type="range" aria-label="Stelle im Video" aria-valuetext=${`${clock(pos())} von ${clock(f.dur)}, SEC. ${marks[k]?.nr}`} min="0" max=${f.dur} step="0.03" onInput=${e => seek(+e.currentTarget.value)} onKeyDown=${keys} /></div><b class="reel-name" title=${marks[k]?.says}>${marks[k] && `SEC. ${marks[k].nr}`}</b>
      ${f.srt && html`<button class=${'skip subs' + (subs ? ' on' : '')} aria-pressed=${subs} aria-label="Untertitel" title="Untertitel ( U )" onClick=${write}><${Icon} n="subtitles" s=${22} /></button>`}
      <button class="skip" aria-label=${full ? 'Vollbild verlassen' : 'Vollbild'} title=${full ? 'Vollbild verlassen ( Esc )' : 'Vollbild ( F )'} onClick=${wide}><${Icon} n=${full ? 'corners-in' : 'corners-out'} s=${20} /></button></div>`}</div>`;
}

/* ---------- in the step "Upload" ---------- */

const STEP_TO = { skript: 'Zum Skript', stimme: 'Zur Stimme', schnitt: 'Zum Schnitt' }, weight = b => b >= 1e9 ? `${nf1.format(b / 1e9)} GB` : `${num(Math.max(1, b / 1e6))} MB`, stamped = d => `${when(d)}, ${fTime(d)}`;
function Film({ i }) {
  const w = canEngine() ? workOf(i) : null, films = w?.films || [], [open, setOpen] = useState(false); if (!w || !S.work[i.id]) return null;
  if (!films.length && !Object.keys(w.scene).length && (i.parent || !engineOn())) return null; // whoever makes videos without the engine sees nothing of it
  const h = here(), newest = films.at(-1), f = films.find(f => f.id === h.film) || newest, j = jobFor(i, 'film'), busy = j && isWorking(j), lacks = FilmOf.lacks(i, w) || (!approved(i, 'schnitt') && { step: 'schnitt', text: 'Gib zuerst den Rohschnitt frei.' }), changed = newest && FilmOf.changes(i, w, newest), old = FilmOf.list(i, w).filter(s => Secs.oldTake(w, s));
  const mit = FilmOf.row([...(Object.keys(w.take).length ? ['Stimme'] : []), ...(w.sound?.music?.length ? ['Musik'] : []), ...(Object.keys(w.take).length ? ['Untertiteln'] : [])]), show = j && (busy || !lacks), n = FilmOf.list(i, w).length, make = () => { h.film = null; please('film', 'start', i.id); }, to = step => { h.step = step; draw(); }, look = x => { h.film = x === newest ? null : x.id; setOpen(false); draw(); }, before = films.filter(x => x !== f && x.url).reverse();
  const dur = FilmOf.list(i, w).reduce((n, s) => n + (Secs.sceneOf(w, s)?.dur || 0), 0), button = t => html`<button class=${'pill' + (newest ? ' small' : '')} onClick=${make}>${t}</button>`, way = html`<button class="pill small ghost" onClick=${() => to(lacks.step)}>${STEP_TO[lacks.step]}</button>`;
  const said = old.length > 0 && !busy && html`<p class="film-old">${old.length > 1 ? 'Die Aufnahmen' : 'Die Aufnahme'} von ${FilmOf.some(old.map(s => s.name))} ${old.length > 1 ? 'sprechen' : 'spricht'} noch den früheren Text. <button onClick=${() => to('stimme')}>Zur Stimme</button></p>`;
  return html`<section class="film" aria-label="Das fertige Video">
    ${f && (f.url ? html`<${Cinema} key=${f.id} i=${i} f=${f} />` : html`<p class="film-gone">Die Datei liegt nicht mehr im Projektordner.</p>`)}
    ${f && html`<div class="film-foot"><p><span>${clock(f.dur)}</span><span>${weight(f.size)}</span><span>${stamped(f.at)}</span></p><${Rate} key=${f.id} i=${i} step="upload" id=${f.id} what="Fertiges Video" />
      ${f.url && html`<button class="pill small ghost" onClick=${() => please('work', 'show', i.id, f.file)}>Im Finder zeigen</button>`}
      ${before.length > 0 && html`<div class="past"><button class="quiet" aria-expanded=${open} onClick=${() => setOpen(!open)}><${Icon} n="clock-counter-clockwise" s=${16} />Andere Fassungen</button>${open && html`<ul>${before.map(x => html`<li key=${x.id}><span>${clock(x.dur)}</span><p>${stamped(x.at)}</p><button class="pill small ghost" onClick=${() => look(x)}>Ansehen</button></li>`)}</ul>`}</div>`}</div>`}
    ${f !== newest && html`<div class="film-note"><p>Das ist eine frühere Fassung.</p><button class="pill small ghost" onClick=${() => look(newest)}>Zur neuesten</button></div>`}
    ${show && html`<${JobLine} j=${j} />`}
    ${show ? null : !newest ? html`<div class="film-go"><div><h3>${lacks ? 'Das fertige Video' : 'Alles ist bereit.'}</h3><p>${lacks ? lacks.text : `${n > 1 ? `Aus ${n} Szenen` : 'Aus einer Szene'} wird ein Video von ${clock(dur)}${mit ? `, mit ${mit}` : ''}.`}</p></div>${lacks ? way : button('Video zusammensetzen')}</div>`
      : (changed || !newest.url) && html`<div class="film-note"><p>${changed ? `Seit diesem Film hat sich etwas geändert: ${FilmOf.told(changed)}.` : 'Er lässt sich jederzeit neu zusammensetzen.'}${lacks ? ' ' + lacks.text : ''}</p>${lacks ? way : button('Neu zusammensetzen')}</div>`}
    ${said}</section>`;
}
