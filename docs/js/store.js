// State, saving and small helpers. Everything on screen is drawn from S.

const S = {
  mode: 'own',         // 'demo' = example data, 'own' = the person's own entries
  tab: 'alle',         // 'alle', 'neu' or a channel id
  at: {},              // per tab: { v, id, step, metric, range, week, scroll } so every tab remembers where it was
  sheet: null,         // { type: 'idea' | 'search', ... }
  toast: null,
  own: { brands: [], channels: [], items: [], radar: [], log: [], state: 'idle', where: null },
};
S.demo = demoData();

/* ---------- the Central Station ---------- */

// Beside Content there are a home page and the other areas, only in the Mac app, which opens with ?station.
// world.kind: 'home', 'content' or 'area'. Kept apart from the id, so that a folder may be called "home" or "content"
const STATION = new URLSearchParams(location.search).has('station'), PAGE_HASH = /^#([A-Za-z0-9]+)-(start|plan|analyse|radar|engine|video-([A-Za-z0-9]+))$/;
S.world = { kind: STATION && !PAGE_HASH.test(location.hash) ? 'home' : 'content' }; // known before anything is drawn
const inContent = () => S.world.kind === 'content';
const D = () => S[S.mode];

/* ---------- lookups ---------- */

const chan = id => D().channels.find(c => c.id === id);
const item = id => D().items.find(i => i.id === id);
const brandOf = c => D().brands.find(b => b.id === c?.brand);
const openTabs = () => D().channels.filter(c => c.open);
const ownOpen = () => D().channels.filter(c => c.own && c.open);
const here = () => (S.at[S.tab] ||= { v: 'start' });

// Items that belong to the current tab. "Alle" shows everything, an entry without a date belongs to the channel it was made in.
const homeOf = i => (chan(i.home) && i.home) || D().channels.find(c => c.own && (i.kind === 'clip' || PLATFORMS[c.p].wide))?.id;
const scoped = (tab = S.tab) => tab === 'alle' ? D().items : D().items.filter(i => i.posts.length ? i.posts.some(p => p.ch === tab) : homeOf(i) === tab);
const postsIn = (i, tab = S.tab) => (tab === 'alle' ? i.posts : i.posts.filter(p => p.ch === tab));
const nextPost = (i, tab = S.tab) => { let n; for (const p of i.posts) if (p.at && (tab === 'alle' || p.ch === tab) && (!n || p.at < n.at)) n = p; return n; };
const viewsOf = (i, tab = S.tab) => { let n = 0; for (const p of i.posts) if (tab === 'alle' || p.ch === tab) n += +p.views || 0; return n; };
// Sorts by a value that is worked out once per entry, not anew at every comparison
const sorted = (list, of, down) => list.map(i => [of(i), i]).sort(([a], [b]) => a === b ? 0 : a < b === !down ? -1 : 1).map(x => x[1]);

/* ---------- production ---------- */

// A Short that is not cut from a video goes the whole way, like a video. A clip from one, or one begun that way, starts with its moment
const isShort = i => i.kind === 'clip' && !i.parent && !i.quote && !i.tasks?.moment?.some(t => t.done);
const stepsOf = i => STEPS[isShort(i) ? 'short' : i.kind];
// The tasks of a step. An older Short has none for the new steps yet, it gets the usual ones as soon as one is touched
const tasksOf = (i, s) => i.tasks?.[s] || (isShort(i) ? tasksFor('short')[s] : null) || [];
const share = (i, s) => { const l = tasksOf(i, s); return l.length ? l.filter(t => t.done).length / l.length : 0; };
const stepNow = i => stepsOf(i).find(s => share(i, s.id) < 1) || null;

const wordsIn = t => (t || '').trim() ? t.trim().split(/\s+/).length : 0;
const speak = t => wordsIn(t) / WPM * 60;
// Where a line sits in the spoken script, in seconds
function lineAt(script, line) { const k = (script || '').indexOf(line); return k < 0 ? null : speak(script.slice(0, k)); }

/* ---------- text ---------- */

