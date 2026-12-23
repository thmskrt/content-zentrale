// Step "Schnitt": the scenes of a video as a moving preview with voice, sounds and music, below it every scene to judge and to change.
// For a clip also the moment it begins with and how it sits on a phone.

/* ---------- playing without rendering ---------- */

// Plays scenes one after the other as if they were one film. Everything hangs on the clock of the sound, so picture and voice never drift apart.
// A cell: { key, id, sec, name, part, dur, x: what Scene.load wants, voice: { url, at, gain }, sounds: [{ url, at, gain }] }. Music: [{ url, a, b, gain }], a and b are places in the list
const Rolls = new Set();
function roller() {
  const SOON = 8, NEAR = 7, LEAD = .06, DUCK = .35, IN = .45, WAIT = .3, OUT = 1.3; // seconds ahead to line up sound and picture, until the first tone, and how music makes room for the voice, like in the finished film (draw/film.js)
  const later = () => queueMicrotask(() => draw()), heard = new Map(), seen = new Map(); let ctx, timer, sig = '', list = [], music = [], on = false, ready = false, held = false, at = 0, zero = 0, only = null, next = 0, turn = 0, nodes = [], was = null, fresh = true;
  const total = () => list.length ? list.at(-1).from + list.at(-1).dur : 0, find = t => Math.max(0, list.findLastIndex(c => c.from <= t + 1e-4)), of = sec => list.find(c => c.sec === sec), end = () => { const c = only && of(only); return c ? c.from + c.dur : total(); };
  const pos = () => on && ready ? Math.max(at, Math.min(end(), ctx.currentTime - zero)) : at;
  function sound(url) { if (!heard.has(url)) { const p = fetch(url).then(r => { if (!r.ok) throw new Error('gone'); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)); p.catch(() => heard.delete(url)); heard.set(url, p); if (heard.size > 16) heard.delete(heard.keys().next().value); } return heard.get(url); }
  // A scene ready to be drawn. The last few are kept, everything heavy in them is worked out ahead
  function scene(c) {
    let e = seen.get(c.key); if (e) { seen.delete(c.key); seen.set(c.key, e); return e; } e = { s: null, bad: false }; seen.set(c.key, e); if (seen.size > 5) seen.delete(seen.keys().next().value);
    e.p = sceneOn(c).then(async s => { e.s = s; later(); await s.warm(() => seen.get(c.key) !== e); return s; }).catch(() => { e.bad = true; later(); return null; }); return e;
  }
  const cut = () => { for (const n of nodes) try { n.stop(); } catch { /* has not begun */ } nodes = []; };
  // Recordings and music come in every loudness. Both are brought to the same one first, as in the finished film
  const even = b => b.even ||= (() => { const d = b.getChannelData(0), n = 4800, l = []; for (let k = 0; k + n < d.length; k += n) { let e = 0; for (let q = 0; q < n; q += 6) e += d[k + q] ** 2; l.push(e / (n / 6)); } const top = l.filter(e => e > 1e-5), m = top.reduce((a, e) => a + e, 0) / (top.length || 1); return m ? Math.min(4, Math.max(.25, .11 / Math.sqrt(m))) : 1; })();
  function start(b, when, { gain = 1, loop, last } = {}) { // when: the moment in the film
    const n = ctx.createBufferSource(), g = ctx.createGain(), t = zero + when, now = ctx.currentTime, off = Math.max(0, now - t); n.buffer = b; n.loop = !!loop; n.connect(g).connect(ctx.destination); g.gain.value = gain; if (loop || off < b.duration) { n.start(Math.max(t, now), loop ? off % b.duration : off); if (last != null) { const z = zero + last; g.gain.setValueAtTime(gain, Math.max(now, z - .6)); g.gain.linearRampToValueAtTime(0, Math.max(now + .02, z)); n.stop(Math.max(now + .03, z + .05)); } nodes.push(n); } return g;
  }
  function line(c) { const my = turn, stop = only ? c.from + c.dur : c.from + c.dur + 1; if (c.voice) sound(c.voice.url).then(b => { if (my === turn) start(b, c.from + c.voice.at, { gain: (c.voice.gain ?? 1) * even(b) }); }, () => {}); for (const s of c.sounds || []) if (s.url && s.gain > 0) sound(s.url).then(b => { if (my === turn) start(b, c.from + s.at, { gain: s.gain, ...(c.from + s.at + b.duration > stop && { last: stop }) }); }, () => {}); }
  // Music lies under its scenes, repeats itself when it is too short, and goes down while somebody speaks
  function under() {
    const my = turn, said = []; for (const c of list) if (c.voice) { const a = c.from + c.voice.at - IN, b = c.from + c.voice.at + (c.x.take?.dur || c.dur) + WAIT, l = said.at(-1); if (l && a - l[1] < OUT + .3) l[1] = b; else said.push([a, b]); }
    for (const m of music) { const a = list[m.a]?.from, b = list[m.b] && list[m.b].from + list[m.b].dur, stop = only ? Math.min(b, end()) : b; if (a == null || b == null || pos() >= stop || (only && end() <= a)) continue; sound(m.url).then(buf => { if (my !== turn) return; const v = m.gain * even(buf), g = start(buf, a, { gain: v, loop: true }), d = ctx.createGain(), now = ctx.currentTime, T = t => Math.max(now, zero + t); g.disconnect(); g.connect(d).connect(ctx.destination); const p = now - zero, inside = said.some(([x, y]) => p >= x && p < y);
      d.gain.setValueAtTime(inside ? DUCK : 1, now); for (const [x, y] of said) { if (y < p) continue; if (x > p) { d.gain.setValueAtTime(1, T(x - .01)); d.gain.linearRampToValueAtTime(DUCK, T(x + IN)); } d.gain.setValueAtTime(DUCK, T(Math.max(y, x + IN + .01))); d.gain.linearRampToValueAtTime(1, T(y + OUT)); } g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(p > a + .8 ? v : 0, now); g.gain.linearRampToValueAtTime(v, Math.max(now + .05, zero + a + .8)); g.gain.setValueAtTime(v, T(Math.max(stop - 1.4, a + .9))); g.gain.linearRampToValueAtTime(0, T(stop)); }, () => {}); }
  }
  function beat() {
    if (!on || !ready) return; const p = pos(), k = find(p), c = list[k]; if (p >= end() - .001) return halt(only ? of(only)?.from : total()); const e = scene(c);
    // A scene that is not ready yet stops the clock instead of being skipped
    if (!e.s && !e.bad) { if (!held) { held = true; ctx.suspend(); } return; } if (held) { held = false; ctx.resume(); }
    while (next < list.length && list[next].from - p < SOON && (!only || list[next].sec === only)) line(list[next++]); if (!only && list[k + 1] && list[k + 1].from - p < NEAR) scene(list[k + 1]); if (c.sec !== was) { was = c.sec; later(); }
  }
  async function play(t = at, sec = null) {
    if (!list.length) return; for (const r of Rolls) if (r !== me) r.halt(); Reel.halt(); Reel.hush(); const my = ++turn; cut(); only = sec; const c = sec ? of(sec) : list[find(t)]; if (!c) return; if (sec && (t < c.from || t > c.from + c.dur - .05)) t = c.from; else if (t >= end() - .05) t = 0;
    ctx ||= new AudioContext(); at = t; on = true; ready = held = fresh = false; later(); ctx.resume(); await Promise.all([scene(list[find(t)]).p, ...[c.voice?.url, ...music.map(m => m.url)].filter(Boolean).map(u => sound(u).catch(() => {}))]); if (my !== turn) return;
    next = find(at); zero = ctx.currentTime + LEAD - at; ready = true; under(); clearInterval(timer); timer = setInterval(beat, 80); beat(); later();
  }
  function halt(rest) { if (!on) { if (rest != null) at = rest; return; } const p = rest ?? pos(); turn++; on = ready = held = false; at = p; only = null; cut(); clearInterval(timer); ctx.suspend(); later(); }
  const seek = t => { const to = Math.min(total(), Math.max(0, t)); fresh = false; if (on) play(to, only && list[find(to)].sec === only ? only : null); else { at = to; later(); } };
  // What there is to see. It may change while it plays: when the scene that is running has stayed the same, it goes on from there
  function set(id, l, m = []) {
    const s = id + JSON.stringify([l.map(c => [c.key, c.dur, c.voice?.at, c.voice?.gain, (c.sounds || []).map(s => [s.url, s.at, s.gain])]), m]); if (s === sig) return; const now = list[find(pos())], p = pos() - (now?.from || 0), other = !sig.startsWith(id + '['); sig = s;
    let from = 0; list = l.map(c => { const x = { ...c, from }; from += c.dur; return x; }); music = m; if (other) { if (on) halt(0); at = 0; fresh = true; return; } const c = now && of(now.sec), to = c ? c.from + Math.min(p, c.dur - .05) : Math.min(at, total()); if (!on) { at = to; return; } queueMicrotask(() => on && play(to, only && of(only) ? only : null));
  }
  // Paints the moment that is right now. Before anything has been played it shows a moment in which one sees something, because scenes like to begin in the dark
  function paint(g) { const c = list[find(pos())]; if (!c) return false; const { s } = scene(c); if (!s) return false; s.draw(g, fresh && !on ? Scene.best(s) : pos() - c.from); return true; }
  const me = { get on() { return on; }, get busy() { return on && (!ready || held); }, get only() { return only; }, get list() { return list; }, get bad() { const c = list[find(pos())]; return !!c && !!seen.get(c.key)?.bad; }, pos, total, find, play, halt, seek, set, paint }; Rolls.add(me); return me;
}
const Roll = roller(), Trial = roller(); // the video on the stage, and a proposal in the conversation

