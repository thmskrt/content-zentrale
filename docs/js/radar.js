// Radar: what other channels show him. The instrument on the left, the strongest ideas, his watched channels and new ones on the right.
// Every dot is a real video, every ray a real channel. What a score means is written down in signal.js.

const { Radar, Watched, removeWatched, onRadar } = (() => {
Object.assign(ICONS, { 'eye-slash': 'M56.88,31.93A12,12,0,1,0,39.12,48.07l16,17.65C20.67,88.66,5.72,121.58,5,123.13a12.08,12.08,0,0,0,0,9.75c.37.82,9.13,20.26,28.49,39.61C59.37,198.34,92,212,128,212a131.34,131.34,0,0,0,51-10l20.09,22.1a12,12,0,0,0,17.76-16.14ZM128,188c-29.59,0-55.47-10.73-76.91-31.88A130.69,130.69,0,0,1,29.52,128c5.27-9.31,18.79-29.9,42-44.29l90.09,99.11A109.33,109.33,0,0,1,128,188Zm123-55.12c-.36.81-9,20-28,39.16a12,12,0,1,1-17-16.9A130.48,130.48,0,0,0,226.48,128a130.36,130.36,0,0,0-21.57-28.12C183.46,78.73,157.59,68,128,68c-3.35,0-6.7.14-10,.42a12,12,0,1,1-2-23.91c3.93-.34,8-.51,12-.51,36,0,68.63,13.67,94.49,39.52,19.35,19.35,28.11,38.8,28.48,39.61A12.08,12.08,0,0,1,251,132.88Z' });
const WATCH = 'https://www.youtube.com/watch?v=', RAYS = 14, DOTS = 60, MORE = 4;
const times = f => (f < 10 ? nf1.format(f) : num(f)) + '×', percent = f => num(f * 100) + ' %', glue = t => t.replace(/ /g, '\u00a0');
const scan = () => S.mode === 'own' ? S.yt.radar || {} : {};
zentrale.on('radar', r => { S.yt.radar = r; draw(); });

/* ---------- reading: from entries to ideas ---------- */

// Worked out once and kept until something in it has changed, the page is drawn far more often than that
let read0 = {};
function reading() {
  const d = D(), all0 = d.channels.filter(c => !c.own), foreign = all0.filter(c => !c.mute), raw = (S.mode === 'own' ? [...scan().found || [], ...scan().aside || []] : d.found) || [], judged = Signal.judged(d.log);
  let sum = 0; for (const r of d.radar) sum += r.views + r.title.length; for (const i of d.items) sum += i.title.length + (i.from ? 7 : 0);
  const key = [S.mode, +TODAY, d.items.length, d.radar.length, sum, scan().at, raw.length, judged.map(l => l.id + l.radar), all0.map(c => [c.id, c.name, c.usual, c.fans, c.cover, c.mute])].join('|'); if (read0.key === key) return read0;
  const topics = Signal.topics(d), no = new Set(judged.filter(l => l.radar !== 'yes').map(l => l.id.slice(2))), have = new Set(all0.flatMap(c => [c.yt, S.yt.watched?.[c.id]?.id, c.handle?.toLowerCase()]).filter(Boolean));
  const found = raw.filter(f => !no.has(f.id) && !have.has(f.id) && !have.has(f.handle?.toLowerCase())), by = new Map(), all = [];
  for (const r of d.radar) { if (!by.has(r.ch)) by.set(r.ch, []); by.get(r.ch).push(r); }
  const srcs = [...foreign.map(c => ({ id: c.id, c, name: c.name, face: c.cover, fans: c.fans, usual: c.usual, videos: by.get(c.id) || [] })), ...found.map(f => ({ id: f.id, f, name: f.name, face: f.face, fans: f.fans, usual: f.usual, near: f.near, videos: f.videos.map(v => ({ ...v, id: plainId('r', v.vid) })) }))];
  for (const s of srcs) {
    if (s.c) s.near = Math.max(.6, Signal.nearChannel(s.videos.slice(0, 12).map(v => v.title), '', topics).f); // he has chosen it himself
    for (const v of s.videos) if (Signal.outlier({ ...v, usual: s.usual })) { const t = Signal.near(v.title, topics), fit = 1 - (1 - t.f) * (1 - .35 * s.near); all.push({ ...v, s, hit: t.hits[0], fit, p: Signal.potential({ views: v.views, usual: s.usual, fans: s.fans, at: v.at, fit }) }); }
  }
  all.sort((a, b) => b.p.score - a.p.score || (a.id < b.id ? -1 : 1));
  // What he does not want to see here, latest first. Whoever he watches by now is not refused any longer
  const hidden = [...all0.filter(c => c.mute).map(c => ({ id: c.id, c, name: c.name, d: c.mute })), ...judged.filter(l => l.radar === 'no').reverse().map(l => { const id = l.id.slice(2), f = raw.find(f => f.id === id); return { id, l, f, name: f?.name || l.name, face: f?.face || l.face, handle: f?.handle || l.handle, d: l.d }; }).filter(h => !have.has(h.id) && !have.has(h.handle?.toLowerCase()))].sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
  return read0 = { key, all, srcs, found, foreign, hidden };
}
const notedAs = id => D().items.find(i => i.from === id);

/* ---------- what he does with it ---------- */

// Verdicts lie beside the daily figures: that kind is saved, backed up and synced already, and nothing there looks at entries without a channel
function verdict(f, radar) {
  const l = D().log, id = 'r-' + f.id, k = l.findIndex(x => x.id === id); if (k >= 0) l.splice(k, 1); if (!radar) { own.drop('log', id); return; }
  const row = { id, radar, name: f.name, ...(radar === 'no' && { handle: f.handle || null, face: f.face || null }), d: iso(new Date()), words: (f.hits || []).slice(0, 3).map(h => h.id) }; l.push(row); own.save('log', row);
}
function follow(f) {
  const c = { id: 'k' + uid().slice(1), p: 'yt', own: false, open: false, seen: true, name: f.name, handle: f.handle || f.id, yt: f.id, fans: f.fans, usual: f.usual, cover: f.face || null };
  D().channels.push(c); saveChannels(); verdict(f, 'yes');
  const here0 = new Map(D().radar.map(r => [r.id, r]));
  for (const v of f.videos) { const id = plainId('r', v.vid), r = here0.get(id); if (r) { r.ch = c.id; own.save('radar', r); } else D().radar.push({ id, vid: v.vid, ch: c.id, title: v.title, cover: v.cover, at: iso(new Date(v.at)), views: v.views, auto: true }); }
  toast(`${f.name} steht jetzt bei deinen Kanälen`, () => { unlist(c); verdict(f, null); });
}
// Hiding is about the radar only. A channel he watches goes on being watched and keeps its tab, one that was found does not come back
const muted = (c, on) => { const x = chan(c.id); if (!x) return; if (on) x.mute = iso(new Date()); else delete x.mute; own.save('channels', x); };
function hide(s) { const set = on => s.c ? muted(s.c, on) : verdict(s.f, on ? 'no' : null); set(true); toast(`${s.name} ist ausgeblendet`, () => set(false)); }
function show(h) {
  const l = h.l && { ...h.l }; if (h.c) muted(h.c, false); else verdict({ id: h.id }, null);
  toast(h.c || h.f ? `${h.name} ist wieder da` : `${h.name} darf wieder vorgeschlagen werden`, () => { if (h.c) muted(h.c, true); else { D().log.push(l); own.save('log', l); } });
}
// What was clicked is gone afterwards. Whoever works with the keyboard goes on with what has moved up in its place
function nextTo(e, change) {
  const row = e.currentTarget.closest('[data-idea], [data-found], li'), room = row?.parentElement, k = room ? [...room.children].indexOf(row) : 0; change();
  requestAnimationFrame(() => { if (document.activeElement && document.activeElement !== document.body) return; const l = room?.isConnected ? room.children : []; const x = l[Math.min(k, l.length - 1)]; (x?.querySelector('.hush, .hush-b') || x?.querySelector('.pill') || document.querySelector('.radar .away-b'))?.focus({ preventScroll: true }); });
}
const Hush = ({ s }) => html`<button class="hush" aria-label=${`Kanal ${s.name} ausblenden`} title="Kanal ausblenden" onClick=${e => nextTo(e, () => hide(s))}><${Icon} n="eye-slash" s=${17} /></button>`;
function unlist(c) {
  const d = D(), k = d.channels.indexOf(c), gone = d.radar.filter(r => r.ch === c.id && !r.kept && S.mode === 'own'); if (k < 0) return [k, []];
  d.channels.splice(k, 1); own.drop('channels', c.id); d.radar = d.radar.filter(r => !gone.includes(r)); for (const r of gone) if (!r.auto) own.drop('radar', r.id); delete taken[c.id]; return [k, gone];
}
function removeWatched(c) {
  const yt = c.yt || S.yt.watched?.[c.id]?.id, f = yt && { id: yt, name: c.name }, [k, gone] = unlist(c); if (f) verdict(f, 'off'); draw();
  toast(`${c.name} entfernt`, () => { const d = D(); d.channels.splice(k, 0, c); saveChannels(); d.radar.push(...gone); for (const r of gone) if (!r.auto) own.save('radar', r); if (f) verdict(f, null); });
}
// A video of a channel he does not watch becomes an entry of its own the moment it turns into an idea
function remember(x) {
  if (!D().radar.some(r => r.id === x.id)) D().radar.push({ id: x.id, vid: x.vid, ch: x.s.id, who: x.s.name, title: x.title, cover: x.cover, at: iso(new Date(x.at)), views: x.views, auto: true });
  openSheet({ type: 'create', kind: 'idea', from: x.id });
}
// "@name", a link to a channel, or just its name. null: nothing in it, video: a link to a single video
function readChannel(text) {
  let t = text.trim(); try { t = decodeURIComponent(t); } catch { /* as typed */ } if (!t) return null;
  const link = /[/]|\.com|\.tv/.test(t), p = link && HOSTS.find(([, re]) => re.test(t.toLowerCase()))?.[0] || 'yt'; if (p === 'yt' && !/@/.test(t) && /youtu\.be\/|\/(watch|shorts|live|playlist)\b/.test(t)) return { video: true };
  const handle = (/\/(UC[\w-]{22})/.exec(t) || /@([^\s/?#&]+)/.exec(t) || (link ? /\.[a-z]{2,}\/(?:c\/|user\/|add\/)?([^\s/?#]+)/i.exec(t) : [, t.replace(/\s+/g, '')]))?.[1]; return handle ? { p, handle: '@' + handle, name: link || /^@/.test(t) ? handle : t } : null;
}

/* ---------- the instrument ---------- */

// Distance: how close to his topics. Size and light: potential. Direction: the channel, its picture stands at the rim.
// Dots of one channel step aside only as far as they would cover each other.
const IN = 8, OUT = 39.5, ring = fit => OUT - (OUT - IN) * fit ** 1.5, // stretched near the middle, where most of them are
   spot = (deg, r) => [50 + r * Math.cos(deg * Math.PI / 180), 50 + r * Math.sin(deg * Math.PI / 180)], dotSize = score => 1.5 + 4.1 * (score / 100) ** 2;
function layOut({ all, srcs }, top) {
  const best = new Map(); for (const x of all) if (!best.has(x.s.id)) best.set(x.s.id, x.p.score);
  const rays = [...srcs.filter(s => s.c && s.videos.length), ...srcs.filter(s => s.f && best.has(s.id))].sort((a, b) => !!b.c - !!a.c || (best.get(b.id) || 0) - (best.get(a.id) || 0)).slice(0, RAYS), step = 360 / Math.max(3, rays.length), dots = [];
  rays.sort((a, b) => !!b.c - !!a.c); const at = new Map(rays.map((s, k) => [s.id, -90 - step * (rays.filter(x => x.c).length - 1) / 2 + k * step])), aside = Math.min(step * .17, 9);
  // The three on the right come first, their score stands beside the dot and nothing may cover it
  const full = (o, x, y, d) => Math.hypot(o.x - x, o.y - y) < (o.d + d) / 2 + .7 || (o.big && x + d / 2 > o.x && x - d / 2 < o.x + o.d / 2 + 6.5 && Math.abs(y - o.y) < d / 2 + 2);
  for (const x of [...top, ...all.filter(x => !top.includes(x)).slice(0, DOTS)]) {
    if (!at.has(x.s.id)) continue; const d = dotSize(x.p.score), r = ring(x.fit); let q;
    for (const k of [0, 1, -1, 2, -2, 3, -3]) { q = spot(at.get(x.s.id) + k * aside, r); if (!dots.some(o => full(o, ...q, d))) break; }
    dots.push({ i: x, x: q[0], y: q[1], d, big: top.includes(x) });
  }
  return { rays: rays.map(s => ({ s, deg: at.get(s.id) })), dots };
}
const light = id => { for (const e of document.querySelectorAll('[data-lit]')) e.removeAttribute('data-lit'); if (id) for (const e of document.querySelectorAll(`[data-dot="${CSS.escape(id)}"]`)) e.dataset.lit = ''; };

// The channel a ray belongs to. Its picture alone has no name, so a click says who it is and what can be done with it
function Rim({ s, at: [x, y], first, off, onLook }) {
  const { open, by, close, flip, room } = usePop(), p = coverUrl(s.face, false, 96);
  return html`<span class="rim-room" ...${room}><button class=${'rim' + (s.f ? ' new' : '') + (off ? ' off' : '')} ref=${by} data-still tabindex=${first ? 0 : -1} style=${`left:${x}%;top:${y}%`} title=${s.name} aria-label=${`Kanal ${s.name}, ${s.f ? 'neu gefunden' : 'beobachtest du'}`} aria-expanded=${open} onClick=${flip} onPointerEnter=${() => onLook(s.id)} onPointerLeave=${() => onLook(null)} onFocus=${() => onLook(s.id)} onBlur=${() => onLook(null)}>
      ${p ? html`<img src=${p} alt="" draggable=${false} onError=${e => { e.currentTarget.style.visibility = 'hidden'; }} onLoad=${e => { e.currentTarget.style.visibility = ''; }} />` : ''}<b aria-hidden="true">${s.name.replace('@', '')[0]?.toUpperCase()}</b></button>
    ${open && html`<${Pop} by=${by} label=${s.name} cls="rim-pop" onClose=${() => close()}><h3>${s.name}</h3><p>${s.f ? 'Neu gefunden' : 'Beobachtest du'}${s.fans ? ` · ${glue(short(s.fans) + ' Abos')}` : ''}</p>
      <footer><button class="pill small" data-first onClick=${() => { close(true); if (s.f) { follow(s.f); draw(); } else visit(s.c); }}>${s.f ? 'Beobachten' : 'Öffnen'}</button><button class="pill small ghost" onClick=${() => { close(true); hide(s); }}>Ausblenden</button></footer></${Pop}>`}</span>`;
}

function Scope({ r, top, busy, onPick }) {
  const { rays, dots } = layOut(r, top), [on, setOn] = useState(null), [who, setWho] = useState(null), box = useRef(), sweep = useRef(), cur = on && dots.find(d => d.i.id === on), me = D().channels.find(c => c.own && c.p === 'yt') || D().channels.find(c => c.own);
  const src = me && faceOf(me);
  // The hand turns only while something is being searched. At the end it does not stop dead, it fades
  useEffect(() => { const e = sweep.current; if (!e || calm.matches) return; if (!busy) return; const a = e.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 3600, iterations: Infinity }), b = e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: 'forwards' }); return () => { const c = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }); c.finished.then(() => { a.cancel(); b.cancel(); c.cancel(); }, () => {}); }; }, [busy]);
  const move = e => { if (e.target.closest('.pop')) return; const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...box.current.querySelectorAll(document.activeElement.classList.contains('rim') ? '.rim' : '.dot')]; l[(l.indexOf(document.activeElement) + d + l.length) % l.length]?.focus(); };
  return html`<div class=${'scope' + (busy ? ' busy' : '')} ref=${box} role="group" aria-label=${dots.length ? `Radar: ${dots.length} Videos von ${new Set(dots.map(d => d.i.s.id)).size} Kanälen` : 'Radar, noch leer'} onKeyDown=${move}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs><radialGradient id="depth"><stop offset="0" stop-color="#123542" /><stop offset="1" stop-color="#081a22" /></radialGradient></defs>
      <circle class="ticks" cx="50" cy="50" r=${OUT + 1.6} pathLength="360" /><circle class="disc" cx="50" cy="50" r=${OUT} />${[.75, .5, .25].map(f => html`<circle class="ring" cx="50" cy="50" r=${ring(f)} />`)}
      ${rays.map(({ s, deg }) => { const [a, b] = spot(deg, IN), [x, y] = spot(deg, OUT); return html`<line key=${s.id} class=${'ray' + ((cur ? cur.i.s.id : who) === s.id ? ' on' : '')} x1=${a} y1=${b} x2=${x} y2=${y} />`; })}
    </svg>
    <i class="sweep" ref=${sweep} aria-hidden="true" />
    <span class="mid" aria-hidden="true">${src ? html`<img src=${src} alt="" />` : ''}</span>
    ${rays.map(({ s, deg }, k) => html`<${Rim} key=${s.id} s=${s} at=${spot(deg, 45)} first=${!k} off=${cur && cur.i.s.id !== s.id} onLook=${setWho} />`)}
    ${dots.map(({ i, x, y, d, big }, k) => html`<button key=${i.id} class=${'dot' + (notedAs(i.id) ? ' done' : '') + (on === i.id ? ' on' : '')} data-dot=${i.id} data-still tabindex=${k ? -1 : 0} style=${`left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--d:${d.toFixed(2)};--p:${(i.p.score / 100).toFixed(2)}`} aria-label=${`${i.title}, ${i.s.name}, Potential ${i.p.score}`}
      onPointerEnter=${e => e.pointerType !== 'touch' && setOn(i.id)} onPointerLeave=${() => setOn(null)} onFocus=${() => setOn(i.id)} onBlur=${() => setOn(null)} onClick=${() => onPick(i)}><i />${big && html`<b>${i.p.score}</b>`}</button>`)}
    ${cur && html`<span class=${'call' + (cur.x > 50 ? ' left' : '') + (cur.y > 70 ? ' up' : '')} style=${`left:${cur.x}%;top:${cur.y}%`} aria-hidden="true"><b>${cur.i.title}</b><span>${cur.i.s.name}</span></span>`}
  </div>`;
}

