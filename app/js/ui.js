// Building blocks: icons, pictures, the progress bar, cards, shelves and the guide.

const { html, render, useState, useEffect, useLayoutEffect, useRef } = htmPreact;

const Icon = ({ n, s = 24 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 256 256" aria-hidden="true"><path d=${ICONS[n]} /></svg>`;
// The sign of a platform in its own colours. Instagram's is a gradient, and every drawing needs one of its own: a gradient in something hidden does not show
let marks = 0;
const inked = (p, id) => { const d = MARKS[p]; return {
  yt: html`<path fill="#fff" d="M8 7h9v10H8z" /><path fill="#f03" d=${d} />`,
  tt: html`<path fill="#25f4ee" transform="translate(-.9 -.8)" d=${d} /><path fill="#fe2c55" transform="translate(.9 .8)" d=${d} /><path d=${d} />`,
  ig: html`<defs><radialGradient id=${id} cx=".27" cy="1.08" r="1.12"><stop offset="0" stop-color="#fd5" /><stop offset=".2" stop-color="#fd5" /><stop offset=".48" stop-color="#ff543e" /><stop offset=".72" stop-color="#c837ab" /><stop offset="1" stop-color="#5b51d8" /></radialGradient></defs><path fill=${`url(#${id})`} d=${d} />`,
  sc: html`<path fill="#fffc00" stroke="#000" stroke-width=".9" d=${d} />`,
  tw: html`<path fill="#9146ff" d=${d} />`,
}[p] || html`<path d=${d} />`; };
const Mark = ({ p, s = 18 }) => { const id = useState(() => 'ig' + ++marks)[0]; return html`<svg class="ic" width=${s} height=${s} viewBox=${p === 'tt' ? '-1 -1 26 26' : '0 0 24 24'} aria-hidden="true">${inked(p, id)}</svg>`; };
// The sign of a service: gemini, claude, eleven, bilder
const Sign = ({ p, s = 22 }) => html`<svg class="ic" width=${s} height=${s} viewBox="0 0 24 24" aria-hidden="true">${SIGNS[p].map(([c, d]) => html`<path fill=${c} d=${d} />`)}</svg>`;
// Who a line is about: a service in a circle, or the step of a video in its colour. bad: it is stuck, a small light says so
const STEP_ICON = { idee: 'lightbulb', verpackung: 'image', skript: 'text-align-left', stimme: 'microphone', schnitt: 'scissors', upload: 'upload-simple', moment: 'target' };
const Asker = ({ p, step, s = 34, bad }) => html`<span class=${`who-i${!SIGNS[p] && step ? ' st-' + step : ''}${bad ? ' bad' : ''}`} style=${`--s:${s}px`}>${SIGNS[p] ? html`<${Sign} p=${p} s=${Math.round(s * .54)} />` : html`<${Icon} n=${STEP_ICON[step] || 'graduation-cap'} s=${Math.round(s * .56)} />`}</span>`;
// A channel's face: its own picture, else that of its brand, else its first letter. The platform sits in a notch at the edge
const faceOf = (c, size = 96) => coverUrl(c.cover || (c.own && D().channels.find(x => x.own && x.brand && x.brand === c.brand && x.cover)?.cover), false, size) || (c.own && brandOf(c)?.logo) || null;
// m: how large the sign of the platform is, as a share of the picture
const Face = ({ c, s = 30, m = .47 }) => { const [bad, setBad] = useState(null), f = faceOf(c), src = f !== bad && f; return html`<span class="face" style=${`--s:${s}px;--m:${m}`}><span class="face-pic">${src ? html`<img src=${src} alt="" draggable=${false} onError=${() => setBad(src)} />` : html`<b>${(c.name || '?').replace('@', '')[0]?.toUpperCase()}</b>`}</span><${Mark} p=${c.p} s=${Math.round(s * m)} /></span>`; };
const Logo = ({ src, s = 26 }) => html`<img class="logo" src=${src} width=${s} height=${s} alt="" />`;

// Picture of a video. Without one, a plate is drawn from the title (shelves.js).
function Pic({ i, big, pos }) {
  const src = coverUrl(i.cover, big), came = src && cameOver(i), light = !big && !S.phone && i.cover?.startsWith('asset:');
  return src
    ? html`${came != null && (came ? html`<img class="under" src=${coverUrl(came, big)} alt="" />` : html`<${Plate} i=${i} />`)}<img key=${i.cover} loading=${big ? 'eager' : 'lazy'} sizes=${light ? 'auto' : null} srcset=${light ? `${coverUrl(i.cover, false, 480)} ${i.kind === 'clip' ? 480 : 853}w, ${src} 1280w` : null} src=${src} alt="" decoding="async" draggable=${false} onError=${e => { e.currentTarget.style.visibility = 'hidden'; }} onLoad=${e => { e.currentTarget.style.visibility = ''; settle(e.currentTarget, i, came); }} style=${pos ? `object-position:${pos}` : ''} />`
    : (i.id && shown.set(i.id, ''), html`<${Plate} i=${i} />`);
}

// The blurred ground behind an upright clip: made small once and stretched. A real blur would be worked out anew with every movement.
function Blur({ src }) {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current, i = new Image(); let off = false; if (!src) return; i.src = src;
    i.decode().then(() => {
      if (off) return; const W = 128, H = 72, g = c.getContext('2d'), k = Math.max(W / i.naturalWidth, H / i.naturalHeight), w = i.naturalWidth * k, h = i.naturalHeight * k;
      const paper = (w, h) => { const x = document.createElement('canvas'); x.width = w; x.height = h; const g = x.getContext('2d'); g.imageSmoothingQuality = 'high'; return [x, g]; };
      let [a, b] = paper(W, H); b.drawImage(i, (W - w) / 2, (H - h) * .42, w, h);
      for (const f of [2, 4, 8, 16, 8, 4, 2]) { const [x, y] = paper(W / f, H / f); y.drawImage(a, 0, 0, x.width, x.height); a = x; }
      c.width = W; c.height = H; g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, W, H); g.fillStyle = 'rgb(0 0 0 / .64)'; g.fillRect(0, 0, W, H);
    }, () => {}); return () => { off = true; };
  }, [src]);
  return html`<canvas class="blur" width="1" height="1" ref=${ref} aria-hidden="true" />`;
}