// Loading a scene on the page: its typefaces, its pictures
const sceneArt = new Map(), sceneFonts = new Map();
const artOf = url => { if (!sceneArt.has(url)) { const p = fetch(url).then(r => { if (!r.ok) throw new Error('gone'); return r.blob(); }).then(createImageBitmap); p.catch(() => sceneArt.delete(url)); sceneArt.set(url, p); if (sceneArt.size > 24) sceneArt.delete(sceneArt.keys().next().value); } return sceneArt.get(url); };
async function sceneOn(c) { const { font = 'Playfair Display', second = 'Archivo Black' } = c.x.look, k = font + second; if (!sceneFonts.has(k)) sceneFonts.set(k, Promise.all([`800 40px "${font}"`, `600 40px "${font}"`, `400 40px "${font}"`, `400 40px "${second}"`].map(f => document.fonts.load(f).catch(() => {})))); await sceneFonts.get(k); return Scene.load(c.x, artOf); }

/* ---------- stills ---------- */

// A picture out of every scene, one after the other and never while something plays, so that nothing stutters
const Stills = (() => {
  const done = new Map(), queue = new Map(); let busy = false;
  async function work() {
    if (busy) return; busy = true;
    while (queue.size) {
      if ([...Rolls].some(r => r.on)) { await new Promise(ok => setTimeout(ok, 400)); continue; } const [key, c] = queue.entries().next().value; queue.delete(key);
      try { const s = await sceneOn(c), { width: w, height: h } = c.x.wide ? { width: 480, height: 270 } : { width: 216, height: 384 }, e = Scene.paper(w, h); s.draw(e.getContext('2d', { alpha: false }), Scene.best(s)); const b = await new Promise(ok => e.toBlob(ok, 'image/jpeg', .86)); done.set(key, URL.createObjectURL(b)); if (done.size > 400) { const [k, u] = done.entries().next().value; URL.revokeObjectURL(u); done.delete(k); } } catch { done.set(key, ''); }
      draw(); await new Promise(ok => setTimeout(ok, 8));
    }
    busy = false;
  }
  return { of(c) { if (done.has(c.key)) return done.get(c.key); if (!queue.has(c.key)) { queue.set(c.key, c); queueMicrotask(work); } return null; }, drop: () => queue.clear() };
})();
const Still = ({ c }) => { const u = c && Stills.of(c); return html`<span class=${'scn-pic' + (c && !c.x.wide ? ' v' : '')}>${u && html`<img src=${u} alt="" draggable=${false} />`}</span>`; };