/* ---------- one idea ---------- */

// Why a video scores what it scores, as facts. The bars are as long as the points, together they are the score
const REASONS = {
  lift: x => html`<b>${times(x.p.factor)} so viel</b> wie dort üblich`,
  reach: x => x.p.perFan >= 1.05 ? html`<b>${times(x.p.perFan)} so viele</b> Aufrufe wie Abos` : html`Aufrufe: <b>${percent(x.p.perFan)}</b> der Abos`,
  fresh: x => x.p.days < 1 ? html`<b>${short(x.views)}</b> Aufrufe am ersten Tag` : html`<b>${short(x.views)}</b> Aufrufe, ${short(x.p.perDay)} am Tag`,
  fit: x => x.hit?.like ? html`Wie dein <b>„${x.hit.like}“</b>` : x.hit ? html`Dein Thema: <b>${x.hit.say}</b>` : x.s.c ? 'Von einem Kanal, den du beobachtest' : 'Neues Thema für dich',
};
const given = (x, k) => x.p.part[k] != null && (k !== 'lift' || x.p.factor);
const Why = ({ x }) => html`<ul class="why">${Object.keys(REASONS).filter(k => given(x, k)).map(k => html`<li key=${k}><span class="part" style=${`--most:${Signal.MOST[k]};--is:${x.p.part[k].toFixed(3)}`} aria-hidden="true"><i /></span><span>${REASONS[k](x)}</span></li>`)}</ul>`;
// The number on the card, behind it how it comes about
function Score({ x }) {
  const { open, by, close, flip, room } = usePop();
  return html`<span class="score-room" ...${room}><button class="score" ref=${by} aria-label=${`Potential ${x.p.score} von 100, so kommt es zustande`} title="So kommt der Wert zustande" aria-expanded=${open} onClick=${flip}><b>${x.p.score}</b></button>
    ${open && html`<${Pop} by=${by} label="So kommt der Wert zustande" cls="why-pop" onClose=${() => close()}><h3>Potential ${x.p.score} <span>von 100</span></h3><${Why} x=${x} /></${Pop}>`}</span>`;
}
const linkOf = r => r.link || ((chan(r.ch)?.p || 'yt') === 'yt' && /^[\w-]{5,}$/.test(r.vid || '') ? WATCH + r.vid : null), onSite = r => S.mode === 'own' && linkOf(r) ? () => zentrale.open(linkOf(r)).catch(say) : null;
function Shot({ r, big }) {
  const open = onSite(r), pic = html`<span class="thumb">${r.cover || !open ? html`<${Pic} i=${r} big=${big} pos=${r.pos} />` : html`<${Pic} i=${r} />`}</span>`;
  return open ? html`<button class="out-pic" aria-label=${`„${r.title}“ auf ${PLATFORMS[chan(r.ch)?.p || 'yt'].name} ansehen`} onClick=${open}>${pic}<i class="play" aria-hidden="true"><${Icon} n="play-fill" s=${16} /></i></button>` : html`<div class="out-pic">${pic}</div>`;
}
const Note = ({ id, onNote }) => notedAs(id) ? html`<p class="noted"><${Icon} n="check" s=${16} />Als Idee gemerkt</p>` : html`<button class="pill small ghost" onClick=${onNote}>Als Idee merken</button>`;
// The same on a small card, there it lies on the picture
const NoteOn = ({ id, onNote }) => notedAs(id) ? html`<span class="round glass note-on" role="img" aria-label="Als Idee gemerkt" title="Als Idee gemerkt"><${Icon} n="check" s=${18} /></span>` : html`<button class="round glass note-on" aria-label="Als Idee merken" title="Als Idee merken" onClick=${onNote}><${Icon} n="lightbulb" s=${19} /></button>`;
const Who = ({ s, at }) => html`<div class="who"><${Face} c=${s.c || { p: 'yt', name: s.name, cover: s.face }} s=${24} /><span><b>${s.name}</b> · ${ago(at)}</span><${Hush} s=${s} /></div>`;