const nf = new Intl.NumberFormat('de-DE');
const nf1 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const num = n => nf.format(Math.round(n));
const nfs = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const exact = n => n < 1000 ? nfs.format(n) : num(n);
const short = n => n >= 1e9 ? nfs.format(n / 1e9) + ' Mrd.' : n >= 1e6 ? nfs.format(n / 1e6) + ' Mio.' : n >= 1e5 ? num(n / 1e3) + ' Tsd.' : n >= 1e4 ? nfs.format(n / 1e3) + ' Tsd.' : num(n);
const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const df = o => { const f = new Intl.DateTimeFormat('de-DE', o); return d => f.format(new Date(d)); };
const fDayRaw = df({ weekday: 'short', day: 'numeric', month: 'short' }), fDay = d => fDayRaw(d).replace('.,', ',');
const fWeekday = df({ weekday: 'long' }), fDate = df({ day: 'numeric', month: 'long' }), fFull = df({ weekday: 'long', day: 'numeric', month: 'long' }), fShort = df({ day: 'numeric', month: 'short' }), fTime = df({ hour: '2-digit', minute: '2-digit' });
const dayDiff = d => Math.round((midnight(d) - midnight(new Date())) / DAY);
function when(d, long) {
  const n = dayDiff(d);
  const day = n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : n > 1 && n < 7 ? fWeekday(d) : long ? fFull(d) : fDay(d);
  return long ? `${day}, ${fTime(d)}` : day;
}
function ago(d) {
  const n = -dayDiff(d); if (n <= 0) return 'heute'; if (n === 1) return 'gestern'; if (n < 14) return `vor ${n} Tagen`;
  if (n < 60) return `vor ${Math.floor(n / 7)} Wochen`; if (n < 730) return `vor ${Math.floor(n / 30.4)} Monaten`; return `vor ${Math.floor(n / 365)} Jahren`;
}
const uid = () => 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
// size: 96 or 480 pixels on the shorter side is enough for faces and cards, without it comes the picture itself
const coverUrl = (c, big, size) => !c ? null : c.startsWith('asset:') ? (S.phone ? zentrale.pictureUrl(c.slice(6)) : `zentrale://bild/${c.slice(6)}${size ? '?w=' + size : ''}`) : c.startsWith('https:') || c.startsWith('blob:') || c.startsWith('data:') ? c : `img/${c}${big ? '' : '-s'}.jpg`;

/* ---------- drawing and moving around ---------- */

let draw = () => {};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Runs a change and redraws. "move" adds the page transition where the browser has one.
// after() runs on the new page before it is shown.
let waiting = null; // a change whose page transition has not begun yet
function act(change, kind, after) {
  waiting?.(); // it counts first, otherwise it would undo what comes now
  const run = () => { change(); draw(); after?.(); };
  // From tab to tab nothing is frozen: the next click counts even while things still move
  if (kind === 'tab' || kind === 'section') {
    const l = kind === 'tab' ? ['alle', ...openTabs().map(c => c.id), 'neu'] : SECTIONS.map(s => s[0]), at = () => { const h = here(); return l.indexOf(kind === 'tab' ? S.tab : h.v === 'video' ? h.back || 'start' : h.v); };
    const from = at(), turn = turnPage(); run(); turn?.(Math.sign(at() - from) || 1, kind === 'section'); return null;
  }
  if (kind === 'move' && document.startViewTransition && !calm.matches && document.visibilityState === 'visible') {
    const once = () => { if (waiting !== once) return; waiting = null; run(); }; waiting = once;
    const t = document.startViewTransition(once);
    t.ready.catch(() => {}); t.finished.catch(() => {}); return t;
  }
  run(); return null;
}

const hashOf = () => { if (!inContent()) return S.world.kind === 'area' ? '#station/' + encodeURIComponent(S.world.id) : S.world.kind === 'werk' ? '#werkstatt/' + encodeURIComponent(S.world.id) : '#station'; const h = here(); return `#${S.tab}-${h.v === 'video' ? 'video-' + h.id : h.v}`; };
let quiet = false;
// Outside of Content the page belongs to the station, what Content remembers stays as it is
function keepScroll() { const m = document.getElementById('main'); if (inContent() && m && S.at[S.tab]) S.at[S.tab].scroll = m.scrollTop; }
function restoreScroll(top) { const m = document.getElementById('main'); if (m) m.scrollTop = inContent() ? top ?? here().scroll ?? 0 : 0; }