/* ---------- what is there ---------- */

const cellMemo = new WeakMap();
// A scene of the record, or one that is only proposed, as something to play. Its times follow the recording of right now, whatever the record says
function cellOf(i, w, s, x) {
  const t0 = Secs.takeOf(w, s), t = t0?.url ? t0 : null, look = styleOf(voiceHome(i)).look || {}, had = cellMemo.get(x); if (had && had.t === t && had.text === s.text && had.look === look && had.nr === s.nr) return had.c;
  const take = t && { words: t.words, dur: t.dur, gap: t.gap, text: t.text }, T = SceneSpec.time(x.spec, { take, text: s.text }), pics = Object.fromEntries(Object.entries(x.spec.pics || {}).filter(([, p]) => p.url).map(([k, p]) => [k, { url: p.url, cut: p.cut, own: !!p.own }])), wide = i.kind !== 'clip';
  const c = { key: JSON.stringify([x.id, t ? [t.id, t.gap] : s.text, look, pics]), id: x.id, sec: s.id, name: s.name, part: s.part, dur: T.dur, take: t?.id || null, x: { spec: x.spec, take, text: s.text, look, wide, pics }, voice: t && { url: t.url, at: x.spec.lead || 0, gain: x.spec.voice?.gain ?? 1 }, sounds: T.sounds.map(({ url, at, gain }) => ({ url, at, gain })), lacks: T.shots.flatMap(h => h.layers).some(l => l.kind === 'picture' && !pics[l.pic]) };
  cellMemo.set(x, { t, text: s.text, look, nr: s.nr, c }); return c;
}
const sceneSecs = i => Secs.numbered(Secs.secsOf(i)).filter(s => s.text.trim() || s.bild?.trim());
// Every section and how far its scene is. says: 'now' it is being made or rendered, 'next' waits, 'none', 'old' the text is another one, 'pic' a picture is missing, 'draft' no recording yet, 'ok'
function sceneRows(i) {
  const w = workOf(i), j = jobFor(i, 'scenes'), wait = new Set(j ? w.cut?.todo?.map(x => x.sec) : []), now = new Set(['scenes', 'scene-films'].flatMap(k => { const j = jobFor(i, k); return j?.state === 'running' && S.live[j.id]?.secs || []; }));
  return sceneSecs(i).map(s => { const x = Secs.sceneOf(w, s), c = x && cellOf(i, w, s, x), words = SceneSpec.said(s.text), old = x && words.length > 0 && SceneSpec.kept(x.spec.said || [], words) < .6; return { s, x, c, says: now.has(s.id) ? 'now' : wait.has(s.id) ? 'next' : !x ? 'none' : old ? 'old' : c.lacks ? 'pic' : words.length && !c.take ? 'draft' : 'ok' }; });
}
const musicOf = (i, cells) => { const at = id => cells.findIndex(c => c.sec === id); return (workOf(i).sound.music || []).filter(m => m.url && m.gain > 0).map(m => ({ url: m.url, a: Math.max(0, at(m.from)), b: at(m.to) < 0 ? cells.length - 1 : at(m.to), gain: m.gain ?? .25 })); };
const picturesIn = e => [...e.dataTransfer?.files || []].filter(f => f.type.startsWith('image/'));

/* ---------- the stage ---------- */