function Idea1({ x, top }) {
  return html`<article class=${'out' + (top ? ' top' : '')} data-idea=${x.id} tabindex="-1" onPointerEnter=${e => e.pointerType !== 'touch' && light(x.id)} onPointerLeave=${() => light(null)}>
    <${Shot} r=${x} big=${top} />
    <div class="out-in"><h3>${x.title}</h3><${Score} x=${x} /><${Who} s=${x.s} at=${x.at} /><ul class="because">${['lift', 'fit'].filter(k => given(x, k)).map(k => html`<li key=${k}>${REASONS[k](x)}</li>`)}</ul>${top && html`<${Note} id=${x.id} onNote=${() => remember(x)} />`}</div>${!top && html`<${NoteOn} id=${x.id} onNote=${() => remember(x)} />`}
  </article>`;
}

/* ---------- his channels ---------- */

function AddChannel() {
  const [t, setT] = useState(''), [wrong, setWrong] = useState('');
  const add = e => {
    e.preventDefault(); const c = readChannel(t); if (!c) return; if (c.video) { setWrong('Das ist der Link zu einem Video. Nimm den Link zum Kanal oder seinen @namen.'); return; }
    const old = D().channels.find(x => x.p === c.p && x.handle?.toLowerCase() === c.handle.toLowerCase()), f = c.p === 'yt' && [...reading().found, ...reading().hidden.map(h => h.f)].find(x => x?.handle?.toLowerCase() === c.handle.toLowerCase());
    if (old?.mute) { setT(''); setWrong(''); show({ c: old, name: old.name }); return; }
    if (old) { setWrong(old.own ? 'Das ist dein eigener Kanal.' : `${old.name} steht schon hier.`); return; }
    setT(''); setWrong(''); if (f) { follow(f); return; }
    D().channels.push({ id: 'k' + uid().slice(1), p: c.p, own: false, open: false, seen: true, name: c.name, handle: c.handle, takt: PLATFORMS[c.p].wide ? 1 : 3, usual: 0, fans: 0 }); saveChannels(); draw();
  };
  return html`<form class="add" onSubmit=${add}><label class="sr" for="radar-add">Kanal hinzufügen</label><input id="radar-add" autocomplete="off" autocapitalize="off" spellcheck=${false} placeholder="@name oder Link" value=${t} onInput=${e => { setT(e.currentTarget.value); setWrong(''); }} /><button class="pill" disabled=${!t.trim()}>Hinzufügen</button></form>
    ${wrong && html`<p class="wrong" role="alert">${wrong}</p>`}`;
}
const visit = c => { c.open = true; saveChannels(); go({ v: 'start' }, c.id); };
function Listed({ c }) {
  const own1 = S.mode === 'own', w = S.yt.watched?.[c.id], y = S.yt;
  const line = c.missing ? `${PLATFORMS[c.p].name} findet diesen Namen nicht. Entferne ihn und nimm den Link zum Kanal.` : c.usual ? html`üblich <b>${short(c.usual)}</b> Aufrufe` : !own1 || w ? 'Noch keine Videos' : c.p === 'ig' && y.net.ig?.looks ? 'Wird geladen' : c.p !== 'yt' ? `${PLATFORMS[c.p].name} verrät nichts über fremde Kanäle, trag die Zahlen selbst ein` : !y.signed ? 'Wartet auf YouTube, oder trag Videos selbst ein' : y.busy || !y.trouble ? 'Wird geladen' : 'Ließ sich nicht laden';
  return html`<li class=${c.missing ? 'bad' : ''}><button class="listed" onClick=${() => visit(c)}><${Face} c=${c} s=${44} /><span><b>${c.name}</b><span>${line}</span></span></button>${c.mute ? html`<button class="pill small ghost" aria-label=${`${c.name} einblenden`} onClick=${e => nextTo(e, () => show({ c, name: c.name }))}>Einblenden</button>` : html`<${Hush} s=${{ c, name: c.name }} />`}<button class="drop-x" aria-label=${`${c.name} entfernen`} title="Entfernen" onClick=${() => removeWatched(c)}><${Icon} n="x" s=${15} /></button></li>`;
}
// Out of the way, but nothing is lost: everybody he has hidden can be brought back from here
function Away({ list }) {
  const [open, setOpen] = useState(false);
  return html`<section class="away-ch"><button class="quiet away-b" aria-expanded=${open} onClick=${() => setOpen(!open)}>Ausgeblendet <b>${num(list.length)}</b><${Icon} n="caret-down" s=${14} /></button>
    ${open && html`<ul class="list">${list.map(h => h.c ? html`<${Listed} key=${h.id} c=${h.c} />` : html`<li key=${h.id}><div class="listed"><${Face} c=${{ p: 'yt', name: h.name || '?', cover: h.face }} s=${44} /><span><b>${h.name}</b><span>Vorschlag</span></span></div><button class="pill small ghost" aria-label=${`${h.name} einblenden`} onClick=${e => nextTo(e, () => show(h))}>Einblenden</button></li>`)}</ul>`}</section>`;
}