// The progress bar: one chapter per production step, as wide as its share of the work. still: the same with its names, but only to look at
function Scrub({ i, now, onPick, still }) {
  const cur = now ?? stepNow(i)?.id;
  if (!onPick && !still) return html`<span class="bar" aria-hidden="true">${stepsOf(i).map(s => html`<i class=${'st-' + s.id} style=${`flex:${s.w}`}><b style=${`width:${share(i, s.id) * 100}%`} /></i>`)}</span>`;
  const T = still ? 'div' : 'button';
  return html`<div class=${'scrub' + (still ? ' still-bar' : '')} role="group" aria-label="Arbeitsschritte">
    ${stepsOf(i).map(s => { const f = share(i, s.id); return html`<${T} key=${s.id} class=${`seg st-${s.id}${s.id === cur ? ' on' : ''}`} style=${`flex:${s.w}`} aria-current=${s.id === cur ? 'step' : null} aria-label=${`${s.name}, ${Math.round(f * 100)} % fertig`} onClick=${still ? null : e => onPick(s.id, e.currentTarget)}>
      <i><b style=${`width:${f * 100}%`} />${s.id === cur && html`<u style=${`left:${f * 100}%`} />`}</i><span>${s.name}</span></${T}>`; })}
  </div>`;
}

const Glyphs = ({ posts }) => html`<span class="glyphs">${posts.map(p => { const c = chan(p.ch); return c && html`<span title=${PLATFORMS[c.p].name}><${Mark} p=${c.p} s=${14} /></span>`; })}</span>`;

// What stands under a picture. In progress: next step and date. Online: views and age.
function Meta({ i, brief }) {
  if (i.state === 'online') {
    const v = viewsOf(i), first = nextPost(i);
    return html`<p class="meta">${v ? `${i.kind === 'clip' ? short(v) : num(v)} Aufrufe` : 'Online'}${i.kind === 'long' && first && !brief ? ` · ${ago(first.at)}` : ''}</p>`;
  }
  const p = nextPost(i), st = stepNow(i);
  return html`<p class="meta">${[st ? st.name : 'Bereit', !p ? i.state === 'work' && 'TBD' : (i.kind === 'clip' ? `${when(p.at)}, ${fTime(p.at)}` : when(p.at))].filter(Boolean).join(' · ')}</p>`;
}

function Card({ i, tall }) {
  return html`<article class=${'card' + (tall ? ' tall' : '')} data-card=${i.id}>
    <button class="card-hit" onClick=${e => openVideo(i.id, null, e.currentTarget)}>
      <span class="thumb"><${Pic} i=${i} pos=${tall ? i.pos : null} />
        ${i.state === 'online' && i.kind === 'long' && i.dur && html`<span class="dur">${clock(i.dur)}</span>`}
      </span>
      ${i.state !== 'online' && html`<${Scrub} i=${i} />`}
      <span class="card-title">${i.title}</span>
    </button>
    <${Meta} i=${i} />
  </article>`;
}

// Long lists grow while one moves along them. What lies far away is neither built nor loaded.
// How far a list has grown is kept with the tab, so the way back leads to the same place.
function useSome(name, list, step = 24) {
  if (S.phone) step /= 2;
  const h = here(), n = Math.max(step, h.many?.[name] || 0), more = list.length > n, end = useRef(), [, set] = useState(0);
  useEffect(() => {
    const e = end.current; if (!e) return;
    const row = e.closest('.rail-in, .grid.three'), root = row && /auto|scroll/.test(getComputedStyle(row).overflowX) ? row : e.closest('.pane, #main');
    const o = new IntersectionObserver(l => { if (l.at(-1).isIntersecting) { (h.many ||= {})[name] = n + step; set(n + step); } }, { root, rootMargin: '1000px' }); o.observe(e); return () => o.disconnect();
  }, [n, more, h]);
  return [more ? list.slice(0, n) : list, more && html`<i key="end" class="end" ref=${end} />`];
}

// A row that scrolls sideways, with arrows where there is a mouse
function Rail({ children, cls = '' }) {
  const ref = useRef(), [edge, setEdge] = useState([true, false]);
  const look = () => { const e = ref.current; if (e) { const n = [e.scrollLeft < 4, e.scrollLeft + e.clientWidth > e.scrollWidth - 4]; setEdge(o => o[0] === n[0] && o[1] === n[1] ? o : n); } };
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(ref.current); return () => o.disconnect(); }, []);
  const move = d => ref.current.scrollBy({ left: d * ref.current.clientWidth * .8, behavior: calm.matches ? 'auto' : 'smooth' });
  return html`<div class=${'rail ' + cls}>
    <div class="rail-in" ref=${ref} onScroll=${look}>${children}</div>
    ${!edge[0] && html`<button class="rail-btn prev" aria-label="Zurückblättern" onClick=${() => move(-1)}><${Icon} n="caret-left" s=${20} /></button>`}
    ${!edge[1] && html`<button class="rail-btn next" aria-label="Weiterblättern" onClick=${() => move(1)}><${Icon} n="caret-right" s=${20} /></button>`}
  </div>`;
}