// A canvas that shows what a player is showing. Paints only while something moves or has changed. If the computer cannot keep up, the picture gets coarser rather than jerky
function Screen({ roll, wide = true, sig, max = 1600, ...more }) {
  const ref = useRef(), cap = useRef(max), [size, setSize] = useState(0);
  useLayoutEffect(() => { const e = ref.current, fit = () => { const long = Math.max(e.clientWidth, e.clientHeight) * Math.min(2, devicePixelRatio), n = Math.min(cap.current, Math.max(320, Math.ceil(long / 160) * 160)); setSize(n); }; fit(); const o = new ResizeObserver(fit); o.observe(e); return () => o.disconnect(); }, []);
  const paint = () => { const e = ref.current; if (e && size) e.classList.toggle('blank', !roll.paint(e.getContext('2d', { alpha: false }))); };
  useLayoutEffect(() => { if (!roll.on) paint(); }); useEffect(() => { if (!roll.on) return; let raf, from = 0, n = -12; const go = now => { paint(); if (now && !roll.busy && ++n > 0) { from ||= now; if (n === 40) { if (now - from > 40 * 24 && size > 640) setSize(cap.current = Math.max(640, Math.round(size * .75 / 160) * 160)); from = n = 0; } } raf = requestAnimationFrame(go); }; go(); return () => cancelAnimationFrame(raf); }, [roll.on, size, sig]);
  const a = size, b = Math.round(size * 9 / 16); return html`<canvas ref=${ref} class="blank" width=${wide ? a : b} height=${wide ? b : a} ...${more} />`;
}
const flipRoll = () => Roll.on ? Roll.halt() : Roll.play();
function stepRoll(d) { const p = Roll.pos(), k = Roll.find(p), at = Roll.list[k]; if (at) Roll.seek(d > 0 ? Roll.list[k + 1]?.from ?? Roll.total() : p - at.from > 1.5 ? at.from : Roll.list[k - 1]?.from ?? 0); }
function CutStage({ i }) {
  const on = canEngine(), rows = on ? sceneRows(i) : [], l = rows.filter(r => r.c).map(r => r.c), wide = i.kind !== 'clip', line = useRef(), time = useRef(); if (on) Roll.set(i.id, l, musicOf(i, l)); useEffect(() => () => { Roll.halt(); Trial.halt(); Stills.drop(); }, []);
  const all = Roll.total(), k = Roll.find(Roll.pos()), c = Roll.list[k], plays = Roll.on;
  const paint = () => { const p = Roll.pos(); if (!line.current) return; line.current.style.setProperty('--p', all ? p / all : 0); line.current.querySelector('input').value = p; time.current.textContent = clock(p); };
  useLayoutEffect(paint); useEffect(() => { if (!plays) return; let raf; const f = () => { paint(); raf = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(raf); }, [plays, all]);
  useEffect(() => { const f = e => { if (e.metaKey || e.ctrlKey || e.altKey || S.sheet || !Roll.list.length || e.target.closest('input,textarea,select,button,a,[role=button],[role=radio]')) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (e.code === 'Space') { e.preventDefault(); flipRoll(); } else if (d) { e.preventDefault(); stepRoll(d); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  if (!l.length) return html`<${Stage} i=${i} work />`;
  const keys = e => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key]; if (d) { e.preventDefault(); Roll.seek(Roll.pos() + d); } else if (e.code === 'Space') { e.preventDefault(); flipRoll(); } }, segs = () => Roll.list.map((c, k) => html`<i key=${c.sec} class=${k && c.part !== Roll.list[k - 1].part ? 'gap' : null} style=${`flex:${c.dur}`} />`);
  const drop = e => { const f = picturesIn(e)[0]; if (f && c) { e.preventDefault(); e.stopPropagation(); bringPicture(i, c.sec, f); } }; // a picture dropped on a scene belongs to the scene, not to the video
  return html`<div class="hear-drop" onDrop=${drop}><${Stage} i=${i} work cls=${'rolling' + (wide ? '' : ' tall')}>
    <div class="roll" onClick=${flipRoll}><${Screen} roll=${Roll} wide=${wide} sig=${Roll.list.map(c => c.key).join()} role="img" aria-label=${`Vorschau, ${c?.name}`} />${Roll.busy && html`<i class="job-spin" />`}${Roll.bad && html`<p>Diese Szene lässt sich gerade nicht zeigen.</p>`}</div>
    <div class="prompt-ctl"><button class="skip" aria-label="Szene zurück" title="Szene zurück ( ← )" onClick=${() => stepRoll(-1)}><${Icon} n="skip-back-fill" s=${20} /></button><button class="round light" aria-label=${plays ? 'Anhalten' : 'Abspielen'} title=${plays ? 'Anhalten ( Leertaste )' : 'Abspielen ( Leertaste )'} onClick=${flipRoll}><${Icon} n=${plays ? 'pause-fill' : 'play-fill'} s=${20} /></button><button class="skip" aria-label="Szene vor" title="Szene vor ( → )" disabled=${k === Roll.list.length - 1} onClick=${() => stepRoll(1)}><${Icon} n="skip-forward-fill" s=${20} /></button>
      <p><span ref=${time}>0:00</span> / ${clock(all)}</p>
      <div class="reel" ref=${line}><span>${segs()}</span><span class="done">${segs()}</span><input type="range" aria-label="Stelle im Video" aria-valuetext=${`${clock(Roll.pos())} von ${clock(all)}, ${c?.name}`} min="0" max=${all} step="0.03" onInput=${e => Roll.seek(+e.currentTarget.value)} onKeyDown=${keys} /></div><b class="reel-name">${c?.name}</b></div></${Stage}></div>`;
}

/* ---------- one's own pictures and sounds ---------- */

async function bringPicture(i, sec, f) {
  if (!f?.type.startsWith('image/')) return toast('Nimm ein Bild, zum Beispiel JPG oder PNG.'); const s = sceneSecs(i).find(s => s.id === sec);
  try { const was = await engine('scenes', 'picture', i.id, sec, new Uint8Array(await f.arrayBuffer()), f.name); toast(`Dein Bild ist jetzt in ${s?.name || 'der Szene'}`, was ? () => please('scenes', 'use', i.id, sec, was) : null); } catch (e) { say(e); }
}
const soundBytes = async f => ({ bytes: new Uint8Array(await f.arrayBuffer()), name: f.name });
// A button that opens the choice of files. take gets the first one
function FilePick({ accept, take, children, cls = 'pill small ghost' }) { const ref = useRef(); return html`<button class=${cls} onClick=${() => ref.current.click()}>${children}</button><input ref=${ref} type="file" accept=${accept} class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { const f = e.currentTarget.files[0]; e.currentTarget.value = ''; if (f) take(f); }} />`; }
const SOUND = '.mp3,.wav,.m4a,audio/*';

/* ---------- the scenes below ---------- */

const SCENE = { now: ['Läuft', 'Daran wird gerade gearbeitet'], next: ['Wartet', 'Kommt gleich dran'], none: ['Fehlt', 'Hier gibt es noch keine Szene'], old: ['Veraltet', 'Der Text ist inzwischen ein anderer'], pic: ['Bild fehlt', 'Zu dieser Szene fehlt noch ein Bild'], draft: ['Entwurf', 'Es fehlt noch die Aufnahme, die Länge ist geschätzt'], ok: ['Fertig', 'Passt zu Text und Aufnahme'] };
function SceneRow({ i, r, open, over }) {
  const { s, x, c, says } = r, h = here(), at = Roll.list[Roll.find(Roll.pos())], plays = Roll.on && at?.sec === s.id, w = workOf(i), talk = () => { h['shot-' + i.id] = s.id; draw(); requestAnimationFrame(() => document.getElementById('chat-in')?.focus()); }, claude = S.engine.claude.on && approved(i, 'skript');
  const watch = () => { if (plays) return Roll.halt(); document.querySelector('.stage-wrap')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); Roll.play(at?.sec === s.id && Roll.pos() > at.from + .05 ? Roll.pos() : 0, s.id); }, busy = says === 'now' || says === 'next', before = open ? (w.scenes[s.id] || []).filter(y => y.id !== x?.id).reverse().slice(0, 8) : [], pics = x ? Object.keys(x.spec.pics || {}).map(id => w.cut?.pics?.find(p => p.id === id)).filter(Boolean) : [];
  const use = y => { const was = x?.id; engine('scenes', 'use', i.id, s.id, y.id).then(() => toast('Frühere Szene zurückgeholt', was ? () => please('scenes', 'use', i.id, s.id, was) : null), say); };
  return html`<li class=${`scn-row n-${says}${plays ? ' plays' : ''}${open ? ' open' : ''}${over ? ' over' : ''}`} data-sec=${s.id}>
    <button class="scn-still" disabled=${!x} aria-label=${plays ? 'Anhalten' : `${s.name} ansehen`} onClick=${watch}>${c ? html`<${Still} c=${c} /><i><${Icon} n=${plays ? 'pause-fill' : 'play-fill'} s=${16} /></i>` : html`<span class=${'scn-pic' + (i.kind === 'clip' ? ' v' : '')} />`}${says === 'now' && html`<em class="job-spin" />`}</button>
    <button class="scn-text" aria-expanded=${open} onClick=${() => { h.shot = open ? null : s.id; draw(); }}><b>${s.name}</b><span>${s.text.trim() || s.bild}</span></button>
    <span class="scn-end"><em title=${SCENE[says][1]}>${SCENE[says][0]}</em>${c && html`<span>${clock(c.dur)}</span>`}</span>
    ${open && html`<div class="scn-more">${x?.why && html`<p class="scn-why">${x.why}</p>`}
      <div class="vox-acts">${claude && !busy && html`<button class="pill small ghost" onClick=${() => please('scenes', 'again', i.id, s.id)}>${!x ? 'Szene machen' : says === 'old' ? 'Neu machen' : 'Andere Idee'}</button>`}${claude && x && html`<button class="pill small ghost" onClick=${talk}>Im Gespräch ändern</button>`}<${FilePick} accept="image/jpeg,image/png,image/webp" take=${f => bringPicture(i, s.id, f)}>Eigenes Bild</${FilePick}>
        ${x && (x.file && x.url ? html`<button class="pill small ghost" onClick=${() => please('work', 'show', i.id, x.file)}>Im Finder zeigen</button>` : !c.lacks && html`<button class="pill small ghost" onClick=${() => please('scenes', 'render', i.id, [s.id])}>Als MP4 sichern</button>`)}${x && html`<${Rate} key=${x.id} i=${i} step="schnitt" id=${x.id} what=${`${s.name}: ${x.why || s.text.slice(0, 120)}`} />`}</div>
      ${pics.length > 0 && html`<ul class="scn-bits" aria-label="Bilder in dieser Szene">${pics.map(p => html`<li key=${p.id}><span class="scn-thumb">${p.url && html`<img src=${p.url} alt="" />`}</span><p>${p.name}${p.fail && html`<span>${p.fail}</span>`}</p>${!p.own && html`<button class="pill small ghost" disabled=${!p.file && !p.fail} title="Kostet eines der Bilder von heute" onClick=${() => please('scenes', 'paint', i.id, p.id)}>Neu malen</button>`}</li>`)}</ul>`}
      ${x && html`<ul class="scn-bits" aria-label="Geräusche in dieser Szene">${x.spec.sounds.map((n, k) => html`<${SoundRow} key=${x.id + k + n.what} name=${n.what} n=${n} id=${x.id + k} max=${1.5} put=${o => engine('scenes', 'sound', i.id, s.id, k, o)} back=${old => please('scenes', 'sound', i.id, s.id, k, { back: old })} />`)}
        ${x.spec.sounds.length < 5 && html`<li class="scn-add"><${FilePick} accept=${SOUND} cls="quiet" take=${async f => please('scenes', 'sound', i.id, s.id, x.spec.sounds.length, await soundBytes(f))}><${Icon} n="plus" s=${14} />Eigenes Geräusch</${FilePick}></li>`}</ul>`}
      ${before.length > 0 && html`<h4>Frühere Szenen</h4><ul class="scn-past">${before.map(y => html`<li key=${y.id}><button title="Diese nehmen" aria-label=${`Szene von ${dayDiff(y.at) === 0 ? fTime(y.at) : fShort(y.at)} nehmen`} onClick=${() => use(y)}><${Still} c=${cellOf(i, w, s, y)} /><span>${dayDiff(y.at) === 0 ? fTime(y.at) : fShort(y.at)}</span></button></li>`)}</ul>`}</div>`}</li>`;
}
// A sound or a piece of music: listen, louder or softer, once more, another file, away with it
function SoundRow({ name, n, id, put, back, children, max = 1 }) {
  const [g, setG] = useState(null), v = g ?? n.gain, ask = o => put(o).catch(say), on = S.engine.eleven.on;
  return html`<li>${n.url ? html`<${EarButton} k=${'cut ' + id} label=${`${name} anhören`} get=${() => n.url} s=${14} />` : html`<span class="ear" />`}<p>${name}${n.fail ? html`<span>${n.fail}</span>` : !n.file && html`<span>${on ? 'Wird noch gemacht' : 'Dafür fehlt ElevenLabs'}</span>`}${children}</p>
    <input type="range" min="0" max=${max} step="0.05" value=${v} aria-label=${`Lautstärke: ${name}`} title="Lautstärke" onInput=${e => setG(+e.currentTarget.value)} onChange=${e => ask({ gain: +e.currentTarget.value }).then(() => setG(null))} />
    <span class="scn-acts">${on && !n.own && html`<button class="pill small ghost" disabled=${!n.file && !n.fail} onClick=${() => ask({ again: true })}>Noch einmal</button>`}<${FilePick} accept=${SOUND} take=${async f => ask(await soundBytes(f))}>Eigene Datei</${FilePick}><button class="job-x" aria-label=${`${name} entfernen`} title="Entfernen" onClick=${() => put({ drop: true }).then(old => toast('Entfernt', () => back(old)), say)}><${Icon} n="x" s=${14} /></button></span></li>`;
}
function SceneMusic({ i, rows }) {
  const l = workOf(i).sound.music || [], [open, setOpen] = useState(false), [t, setT] = useState(''), secs = rows.map(r => r.s), put = (id, o) => engine('scenes', 'music', i.id, id, o), on = S.engine.eleven.on; if (!rows.some(r => r.x)) return null;
  const Pick = ({ m, k, label }) => html`<select aria-label=${`${label}: ${m.name}`} value=${m[k]} onChange=${e => put(m.id, { [k]: e.currentTarget.value }).catch(say)}>${secs.map(s => html`<option value=${s.id} selected=${s.id === m[k]}>${s.name}</option>`)}</select>`;
  return html`<section class="scn-music"><h3 class="sub">Musik</h3><ul class="scn-bits">${l.map(m => html`<${SoundRow} key=${m.id} name=${m.name} n=${m} id=${m.id} put=${o => put(m.id, o)} back=${old => please('scenes', 'music', i.id, null, { back: old })}><span class="scn-from">von <${Pick} m=${m} k="from" label="Beginnt bei" /> bis <${Pick} m=${m} k="to" label="Endet bei" /></span></${SoundRow}>`)}</ul>
    ${open ? html`<form class="voice-try" onSubmit=${e => { e.preventDefault(); if (t.trim()) put(null, { prompt: t.trim(), name: t.trim().slice(0, 40) }).then(() => { setT(''); setOpen(false); }, say); }}><label class="sr" for="music-in">Wie soll die Musik klingen?</label><input id="music-in" autocomplete="off" placeholder="Wie soll sie klingen? Zum Beispiel: ein einzelnes Klavier, langsam" value=${t} onInput=${e => setT(e.currentTarget.value)} /><button class="pill small" disabled=${!t.trim() || !on}>Machen</button></form>` : ''}
    <p class="vox-own">${on && html`<button class="quiet" aria-expanded=${open} onClick=${() => setOpen(!open)}><${Icon} n=${open ? 'x' : 'music-notes'} s=${18} />${open ? 'Doch nicht' : 'Weitere Musik'}</button>`}<${FilePick} accept=${SOUND} cls="quiet" take=${async f => put(null, await soundBytes(f)).catch(say)}><${Icon} n="upload-simple" s=${18} />Eigene Musik</${FilePick}></p></section>`;
}
// What is still to be made, and the button for it
function SceneGo({ i, rows }) {
  const none = rows.filter(r => r.says === 'none'), old = rows.filter(r => r.says === 'old'), n = none.length + old.length, all = none.length === rows.length, bare = !rows.some(r => Secs.takeOf(workOf(i), r.s)); if (!n) return null;
  if (!S.engine.claude.on) return html`<div class="vox-go"><p><b>Verbinde Claude, dann entsteht hier zu jedem Abschnitt eine Szene</b></p><button class="pill" onClick=${() => openSheet({ type: 'connect', p: 'claude' })}>Verbinden</button></div>`; if (jobFor(i, 'scenes')) return null;
  const what = all ? n === 1 ? 'Eine animierte Szene für dein Skript' : `${n} animierte Szenen, eine für jeden Abschnitt` : !none.length ? n === 1 ? 'Eine Szene passt nicht mehr zu ihrem Text' : `${n} Szenen passen nicht mehr zu ihrem Text` : `${none.length === 1 ? 'Eine Szene fehlt' : `${none.length} Szenen fehlen`} noch${old.length ? `, ${old.length === 1 ? 'eine passt' : `${old.length} passen`} nicht mehr zum Text` : ''}`;
  return html`<div class="vox-go"><p><b>${what}</b><span>${bare ? 'Du kannst schon anfangen. Bis es Aufnahmen gibt, sind die Längen geschätzt, danach passen sie sich an.' : all ? 'Bilder, Musik und Geräusche entstehen gleich mit.' : 'Alle anderen bleiben, wie sie sind.'}</span></p>${approved(i, 'skript') ? html`<button class="pill" onClick=${() => please('scenes', 'start', i.id)}>${all ? 'Szenen machen' : none.length ? 'Ergänzen' : 'Neu machen'}</button>` : html`<button class="pill ghost" onClick=${() => { here().step = 'skript'; draw(); }}>Zuerst das Skript freigeben</button>`}</div>`;
}
// Everything at once: as files, or from the beginning with another idea
function SceneAll({ i, rows }) {
  const [open, setOpen] = useState(false), [t, setT] = useState(''), some = rows.filter(r => r.x), miss = some.filter(r => r.says === 'pic').length, w = workOf(i), fail = (w.cut?.pics || []).some(p => p.fail) || some.some(r => r.x.spec.sounds.some(s => s.fail || (!s.file && S.engine.eleven.on))) || (w.sound.music || []).some(m => m.fail || (!m.file && S.engine.eleven.on)), idle = !['scene-pics', 'scene-sounds', 'scenes'].some(k => jobFor(i, k)); if (!some.length) return null;
  const anew = () => engine('scenes', 'start', i.id, { fresh: true, wish: t.trim() }).then(v => { setOpen(false); setT(''); toast('Alle Szenen entstehen neu', v ? () => { const j = jobFor(i, 'scenes'); if (j) please('jobs', 'stop', j.id); please('work', 'back', i.id, 'schnitt', v); } : null); }, say);
  return html`<div class="scn-all"><p class="vox-own">${(miss > 0 || fail) && idle && html`<button class="quiet" onClick=${() => please('scenes', 'fill', i.id)}><${Icon} n="image" s=${18} />Fehlende Bilder und Töne nachholen</button>`}<button class="quiet" disabled=${!!jobFor(i, 'scene-films')} onClick=${() => please('scenes', 'render', i.id)}><${Icon} n="download-simple" s=${18} />Alle Szenen als MP4 sichern</button>${S.engine.claude.on && approved(i, 'skript') && !jobFor(i, 'scenes') && html`<button class="quiet" aria-expanded=${open} onClick=${() => setOpen(!open)}><${Icon} n=${open ? 'x' : 'clock-counter-clockwise'} s=${18} />${open ? 'Doch nicht' : 'Alles neu denken'}</button>`}</p>
    ${open && html`<form class="voice-try" onSubmit=${e => { e.preventDefault(); anew(); }}><label class="sr" for="anew-in">Was soll dieses Mal anders sein?</label><input id="anew-in" autocomplete="off" placeholder="Was soll dieses Mal anders sein? Du kannst es auch offen lassen" value=${t} onInput=${e => setT(e.currentTarget.value)} /><button class="pill small">Neu machen</button></form><p class="hint">Die Szenen von jetzt bleiben unter „Frühere Fassungen“.</p>`}</div>`;
}
function SceneDesk({ i }) {
  const h = here(), rows = sceneRows(i), w = workOf(i), [drag, setDrag] = useState(null), late = rows.filter(r => r.c && (r.x.take || null) !== r.c.take || (r.c && Math.abs(r.x.dur - r.c.dur) > .001)).map(r => r.c.key).join(); useEffect(() => { if (late) please('scenes', 'fit', i.id); }, [late]); // another recording: the record is told how long its scenes are now
  const plan = w.cut?.plan, over = e => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); const s = e.target.closest?.('[data-sec]')?.dataset.sec || ''; if (s !== drag) setDrag(s); };
  const drop = async e => { e.preventDefault(); e.stopPropagation(); setDrag(null); const sec = e.target.closest?.('[data-sec]')?.dataset.sec, f = picturesIn(e)[0], n = soundsIn(e)[0], x = sec && rows.find(r => r.s.id === sec)?.x; if (!f && !n) return toast('Nimm ein Bild oder einen Ton.'); if (f) return sec ? bringPicture(i, sec, f) : toast('Zieh das Bild auf die Szene, zu der es gehört.'); const o = await soundBytes(n); if (sec && x) please('scenes', 'sound', i.id, sec, x.spec.sounds.length, o); else please('scenes', 'music', i.id, null, o); };
  return html`<div class=${'scn' + (drag != null ? ' drag' : '')} onDragOver=${over} onDragLeave=${e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(null); }} onDrop=${drop}>
    <${SceneGo} i=${i} rows=${rows} /><${JobLines} i=${i} step="schnitt" />${plan?.concept && html`<p class="scn-plan">${plan.concept}</p>`}
    ${(rows.some(r => r.x) || jobFor(i, 'scenes')) && html`<ol class="scn-list" aria-label="Szenen">${rows.map(r => html`${r.s.chap && r.s.first && html`<li class="vox-part" key=${'p' + r.s.id}><h3>${r.s.chap}</h3></li>`}<${SceneRow} key=${r.s.id} i=${i} r=${r} open=${h.shot === r.s.id} over=${drag === r.s.id} />`)}</ol>`}
    <${SceneMusic} i=${i} rows=${rows} /><${SceneAll} i=${i} rows=${rows} /></div>`;
}