const setHash = () => { if (S.phone) { history.replaceState(null, '', hashOf()); return; } quiet = true; location.hash = hashOf(); setTimeout(() => quiet = false, 60); };

// Plan, Analyse, Radar and Engine are about the whole brand, so there is one of each, in the house. A channel's tab is the channel itself.
// Whoever asks for the numbers of one channel gets them there, with that channel chosen
const SHARED = ['plan', 'analyse', 'radar', 'engine'];
function placeOf(patch, tab) { if (!SHARED.includes(patch.v)) return [patch, tab]; return [patch.v === 'analyse' && chan(tab)?.own ? { ...patch, ch: tab } : patch, 'alle']; }

function go(patch, tab = S.tab, after) {
  [patch, tab] = placeOf(patch, tab); keepScroll(); const outside = !inContent();
  act(() => {
    S.world = { kind: 'content' }; S.tab = tab; S.sheet = null;
    const h = here(), was = h.v + (h.id || ''); Object.assign(h, patch);
    if (patch.v && patch.v !== 'video') delete h.id;
    if (patch.v && h.v + (h.id || '') !== was) { h.scroll = 0; if (patch.v !== 'video') delete h.many; }
    setHash();
  }, S.phone || outside ? 'move' : tab !== S.tab ? 'tab' : patch.v && patch.v !== 'video' ? 'section' : 'move', () => { restoreScroll(); after?.(); });
}
// The clicked picture grows into the stage
function openVideo(id, step, el) {
  const src = el?.closest('.stage') || el?.closest('[data-card]')?.querySelector('.thumb');
  // From one video to the next there is a stage already, and two of the same name would call the change off
  const now = src && document.querySelector('#main .stage.work'); if (now) now.style.viewTransitionName = 'none'; if (src) src.style.viewTransitionName = 'stage';
  const h = here(); if (h.v !== 'video') { h.back = h.v; h.backScroll = document.getElementById('main')?.scrollTop || 0; }
  go({ v: 'video', id, step: step || null }, S.tab, () => { for (const e of [src, now]) if (e?.isConnected) e.style.viewTransitionName = ''; });
}
// and shrinks back to where it came from
function closeVideo() {
  const h = here(), id = h.id, y = h.backScroll || 0; let el;
  const t = act(() => { h.v = h.back || 'start'; delete h.id; h.scroll = y; setHash(); }, 'move', () => {
    restoreScroll(y);
    el = document.querySelector(`#main .stage[data-id="${CSS.escape(id)}"], #main [data-card="${CSS.escape(id)}"] .thumb`);
    if (el) el.style.viewTransitionName = 'stage';
  });
  const clear = () => { if (el) el.style.viewTransitionName = ''; };
  t ? t.finished.then(clear, clear) : clear();
}

function readHash() {
  const wk = STATION && /^#werkstatt\/(.+)$/.exec(location.hash);
  if (wk) { try { S.world = { kind: 'werk', id: decodeURIComponent(wk[1]) }; } catch { return false; } return true; }
  const st = STATION && /^#station(?:\/(.+))?$/.exec(location.hash);
  if (st) { let id; try { id = st[1] && decodeURIComponent(st[1]); } catch { return false; } S.world = id ? { kind: 'area', id } : { kind: 'home' }; return true; }
  const m = PAGE_HASH.exec(location.hash);
  if (!m) return false;
  const [, t0, v, id] = m, tab = SHARED.includes(v) ? 'alle' : t0;
  if (tab !== 'alle' && tab !== 'neu' && !chan(tab)?.open) return false;
  if (id && !item(id)) return false;
  if (v === 'engine' && !canEngine()) return false;
  S.world = { kind: 'content' }; S.tab = tab; const h = here(); h.v = id ? 'video' : v; if (id) h.id = id; else delete h.id;
  return true;
}