const Shelf = ({ title, side, children }) => html`<section class="shelf"><header><h2>${title}</h2>${side}</header>${children}</section>`;

const Seg = ({ label, value, options, onPick }) => html`<div class="seg-ctl" role="group" aria-label=${label}><${Lens} at=${value} />${options.map(([v, t]) => html`<button type="button" key=${v} aria-pressed=${value === v} onClick=${() => onPick(v)}>${t}</button>`)}</div>`;

/* ---------- channels ---------- */

const seriesCache = new Map();
function seriesOf(c) {
  const key = c.id + D().items.filter(i => i.state === 'online').length;
  if (S.mode === 'own') return isLive(c) ? daysOf(c) : [];
  if (!seriesCache.has(key)) seriesCache.set(key, demoSeries(S.demo, c));
  return seriesCache.get(key);
}

// Two own channels on the same platform need their name. Otherwise the platform is enough.
const tabName = c => D().channels.filter(x => x.own && x.p === c.p).length > 1 ? `${c.name}, ${PLATFORMS[c.p].name}` : PLATFORMS[c.p].name;

function setMode(m) {
  if (m === S.mode) return;
  keepScroll();
  act(() => { S.mode = m; S.tab = 'alle'; S.at = {}; S.sheet = null; S.toast = null; setHash(); }, 'move', () => restoreScroll(0));
}
const Mode = () => html`<div class="mode" role="group" aria-label="Datenbestand">
  <button aria-pressed=${S.mode === 'demo'} onClick=${() => setMode('demo')}>Beispiel</button>
  <button aria-pressed=${S.mode === 'own'} onClick=${() => setMode('own')}>Meins</button>
</div>`;

/* ---------- something small beside a button ---------- */

// Lies above everything, next to the button it belongs to (by), and never leaves the window. A click elsewhere closes it, so does a finger that scrolls the page
function Pop({ by, side, label, cls = '', onClose, children }) {
  const ref = useRef(), shut = useRef(); shut.current = onClose;
  useLayoutEffect(() => {
    const e = ref.current, gap = 10; e.showPopover?.();
    const place = () => {
      const b = by.current?.getBoundingClientRect(); if (!b) return; const w = e.offsetWidth, h = e.offsetHeight, fit = (v, n, all) => Math.max(gap, Math.min(v, all - n - gap)) + 'px';
      e.style.left = fit(side === 'right' ? b.right + 6 : b.left, w, innerWidth); e.style.top = fit(side === 'right' ? b.bottom - h : b.bottom + 8 + h > innerHeight - gap && b.top - 8 - h > gap ? b.top - 8 - h : b.bottom + 8, h, innerHeight);
    };
    const out = x => { if (!e.contains(x.target) && !by.current?.contains(x.target)) shut.current(); }, o = new ResizeObserver(place); place(); o.observe(e);
    addEventListener('pointerdown', out, true); addEventListener('resize', place); addEventListener('scroll', place, true); e.querySelector('[data-first]')?.focus({ preventScroll: true });
    return () => { o.disconnect(); removeEventListener('pointerdown', out, true); removeEventListener('resize', place); removeEventListener('scroll', place, true); };
  }, []);
  // on the iPhone the pages behind follow the finger, but not one that is in here
  return html`<div class=${'pop ' + cls} popover="manual" role="dialog" aria-label=${label} ref=${ref} onTouchStart=${e => e.stopPropagation()}>${children}</div>`;
}
// What button and small window have in common: Escape and tabbing away close it, the focus goes back
function usePop(before) {
  const [open, set] = useState(false), by = useRef(), close = back => { before?.current?.(); set(false); if (back) by.current?.focus({ preventScroll: true }); };
  return { open, by, close, flip: () => open ? close() : set(true), room: { onKeyDown: e => { if (open && e.key === 'Escape') { e.stopPropagation(); close(true); } }, onFocusOut: e => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(); } } };
}

/* ---------- the light of a platform ---------- */