/* ---------- the conversation ---------- */

// A proposal one can watch before one takes it. Several scenes share one screen, the names below it choose
function SceneOffer({ i, m, offer }) {
  const w = workOf(i), by = new Map(sceneSecs(i).map(s => [s.id, s])), l = (offer.secs || []).filter(x => by.has(x.id)), [k, setK] = useState(0), x = l[Math.min(k, l.length - 1)], c = x && cellOf(i, w, by.get(x.id), x.scene), mine = c && Trial.list[0]?.key === c.key, on = mine && Trial.on, music = offer.music || [];
  const play = (c, same) => { if (same) return Trial.halt(); Trial.set(m.id + c.id, [c]); Trial.play(0); }, pick = n => { setK(n); play(cellOf(i, w, by.get(l[n].id), l[n].scene), false); }, verb = { add: 'Neu', change: 'Anders', remove: 'Weg' };
  return html`<p><b>${offer.label}</b></p>${c && html`<button class=${'scn-try' + (c.x.wide ? '' : ' v')} aria-label=${on ? 'Vorschlag anhalten' : 'Vorschlag ansehen'} onClick=${() => play(c, on)}>${on ? html`<${Screen} roll=${Trial} wide=${c.x.wide} sig=${c.key} max=${960} />` : html`<${Still} c=${c} />`}${on ? Trial.busy && html`<em class="job-spin" />` : html`<i><${Icon} n="play-fill" s=${18} /></i>`}</button>`}
    ${l.length > 0 && html`<ul class="scn-offer">${l.map((x, n) => html`<li key=${x.id}>${l.length > 1 ? html`<button aria-pressed=${n === k} onClick=${() => pick(n)}><b>${by.get(x.id).name}</b>${x.change}</button>` : html`<p><b>${by.get(x.id).name}</b>${x.change}</p>`}</li>`)}</ul>`}
    ${music.length > 0 && html`<ul class="scn-offer">${music.map(m => html`<li key=${m.id}><p><b>Musik</b>${verb[m.do]}: ${m.name || m.was || 'ohne Namen'}${m.do === 'change' && m.gain != null && !m.prompt ? `, ${m.gain < (w.sound.music?.find(x => x.id === m.id)?.gain ?? .25) ? 'leiser' : 'lauter'}` : ''}</p></li>`)}</ul>`}${offer.late && html`<p class="vox-cost">Ein Bild fehlt noch: ${offer.late}</p>`}`;
}
function SceneTalk({ i }) {
  const h = here(), k = 'shot-' + i.id, s = h[k] && sceneSecs(i).find(s => s.id === h[k]);
  return html`<${Chat} i=${i} step="schnitt" about=${s ? { id: s.id, label: s.name } : null} onAbout=${() => { delete h[k]; draw(); }} Offer=${SceneOffer} hints=${s ? ['Die Kamera soll näher herangehen', 'Weniger auf einmal', 'Zeig etwas anderes'] : ['Weniger Schrift', 'Der Einstieg braucht mehr Bewegung', 'Die Musik leiser']} />`;
}

