// Step "Stimme": a voice speaks the approved script section by section, or the person speaks and drops the recordings in here.
// First what the Mac has to know as well (main/engine/parts/voice.js reads it from here), then the page.

// What is spoken and how. A direction stands in [brackets], it colours the voice and is never heard.
const Spoken = (() => {
  const flat = t => (t || '').replace(/\s+/g, ' ').trim(), blank = t => (t || '').replace(/\[[^\]]*\]/g, m => ' '.repeat(m.length)), bare = t => flat(blank(t)), size = t => [...(t || '')].length;
  // The words one hears. Commas, dots and capitals may change, they are how something is said, a word may not
  const tokens = t => bare(t).normalize('NFC').toLowerCase().replace(/[’ʼ`]/g, "'").match(/\p{N}+(?:[.,:]\p{N}+)*|[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*|[%&@#§°+=]|\p{Sc}/gu) || [], same = (a, b) => tokens(a).join('\n') === tokens(b).join('\n');
  const sentences = t => (t || '').trim().split(/(?<=[.!?…]["'”’»)]*)\s+/), LEAD = /^\s*((?:\[[^\]]*\]\s*)+)/, lead = t => LEAD.exec(t || '')?.[1].trim() || '', relead = (t, l) => `${l} ${(t || '').replace(LEAD, '')}`.trim();
  // The directions for a text go over to its newer version: every sentence that has stayed keeps its own, and so does the beginning
  function carry(text, was, now) {
    if (!text) return (now || '').trim(); if (flat(was) === flat(now)) return text;
    const kept = new Set(sentences(was).map(flat)), had = sentences(text), out = sentences(now).map(l => kept.has(flat(l)) && had.find(h => same(h, l)) || l).join(' ');
    return lead(text) && !lead(out) ? `${lead(text)} ${out}` : out;
  }
  // A long text in pieces that end with a sentence, each begins with the direction of the first
  function pieces(t, max) {
    if (size(t) <= max) return [t]; const out = []; let now = '';
    for (const l of sentences(t).flatMap(l => size(l) <= max ? [l] : l.match(new RegExp(`[\\s\\S]{1,${max}}(?=\\s|$)|\\S{1,${max}}`, 'g')).map(x => x.trim()))) { if (now && size(now) + size(l) >= max) { out.push(now); now = ''; } now += (now ? ' ' : '') + l; }
    out.push(now); const first = lead(t); return out.map((p, k) => k && first && !lead(p) ? `${first} ${p}` : p);
  }

  /* how lively a voice is: the three steps ElevenLabs knows, in words */
  const MOODS = { steady: { stability: 1, style: 0 }, natural: { stability: .5, style: 0 }, lively: { stability: 0, style: .4 } }, BASE = { ...MOODS.natural, similarity_boost: .75, speed: 1 }, SPEED = [.7, 1.2];
  const moodOf = s => { const n = s?.stability ?? .5; return n > .75 ? 'steady' : n < .25 ? 'lively' : 'natural'; }, pace = n => Math.round(Math.min(SPEED[1], Math.max(SPEED[0], n)) * 100) / 100;
  // What a section wants differently (tune: { speed, mood }) goes on top of how the voice of the channel is set
  const settings = (voice, tune = {}) => { const { manner, ...s } = voice?.settings || {}; return { ...BASE, ...s, ...MOODS[tune.mood], speed: pace(tune.speed || s.speed || 1), ...(byOf(voice) === 'gemini' && manner?.trim() && { manner: flat(manner).slice(0, MANNER) }) }; };

  /* two services speak: Google ('gemini'), and ElevenLabs ('eleven'), the first one there was. A voice says by itself whose it is */
  const MANNER = 200, byOf = v => v?.by || 'eleven', modelOf = v => v?.model || 'gemini-3.8-flash-tts';
  // Whether a recording was made with the voice as it is set now
  const asSet = (v, how) => { const s = how?.settings && settings(v, how.tune), h = how?.settings, u = how?.voice; return !!s && u?.id === v.id && byOf(u) === byOf(v) && (byOf(v) === 'eleven' || modelOf(u) === modelOf(v)) && s.speed === h.speed && s.stability === h.stability && (s.manner || '') === (h.manner || ''); };
  // Google knows no numbers, it is told in words. Three speeds are what one really hears
  const slowly = n => n < .8 ? 'speaking very slowly' : n < .97 ? 'speaking slowly' : n > 1.12 ? 'speaking rapidly' : n > 1.03 ? 'speaking briskly' : '', ACTS = { steady: 'even and restrained', natural: '', lively: 'expressive' };
  const SOUNDS = { 'short pause': 'short pause', pause: 'short pause', 'long pause': 'long pause', sighs: 'sighs', sigh: 'sigh', exhales: 'exhales', 'exhales deeply': 'exhales', inhales: 'breath', breathes: 'breath', laughs: 'laugh', chuckles: 'chuckles', gasps: 'gasp', 'clears throat': 'throat-clearing' };
  // A text with [directions] as Google wants it: [{ text, style }]. A pause or a sigh becomes a <tag> at its place, every other direction is the manner of what follows
  function parts(text, set) {
    const base = [set?.manner, ACTS[moodOf(set)], slowly(set?.speed ?? 1)].filter(Boolean), out = []; let dirs = [], fresh = false, now = null;
    for (const x of (text || '').replace(/[<>|]/g, ' ').split(/(\[[^\]]*\])/)) {
      const d = /^\[(.*)\]$/s.exec(x)?.[1].trim().toLowerCase(); if (d == null) { if (!x.trim()) continue; if (!now || fresh) { now = { text: '', style: [...base, ...dirs].join(', ') }; out.push(now); } now.text += ` ${x} `; fresh = false; continue; }
      if (SOUNDS[d]) { if (!now || fresh) { now = { text: '', style: [...base, ...dirs].join(', ') }; out.push(now); fresh = false; } now.text += ` <${SOUNDS[d]}> `; } else if (d) { dirs = fresh ? [...dirs, d] : [d]; fresh = true; }
    }
    const l = []; for (const p of out) { p.text = flat(p.text); if (l.length && !flat(l.at(-1).text.replace(/<[^>]*>/g, ''))) { p.text = `${l.pop().text} ${p.text}`; } l.push(p); } return l;
  }
  // How many sections one request to Google holds: so many characters, longer ones break off now and then
  const AT_ONCE = 800, rounds = sizes => { let n = 0, left = 0; for (const s of sizes) { if (s > left) { n += Math.max(1, Math.ceil(s / AT_ONCE)); left = Math.max(0, AT_ONCE - s); } else left -= s; } return n; };

  // What a section will be spoken with: the wish that waits (x), else the last recipe, else the bare text
  function recipe(w, s, x) {
    const l = w.takes?.[s.id] || [], use = l.find(t => t.id === w.take?.[s.id]), t = use && !use.own ? use : l.findLast(t => !t.own), h = t?.how || {};
    return { text: x?.text ? carry(x.text, x.of, s.text) : carry(h.text, t?.text, s.text), tune: x?.tune || h.tune || {}, gap: x?.gap ?? use?.how?.gap ?? w.voice?.gap?.[s.id] ?? null };
  }

  // The silence after a section, in seconds, as long as nobody has wished for another: from how it ends and whether a new part begins. A Short breathes faster
  function gapAfter(s, next, clip) {
    const end = bare(s.text).replace(/["'”’»)\s]+$/, '').at(-1) || '.', g = !next ? 1 : next.part !== s.part ? 1.2 : end === '…' ? .9 : end === '?' ? .8 : '.!'.includes(end) ? .5 : ':;'.includes(end) ? .35 : .2;
    return Math.round(g * (clip ? 60 : 100)) / 100;
  }

  /* a time for every word of the text, [[word, from, to]]. The words are always exactly those of bare(text) */
  const ms = n => Math.round(n * 1000) / 1000;
  // From what the voice service has heard, null where it does not fit
  function align(text, heard) {
    const slots = [], out = []; let at = 0, last = 0;
    for (const [w, a, z] of heard) { const n = tokens(w).length; for (let k = 0; k < n; k++) slots.push([a + (z - a) * k / n, a + (z - a) * (k + 1) / n]); }
    for (const w of bare(text).split(' ')) { const n = tokens(w).length; if (n) { if (at + n > slots.length) return null; out.push([w, ms(slots[at][0]), ms(last = slots[at + n - 1][1])]); at += n; } else if (w) out.push([w, ms(last), ms(last)]); }
    return at === slots.length ? out : null;
  }
  // Guessed for a recording of one's own: as long as a word is, with a breath after a comma and a longer one after a sentence
  function guess(text, dur) {
    const l = bare(text).split(' ').filter(Boolean).map(w => [w, size(w), /[.!?…]["'”’»)]*$/.test(w) ? 6 : /[,;:–—]$/.test(w) ? 3 : 1]), all = l.reduce((n, x) => n + x[1] + x[2], 0) - (l.at(-1)?.[2] || 0); let at = 0;
    return l.map(([w, n, rest]) => { const from = at; at += n + rest; return [w, ms(from / all * dur), ms((from + n) / all * dur)]; });
  }
  return { flat, blank, bare, size, tokens, same, sentences, lead, relead, carry, pieces, MOODS, BASE, SPEED, moodOf, pace, settings, byOf, modelOf, asSet, slowly, MANNER, parts, AT_ONCE, rounds, recipe, gapAfter, align, guess };
})();
if (typeof module === 'object') module.exports = Spoken;

/* ---------- listening ---------- */

// Plays what has been recorded: all sections of a video one after the other with their silences, as if they were one, or a single one, or one other sound.
// Everything hangs on the clock of the sound itself, so nothing drifts, and nothing waits for a redraw
const Reel = (() => {
  const SOON = 12, LEAD = .05, near = new Map(), later = () => queueMicrotask(() => draw()); // seconds ahead to line up the next one, seconds until the first tone
  let ctx, timer, id = null, list = [], on = false, ready = false, at = 0, zero = 0, only = null, next = 0, turn = 0, nodes = [], solo = null, seen = null;
  const audio = () => ctx ||= new AudioContext(), total = () => list.length ? list.at(-1).from + list.at(-1).dur : 0, find = t => Math.max(0, list.findLastIndex(c => c.from <= t + 1e-4)), of = sec => list.find(c => c.sec === sec);
  const end = () => { const c = only && of(only); return c ? c.from + c.dur : total(); }, pos = () => on && ready ? Math.max(at, Math.min(end(), ctx.currentTime - zero)) : at;
  function load(c) {
    if (!near.has(c.id)) { const p = fetch(c.url).then(r => { if (!r.ok) throw new Error('gone'); return r.arrayBuffer(); }).then(b => audio().decodeAudioData(b)); p.catch(() => near.delete(c.id)); near.set(c.id, p); if (near.size > 5) near.delete(near.keys().next().value); }
    return near.get(c.id);
  }
  const cut = (keep = null) => { nodes = nodes.filter(n => { if (n.id === keep) return true; try { n.node.stop(); } catch { /* has not begun */ } return false; }); };
  const lost = () => { halt(); toast('Diese Aufnahme ließ sich nicht abspielen.'); };
  async function put(c, my) {
    const b = await load(c).catch(() => null); if (my !== turn || !list.includes(c)) return; if (!b) return lost();
    const node = ctx.createBufferSource(), when = zero + c.from, now = ctx.currentTime, off = Math.max(0, now - when); node.buffer = b; node.connect(ctx.destination); if (off < b.duration) node.start(Math.max(when, now), off); nodes.push({ node, id: c.id });
  }
  function beat() {
    if (!on || !ready) return; const p = pos(); if (p >= end()) { const c = only && of(only); return halt(c ? c.from : total()); }
    while (next < list.length && list[next].from - p < SOON && (!only || list[next].sec === only)) put(list[next++], turn);
    const { sec } = list[find(p)]; if (sec !== seen) { seen = sec; later(); }
  }
  // From a moment on, to the end or only this one section
  async function play(t = at, sec = null) {
    if (!list.length) return; hush(); const my = ++turn; cut(); only = sec; const c = sec ? of(sec) : list[find(t)]; if (!c) return; if (sec && (t < c.from || t > c.from + c.dur - .05)) t = c.from; else if (t >= end() - .05) t = 0;
    at = t; on = true; ready = false; audio().resume(); later(); const first = list[find(t)], b = await load(first).catch(() => null); if (my !== turn) return; if (!b) return lost();
    next = find(at); zero = ctx.currentTime + LEAD - at; ready = true; clearInterval(timer); timer = setInterval(beat, 150); beat();
  }
  function halt(rest) { if (!on) { if (rest != null) at = rest; return; } const p = rest ?? pos(); turn++; on = ready = false; at = p; only = null; cut(); clearInterval(timer); ctx.suspend(); later(); }
  const seek = t => { const to = Math.min(total(), Math.max(0, t)); if (on) play(to, only && list[find(to)].sec === only ? only : null); else { at = to; later(); } };
  // What there is to hear. It may change while it plays: whoever is speaking right now speaks on
  function set(i, l) {
    let from = 0; const sig = i + l.map(c => `|${c.id} ${c.gap}`).join(''), was = list[find(pos())], p = pos(); if (sig === set.sig) { l.forEach((c, k) => { list[k].url = c.url; }); return; }
    const same = i === id; set.sig = sig; id = i; list = l.map(c => { const x = { ...c, from }; from += c.dur + c.gap; return x; }); if (!same) { if (on) halt(0); at = 0; return; }
    const now = was && of(was.sec); if (!now) { if (on) halt(0); at = Math.min(at, total()); return; }
    const to = now.from + (now.id === was.id ? Math.min(p - was.from, now.dur + now.gap) : 0); if (!on) at = to; else if (now.id === was.id && ready) { at = to; zero -= to - p; cut(now.id); next = list.indexOf(now) + 1; } else { at = to; queueMicrotask(() => play(to, only)); }
  }
  // One other sound: an earlier recording, a voice to choose. get answers an address or the bytes. The same again stops it
  function hush() { if (!solo) return; solo.a?.pause(); solo = null; later(); }
  async function one(key, get) {
    if (solo?.key === key) return hush(); halt(); hush(); const me = solo = { key }; later(); let free;
    try { const x = await get(); if (solo !== me || !x) return solo === me && hush(); const src = typeof x === 'string' ? x : free = URL.createObjectURL(new Blob([x], { type: 'audio/mpeg' })), a = me.a = new Audio(src); a.onended = a.onerror = () => { if (free) URL.revokeObjectURL(free); if (solo === me) hush(); }; await a.play(); later(); }
    catch (e) { if (solo !== me) return; solo = null; later(); if (e instanceof DOMException) toast('Das ließ sich nicht abspielen.'); else say(e); }
  }
  const reads = bytes => audio().decodeAudioData(bytes.slice().buffer).then(b => b.duration > 0, () => false); // whether this app can play it at all
  return { get on() { return on; }, get only() { return only; }, get list() { return list; }, get solo() { return solo && { key: solo.key, on: !!solo.a }; }, pos, total, find, play, halt, seek, set, one, hush, reads };
})();

/* ---------- what is there ---------- */

const voiceHome = i => chan(i.home) || chan(i.posts?.[0]?.ch) || chan(homeOf(i)); // the same as on the Mac (channelOf in main/engine/index.js)
// What can be heard of a video, in order
const heardOf = i => { const w = workOf(i); return Secs.numbered(Secs.secsOf(i)).flatMap(s => { const t = Secs.takeOf(w, s); return t?.url ? [{ sec: s.id, id: t.id, name: s.name, part: s.part, url: t.url, text: t.text, dur: t.dur, gap: t.gap || 0, words: t.words?.length ? t.words : Spoken.guess(t.text, t.dur) }] : []; }); };
// Every section that is spoken, and how far it is. says: 'now' is being recorded, 'next' waits, 'none', 'old' the text has changed, 'ok'
function voiceRows(i) {
  const w = workOf(i), j = jobFor(i, 'voice'), wait = new Set(j ? w.voice?.todo?.map(x => x.sec) : []), now = j?.state === 'running' && S.live[j.id]?.sec, v = styleOf(voiceHome(i)).voice;
  return Secs.numbered(Secs.secsOf(i)).filter(s => Spoken.bare(s.text)).map(s => {
    const t = Secs.takeOf(w, s), there = !!t?.url, r = Spoken.recipe(w, s), old = there && Secs.oldTake(w, s);
    return { s, t: there ? t : null, text: r.text, gap: r.gap, says: s.id === now ? 'now' : wait.has(s.id) ? 'next' : !there ? 'none' : old ? 'old' : 'ok', size: Spoken.size(r.text), other: there && !t.own && v && !Spoken.asSet(v, t.how) };
  });
}
// Whether the service of a voice is connected, any of them as long as there is no voice yet
const voiceOn = v => v ? !!S.engine[Spoken.byOf(v)]?.on : !!(S.engine.gemini?.on || S.engine.eleven.on);
const signCount = n => `${num(n)} Zeichen`, voiceSize = l => l.reduce((n, x) => n + x.size, 0), signsLeft = v => { if (v && Spoken.byOf(v) !== 'eleven') return null; const p = S.engine.eleven.plan; return p?.of > 0 ? Math.max(0, p.of - p.used) : null; };
const stillFor = n => `${nfs.format(n)} s`;
// Text with its directions, so that one sees what the voice is told
const VoiceCues = ({ text }) => (text || '').split(/(\[[^\]]*\])/).map(t => /^\[/.test(t) ? html`<i class="cue">${t.slice(1, -1)}</i>` : t);

/* ---------- the stage ---------- */

// Reading aloud from the picture, as before
function Prompter({ i }) {
  const box = useRef(), clockEl = useRef(), [run, setRun] = useState(false), [wpm, setWpm] = useState(i.wpm || WPM), text = Secs.scriptOf(i), words = wordsIn(text), total = words / wpm * 60;
  const show = () => { const e = box.current, max = e.scrollHeight - e.clientHeight; if (clockEl.current) clockEl.current.textContent = clock(max ? e.scrollTop / max * total : 0); };
  useEffect(() => {
    if (!run) return; const e = box.current; let raf, last = performance.now(), pos = e.scrollTop;
    const f = now => { const max = e.scrollHeight - e.clientHeight; if (Math.abs(e.scrollTop - pos) > 3) pos = e.scrollTop; pos += (now - last) / 1000 * max / total; last = now; e.scrollTop = pos; if (pos >= max) return setRun(false); raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [run, total]);
  useEffect(() => { const k = e => { if (e.code === 'Space' && !e.target.closest('input,textarea,button,select')) { e.preventDefault(); setRun(r => !r); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  if (!words) return html`<${Stage} i=${i} work />`;
  return html`<${Stage} i=${i} work cls="prompting"><div class="prompt" ref=${box} onScroll=${show} tabindex="0" role="region" aria-label="Teleprompter">${text.split('\n').filter(l => l.trim()).map(l => html`<p>${l}</p>`)}</div>
    <div class="prompt-ctl"><button class="round light" aria-label=${run ? 'Anhalten' : 'Abspielen'} onClick=${() => { const e = box.current; if (!run && e.scrollTop >= e.scrollHeight - e.clientHeight - 2) e.scrollTop = 0; setRun(!run); }}><${Icon} n=${run ? 'pause-fill' : 'play-fill'} s=${20} /></button>
      <p><span ref=${clockEl}>0:00</span> / ${clock(total)}</p>
      <label for="wpm">Tempo</label><input id="wpm" type="range" min="100" max="200" step="5" value=${wpm} onInput=${e => { const v = +e.currentTarget.value; setWpm(v); i.wpm = v; save(i, true); }} /><output for="wpm">${wpm} Wörter pro Minute</output></div></${Stage}>`;
}
// Listening: the words run along with the voice, a click on a word goes there
function Hear({ i, l }) {
  const box = useRef(), line = useRef(), time = useRef(), hands = useRef(0), k = Math.min(l.length - 1, Reel.find(Reel.pos())), c = Reel.list[k], on = Reel.on, all = Reel.total(), sig = Reel.list.map(c => c.id + c.gap).join();
  const paint = jump => {
    const p = Reel.pos(), b = box.current, c = Reel.list[Reel.find(p)], e = b?.querySelector('.now'); if (!e || !c) return; line.current.style.setProperty('--p', all ? p / all : 0); line.current.querySelector('input').value = p; time.current.textContent = clock(p);
    const n = Reel.on || p > c.from + .01 ? Math.max(0, c.words.findLastIndex(w => w[1] <= p - c.from + .04)) : Infinity; if (e.said !== n) { e.said = n; [...e.children].forEach((w, k) => w.classList.toggle('w', k <= n)); }
    if (performance.now() - hands.current < 2500) return; const w = e.children[n === Infinity ? 0 : n], to = (w?.offsetTop ?? e.offsetTop) - b.clientHeight * .4, d = to - b.scrollTop; if (Math.abs(d) > 1) b.scrollTop += jump || matchMedia('(prefers-reduced-motion: reduce)').matches ? d : Math.abs(d) < 12 ? Math.sign(d) : d * .09;
  };
  useLayoutEffect(() => { if (!on) paint(true); });
  useEffect(() => { if (!on) return; let raf; const f = () => { paint(); raf = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(raf); }, [on, c?.sec, sig]);
  const step = d => { const now = Reel.pos(), k = Reel.find(now), at = Reel.list[k]; Reel.seek(d > 0 ? Reel.list[k + 1]?.from ?? all : now - at.from > 1.5 ? at.from : Reel.list[k - 1]?.from ?? 0); hands.current = 0; }, flip = () => Reel.on ? Reel.halt() : Reel.play();
  useEffect(() => { const f = e => { if (e.metaKey || e.ctrlKey || e.altKey || S.sheet || e.target.closest('input,textarea,select,button,[role=radio]')) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (e.code === 'Space') { e.preventDefault(); flip(); } else if (d) { e.preventDefault(); step(d); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [all]);
  const go = e => { const p = e.target.closest('p'), c = p && Reel.list[+p.dataset.k]; if (!c || String(getSelection())) return; const w = e.target.closest('span'); hands.current = 0; const t = c.from + (w ? c.words[+w.dataset.w]?.[1] || 0 : 0); if (Reel.on) Reel.seek(t); else Reel.play(t); };
  const keys = e => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key]; if (d) { e.preventDefault(); Reel.seek(Reel.pos() + d); } else if (e.code === 'Space') { e.preventDefault(); flip(); } };
  const segs = () => Reel.list.map((c, k) => html`<i key=${c.sec} class=${k && c.part !== Reel.list[k - 1].part ? 'gap' : null} style=${`flex:${c.dur + c.gap}`} />`);
  return html`<${Stage} i=${i} work cls="prompting hearing"><div class="prompt" ref=${box} tabindex="0" role="region" aria-label="Skript zum Mitlesen" onClick=${go} onWheel=${() => { hands.current = performance.now(); }}>
      ${Reel.list.map((x, n) => html`<p key=${x.sec + x.id} data-k=${n} class=${n === k ? 'now' : null}>${n === k ? x.words.map((w, k) => html`<span data-w=${k}>${w[0]} </span>`) : x.text}</p>`)}</div>
    <div class="prompt-ctl"><button class="skip" aria-label="Abschnitt zurück" title="Abschnitt zurück" onClick=${() => step(-1)}><${Icon} n="skip-back-fill" s=${20} /></button><button class="round light" aria-label=${on ? 'Anhalten' : 'Abspielen'} title=${on ? 'Anhalten ( Leertaste )' : 'Abspielen ( Leertaste )'} onClick=${flip}><${Icon} n=${on ? 'pause-fill' : 'play-fill'} s=${20} /></button><button class="skip" aria-label="Abschnitt vor" title="Abschnitt vor" disabled=${k === l.length - 1} onClick=${() => step(1)}><${Icon} n="skip-forward-fill" s=${20} /></button>
      <p><span ref=${time}>0:00</span> / ${clock(all)}</p>
      <div class="reel" ref=${line}><span>${segs()}</span><span class="done">${segs()}</span><input type="range" aria-label="Stelle in der Aufnahme" aria-valuetext=${`${clock(Reel.pos())} von ${clock(all)}, ${c?.name}`} min="0" max=${all} step="0.05" onInput=${e => { hands.current = 0; Reel.seek(+e.currentTarget.value); }} onKeyDown=${keys} /></div><b class="reel-name">${c?.name}</b></div></${Stage}>`;
}
// Whether the text stands ready to be read aloud: as long as nothing speaks here, or when he wants it that way
const spokenFor = i => { const v = styleOf(voiceHome(i)).voice; return !!v && voiceOn(v); };
const promptsNow = (i, l) => !canEngine() || (here().prompt ?? (!l.length && !spokenFor(i)));
function VoiceStage({ i }) {
  const l = canEngine() ? heardOf(i) : []; if (canEngine()) Reel.set(i.id, l); useEffect(() => () => { Reel.halt(); Reel.hush(); }, []); const prompt = promptsNow(i, l);
  useEffect(() => { if (prompt) Reel.halt(); }, [prompt]);
  // A sound dropped on the picture belongs to the step, not to the picture
  return html`<div class="hear-drop" onDrop=${e => { if (soundsIn(e).length) { e.preventDefault(); e.stopPropagation(); bringSounds(i, soundsIn(e)); } }}>${prompt ? html`<${Prompter} i=${i} />` : l.length ? html`<${Hear} i=${i} l=${l} />` : html`<${Stage} i=${i} work />`}</div>`;
}
function VoiceSwitch({ i }) {
  if (!canEngine() || !wordsIn(Secs.scriptOf(i))) return null; const l = heardOf(i), on = promptsNow(i, l); if (on && !l.length && !spokenFor(i)) return null;
  return html`<span class="pick"><button class="pill small glass" aria-pressed=${on} onClick=${() => { here().prompt = !on; draw(); }}><${Icon} n=${on ? 'headphones' : 'text-align-left'} s=${18} />${on ? l.length ? 'Zum Mithören' : 'Zum Bild' : 'Teleprompter'}</button></span>`;
}

/* ---------- recordings of one's own ---------- */

const soundsIn = e => [...e.dataTransfer?.files || []].filter(f => /\.(mp3|wav|m4a)$/i.test(f.name) || /^audio\//.test(f.type));
// Which recording belongs to which section: by the number in its name ("1.4", "SEC. 1.4 …"), the others in order over the sections that are still missing
function sortSounds(files, rows) {
  const free = new Map(rows.map(r => [r.s.nr, r])), sure = [], open = [], l = [...files].sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  for (const f of l) { const m = [...f.name.matchAll(/(?<!\d)(\d{1,3})\s?[._-]\s?(\d{1,3})(?!\d)/g)].map(m => `${+m[1]}.${+m[2]}`).find(nr => free.has(nr)); if (m) { sure.push({ f, sec: free.get(m).s.id }); free.delete(m); } else open.push(f); }
  const left = [...free.values()], empty = left.filter(r => !r.t), to = empty.length >= open.length ? empty : left; return { sure, open: open.map((f, k) => ({ f, sec: to[k]?.s.id || '' })) };
}
async function storeSounds(i, pairs) {
  const was = { ...workOf(i).take }, bad = []; let n = 0, last = null;
  for (const { f, sec } of pairs) try { const b = new Uint8Array(await f.arrayBuffer()); if (!await Reel.reads(b)) throw new Error(`„${f.name}“ lässt sich nicht lesen. Nimm mp3, wav oder m4a.`); await engine('voice', 'own', i.id, sec, b); n++; last = sec; } catch (e) { bad.push(e); }
  if (bad.length) return say(bad[0]); if (!n) return; const s = Secs.numbered(Secs.secsOf(i)).find(s => s.id === last), back = pairs.filter(p => was[p.sec]);
  toast(n === 1 ? `Deine Aufnahme liegt jetzt bei ${s?.name}` : `${n} Aufnahmen übernommen`, back.length ? () => { for (const p of back) please('voice', 'use', i.id, p.sec, was[p.sec]); } : null);
}
// One goes where it was dropped, several find their places by themselves or are asked about
function bringSounds(i, files, sec) {
  if (!files.length) return toast('Nimm mp3, wav oder m4a.'); const rows = voiceRows(i); if (sec && files.length === 1) return storeSounds(i, [{ f: files[0], sec }]); if (!rows.length) return toast('Dafür braucht es zuerst ein Skript.');
  const { sure, open } = sortSounds(files, rows); if (!open.length) return storeSounds(i, sure); here().sounds = { id: i.id, list: [...sure, ...open] }; draw();
}
function SoundsAsk({ i, rows }) {
  const a = here().sounds; if (a?.id !== i.id) return null; const off = () => { delete here().sounds; draw(); }, put = (k, sec) => { const twin = sec && a.list.find((x, n) => n !== k && x.sec === sec); if (twin) twin.sec = a.list[k].sec; a.list[k].sec = sec; draw(); }, l = a.list.filter(x => x.sec);
  return html`<section class="vox-ask" aria-label="Aufnahmen zuordnen"><h3>Welche Aufnahme gehört wohin?</h3><ul>${a.list.map((x, k) => html`<li key=${x.f.name + k}><label for=${'snd-' + k}>${x.f.name}</label><select id=${'snd-' + k} value=${x.sec} onChange=${e => put(k, e.currentTarget.value)}><option value="">Weglassen</option>${rows.map(r => html`<option value=${r.s.id} selected=${r.s.id === x.sec}>${r.s.name} ${Spoken.bare(r.s.text).slice(0, 60)}</option>`)}</select></li>`)}</ul>
    <footer><button class="pill small" disabled=${!l.length} onClick=${() => { off(); storeSounds(i, l); }}>Übernehmen</button><button class="pill small ghost" onClick=${off}>Abbrechen</button></footer></section>`;
}
// A button that opens the choice of files
function SoundPick({ i, sec, children, cls }) { const ref = useRef(); return html`<button class=${cls} onClick=${() => ref.current.click()}>${children}</button><input ref=${ref} type="file" accept=".mp3,.wav,.m4a,audio/*" multiple=${!sec} class="sr" tabindex="-1" aria-hidden="true" onChange=${e => { bringSounds(i, [...e.currentTarget.files], sec); e.currentTarget.value = ''; }} />`; }

/* ---------- choosing a voice ---------- */

// The voice, one for all channels: which one, how fast, how lively. Stands on the Engine page (teach.js) and in the step, as long as there is none
const VOICE_MOODS = { steady: 'Gleichmäßig', natural: 'Natürlich', lively: 'Lebendig' }, voicePace = n => Math.abs(n - 1) < .01 ? 'normal' : `${Math.round(Math.abs(n - 1) * 100)} % ${n < 1 ? 'langsamer' : 'schneller'}`;
const EarButton = ({ k, label, get, cls = 'ear', s = 16 }) => { const me = Reel.solo?.key === k; return html`<button type="button" class=${cls + (me && !Reel.solo.on ? ' loads' : '')} aria-label=${me ? 'Anhalten' : label} title=${me ? 'Anhalten' : label} onClick=${e => { e.preventDefault(); e.stopPropagation(); Reel.one(k, get); }}><${Icon} n=${me ? 'stop-fill' : 'play-fill'} s=${s} /></button>`; };
const VOICE_SEX = { f: 'Höher', m: 'Tiefer' }, VOICE_PITCH = { low: 'Tief', medium: 'Mittel', high: 'Hoch' }, VOICE_MODEL = { 'gemini-3.8-flash-tts': 'Beste Qualität', 'gemini-3.8-flash-lite-tts': 'Einfacher' }, VOICE_PACE = [[.75, 'Sehr langsam'], [.9, 'Langsam'], [1, 'Normal'], [1.1, 'Zügig']];
const langName = l => { try { return new Intl.DisplayNames('de', { type: 'language' }).of(l); } catch { return l; } };
function VoicePick({ c }) {
  const v = styleOf(c).voice, [to, setTo] = useState(null), by = to || (v ? Spoken.byOf(v) : 'gemini'), google = by === 'gemini', on = !!S.engine[by]?.on, other = !!v && Spoken.byOf(v) !== by, [q, setQ] = useState(''), [f, setF] = useState({ sex: '', pitch: '', lang: '' }), [got, setGot] = useState(null), [bad, setBad] = useState(null), [open, setOpen] = useState(false), [pace, setPace] = useState(null), [manner, setManner] = useState(null), [line, setLine] = useState(null), show = on && c && canEngine() && (!v || open || other), list = got?.by === by ? got.list : null;
  useEffect(() => () => Reel.hush(), []);
  useEffect(() => { if (!show) return; let off = false; const t = setTimeout(() => engine('voice', 'voices', q, by, f).then(l => { if (!off) { setGot({ by, ...l }); setBad(null); } }, e => { if (!off) { setGot({ by, list: [], more: 0, langs: [] }); setBad(e.message.replace(/^Error invoking.*?Error: /, '')); } }), q ? 350 : 0); return () => { off = true; clearTimeout(t); }; }, [show, q, by, f.sex, f.pitch, f.lang]);
  if (!c || !canEngine()) return null;
  const whose = (S.engine.eleven.on || (v && Spoken.byOf(v) === 'eleven')) && html`<div class="voice-by"><${Seg} label="Wer die Stimme macht" value=${by} options=${[['gemini', 'Google'], ['eleven', 'ElevenLabs']]} onPick=${k => { Reel.hush(); setTo(k); setQ(''); }} /></div>`;
  if (!on) return html`<div class="voice">${whose}<div class="vox-off"><p>${google ? 'Verbinde Google, dann kannst du hier kostenlos eine Stimme aussuchen.' : 'Verbinde ElevenLabs, dann kannst du hier eine Stimme aussuchen.'}</p><button class="pill small" onClick=${() => openSheet({ type: 'connect', p: by })}>Verbinden</button></div></div>`;
  const put = x => engine('teach', 'voice', c.id, x).catch(say), set = Spoken.settings(v), tune = s => put({ ...v, settings: { ...set, ...s } }), speed = pace ?? set.speed, model = Spoken.modelOf(v), near = VOICE_PACE.reduce((a, b) => Math.abs(b[0] - speed) < Math.abs(a[0] - speed) ? b : a)[0];
  const take = x => { const was = v; put({ id: x.id, name: x.name, by, ...(google && { model }), settings: set }); setTo(null); setOpen(false); setQ(''); if (was && (was.id !== x.id || other)) toast(`${x.name} spricht ab jetzt`, () => put(was)); };
  const some = D().items.find(i => voiceHome(i)?.id === c.id && Secs.scriptOf(i)), first = some ? Spoken.sentences(Spoken.bare(Secs.scriptOf(some)))[0].slice(0, 200) : '', text = line ?? first, about = x => x.about || Object.values(x.labels || {}).filter(t => typeof t === 'string').slice(0, 3).join(', ').replaceAll('_', ' ');
  const hear = x => () => engine('voice', 'sample', x.id, by), pick = (k, x) => setF({ ...f, [k]: x }), says = m => m.trim() !== (set.manner || '') ? tune({ manner: m.trim() }).then(() => setManner(null)) : setManner(null), cost = Spoken.size(text.trim());
  return html`<div class="voice">${whose}
    ${v && !other && html`<div class="voice-is"><${EarButton} k=${'voice ' + v.id} label=${`${v.name} anhören`} get=${hear(v)} /><h3>${v.name}</h3><button class="quiet" aria-expanded=${open} onClick=${() => setOpen(!open)}>${open ? 'Doch nicht' : 'Andere Stimme'}</button></div>`}
    ${show && html`<label class="voice-find"><${Icon} n="magnifying-glass" s=${18} /><span class="sr">Stimme suchen</span><input id=${'voice-q-' + c.id} type="search" autocomplete="off" placeholder=${google ? 'Stimme suchen, zum Beispiel ruhig oder narrator' : 'Stimme suchen, zum Beispiel deep oder calm'} value=${q} onInput=${e => setQ(e.currentTarget.value)} /></label>
      ${google && html`<div class="voice-by"><${Seg} label="Höhere oder tiefere Stimmen" value=${f.sex} options=${[['', 'Alle'], ...Object.entries(VOICE_SEX)]} onPick=${k => pick('sex', k)} />
        ${got?.langs?.length > 0 && html`<label><span class="sr">Sprache der Stimme</span><select value=${f.lang} onChange=${e => pick('lang', e.currentTarget.value)}><option value="">Alle Sprachen</option><option value="all">Spricht jede Sprache</option>${got.langs.map(l => [langName(l), l]).sort((a, b) => a[0].localeCompare(b[0], 'de')).map(([n, l]) => html`<option value=${l}>${n}</option>`)}</select></label>
        <label><span class="sr">Tonlage</span><select value=${f.pitch} onChange=${e => pick('pitch', e.currentTarget.value)}><option value="">Jede Tonlage</option>${Object.entries(VOICE_PITCH).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></label>`}</div>`}
      <ul class="voice-list" role="radiogroup" aria-label="Stimme" aria-busy=${!list}>${(list || []).map(x => html`<li key=${x.id} class=${x.id === v?.id && !other ? 'on' : null}>${x.sample ? html`<${EarButton} k=${'voice ' + x.id} label=${x.sample === 'made' ? `${x.name} anhören, braucht beim ersten Mal eine Anfrage` : `${x.name} anhören`} get=${hear(x)} />` : html`<span />`}<button role="radio" aria-checked=${x.id === v?.id && !other} onClick=${() => take(x)}><b>${x.name}</b><span>${about(x)}</span></button></li>`)}</ul>
      ${got?.more > 0 && list && html`<p class="hint">Und ${num(got.more)} weitere, such oder wähle genauer.</p>`}${got?.bad && list && html`<p class="hint">${got.bad} Deshalb stehen hier nur die Grundstimmen.</p>`}
      ${list && !list.length && html`<p class="hint">${bad || (google ? 'Dazu gibt es bei Google keine Stimme.' : q ? `Zu „${q}“ gibt es bei ElevenLabs keine Stimme in deiner Sammlung.` : 'In deiner Sammlung bei ElevenLabs liegt noch keine Stimme.')}</p>`}`}
    ${v && !open && !other && html`${google ? html`<div class="voice-set voice-lines"><label for=${'manner-' + c.id}>Stil</label><input id=${'manner-' + c.id} class="voice-manner" autocomplete="off" maxlength=${Spoken.MANNER} placeholder="Auf Englisch, zum Beispiel calm, dark, intimate" value=${manner ?? set.manner ?? ''} onInput=${e => setManner(e.currentTarget.value)} onChange=${e => says(e.currentTarget.value)} />
        <span aria-hidden="true">Tempo</span><${Seg} label="Tempo" value=${near} options=${VOICE_PACE} onPick=${k => tune({ speed: k })} />
        <span aria-hidden="true">Ausdruck</span><${Seg} label="Ausdruck" value=${Spoken.moodOf(set)} options=${Object.entries(VOICE_MOODS)} onPick=${k => tune(Spoken.MOODS[k])} />
        <span aria-hidden="true">Modell</span><${Seg} label="Modell" value=${model} options=${Object.entries(VOICE_MODEL)} onPick=${k => put({ ...v, model: k })} /><p class="hint">Jedes Modell hat bei Google seine eigene Tagesmenge.</p></div>`
      : html`<div class="voice-set"><label for=${'pace-' + c.id}>Tempo</label><input id=${'pace-' + c.id} type="range" min="0.7" max="1.2" step="0.05" value=${speed} onInput=${e => setPace(+e.currentTarget.value)} onChange=${e => tune({ speed: +e.currentTarget.value }).then(() => setPace(null))} /><output for=${'pace-' + c.id}>${voicePace(speed)}</output>
        <span aria-hidden="true">Ausdruck</span><${Seg} label="Ausdruck" value=${Spoken.moodOf(set)} options=${Object.entries(VOICE_MOODS)} onPick=${k => tune(Spoken.MOODS[k])} /></div>`}
      <form class="voice-try" onSubmit=${e => { e.preventDefault(); if (text.trim()) Reel.one('try', () => engine('voice', 'try', v, { ...set, ...(manner != null && { manner }) }, text)); }}><label class="sr" for=${'try-' + c.id}>Satz zum Ausprobieren</label><input id=${'try-' + c.id} autocomplete="off" maxlength="300" placeholder="Ein Satz zum Ausprobieren" value=${text} onInput=${e => setLine(e.currentTarget.value)} /><button class="pill small ghost" disabled=${!text.trim()}>${Reel.solo?.key === 'try' ? Reel.solo.on ? 'Anhalten' : 'Spricht gleich' : google ? 'Anhören, eine Anfrage' : `Anhören, ${signCount(cost)}`}</button></form>`}
  </div>`;
}

/* ---------- the tool ---------- */

function VoiceStep({ i }) {
  const h = here(), rows = canEngine() ? voiceRows(i) : [], [drag, setDrag] = useState(null);
  if (!canEngine()) return wordsIn(Secs.scriptOf(i)) ? null : html`<p class="hint">Der Teleprompter zeigt dein Skript, sobald etwas darin steht.</p>`;
  if (!rows.length) return html`<p class="hint">Sobald im Schritt „Skript“ etwas steht, wird es hier Abschnitt für Abschnitt aufgenommen.</p>`;
  const over = e => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); const s = e.target.closest?.('[data-sec]')?.dataset.sec || ''; if (s !== drag) setDrag(s); }, drop = e => { e.preventDefault(); e.stopPropagation(); setDrag(null); const l = soundsIn(e); bringSounds(i, l, l.length === 1 ? e.target.closest?.('[data-sec]')?.dataset.sec : null); };
  return html`<div class=${'vox' + (drag != null ? ' drag' : '')} onDragOver=${over} onDragLeave=${e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(null); }} onDrop=${drop}>
    <${VoiceWho} i=${i} /><${VoiceGo} i=${i} rows=${rows} /><${JobLines} i=${i} step="stimme" /><${SoundsAsk} i=${i} rows=${rows} />
    <ol class=${'vox-list' + (rows.some(r => r.t || r.says === 'now') ? '' : ' v-bare')} aria-label="Abschnitte">${rows.map((r, k) => html`${r.s.chap && r.s.first && html`<li class="vox-part" key=${'p' + r.s.id}><h3>${r.s.chap}</h3></li>`}<${VoiceRow} key=${r.s.id} i=${i} r=${r} some=${rows.some(r => r.t)} open=${h.sec === r.s.id} over=${drag === r.s.id} />`)}</ol>
    <p class="vox-own"><${SoundPick} i=${i} cls="quiet"><${Icon} n="upload-simple" s=${18} />Eigene Aufnahmen hinzufügen</${SoundPick}></p></div>`;
}
// Who speaks: one line, once it is settled
function VoiceWho({ i }) {
  const c = voiceHome(i), v = styleOf(c).voice, [open, setOpen] = useState(false); if (!c || !styleOf(c).words) return null; if (!voiceOn(v)) return html`<div class="vox-who vox-off"><p>Verbinde Google, dann spricht eine Stimme dein Skript ein. Was du selbst aufnimmst, kannst du auch so in die Abschnitte ziehen.</p><button class="pill small" onClick=${() => openSheet({ type: 'connect', p: 'gemini' })}>Verbinden</button></div>`;
  if (!v) return html`<div class="vox-who"><h3 class="sub">Wer soll sprechen?</h3><${VoicePick} c=${c} /></div>`;
  return html`<div class="vox-who">${open ? html`<${VoicePick} c=${c} />` : null}<button class="quiet" aria-expanded=${open} onClick=${() => setOpen(!open)}>${open ? 'Fertig' : html`<${Icon} n="user-sound" s=${20} />Es spricht ${v.name}<${Icon} n="caret-down" s=${14} />`}</button></div>`;
}
// What a list of sections takes at Google, which counts requests and not characters. How many a day it allows is known only once they were used up
const geminiLeft = m => { const g = S.engine.gemini, of = g?.limit?.[m]; return of ? Math.max(0, of - (g.used?.[m] || 0)) : null; };
const byWhom = (v, l) => { if (Spoken.byOf(v) !== 'gemini') return ''; const n = Spoken.rounds(l.map(r => r.size)), left = geminiLeft(Spoken.modelOf(v)); return `, ungefähr ${n === 1 ? 'eine Anfrage' : `${n} Anfragen`} an Google${left != null && left < n ? `. Heute ${left === 1 ? 'ist noch eine' : left ? `sind noch ${left}` : 'ist keine mehr'} frei, der Rest folgt von selbst am nächsten Tag.` : ''}`; };
// What is still to be recorded, how many characters it takes, and the button
function VoiceGo({ i, rows }) {
  const v = styleOf(voiceHome(i)).voice; if (!v || !voiceOn(v)) return null;
  const none = rows.filter(r => r.says === 'none'), old = rows.filter(r => r.says === 'old' && !r.t.own), need = [...none, ...old], stale = rows.filter(r => r.says === 'old' && r.t.own), other = rows.filter(r => r.says === 'ok' && r.other), n = voiceSize(need), left = signsLeft(v), of = (n, one, many) => n === 1 ? one : many.replace('#', n);
  const what = none.length === rows.length ? 'Das ganze Skript' : !none.length ? of(old.length, 'Ein Abschnitt hat sich seit der Aufnahme geändert', '# Abschnitte haben sich seit der Aufnahme geändert') : `${of(none.length, 'Noch ein Abschnitt', 'Noch # Abschnitte')}${old.length ? `, dazu ${of(old.length, 'ein geänderter', '# geänderte')}` : ''}`;
  const short = n => left != null && left < n ? `. Dir fehlen dafür ${signCount(n - left)}, dann hält die Aufnahme an und wartet.` : '', takes = l => byWhom(v, l), skript = () => { here().step = 'skript'; draw(); };
  return html`${need.length > 0 && html`<div class="vox-go"><p><b>${what}</b><span>${signCount(n)}${takes(need)}${short(n)}</span></p>${approved(i, 'skript') ? html`<button class="pill" onClick=${() => please('voice', 'start', i.id)}>${none.length ? 'Aufnehmen' : 'Neu aufnehmen'}</button>` : html`<button class="pill ghost" onClick=${skript}>Zuerst das Skript freigeben</button>`}</div>`}
    ${other.length > 0 && !need.length && html`<div class="vox-go calm"><p><b>${of(other.length, 'Ein Abschnitt klingt', '# Abschnitte klingen')} noch wie vor der Änderung an der Stimme</b><span>${signCount(voiceSize(other))}${takes(other)}${short(voiceSize(other))}</span></p><button class="pill ghost" disabled=${!approved(i, 'skript')} onClick=${() => please('voice', 'start', i.id, other.map(r => r.s.id))}>Neu aufnehmen</button></div>`}
    ${stale.length > 0 && html`<p class="vox-note">${stale.map(r => r.s.name).join(', ')}: Der Text hat sich geändert, seit du ihn gesprochen hast.</p>`}`;
}
const VOX = { now: 'spricht gerade', next: 'wartet', old: 'Text geändert' };
function VoiceRow({ i, r, some, open, over }) {
  const { s, t, says } = r, h = here(), at = Reel.list[Reel.find(Reel.pos())], here0 = !!t && at?.sec === s.id, plays = Reel.on && here0, w = workOf(i), text = Spoken.bare(s.text), [gap, setGap] = useState(null);
  const listen = () => plays ? Reel.halt() : (Reel.play(here0 ? Reel.pos() : 0, s.id)), talk = () => { h['about-' + i.id] = s.id; draw(); requestAnimationFrame(() => document.getElementById('chat-in')?.focus()); }, more = () => { h.sec = open ? null : s.id; draw(); }, before = open ? (w.takes[s.id] || []).filter(x => x.id !== t?.id).reverse() : [], hold = gap ?? t?.gap ?? r.gap;
  const kind = x => x.own ? 'Deine Aufnahme' : [Secs.oldTake({ takes: { [s.id]: [x] }, take: { [s.id]: x.id } }, s) && 'anderer Text', ...(x.how?.text?.match(/(?<=\[)[^\]]*(?=\])/g) || []).slice(0, 3), x.how?.tune?.speed && voicePace(x.how.tune.speed)].filter(Boolean).join(', ') || 'ohne Anweisung';
  return html`<li class=${`vox-row v-${says}${here0 && Reel.on ? ' plays' : ''}${open ? ' open' : ''}${over ? ' over' : ''}`} data-sec=${s.id}>
    <button class="ear" disabled=${!t} aria-label=${plays ? 'Anhalten' : `${s.name} anhören`} onClick=${listen}>${says === 'now' ? html`<i class="job-spin" />` : html`<${Icon} n=${plays ? 'pause-fill' : 'play-fill'} s=${16} />`}</button>
    <button class="vox-text" aria-expanded=${open} aria-label=${open ? `${s.name} zuklappen` : null} onClick=${more}><b>${s.name}</b><span>${open ? html`<${VoiceCues} text=${t?.own ? s.text : r.text} />` : text}</span></button>
    <span class="vox-end">${t?.own && html`<${Icon} n="microphone" s=${15} /><span class="sr">Deine Aufnahme</span>`}${VOX[says] ? html`<em>${VOX[says]}</em>` : t ? clock(t.dur) : some ? html`<em>fehlt</em>` : ''}</span>
    ${open && html`<div class="vox-more"><div class="vox-acts">
        ${says === 'now' || says === 'next' ? html`<button class="pill small ghost" onClick=${() => please('voice', 'skip', i.id, s.id)}>Doch nicht aufnehmen</button>` : spokenFor(i) && approved(i, 'skript') && html`<button class="pill small ghost" title=${signCount(r.size)} onClick=${() => please('voice', 'start', i.id, [s.id])}>${!t ? 'Aufnehmen' : t.own ? 'Von der Stimme sprechen lassen' : says === 'old' ? 'Neu aufnehmen' : 'Noch einmal'}</button>`}
        ${!t?.own && html`<button class="pill small ghost" onClick=${talk}>Im Gespräch ändern</button>`}<${SoundPick} i=${i} sec=${s.id} cls="pill small ghost">Eigene Aufnahme</${SoundPick}>${t && !t.own && html`<${Rate} key=${t.id} i=${i} step="stimme" id=${t.id} what=${`${s.name}, spoken by ${t.how?.voice?.name || 'the voice'}: ${t.how?.text || t.text}`} />`}</div>
      ${t && html`<p class="vox-gap"><label for=${'gap-' + s.id}>Stille danach</label><input id=${'gap-' + s.id} type="range" min="0" max="4" step="0.1" value=${hold} onInput=${e => setGap(+e.currentTarget.value)} onChange=${e => please('voice', 'gap', i.id, s.id, +e.currentTarget.value).then(() => setGap(null))} /><output for=${'gap-' + s.id}>${stillFor(hold)}</output>${t.how?.gap != null && html`<button class="quiet" onClick=${() => please('voice', 'gap', i.id, s.id, null)}>Wieder wie von selbst</button>`}</p>`}
      ${before.length > 0 && html`<h4>Frühere Aufnahmen</h4><ul class="vox-past">${before.map(x => html`<li key=${x.id}>${x.url ? html`<${EarButton} k=${x.id} label="Anhören" get=${() => x.url} s=${14} />` : html`<span />`}<p><b>${dayDiff(x.at) === 0 ? fTime(x.at) : fShort(x.at)}</b><span>${kind(x)}</span></p><span>${clock(x.dur)}</span><button class="pill small ghost" disabled=${!x.url} onClick=${() => please('voice', 'use', i.id, s.id, x.id)}>Diese nehmen</button></li>`)}</ul>`}</div>`}</li>`;
}

/* ---------- the conversation ---------- */

function VoiceOffer({ i, offer }) {
  const by = new Map(Secs.numbered(Secs.secsOf(i)).map(s => [s.id, s])), l = offer.secs || [], few = l.length <= 3, own = few ? l : l.filter(x => x.change), left = signsLeft(styleOf(voiceHome(i)).voice), n = offer.chars || 0, made = l.filter(x => x.seed).length;
  return html`<p><b>${offer.label}</b></p><ul class="vox-offer">${!few && html`<li><b>${l.length === voiceRows(i).length ? `Alle ${l.length} Abschnitte` : `${l.length} Abschnitte`}</b>${l[0].text ? html`<p><${VoiceCues} text=${Spoken.lead(l[0].text)} />${l[0].tune?.speed ? ` ${voicePace(l[0].tune.speed)}` : ''}</p>` : ''}</li>`}
      ${own.slice(0, 4).map(x => html`<li key=${x.id}><b>${by.get(x.id)?.name || 'Gestrichen'}</b>${x.change && html`<span>${x.change}</span>`}${x.text && html`<p><${VoiceCues} text=${x.text} /></p>`}${x.gap != null && !x.change && html`<span>Stille danach: ${stillFor(x.gap)}</span>`}</li>`)}</ul>
    ${offer.lost && html`<p>${offer.lost.join(', ')} bleibt, dort hätte sich der Wortlaut geändert.</p>`}<p class="vox-cost">${made ? `${signCount(n)} für ${made === 1 ? 'eine neue Aufnahme' : `${made} neue Aufnahmen`}` : 'Kostet nichts, nur die Stille ändert sich'}${offer.state === 'open' && left != null && left < n ? `. Dir fehlen dafür ${signCount(n - left)}` : ''}</p>`;
}
function VoiceTalk({ i }) {
  const h = here(), k = 'about-' + i.id, s = h[k] && Secs.numbered(Secs.secsOf(i)).find(s => s.id === h[k]);
  return html`<${Chat} i=${i} step="stimme" about=${s ? { id: s.id, label: s.name } : null} onAbout=${() => { delete h[k]; draw(); }} Offer=${VoiceOffer} hints=${s ? ['Noch einmal anders', 'Ernster', 'Danach länger still'] : ['Alles etwas ruhiger', 'Längere Pause vor dem letzten Satz', 'Der Einstieg darf ernster klingen']} />`;
}
// Without the engine the teleprompter is all there is to do here, so what comes next has the whole width below it
if (typeof DESKS === 'object') DESKS.stimme = { Panel: VoiceStep, Stage: VoiceStage, Pick: VoiceSwitch, Aside: VoiceTalk, get wide() { return !canEngine(); } };