// Which platform the current tab is about. The house has the lights of all its channels
const tintOf = () => { const c = chan(S.tab); return c ? ' on-' + c.p : ''; };
const GLOWS = { yt: '#ff0033', tt: '#25f4ee', ig: '#e1306c', sc: '#ffe600', tw: '#9146ff', x: '#8fa5bd' };
// Three lights in the colours of the platform, on the house tab in those of all channels. They stand behind the page and, stronger, behind the guide
const lights = () => { const c = chan(S.tab), all = [...new Set(ownOpen().map(x => x.p))], l = all.length ? all : ['yt']; return [0, 1, 2].map(k => html`<i key=${k} style=${`--g:${c ? `var(--g${k + 1})` : GLOWS[l[k % l.length]]}`} />`); };
function Glow() {
  const c = chan(S.tab);
  return html`<div class=${'glow' + tintOf()} key=${c ? c.p : 'alle'} aria-hidden="true">${lights()}</div>`;
}
// The mark of the platform, pressed into the ground of the page: a recess with the shadow of its upper edge in it and light on the lower one. The house tab has the Z
function Press() {
  const p = chan(S.tab)?.p, d = MARKS[p] || MARKS.z;
  return html`<svg class="press" key=${MARKS[p] ? p : 'z'} viewBox="-1 -1 26 26" aria-hidden="true"><defs>
    <clipPath id="press-in"><path d=${d} /></clipPath><filter id="press-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".34" /></filter>
    <linearGradient id="press-fall" x1="0" y1="0" x2=".35" y2="1"><stop class="p-deep" offset="0" /><stop class="p-low" offset="1" /></linearGradient></defs>
    <path class="p-rim" d=${d} transform="translate(.07 .1)" /><path class="p-ground" d=${d} /><path fill="url(#press-fall)" d=${d} />
    <g clip-path="url(#press-in)"><path class="p-shade" fill-rule="evenodd" filter="url(#press-soft)" transform="translate(.2 .34)" d=${'M-9-9H33V33H-9Z' + d} /></g></svg>`;
}
// While somebody works elsewhere the light rests, and so does the graphics card
addEventListener('blur', () => document.documentElement.classList.add('away')); addEventListener('focus', () => document.documentElement.classList.remove('away'));

/* ---------- when something comes out ---------- */

// A date or "TBD". The button says it, a small month opens beside it. Nothing is set here by itself, the next free day is only offered.
// at: the date or null. ch, kind: whose days are looked at. like: { name, at }, the date of another place of the same video. onPick gets a date or null
function Termin({ at: now, ch, kind, like, onPick, label = 'Termin', cls = '', children }) {
  const late = useRef(), { open, by, close, flip, room } = usePop(late), pick = to => { late.current = null; close(true); onPick(to); };
  return html`<span class=${'termin ' + cls} ...${room}><button type="button" ref=${by} class="termin-b" aria-haspopup="dialog" aria-expanded=${open} aria-label=${`${label}: ${now ? `${fFull(now)}, ${fTime(now)}` : 'TBD'}`} onClick=${flip}>${children || (now ? when(now, true) : 'TBD')}</button>
    ${open && html`<${Pop} by=${by} label=${label} cls="month-pop" onClose=${() => close()}><${Month} now=${now} ch=${ch} kind=${kind} like=${like} late=${late} onPick=${pick} onTime=${onPick} onEnter=${() => close(true)} /></${Pop}>`}</span>`;
}
const fMonthYear = df({ month: 'long', year: 'numeric' });
function Month({ now, ch, kind, like, late, onPick, onTime, onEnter }) {
  const [day, setDay] = useState(() => midnight(now || TODAY)), [off, setOff] = useState(0), [hm, setHm] = useState(now ? now.slice(11, 16) : hourOf(kind)), grid = useRef(), byKey = useRef(false);
  const first = new Date(day.getFullYear(), day.getMonth() + off, 1), from = addDays(first, -((first.getDay() + 6) % 7)), days = [...Array(42)].map((_, k) => addDays(from, k)), chosen = now && +midnight(now);
  const busy = new Set(datesOn(ch, now).map(a => a.slice(0, 10))), free = ch && freeSlot(ch, kind, now), lit = days.some(d => +d === +day) ? +day : +first;
  // Another hour counts when the window closes, not with every digit
  late.current = () => { if (now && hm && hm !== now.slice(11, 16)) onTime(now.slice(0, 11) + hm); };
  useLayoutEffect(() => { if (byKey.current) { byKey.current = false; grid.current.querySelector('[tabindex="0"]')?.focus(); } });
  const keys = e => {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], m = { PageUp: -1, PageDown: 1 }[e.key]; if (!n && !m) return; e.preventDefault(); byKey.current = true;
    const d = new Date(lit), last = m && new Date(d.getFullYear(), d.getMonth() + m + 1, 0).getDate(); setOff(0); setDay(n ? addDays(d, n) : new Date(d.getFullYear(), d.getMonth() + m, Math.min(d.getDate(), last)));
  };
  const offer = (name, to) => to && to.slice(0, now && 10) !== now?.slice(0, 10) && html`<button type="button" class="mo-offer" onClick=${() => onPick(to)}><b>${name}</b><span>${when(to, true)}</span></button>`;
  return html`<header><h3 aria-live="polite">${fMonthYear(first)}</h3><button type="button" aria-label="Voriger Monat" onClick=${() => setOff(off - 1)}><${Icon} n="caret-left" s=${18} /></button><button type="button" aria-label="Nächster Monat" onClick=${() => setOff(off + 1)}><${Icon} n="caret-right" s=${18} /></button></header>
    <div class="mo-days" role="group" aria-label="Tag" ref=${grid} onKeyDown=${keys}>${days.slice(0, 7).map(d => html`<span aria-hidden="true">${fWd(d)}</span>`)}
      ${days.map(d => { const taken = busy.has(iso(d).slice(0, 10)); return html`<button type="button" key=${+d} data-day=${iso(d).slice(0, 10)} data-first=${+d === lit} tabindex=${+d === lit ? 0 : -1} class=${(d.getMonth() !== first.getMonth() ? 'other ' : '') + (d < TODAY ? 'past ' : '') + (+d === +TODAY ? 'today' : '')} aria-pressed=${+d === chosen} aria-label=${fFull(d) + (taken ? ', hier kommt schon etwas' : '')} onClick=${() => onPick(iso(at(d, hm || hourOf(kind))))}>${d.getDate()}${taken && html`<i />`}</button>`; })}</div>
    ${like && offer(`Wie auf ${like.name}`, like.at)}${like?.at !== free && offer('Nächster freier Platz', free)}
    <footer><label>Uhrzeit<input type="time" value=${hm} onInput=${e => setHm(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); onEnter(); } }} /></label>${now && html`<button type="button" class="pill small ghost" onClick=${() => onPick(null)}>Auf TBD setzen</button>`}</footer>`;
}