/* ---------- moments for clips ---------- */

// The script as something to cut from: a click on a sentence marks it for a clip
const sentences = l => l.match(/[^.!?]+[.!?]+[”’"]*\s*|[^.!?]+$/g) || [l];
function CutStep({ i }) {
  const scenes = canEngine() && sceneSecs(i).length > 0 && html`<${SceneDesk} i=${i} />`; if (i.kind === 'clip') return html`${scenes}<${ClipPreview} i=${i} />`;
  const marks = i.moments ||= [], flip = s => { const k = marks.indexOf(s); k < 0 ? marks.push(s) : marks.splice(k, 1); save(i); draw(); };
  const text = Secs.scriptOf(i); if (!wordsIn(text)) return html`${scenes}<p class="hint">${canEngine() ? 'Steht das Skript, entsteht hier zu jedem Abschnitt eine Szene. Aus einzelnen Sätzen kannst du Clips machen.' : 'Steht das Skript, kannst du hier Sätze anklicken und daraus Clips machen.'}</p>`;
  const list = [...marks].map(t => ({ t, at: lineAt(text, t) ?? 0, clip: D().items.find(x => x.kind === 'clip' && x.parent === i.id && x.quote === t) })).sort((a, b) => a.at - b.at);
  const make = m => {
    const chs = D().channels.filter(c => c.own && c.open), o = addItem({ title: m.t, kind: 'clip', state: 'work', cover: isDrawn(i) ? null : i.base || i.cover, parent: i.id }); Object.assign(o, { quote: m.t, pos: i.pos || '66% 50%', posts: chs.map(c => ({ ch: c.id, at: null })) });
    o.tasks.moment.forEach(t => t.done = true); save(o); draw(); toast('Clip angelegt', () => { D().items.splice(D().items.indexOf(o), 1); own.drop('items', o.id); });
  };
  return html`${scenes}<h3 class="sub">Stellen für Clips</h3>
    ${list.length > 0 && html`<ul class="moments">${list.map(m => html`<li key=${m.t}><span>${clock(m.at)}</span><p>${m.t}</p>${m.clip ? html`<button class="pill small ghost" onClick=${() => openVideo(m.clip.id)}>Clip öffnen</button>` : html`<button class="pill small" onClick=${() => make(m)}><${Icon} n="scissors" s=${16} />Clip anlegen</button>`}</li>`)}</ul>`}
    <div class="cut" role="group" aria-label="Sätze im Skript">${text.split('\n').filter(l => l.trim()).map(l => html`<p>${sentences(l).map(s => { const t = s.trim(); return html`<span role="button" tabindex="0" aria-pressed=${marks.includes(t)} onClick=${() => flip(t)} onKeyDown=${e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(t); } }}>${t}</span> `; })}</p>`)}</div>`;
}

function MomentStep({ i }) {
  const p = item(i.parent);
  return html`<div class="fields"><label for="f-quote">Satz oder Szene, mit der der Clip beginnt</label><${Grow} id="f-quote" cls="big" value=${i.quote ?? i.title} placeholder="Die stärkste Stelle zuerst" onInput=${v => { if (i.title === (i.quote ?? i.title)) i.title = v; set(i, 'quote')(v); }} />
    ${p && html`<div class="ref"><span class="thumb"><${Pic} i=${p} /></span><p><b>Aus dem Video</b>${p.title}</p><button class="pill small ghost" onClick=${() => openVideo(p.id)}>Öffnen</button></div>`}</div>`;
}
// How the clip sits on a phone. The covered edges are rules of thumb in percent (top, bottom, right), the platforms name none for normal clips.
const COVERED = { tt: [5.6, 16.7, 11.1], ig: [10.9, 16.1, 7.8], yt: [6.3, 15.6, 8.9] };
function ClipPreview({ i }) { return html`<h3 class="sub">Was die Apps ungefähr verdecken</h3><div class="phones">${i.posts.map(p => { const c = chan(p.ch); if (!c) return null; const [t, b, r] = COVERED[c.p] || [13.5, 16.7, 8.3]; return html`<figure class="phone"><${Pic} i=${i} big pos=${i.pos} /><span class="safe" style=${`inset:0 0 auto;height:${t}%`} /><span class="safe" style=${`inset:auto 0 0;height:${b}%`} /><span class="safe" style=${`inset:${t}% 0 ${b}% auto;width:${r}%`} /><p>${i.quote ?? i.title}</p><figcaption><${Mark} p=${c.p} s=${16} />${PLATFORMS[c.p].clip}</figcaption></figure>`; })}</div>`; }

DESKS.schnitt = { Panel: CutStep, Stage: CutStage, Aside: SceneTalk }; DESKS.moment = { Panel: MomentStep };