/* ---------- new channels ---------- */

const plainList = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l.at(-1);
function reasonsFor(f) {
  const like = f.hits.find(h => h.like), rest = f.hits.filter(h => !h.like), says = own => [...new Set(rest.filter(h => own === h.id.startsWith('f:')).map(h => `„${h.say.replace(/ …/, '\u00a0…')}“`))].slice(0, 2), about = says(false), form = says(true);
  return [f.tip && html`Wird von <b>${f.tip}</b> empfohlen`, like && html`Macht Videos wie dein <b>„${like.like}“</b>`, about.length > 0 && html`Erzählt über <b>${plainList(about)}</b>`, form.length > 0 && html`Titel wie <b>${plainList(form)}</b>`].filter(Boolean).slice(0, 1);
}
function Newcomer({ f, not }) {
  const v = f.videos.find(v => !not.has(plainId('r', v.vid))) || f.videos[0], id = v && plainId('r', v.vid);
  return html`<article class="fresh-ch" data-found=${f.id}>
    <header><${Face} c=${{ p: 'yt', name: f.name, cover: f.face }} s=${52} /><div><h3>${f.name}</h3><p>${f.fans ? html`<b>${glue(short(f.fans))}</b> Abos, ` : ''}meist <b>${glue(short(f.typical))}</b> Aufrufe</p></div></header>
    <ul>${reasonsFor(f).map(t => html`<li>${t}</li>`)}</ul>
    ${v && html`<div class="best"><${Shot} r=${{ ...v, id }} /><p><b>${v.title}</b><span>${glue(short(v.views) + ' Aufrufe')} · ${glue(ago(v.at))}</span></p></div>`}
    <footer><button class="pill small light" onClick=${() => { follow(f); draw(); }}>Beobachten</button><button class="pill small ghost hush-b" onClick=${e => nextTo(e, () => hide({ f, name: f.name }))}><${Icon} n="eye-slash" s=${16} />Ausblenden</button></footer>
  </article>`;
}