/* ---------- what the engine is doing, for all videos ---------- */

// One line per platform whose numbers do not come in, one per video and step, however many jobs that is, and one per service that holds something up, however many videos wait for it.
// you: it waits for the person, because it is stuck (bad) or because it is done
const HOLDS = ['login', 'money', 'limit', 'quota'];
// What keeps the numbers of a platform from coming in. Without the internet that is one thing, not one per platform. again: a new sign-in helps, otherwise asking once more
const troubleOf = p => { const t = stateOf(p).trouble; return t && { p, kind: t.kind, again: t.kind === 'login' || t.kind === 'nochannel', text: t.kind === 'login' ? `${WANTS[p]} möchte, dass du dich neu ${S.phone ? 'am Mac ' : ''}anmeldest.` : t.text }; };
function netErrands() {
  const l = Object.keys(WANTS).map(troubleOf).filter(Boolean), off = l.filter(t => t.kind === 'offline'), one = (key, ps, bad) => ({ key: 'net ' + key, net: ps, bad, you: true, jobs: [], ready: [] });
  return [...l.filter(t => t.kind !== 'offline').map(t => one(t.p, [t.p], t)), ...(off.length ? [one('offline', off.map(t => t.p), off.length > 1 ? { ...off[0], text: `Keine Verbindung zu ${off.map(t => PLATFORMS[t.p].name).join(', ').replace(/, ([^,]*)$/, ' und $1')}.` } : off[0])] : [])];
}
function errands() {
  const by = new Map(), at = (key, o) => { if (!by.has(key)) by.set(key, { key, jobs: [], ...o }); return by.get(key); }; if (!canEngine()) return [];
  for (const j of S.jobs) {
    const i = j.item && item(j.item), x = isStuck(j) && j.error, svc = x && HOLDS.includes(x.kind) && SIGNS[x.service] && x.service; if (j.item && !i || j.kind === 'pots') continue; // the judging of ideas runs in silence
    (svc ? at(`${svc} ${x.kind}`, { svc, all: [] }) : at(`${j.item} ${j.step}`, { i, step: j.step })).jobs.push(j); if (svc && i) by.get(`${svc} ${x.kind}`).all.push(i);
  }
  return [...netErrands(), ...[...by.values()].map(g => { const l = g.jobs, bad = l.find(isStuck), busy = l.filter(isWorking), ready = l.filter(j => j.state === 'ready'); return { ...g, ...(g.all && { all: [...new Set(g.all)] }), bad, ready, now: busy.find(j => j.state === 'running') || busy[0], you: !!bad || !busy.length, done: (ready.length + busy.reduce((a, j) => a + (j.done || 0), 0)) / l.length }; })];
}
// Where an approval is given that a later step waits for
const gateStep = text => /Skript/.test(text) ? 'skript' : /Rohschnitt/.test(text) ? 'schnitt' : 'verpackung';
function openErrand({ i, step, jobs, svc, bad }) {
  if (svc) { openSheet({ type: 'connect', p: svc }); return; }
  if (jobs.some(j => j.state === 'ready')) please('jobs', 'seen', i ? i.id : null, step); if (bad?.error.kind === 'ok') step = gateStep(bad.error.text);
  if (!i) { go({ v: 'engine', part: enginePart(bad || jobs[0]) }, 'alle'); return; }
  const home = chan(homeOf(i)), tab = S.tab !== 'neu' && scoped().includes(i) ? S.tab : home?.open ? home.id : 'alle'; if (tab === S.tab) { openVideo(i.id, step); return; }
  const h = S.at[tab] ||= { v: 'start' }; if (h.v !== 'video') { h.back = h.v; h.backScroll = h.scroll; } go({ v: 'video', id: i.id, step: step || null }, tab);
}
// What a service wants, said as what there is to do
const wish = ({ svc, bad }) => ({ login: S.engine[svc]?.on || (svc === 'bilder' && S.images.on) ? `Zugang bei ${SERVICE[svc]} klären` : `${SERVICE[svc]} verbinden`, money: `Zahlung bei ${SERVICE[svc]} klären`, limit: `Monatslimit für ${SERVICE[svc]} anheben`, quota: `${SERVICE[svc]} ist aufgebraucht` })[bad.error.kind];
const Small = ({ i }) => html`<span class=${'thumb' + (i.kind === 'clip' ? ' v' : '')}><${Pic} i=${i} pos=${i.pos} /></span>`;
// The numbers of a platform do not come in. Asking once more happens here in the list, so one sees whether it helped
function NetErrand({ g, onGo }) {
  const { net, bad } = g, name = PLATFORMS[bad.p].name, busy = net.some(p => stateOf(p).busy) || (bad.again && !!S.asking), hit = () => { if (bad.again) { onGo(); renew(bad.p); } else net.forEach(p => zentrale.sync(p)); };
  return html`<li><button class="er er-net" disabled=${busy} onClick=${hit}><span class="who-i bad" style="--s:46px">${bad.kind === 'offline' && net.length > 1 ? html`<${Icon} n="warning-circle" s=${24} />` : html`<${Mark} p=${bad.p} s=${24} />`}</span><span class="er-t"><b>${bad.kind === 'offline' ? 'Zahlen gerade nicht erreichbar' : bad.again ? `Bei ${name} neu anmelden` : `Keine neuen Zahlen von ${name}`}</b><span>${bad.text}</span></span>${busy ? html`<i class="job-spin" />` : html`<span class="pill small">${bad.again ? 'Anmelden' : 'Noch einmal abrufen'}</span>`}</button></li>`;
}
function Errand({ g, onGo }) {
  if (g.net) return html`<${NetErrand} g=${g} onGo=${onGo} />`;
  const { i, now, bad, ready, jobs, svc } = g, j = bad || now || ready.at(-1), step = i && stepsOf(i).find(s => s.id === g.step)?.name, hit = () => { onGo(); openErrand(g); };
  if (svc) return html`<li><button class="er" onClick=${hit}><${Asker} p=${svc} s=${46} bad /><span class="er-t"><b>${wish(g)}</b><span>${bad.error.text}</span>
    ${g.all.length > 0 && html`<span class="er-all">${g.all.slice(0, 4).map(i => html`<${Small} key=${i.id} i=${i} />`)}<em>${g.all.length === 1 ? 'Ein Video wartet darauf' : `${g.all.length} Videos warten darauf`}</em></span>`}</span><span class="pill small">${bad.error.kind === 'login' && !S.engine[svc]?.on ? 'Verbinden' : 'Beheben'}</span></button></li>`;
  const what = i ? step && !j.title.toLowerCase().includes(step.toLowerCase()) ? `${step}: ${j.title}` : j.title : '', many = jobs.length > 1 && !bad && (now ? `${ready.length} von ${jobs.length}` : `${jobs.length}\u00a0mal`);
  const more = bad ? bad.error.text : now ? now.state === 'waiting' ? now.error?.text || 'Kommt gleich dran' : now.text : 'Fertig', does = bad ? bad.error.kind === 'ok' ? 'Freigeben' : 'Ansehen' : now ? null : 'Ansehen';
  return html`<li><button class="er" onClick=${hit}>${i ? html`<span class="er-pic"><${Small} i=${i} /><${Asker} step=${g.step} s=${24} /></span>` : html`<${Asker} s=${46} />`}
    <span class="er-t"><b>${i ? i.title : j.title}</b>${what && html`<span class=${'er-w st-' + g.step}>${what}</span>`}<span class=${bad ? 'er-bad' : now ? '' : 'er-ok'}>${!now && !bad && html`<${Icon} n="check-circle-fill" s=${15} />`}${[more, many].filter(Boolean).join(', ')}</span>${now && !bad && g.done > 0 && html`<span class=${'er-bar st-' + g.step} role="progressbar" aria-label="Fortschritt" aria-valuenow=${Math.round(g.done * 100)}><b style=${`width:${g.done * 100}%`} /></span>`}</span>
    ${does ? html`<span class=${'pill small' + (bad ? '' : ' ghost')}>${does}</span>` : html`<i class=${now.state === 'running' ? 'job-spin' : 'job-dot'} />`}</button></li>`;
}
// Stands above "Verbinden" only while there is something. It shows who wants something first, and how many do. The ring turns as long as something is worked on
function Errands({ hold }) {
  const l = errands(), asks = sorted(l.filter(g => g.bad), g => g.svc || g.net ? 0 : 1), done = l.filter(g => g.you && !g.bad), you = [...asks, ...done], busy = l.filter(g => !g.you), { open, by, close, flip, room } = usePop();
  const loose = here().v === 'engine' && l.some(g => !g.i && !g.svc && g.ready.length); useEffect(() => { if (loose) please('jobs', 'seen', null); }, [loose]);
  useEffect(() => { hold('list', open); return () => hold('list', false); }, [open]); useEffect(() => { if (!l.length && open) close(); }, [!l.length]); if (!l.length) return null;
  const says = [you.length && `${you.length} ${you.length > 1 ? 'warten' : 'wartet'} auf dich`, busy.length && `${busy.length} in Arbeit`].filter(Boolean).join(', '), top = you[0] || busy[0];
  return html`<div class="errands" ...${room}><button class="g g-jobs" ref=${by} aria-haspopup="dialog" aria-expanded=${open} aria-label=${says} title=${says} onClick=${flip}><span class=${'er-n' + (asks.length ? ' ask' : done.length ? ' ok' : '') + (busy.length ? ' busy' : '')}>${top.net ? html`<span class="who-i" style="--s:34px"><${Mark} p=${top.bad.p} s=${18} /></span>` : html`<${Asker} p=${top.svc} step=${top.step} s=${34} />`}<i>${you.length || busy.length}</i></span><span>${you.length ? 'Für dich' : 'In Arbeit'}</span></button><span class="sr" role="status">${says}</span>
    ${open && html`<${Pop} by=${by} side="right" label="In Arbeit" cls="er-pop" onClose=${() => close()}>${[['Braucht dich', asks, 'ask'], ['Fertig für dich', done, 'ok'], ['In Arbeit', busy, '']].map(([t, l, c]) => l.length > 0 && html`<section key=${t}><h3 class=${c}>${t}</h3><ul>${l.map(g => html`<${Errand} key=${g.key} g=${g} onGo=${() => close()} />`)}</ul></section>`)}</${Pop}>`}</div>`;
}