// To the home page or to an area. Every change between them closes an open sheet and sets the address
function toWorld(kind, id, after) {
  keepScroll();
  act(() => { S.world = id == null ? { kind } : { kind, id }; S.sheet = null; setHash(); }, 'move', () => { restoreScroll(0); after?.(); });
}
const toHome = () => toWorld('home');
// Back into Content just as it was left: same tab, same view, also an open video, same place on the page.
// now: without the movement, for a command that goes on at once
function enterContent(now) {
  if (inContent()) return;
  act(() => { S.world = { kind: 'content' }; S.sheet = null; setHash(); }, now ? null : 'move', () => restoreScroll());
}

let toastTimer;
function toast(text, undo) {
  clearTimeout(toastTimer); S.toast = { text, undo }; draw();
  toastTimer = setTimeout(() => { S.toast = null; draw(); }, undo ? 7000 : 3500);
}

/* ---------- saving ---------- */

// Example entries live in memory only. Own entries go into a file on this Mac, one entry at a time.
const own = {
  timers: new Map(), assets: { upload: async blob => ({ id: await zentrale.picture(await blob.arrayBuffer()) }) },

  async start() {
    S.own.state = 'load'; draw();
    try {
      const d = await zentrale.load(); Object.assign(S.own, structuredClone(d.all));
      S.own.channels.sort((a, b) => (a.n ?? 0) - (b.n ?? 0));
      // The real channel is offered from the start. It is stored with the first change to it.
      if (!S.own.channels.length && !own.bare()) S.own.channels = [{ id: 'yt', p: 'yt', brand: 'ant', name: 'The Antagonist', handle: '@an-tag-o-nist', own: true, open: true, takt: 1, goals: { fans: 1000, hours: 8000 }, n: 1 }];
      S.own.brands = [{ id: 'ant', name: 'The Antagonist', logo: 'img/logo.svg' }];
      S.own.state = 'ok'; document.documentElement.classList.toggle('full', d.full); S.pair = d.phone; S.images = d.images || {}; takeEngine(d); S.gate = d.gate; takeYt(d.yt);
      if (d.waits) { S.waits = { version: d.waits }; draw(); } else if (d.news) toast(d.news.notes[0] ? `Neu: ${d.news.notes[0]}` : `Aktualisiert auf ${d.news.version}`);
    } catch { S.own.state = 'lost'; draw(); }
  },

  // Saves one entry. Typing waits for a pause, everything else goes out at once.
  save(kind, o, typing) {
    if (S.mode !== 'own' || (kind === 'radar' && o.auto && !o.kept)) return;
    const key = kind + '/' + o.id; clearTimeout(own.timers.get(key)?.t);
    const run = () => { own.timers.delete(key); own.write(kind, o.id); };
    if (typing) own.timers.set(key, { t: setTimeout(run, 500), run }); else run();
  },
  write(kind, id) { const o = S.own[kind].find(x => x.id === id); return zentrale.save(kind, id, o ? JSON.parse(JSON.stringify(o)) : null).catch(own.fail); },
  many(list) { return zentrale.saveMany(JSON.parse(JSON.stringify(list))).catch(own.fail); },
  // Whatever is still waiting for a pause goes out before the window closes
  flush() { for (const x of [...own.timers.values()]) { clearTimeout(x.t); x.run(); } },
  drop(kind, id) { if (S.mode === 'own') { clearTimeout(own.timers.get(kind + '/' + id)?.t); own.timers.delete(kind + '/' + id); own.write(kind, id); } },
  // He has removed his last channel, so none is put in its place with the next start
  bare(on) { try { if (on === undefined) return !!localStorage.bare; if (S.mode === 'own') on ? localStorage.bare = '1' : localStorage.removeItem('bare'); } catch { return false; } },
  fail() { toast(`Nicht gespeichert. Ist auf deinem ${S.phone ? 'iPhone' : 'Mac'} noch Platz frei?`); },
};
addEventListener('pagehide', () => own.flush()); addEventListener('blur', () => own.flush());
const save = (o, typing) => own.save('items', o, typing);
const saveChannels = () => { if (S.mode === 'own') S.own.channels.forEach((c, k) => { c.n = k + 1; own.save('channels', c); }); };

/* ---------- actions on entries ---------- */