/* ---------- the page ---------- */

// One line on what the search is doing, or on what is in its way. told: the page says it already, only the button is left
function Status({ told }) {
  const y = S.yt, r = scan(), t = r.trouble, demo = S.mode === 'demo';
  const text = demo ? 'Im Beispiel sind alle Kanäle und Videos erfunden.' : !y.signed ? null : r.busy ? (r.seen?.now ? html`Sucht nach <b>„${r.seen.now}“</b>` : r.seen?.channels ? `Prüft die besten von ${num(r.seen.channels)} Kanälen` : 'Die Suche beginnt')
    : t?.kind === 'quota' || r.left === 0 ? 'Für heute ist genug gesucht. Morgen geht es von selbst weiter.' : t?.kind === 'login' ? `Google möchte, dass du dich neu ${S.phone ? 'am Mac ' : ''}anmeldest.` : t ? t.text : r.at ? `Zuletzt gesucht ${syncedAt(new Date(r.at))}, danach jeden Tag von selbst.` : y.busy ? 'Zuerst werden deine Zahlen geladen.' : 'Noch nicht gesucht.';
  const stop = demo || S.phone || t?.kind === 'quota' || r.left === 0, mute = told && !r.busy; if (!text || (mute && stop)) return null;
  return html`<div class="status">${!mute && html`<p role="status">${text}</p>`}${stop ? null : t?.kind === 'login' ? html`<button class="pill small ghost" disabled=${!!S.asking} onClick=${() => renew('yt')}>Anmelden</button>` : html`<button class="pill small ghost" style=${r.busy ? 'visibility:hidden' : ''} onClick=${() => zentrale.radar().catch(say)}>${r.at ? 'Weitersuchen' : 'Suchen'}</button>`}</div>`;
}
// Nothing to show yet: says what is missing and offers the way there
function Nothing({ r }) {
  const y = S.yt, s = scan(), t = s.trouble;
  if (S.mode === 'own' && !y.signed) return html`<header class="lead"><h1>Dein Radar braucht YouTube.</h1><p>Ist es verbunden, sucht die Zentrale jeden Tag Videos und neue Kanäle, die zu deinen Titeln und Ideen passen, und zeigt dir die drei stärksten.</p>${S.phone ? html`<p>Verbinden kannst du es am Mac.</p>` : html`<button class="pill" onClick=${() => openSheet({ type: 'connect', p: 'yt' })}>YouTube verbinden</button>`}</header>`;
  if (s.busy || (!s.at && !t)) return html`<header class="lead"><h1>${s.busy ? 'Die erste Suche läuft.' : 'Gleich geht die Suche los.'}</h1><p>${s.busy ? 'Sie nimmt deine Titel und Ideen als Ausgangspunkt und prüft, welche fremden Videos gerade weit über dem Üblichen liegen. Das dauert einen Moment.' : S.phone ? 'Dein Mac sucht einmal am Tag. Was er findet, erscheint auch hier.' : 'Sie beginnt von selbst, sobald deine Zahlen da sind.'}</p></header>`;
  if (t && !s.at) return html`<header class="lead"><h1>${{ offline: 'Gerade keine Verbindung.', quota: 'Heute nicht mehr.', login: 'Google fragt noch einmal nach.' }[t.kind] || 'Das hat noch nicht geklappt.'}</h1><p>${{ offline: 'Sobald YouTube erreichbar ist, holt die Zentrale die Suche nach.', quota: 'Google erlaubt nur eine bestimmte Menge an Anfragen am Tag. Morgen sucht die Zentrale von selbst.', login: 'Melde dich neu an, dann geht die Suche weiter.' }[t.kind] || t.text}</p></header>`;
  return html`<header class="lead"><h1>Gerade kein Ausreißer.</h1><p>${r.srcs.length ? 'Keines der gefundenen Videos liegt deutlich über dem, was auf seinem Kanal üblich ist. Neue kommen mit jeder Suche.' : 'Die Suche hat noch keinen Kanal gefunden, der zu deinen Themen passt. Trag unten einen ein, den du gut findest, dann weiß sie besser, wonach sie sucht.'}</p></header>`;
}
const HEADS = { 1: 'Eine Idee mit Potential', 2: 'Zwei Ideen mit Potential', 3: 'Drei Ideen mit Potential' };