/* ---------- guide ---------- */

// id, name, sign in the bar of the iPhone (has a filled one beside it), sign in the guide and in the search
// Always the same list, whatever tab is open: the house, the place where things are made, and what is about all channels together
const SECTIONS = [['start', 'Start', 'house', 'nav-start'], ['make', 'Create', 'pencil-simple', 'nav-create'], ['plan', 'Plan', 'calendar-blank', 'nav-plan'], ['analyse', 'Analyse', 'chart-line-up', 'nav-analyse'], ['radar', 'Radar', 'binoculars', 'nav-radar'], ['engine', 'Engine', 'graduation-cap', 'nav-engine']];
// What the engine is taught stays on the Mac (teach.js)
const sectionsNow = () => SECTIONS.filter(s => s[0] !== 'engine' || canEngine());
// Which of them one is in. Create is the tab of an own channel, nobody else's channel is a section
let lastOwn = null; // the own channel one was at last, Create leads back there
const sectionNow = () => { const c = chan(S.tab), h = here(), v = h.v === 'video' ? h.back || 'start' : h.v; if (c?.own) lastOwn = c.id; return S.tab === 'neu' || (c && !c.own) ? null : c ? 'make' : v; };
const goSection = id => id === 'make' ? go({ v: 'start', shelf: null }, (ownOpen().find(c => c.id === (chan(S.tab)?.own ? S.tab : lastOwn)) || ownOpen()[0])?.id || 'neu') : go({ v: id }, 'alle');
// The guide is a narrow bar of signs. It unfolds over the page while the mouse is on it, while one walks through it with the Tab key, and as long as the list of errands hangs on it.
// Passing across does not open it, and leaving for a moment does not close it. All movement is in app.css and can turn round at any point, here is only decided whether
function useGuide() {
  const ref = useRef(), me = useRef({ why: {} }).current;
  me.hold ||= (why, on) => { me.why[why] = on; const open = Object.values(me.why).some(Boolean); if (open === me.open) return; me.open = open; clearTimeout(me.t); me.t = setTimeout(() => ref.current?.toggleAttribute('data-open', open), open ? 70 : 160); };
  useEffect(() => {
    // pointerover instead of enter and leave: the ground to move the window by begins right above, and there nothing may be told
    const { hold } = me, off = new AbortController(), on = (e, t, f) => e.addEventListener(t, f, { capture: true, passive: true, signal: off.signal }); let tab = false;
    on(document, 'pointerover', e => hold('mouse', ref.current.contains(e.target))); on(document.documentElement, 'pointerleave', e => { if (e.target === document.documentElement) hold('mouse', false); });
    // only whoever comes with the Tab key: a closed sheet also gives the focus back, and that opens nothing
    on(document, 'keydown', e => { tab = e.key === 'Tab'; }); on(document, 'pointerdown', () => { tab = false; });
    on(document, 'focusin', e => hold('keys', tab && ref.current.contains(e.target))); on(document, 'focusout', e => { if (!e.relatedTarget) hold('keys', false); });
    return () => { off.abort(); clearTimeout(me.t); };
  }, []);
  return [ref, me.hold];
}
function Guide() {
  const v = sectionNow(), [ref, hold] = useGuide();
  const btn = ([id, t, , ic]) => html`<button key=${id} class="g" aria-current=${v === id ? 'page' : null} onClick=${() => { if (v === id && here().v !== 'video' && !here().shelf) restoreScroll(0); else goSection(id); }}>
    <${Icon} n=${ic} s=${24} /><span>${t}</span></button>`;
  return html`<nav class=${'guide' + tintOf()} aria-label="Bereiche" ref=${ref}><i class="g-tone" aria-hidden="true" /><div class="g-lights" aria-hidden="true">${lights()}</div><div class="g-in">
    <${Lens} pick='[aria-current="page"]' at=${S.tab + v} />
    ${sectionsNow().map(btn)}
    <div class="g-end">${S.mode === 'demo' && html`<${Mode} />`}<${Errands} hold=${hold} /><${Renew} /><button class="g g-link" onClick=${() => MENU.connect()}><${Icon} n="nav-link" s=${24} /><span>Verbinden</span></button></div>
  </div></nav>`;
}