// Every date on a channel, without the one (now) that the entry in question has itself
function datesOn(ch, now, kind) { const l = D().items.filter(i => !kind || i.kind === kind).flatMap(i => i.posts).filter(p => p.ch === ch && p.at).map(p => p.at), k = l.indexOf(now); if (k >= 0) l.splice(k, 1); return l; }
// Next free release slot, only ever offered, never set by itself. What a channel lives on (videos, elsewhere clips) follows its rhythm, a Short beside the videos takes the next day without one.
// now: the date the entry has already, it is not in its own way
function freeSlot(ch, kind, now) {
  const c = chan(ch), main = c && !PLATFORMS[c.p].wide ? 'clip' : 'long', k = kind || main; const planned = datesOn(ch, now, k).sort();
  if (k !== main) { const busy = new Set(planned.map(a => a.slice(0, 10))); let d = at(addDays(TODAY, 1), '18:00'); while (busy.has(iso(d).slice(0, 10))) d = addDays(d, 1); return iso(d); }
  const last = planned.at(-1); const gap = Math.max(1, Math.round(7 / (c?.takt || 1)));
  let d = last ? addDays(new Date(last), gap) : at(addDays(TODAY, gap), main === 'long' ? '17:00' : '18:00');
  if (last && last.slice(14, 16) % 15) d = at(d, hourOf(k)); // it went out when it was ready, that is nobody's hour
  while (d < new Date()) d = addDays(d, gap);
  return iso(d);
}
// The hour something comes out when nobody has said another one
const hourOf = kind => kind === 'long' ? '17:00' : '18:00';
// A place without a date is { ch, at: null }, for the person that is "TBD". Work has its place from the start, an idea only gets one with a date.
function addItem({ title, kind = 'long', state = 'idea', ch, from, cover = null, date, parent }) {
  const o = { id: uid(), kind, title, topic: title, titles: [title], cover, state, posts: [], tasks: tasksFor(kind === 'clip' && !parent ? 'short' : kind), premise: '', why: '', script: '', note: '', desc: '', moments: [], made: iso(new Date()), ...(from && { from }), ...(parent && { parent }), ...(ch && { home: ch }) };
  if (ch && (date || state !== 'idea')) o.posts = [{ ch, at: date || null }];
  const r = from && D().radar.find(x => x.id === from); if (r?.auto && !r.kept) { r.kept = true; own.save('radar', r); }
  D().items.unshift(o); save(o); return o;
}
function beginItem(o) {
  const ch = o.home || (chan(S.tab)?.own ? S.tab : D().channels.find(c => c.own && PLATFORMS[c.p].wide)?.id) || D().channels.find(c => c.own)?.id;
  const before = { state: o.state, posts: o.posts };
  o.state = 'work'; if (!o.posts.length && ch) o.posts = [{ ch, at: null }];
  save(o); return before;
}
// The places the current tab is about and that belong together: those of the next date, otherwise those without one.
// An entry without any place has that of its channel
function placesOf(i) {
  const here = postsIn(i), l = here.length ? here : i.posts, at = l.reduce((a, p) => p.at && (!a || p.at < a) ? p.at : a, null), chs = l.filter(p => (p.at || null) === at).map(p => p.ch), home = homeOf(i);
  return { at, chs: chs.length || !home ? chs : [home] };
}
// Gives places a date, or null for TBD. Answers how to take it back
function setDate(i, chs, to) {
  const was = chs.map(ch => { const p = i.posts.find(p => p.ch === ch); return [ch, p && (p.at || null)]; });
  for (const ch of chs) { const p = i.posts.find(p => p.ch === ch); if (p) p.at = to; else if (to) i.posts.push({ ch, at: to }); }
  save(i); return () => { for (const [ch, at] of was) { const k = i.posts.findIndex(p => p.ch === ch); if (k < 0) continue; if (at === undefined) i.posts.splice(k, 1); else i.posts[k].at = at; } save(i); };
}
function removeItem(o) {
  const list = D().items, k = list.indexOf(o); if (k < 0) return; list.splice(k, 1); own.drop('items', o.id);
  toast(`„${o.title}“ gelöscht`, () => { D().items.splice(k, 0, o); save(o); });
}