function Radar() {
  const h = here(), r = reading(), [old] = useState(() => new Set(D().items.map(i => i.from).filter(Boolean))), side = useRef(), [news, setNews] = useState(MORE);
  if (S.mode === 'own' && S.own.state !== 'ok') return html`<${Waiting} />`;
  // What was already an idea when he came here has done its job. It stays on the instrument, hollow
  const list = Signal.deal(r.all.filter(x => !old.has(x.id)), x => x.s.id), n = Math.max(3, h.many?.ideas || 0), top = list.slice(0, 3), more = list.slice(3, n), shown = new Set(list.slice(0, n).map(x => x.id));
  const grow = to => { (h.many ||= {}).ideas = to; draw(); };
  const pick = x => {
    const i = notedAs(x.id); if (i && !shown.has(x.id)) { openVideo(i.id); return; }
    const k = list.indexOf(x); if (k >= n) grow(3 + Math.ceil((k - 2) / MORE) * MORE);
    const e = document.querySelector(`.pane:not([inert]) [data-idea="${CSS.escape(x.id)}"], #main [data-idea="${CSS.escape(x.id)}"]`); if (!e) return; e.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); e.focus({ preventScroll: true }); if (!calm.matches) e.animate([{ background: 'rgb(255 199 61 / .16)' }, { background: 'transparent' }], { duration: 1300, easing: 'ease-out' });
  };
  return html`<div class=${'page radar' + (r.all.length ? '' : ' bare')}>
    <aside class="watchman" ref=${side}><${Scope} r=${r} top=${top} busy=${!!scan().busy} onPick=${pick} />
      ${r.all.length > 0 && html`<div class="legend"><p>Großer Punkt: viel Potential. Nah an der Mitte: passt zu deinen Themen.</p><ul>${r.srcs.some(s => s.f) && html`<li><i class="l-rim new" />Neu gefundener Kanal</li>`}${r.all.some(x => notedAs(x.id)) && html`<li><i class="l-dot done" />Schon deine Idee</li>`}</ul></div>`}
      ${r.all.length > 0 && html`<${Status} />`}</aside>
    <div class="reads">
      ${top.length ? html`<header class="lead"><h1>${HEADS[top.length]}</h1></header><div class="tops">${top.map(x => html`<${Idea1} key=${x.id} x=${x} top />`)}</div>` : html`<${Nothing} r=${r} />`}${!r.all.length && html`<${Status} told=${!scan().at} />`}
      ${more.length > 0 && html`<div class="outs">${more.map(x => html`<${Idea1} key=${x.id} x=${x} />`)}</div>`}
      ${list.length > n && html`<button class="pill ghost load" onClick=${() => grow(n + MORE)}>Mehr laden</button>`}
      <section class="shelf"><header><h2>Kanäle, die du beobachtest</h2></header>${!r.foreign.length && html`<p class="sub-p">Was dort weit über dem Üblichen liegt, erscheint hier als Idee.</p>`}<${AddChannel} />${r.foreign.length > 0 && html`<ul class="list">${r.foreign.map(c => html`<${Listed} key=${c.id} c=${c} />`)}</ul>`}</section>
      ${r.found.length > 0 && html`<section class="shelf"><header><h2>Neue Kanäle für dich</h2></header><div class="newcomers">${r.found.slice(0, news).map(f => html`<${Newcomer} key=${f.id} f=${f} not=${shown} />`)}</div>${r.found.length > news && html`<button class="pill ghost load" onClick=${() => setNews(news + MORE)}>Mehr laden</button>`}</section>`}
      ${r.hidden.length > 0 && html`<${Away} list=${r.hidden} />`}
    </div></div>`;
}