/* ---------- sheets and toast ---------- */

let sheetFrom = null;
function openSheet(s) { sheetFrom = document.activeElement; S.sheet = s; draw(); }
// back: the sheet one came from and returns to, with what was typed there. all: past the list of connections, which is only a way station
function closeSheet(all) { let s = S.sheet?.back; if (all === true) while (s?.type === 'connect') s = s.back; S.sheet = s || null; draw(); if (!S.sheet && sheetFrom?.isConnected) sheetFrom.focus?.(); }

// What it shows scrolls inside of it, so its corners stay whole. When one sheet follows another it does not jump, it grows or shrinks to the new size. bare: without a cross, for the search
function Sheet({ label, children, cls = '', bare }) {
  const ref = useRef(), was = useRef({}).current, list = S.sheet?.back?.type === 'connect';
  useEffect(() => { const s = ref.current; if (!s.contains(document.activeElement)) (s.querySelector('[data-focus]') || s).focus({ preventScroll: true }); }, [label]);
  useLayoutEffect(() => {
    const el = ref.current, other = was.label && was.label !== label; if (other) was.run?.cancel(); const w = el.offsetWidth, h = el.offsetHeight;
    if (other && !calm.matches && (w !== was.w || h !== was.h)) { const o = { duration: 460, easing: 'cubic-bezier(.32, .72, 0, 1)' }; was.run = el.animate([{ width: was.w + 'px', height: was.h + 'px' }, { width: w + 'px', height: h + 'px' }], o); el.firstElementChild.animate([{ width: w + 'px', marginLeft: (was.w - w) / 2 + 'px' }, { width: w + 'px', marginLeft: 0 }], o); }
    Object.assign(was, { label, w, h });
  });
  const trap = e => {
    if (e.key === 'Escape') { e.stopPropagation(); closeSheet(); }
    if (e.key !== 'Tab') return;
    const f = [...ref.current.querySelectorAll('button,input,textarea,select,a[href]')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  };
  return html`<div class="veil" onMouseDown=${e => { if (e.target === e.currentTarget) closeSheet(); }}><div class=${`sheet ${cls}${list ? ' deep' : ''}`} role="dialog" aria-modal="true" aria-label=${label} tabindex="-1" ref=${ref} onKeyDown=${trap}><div class="sheet-in" key=${label}>${children}</div>
    ${list && html`<button type="button" class="sheet-b" onClick=${() => closeSheet()}><${Icon} n="caret-left" s=${16} />Verbindungen</button>`}${!bare && html`<button type="button" class="sheet-x" aria-label="Schließen" title="Schließen ( Esc )" onClick=${() => closeSheet(true)}><${Icon} n="x" s=${15} /></button>`}</div></div>`;
}
// The disc with the sign of a place. It is of metal as soon as the connection stands
const Medal = ({ on, children }) => html`<span class=${'medal' + (on ? ' on' : '')} aria-hidden="true">${children}</span>`;

function SearchSheet() {
  const [q, setQ] = useState(''), [k, setK] = useState(0), t = q.trim().toLowerCase();
  const hit = s => s.toLowerCase().includes(t);
  const list = [
    ...D().items.filter(i => t ? hit(i.title) || i.titles?.some(hit) || hit(Secs.scriptOf(i)) : i.state === 'work').sort((a, b) => hit(b.title) - hit(a.title)).map(i => ({ key: i.id, i, run: () => openVideo(i.id) })),
    ...D().channels.filter(c => t ? hit(c.name) || hit(PLATFORMS[c.p].name) || hit(c.handle || '') : c.open).map(c => ({ key: 'c' + c.id, c, run: () => { c.open = true; saveChannels(); go({ v: 'start' }, c.id); } })),
    ...(t ? sectionsNow().filter(s => hit(s[1])).map(s => ({ key: s[0], s, run: () => goSection(s[0]) })) : []),
  ].slice(0, 8);
  const keys = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setK(x => (x + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % (list.length || 1)); }
    if (e.key === 'Enter' && list[k]) { e.preventDefault(); list[k].run(); }
  };
  return html`<${Sheet} label="Suchen" cls="search-sheet" bare>
    <div class="search-top"><${Icon} n="magnifying-glass" s=${24} /><label class="sr" for="find">Videos, Kanäle und Skripte durchsuchen</label><input id="find" data-focus autocomplete="off" placeholder="Videos, Kanäle, Skripte" value=${q} onInput=${e => { setQ(e.currentTarget.value); setK(0); }} onKeyDown=${keys} /></div>
    <ul>${list.map((r, n) => html`<li key=${r.key}><button class=${n === k ? 'on' : ''} onMouseMove=${() => n !== k && setK(n)} onClick=${r.run}>
      ${r.i ? html`<span class=${'thumb' + (r.i.kind === 'clip' ? ' v' : '')}><${Pic} i=${r.i} pos=${r.i.pos} /></span><span class="r-t">${r.i.title}</span><span class="r-s">${{ idea: 'Idee', work: stepNow(r.i)?.name || 'Bereit', online: 'Online' }[r.i.state]}</span>`
      : r.c ? html`<span class="r-ic"><${Mark} p=${r.c.p} s=${20} /></span><span class="r-t">${r.c.own ? PLATFORMS[r.c.p].name : r.c.name}</span><span class="r-s">${r.c.open ? 'Tab' : 'Geschlossen'}</span>`
      : html`<span class="r-ic"><${Icon} n=${r.s[3]} s=${20} /></span><span class="r-t">${r.s[1]}</span><span class="r-s">Bereich</span>`}
    </button></li>`)}</ul>
    ${t && !list.length && html`<p class="none">Nichts gefunden für „${q.trim()}“.</p>`}
  </${Sheet}>`;
}

// A newer version has been fetched. It starts with the app, or at once.
const Newer = () => S.waits && html`<div class="newer" role="status"><span><b>Neue Fassung bereit</b>${S.waits.notes?.[0] ? ' ' + S.waits.notes[0] : ''}</span><button class="pill small" onClick=${() => { own.flush(); zentrale.restart(); }}>Neu starten</button><button class="newer-x" aria-label="Später" title="Später, sie kommt mit dem nächsten Start" onClick=${() => { S.waits = null; draw(); }}><${Icon} n="x" s=${14} /></button></div>`;
const Toast = () => S.toast && html`<div class="toast" role="status"><span>${S.toast.text}</span>${S.toast.undo && html`<button onClick=${() => { const u = S.toast.undo; S.toast = null; u(); draw(); }}>Rückgängig</button>`}</div>`;