/* ---------- tab of one watched channel ---------- */

// Each dot is one upload, old to new. The line is what is usual there, with every fourfold a dot stands twice as far away from it.
// Dots shine like those on the instrument, from the same point on
const BASE = 36; // where the line lies, there is more to see above it than below
function Echo({ list, usual, onPick }) {
  const [on, setOn] = useState(null), l = [...list].sort((a, b) => a.at < b.at ? -1 : 1).slice(-30); if (l.length < 3 || !usual) return null;
  const high = f => clampTo(BASE + Math.log2(f) * 14, 4, 100), cur = l.find(r => r.id === on);
  return html`<figure class="echo"><div>${l.map(r => { const f = r.views / usual, h = high(f), hot = f >= Signal.OUTLIER; return html`<button key=${r.id} class=${hot ? 'hot' : ''} data-still style=${`--h:${h.toFixed(1)}%;--low:${Math.min(BASE, h).toFixed(1)}%;--far:${Math.abs(h - BASE).toFixed(1)}%`} aria-label=${`${r.title}, ${times(f)} so viel wie üblich`}
      onPointerEnter=${() => setOn(r.id)} onPointerLeave=${() => setOn(null)} onFocus=${() => setOn(r.id)} onBlur=${() => setOn(null)} onClick=${() => onPick(r)}><i /><u />${hot && html`<b>${times(f)}</b>`}</button>`; })}</div>
    <figcaption><span>${fShort(l[0].at)}</span>${cur ? html`<span class="echo-on"><b>${cur.title}</b> ${times(cur.views / usual)}, ${fShort(cur.at)}</span>` : html`<span>Jeder Punkt ein Video, die Linie ist dort üblich</span>`}<span>${fShort(l.at(-1).at)}</span></figcaption></figure>`;
}
const clampTo = (x, a, b) => Math.max(a, Math.min(b, x));

function Watched({ c }) {
  const [f, setF] = useState({ t: '', v: '' });
  const auto = c.p === 'yt' ? S.yt.signed : !!S.yt.net[c.p]?.looks, own1 = S.mode === 'own' && !S.yt.watched[c.id]?.videos;
  const add = e => { e.preventDefault(); const v = parseNum(f.v); if (!f.t.trim() || v == null) return; const r = { id: uid(), ch: c.id, title: f.t.trim(), cover: null, at: iso(new Date()), views: v }; D().radar.push(r); own.save('radar', r); setF({ t: '', v: '' }); draw(); };
  const note = v => { const old = D().radar.find(r => r.id === v.id); if (old) openSheet({ type: 'create', kind: 'idea', from: v.id }); else remember({ ...v, s: { id: c.id, name: c.name } }); };
  const cards = {
    echo: (l, usual) => html`<${Echo} list=${l.filter(v => v.views != null)} usual=${usual} onPick=${v => look(v)} />`,
    card: (r, usual, more) => { const k = usual && r.views != null ? r.views / usual : 0; return html`<article key=${r.id} class=${'out' + (k >= Signal.OUTLIER ? ' hot' : '')} data-idea=${r.id} tabindex="-1"><${Shot} r=${r} /><div class="out-in"><h3><button aria-label=${`Statistik zu „${r.title}“`} onClick=${() => look(r)}>${r.title}</button></h3>${k > 0 && html`<p class="score"><b>${times(k)}</b></p>`}<p class="who"><span>${r.views != null ? `${short(r.views)} Aufrufe · ` : ''}${ago(r.at)}</span></p>${more && html`<p class="more">${more}</p>`}</div><${NoteOn} id=${r.id} onNote=${() => note(r)} /></article>`; },
  }, look = v => openSheet({ type: 'seen', ch: c.id, id: v.id, note: () => note(v) });
  return html`<div class="page radar one"><${Bio} c=${c}>
    ${c.missing ? html`<p>${PLATFORMS[c.p].name} findet keinen ${c.p === 'ig' ? 'Creator- oder Business-Kanal' : 'Kanal'} mit dem Namen ${c.handle}. Entferne ihn auf dem Radar und trag ihn mit dem Link zum Kanal neu ein.</p>` : own1 && auto ? html`<p>Die Videos werden geladen.</p>` : own1 ? html`<label class="usual" for="usual">Übliche Aufrufe je Video<input id="usual" inputmode="numeric" placeholder="0" value=${c.usual ? num(c.usual) : ''} onChange=${e => { c.usual = parseNum(e.currentTarget.value) || 0; saveChannels(); draw(); }} /></label>`
      : null}</${Bio}>
    ${own1 && !auto && html`<form class="line-form" onSubmit=${add}><label class="sr" for="w-t">Titel des Videos</label><input id="w-t" placeholder="Titel eines Videos" autocomplete="off" value=${f.t} onInput=${e => setF({ ...f, t: e.currentTarget.value })} /><label class="sr" for="w-v">Aufrufe</label><input id="w-v" class="n" placeholder="Aufrufe" inputmode="numeric" autocomplete="off" value=${f.v} onInput=${e => setF({ ...f, v: e.currentTarget.value })} /><button class="pill">Merken</button></form>`}
    <${Seen} c=${c} cards=${cards} /></div>`;
}
return { Radar, Watched, removeWatched, onRadar: id => reading().all.find(x => x.id === id) }; // onRadar: a video with its potential, for the idea it became
})();
