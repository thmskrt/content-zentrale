// Plan and Analyse. The front pages of the tabs live in home.js, create.js and radar.js, the closer figures in stats.js.

// The next one first. What is TBD follows, the furthest along in front, then the newest
const wayOf = i => stepsOf(i).reduce((a, s) => a + s.w * share(i, s.id), 0);
const byWay = l => sorted(sorted(l, i => i.made || '', true), wayOf, true);
const byDate = l => sorted(byWay(l), i => nextPost(i)?.at || '9');
const byNew = l => sorted(l, i => nextPost(i)?.at || '', true);

/* ---------- Start ---------- */

// Section 'start' is the front page of a tab. The house tab only shows (home.js), a channel of one's own is where things are made (create.js), a watched one lists its videos (radar.js)
function Start() {
  const c = chan(S.tab);
  if (c && !c.own) return html`<${Watched} c=${c} />`;
  if (S.mode === 'own' && S.own.state !== 'ok') return html`<${Waiting} />`;
  return c ? html`<${Create} key=${c.id} c=${c} />` : html`<${Home} />`;
}
const Waiting = () => html`<div class="page"><p class="wait" role="status">${{ load: '', idle: '', lost: 'Deine Einträge ließen sich nicht lesen. Bitte starte die Zentrale neu.' }[S.own.state]}</p></div>`;

/* ---------- Plan ---------- */

// One month for all own channels. What comes out on the same day under one title is one entry, however many platforms it goes to.
// What is being dragged: { i, chs: its places, at: the date they have or null }
let dragPost = null;
const placeAt = (i, ch) => i.posts.find(p => p.ch === ch)?.at || null;
// Gives places of a video another date, or none. to: the date, or what says it for a place. The one that was just moved keeps the focus, wherever it stands now
function moveTo(i, chs, to) {
  const dates = new Map(), of = typeof to === 'function' ? to : () => to; for (const ch of chs) { const d = of(ch); dates.set(d, [...dates.get(d) || [], ch]); }
  if (chs.every(ch => placeAt(i, ch) === of(ch))) return; let undo; const first = of(chs[0]);
  act(() => { const l = [...dates].map(([d, chs]) => setDate(i, chs, d)); undo = () => l.reverse().forEach(f => f()); }, 'move', () => { if (document.activeElement === document.body) document.querySelector(`.plan [data-card="${CSS.escape(i.id)}"] .termin-b`)?.focus({ preventScroll: true }); });
  toast(`${i.title}: ${first ? fFull(first) : 'TBD'}`, () => undo());
}
const dragged = (i, chs, at) => ({
  onDragStart: e => { dragPost = { i, chs, at }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', i.title); const plan = e.currentTarget.closest('.plan'), group = plan.querySelector('.tbd'), top = document.getElementById('main').getBoundingClientRect().top, hid = !(group?.getBoundingClientRect().bottom > top + 60); setTimeout(() => { if (!dragPost) return; plan.classList.add('drags'); if (at && hid) plan.classList.add('taking'); }); }, // later: what changes under the pointer at once ends the drag
  onDragEnd: () => { dragPost = null; document.querySelector('.plan.drags')?.classList.remove('drags', 'taking'); document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); },
});
const takes = fits => e => { if (dragPost && fits(dragPost)) { e.preventDefault(); e.currentTarget.classList.add('over'); } };
const drop = (fits, put) => ({
  onDragEnter: takes(fits), onDragOver: takes(fits),
  onDragLeave: e => { const b = e.currentTarget.getBoundingClientRect(); if (e.clientX <= b.left || e.clientX >= b.right || e.clientY <= b.top || e.clientY >= b.bottom) e.currentTarget.classList.remove('over'); }, // only when the pointer is really out: a child it crosses says the same
  onDrop: e => { e.preventDefault(); e.currentTarget.classList.remove('over'); const x = dragPost; dragPost = null; document.querySelector('.plan.drags')?.classList.remove('drags', 'taking'); if (x && fits(x)) put(x); },
});
// Another day, every place keeps its hour
const dropOn = d => drop(() => d >= TODAY, ({ i, chs }) => moveTo(i, chs, ch => iso(at(d, placeAt(i, ch)?.slice(11, 16) || hourOf(i.kind)))));
const dropTbd = drop(x => !!x.at, ({ i, chs }) => moveTo(i, chs, null));

// The title opens the video, the hour is the way to another date. named: only one of a kind may carry the name of a page transition
function Entry({ i, ps, named = true }) {
  const busy = i.state !== 'online', chs = ps.map(p => p.ch), at = ps[0].at;
  return html`<article class=${`ev${i.kind === 'clip' ? ' v' : ''}${busy ? '' : ' done'}`} data-card=${i.id} draggable=${busy} style=${named ? `view-transition-name:ev-${i.id}-${chs[0]}` : null} ...${busy ? dragged(i, chs, at) : {}}>
    <span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span>
    <div class="ev-t"><button class="ev-hit" title=${i.title} onClick=${() => openVideo(i.id, null, null)}>${i.title}</button>
      <div class="ev-m">${busy ? html`<${Termin} at=${at} ch=${chs[0]} kind=${i.kind} label=${`Termin für „${i.title}“`} onPick=${to => moveTo(i, chs, to)}>${fTime(at)}</${Termin}>` : html`<span>${fTime(at)}</span>`}<${Glyphs} posts=${ps} /></div></div>
  </article>`;
}

// What has no date yet, the furthest along in front. An idea only when it already has a place, the others stand in their own shelf.
// A clip that has a date on one platform and none on the other stands here for the other
function tbdIn(rows) {
  const ids = new Set(rows.map(r => r.id)), l = D().items.filter(i => i.state === 'work' || (i.state === 'idea' && i.posts.length));
  return byWay(l).map(i => ({ i, chs: (i.posts.length ? i.posts.filter(p => !p.at).map(p => p.ch) : [homeOf(i)]).filter(ch => ids.has(ch)) })).filter(x => x.chs.length);
}
function Tbd({ rows }) {
  const all = tbdIn(rows), [list, end] = useSome('tbd', all, 12);
  return html`${all.length > 0 && html`<section class="tbd" aria-label="Noch ohne Termin" ...${dropTbd}><header><h2>TBD</h2><span>${all.length}</span></header><${Rail} cls="tbds">
      ${list.map(({ i, chs }) => html`<article key=${i.id} class=${'tb' + (i.kind === 'clip' ? ' v' : '')} data-card=${i.id} draggable style=${`view-transition-name:ev-${i.id}-${chs[0]}`} ...${dragged(i, chs, null)}>
        <span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span>
        <div class="ev-t"><button class="ev-hit" title=${i.title} onClick=${() => openVideo(i.id, null, null)}>${i.title}</button><div class="ev-m"><${Glyphs} posts=${chs.map(ch => ({ ch }))} /><span>${stepNow(i)?.name || 'Bereit'}</span></div></div>
        <${Termin} at=${null} ch=${chs[0]} kind=${i.kind} label=${`Termin für „${i.title}“`} onPick=${to => moveTo(i, chs, to)}><${Icon} n="calendar-blank" s=${17} /></${Termin}>
      </article>`)}${end}</${Rail}></section>`}
    <div class="tbd-zone" aria-hidden="true" ...${dropTbd}>TBD</div>`;
}
const fMonth = df({ month: 'long' }), fWd = df({ weekday: 'short' });
// Something new on this day. Without a channel the sheet asks for whom
const addAt = (ch, d) => openSheet({ type: 'create', ch, date: iso(at(d, hourOf(!ch || PLATFORMS[chan(ch).p].wide ? 'long' : 'clip'))) });
const addFree = ({ chs, at }) => openSheet({ type: 'create', ch: chs.length === 1 ? chs[0] : null, to: chs[0], date: at });

// How often something comes out on each channel, how far this week is, and where the rhythm leaves the next place free
function Takt({ rows, posts }) {
  const { open, by, close, flip, room } = usePop(), mon = addDays(TODAY, -((TODAY.getDay() + 6) % 7)), end = +addDays(mon, 7);
  // the rhythm counts what the channel lives on: videos on YouTube, clips elsewhere
  const have = c => posts.filter(({ i, p }) => p.ch === c.id && +midnight(p.at) >= +mon && +midnight(p.at) < end && (i.kind === 'long') === !!PLATFORMS[c.p].wide).length;
  return html`<span class="takt" ...${room}><button type="button" class="takt-b" ref=${by} aria-haspopup="dialog" aria-expanded=${open} aria-label=${`Diese Woche: ${rows.map(c => `${tabName(c)} ${have(c)} von ${c.takt}`).join(', ')}`} onClick=${flip}><em>Diese Woche</em>${rows.map(c => html`<span key=${c.id}><${Mark} p=${c.p} s=${15} />${have(c)}/${c.takt}</span>`)}</button>
    ${open && html`<${Pop} by=${by} label="Takt" cls="takt-pop" onClose=${() => close()}><ul>${rows.map(c => { const free = freeSlot(c.id), n = have(c), what = k => PLATFORMS[c.p].wide ? k > 1 ? 'Videos' : 'Video' : k > 1 ? 'Clips' : 'Clip'; return html`<li key=${c.id}><${Face} c=${c} s=${38} /><div><b>${tabName(c)}</b><span>${n} von ${c.takt} diese Woche</span></div>
      <label><span class="sr">Videos pro Woche auf ${PLATFORMS[c.p].name}</span><select value=${c.takt} onChange=${e => { c.takt = +e.currentTarget.value; saveChannels(); draw(); }}>${[1, 2, 3, 4, 5, 6, 7].map(k => html`<option value=${k}>${k} ${what(k)} pro Woche</option>`)}</select></label>
      <button type="button" class="mo-offer" onClick=${() => { close(); addFree({ chs: [c.id], at: free }); }}><b>Nächster freier Platz</b><span>${when(free, true)}</span></button></li>`; })}</ul></${Pop}>`}</span>`;
}

// The entries of a day that do not fit any more
function Rest({ d, list, n }) {
  const { open, by, close, flip, room } = usePop();
  return html`<div class="ev-more" ...${room}><button type="button" ref=${by} aria-haspopup="dialog" aria-expanded=${open} aria-label=${`${n} weitere am ${fFull(d)}`} onClick=${flip}>+${n} weitere</button>
    ${open && html`<${Pop} by=${by} label=${fFull(d)} cls="day-pop" onClose=${() => close()}><h3>${fFull(d)}</h3>${list.map(x => html`<${Entry} key=${x.i.id} ...${x} named=${false} />`)}</${Pop}>`}</div>`;
}

// How high an entry is, the space between two, and what the number of the day takes. The page gives all weeks the same height, a full day says how many more there are
const EV = { h: 34, gap: 3, top: 36, more: 20 };
function Plan() {
  if (S.mode === 'own' && S.own.state !== 'ok') return html`<${Waiting} />`;
  const h = here(), off = h.month || 0, rows = ownOpen(), ids = new Set(rows.map(r => r.id)), [ref, width] = useWidth(), [high, setHigh] = useState(0);
  const first = new Date(TODAY.getFullYear(), TODAY.getMonth() + off, 1), lead = (first.getDay() + 6) % 7, count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), days = [...Array(Math.ceil((lead + count) / 7) * 7)].map((_, k) => addDays(first, k - lead));
  const posts = D().items.flatMap(i => i.posts.filter(p => p.at && ids.has(p.ch)).map(p => ({ i, p }))), byDay = new Map();
  for (const { i, p } of posts) { const d = +midnight(p.at); if (!byDay.has(d)) byDay.set(d, new Map()); const l = byDay.get(d); if (l.has(i)) l.get(i).push(p); else l.set(i, [p]); }
  const on = d => sorted([...byDay.get(+d) || []].map(([i, ps]) => ({ i, ps: sorted(ps, p => p.at) })), x => x.ps[0].at);
  // The next places the rhythm leaves free are shown as such, so an empty month says where to begin. Nothing is set there by itself
  const free = new Map(); for (const r of rows) { const a = freeSlot(r.id), d = +midnight(a), x = free.get(d); if (!x) free.set(d, { chs: [r.id], at: a }); else { x.chs.push(r.id); if (a < x.at) x.at = a; } }
  const freeAt = x => html`<button type="button" class="free" aria-label=${`Nächster freier Platz, ${when(x.at, true)}`} onClick=${() => addFree(x)}><${Glyphs} posts=${x.chs.map(ch => ({ ch }))} /><span>Frei</span></button>`;
  const agenda = width > 0 && width < 640, move = d => act(() => { h.month = off + d; }, 'move'), other = d => d.getMonth() !== first.getMonth();
  useLayoutEffect(() => { const e = ref.current?.querySelector('.cell'); if (!e) return; const look = () => setHigh(e.clientHeight), o = new ResizeObserver(look); look(); o.observe(e); return () => o.disconnect(); }, [agenda, width > 0, days.length]);
  const fits = Math.max(1, Math.floor((high - EV.top + EV.gap) / (EV.h + EV.gap))), some = Math.max(1, Math.floor((high - EV.top - EV.more) / (EV.h + EV.gap)));
  const cls = d => `${+d === +TODAY ? ' today' : d < TODAY ? ' past' : ''}${other(d) ? ' other' : ''}`;
  let body = null;
  if (agenda) { const l = days.filter(d => !other(d) && (byDay.has(+d) || free.has(+d) || +d === +TODAY)); body = html`<ol class="agenda">${l.map(d => html`<li key=${+d} class=${cls(d).trim()}>
      <div class="ag-d"><span>${fWd(d)}</span><b>${d.getDate()}</b></div>
      <div class="ag-l">${on(d).map(x => html`<${Entry} key=${x.i.id} ...${x} />`)}${free.has(+d) && freeAt(free.get(+d))}${+d === +TODAY && !byDay.has(+d) && !free.has(+d) && html`<p>Heute kommt nichts.</p>`}</div></li>`)}</ol>${!l.length && html`<p class="ag-none">In diesem Monat ist noch nichts geplant.</p>`}`; }
  else if (width) body = html`<div class="wds" aria-hidden="true">${days.slice(0, 7).map(d => html`<span>${fWd(d)}</span>`)}</div>
    <div class="month" style=${`--eh:${EV.h}px`}>${days.map(d => { const l = on(d), all = l.length <= fits, show = all ? l : l.slice(0, some), x = free.get(+d); return html`<div key=${+d} class=${'cell' + cls(d)} data-day=${iso(d).slice(0, 10)} ...${dropOn(d)}>
      <header><time class="dn" datetime=${iso(d).slice(0, 10)}>${d.getDate()}${d.getDate() === 1 ? html`<i>${df({ month: 'short' })(d)}</i>` : ''}</time>${d >= TODAY && html`<button class="cell-add" aria-label=${`Am ${fFull(d)} etwas planen`} title="Etwas planen" onClick=${() => addAt(null, d)}><${Icon} n="plus" s=${15} /></button>`}</header>
      ${show.map(x => html`<${Entry} key=${x.i.id} ...${x} />`)}${!all && html`<${Rest} d=${d} list=${l} n=${l.length - some} />`}${x && l.length < fits && freeAt(x)}</div>`; })}</div>`;
  return html`<div class="page plan"><header class="page-head"><h1>${fMonth(first)} <span>${first.getFullYear()}</span></h1><div class="pager">
      ${rows.length > 0 && html`<${Takt} rows=${rows} posts=${posts} />`}${off !== 0 && html`<button class="pill ghost" onClick=${() => move(-off)}>Heute</button>`}
      <button class="round" aria-label="Voriger Monat" onClick=${() => move(-1)}><${Icon} n="caret-left" s=${20} /></button><button class="round" aria-label="Nächster Monat" onClick=${() => move(1)}><${Icon} n="caret-right" s=${20} /></button>
      ${agenda && html`<button class="round" aria-label="Etwas planen" onClick=${() => openSheet({ type: 'create', date: null, kind: rows.some(r => PLATFORMS[r.p].wide) ? 'long' : 'clip' })}><${Icon} n="plus" s=${20} /></button>`}</div></header>
    <${Tbd} rows=${rows} /><div class="cal" ref=${ref}>${body}</div></div>`;
}

/* ---------- Analyse ---------- */

const RANGES = [[7, '7 Tage'], [30, '30 Tage'], [90, '90 Tage'], [0, 'Alles']];
const pct = v => nf1.format(v) + ' %';
const METRICS = {
  wide: [
    { id: 'views', name: 'Aufrufe', fmt: num },
    { id: 'hours', name: 'Wiedergabezeit', fmt: v => num(v) + ' Std.', total: true, goal: 'hours', unit: 'Stunden' },
    { id: 'fans', name: 'Abos', fmt: num, total: true, goal: 'fans', unit: 'Abos' },
    { id: 'ctr', name: 'Klickrate', fmt: pct, rate: true },
  ],
  clip: [
    { id: 'short', name: 'Aufrufe', fmt: num },
    { id: 'fans', name: 'Follower', fmt: num, total: true, unit: 'Follower' },
    { id: 'likes', name: 'Likes', fmt: num },
  ],
};
const sumOf = (rows, k) => rows.reduce((a, r) => a + r[k], 0), tally = l => l.reduce((a, b) => a + b, 0);
const rateOf = rows => sumOf(rows, 'shown') ? sumOf(rows, 'clicks') / sumOf(rows, 'shown') * 100 : 0;

// One page for all own channels. The title is the switch: everything together, or a single one (here().ch). Whoever comes from elsewhere brings it along: go({ v: 'analyse' }, id)
function Analyse() {
  if (S.mode === 'own' && S.own.state !== 'ok') return html`<${Waiting} />`;
  const list = ownOpen(), c = list.find(x => x.id === here().ch) || null, mine = S.mode === 'own', bare = mine && nothingYet(c ? [c] : list);
  return html`<div class=${'page analyse' + (c ? ' on-' + c.p : '')}><header class="page-head"><h1><${ChanPick} c=${c} list=${list} /></h1></header>
    ${!c ? html`<${Totals} />` : mine ? html`<${Mine} key=${c.id} c=${c} />` : html`<${Numbers} key=${c.id} c=${c} />`}
    ${!bare && (!c || !mine || c.p !== 'yt' || isLive(c) || D().log.some(l => l.ch === c.id)) && html`<${Second} key=${'s' + c?.id} c=${c} />`}
    ${c && mine && html`<${Every} key=${'e' + c.id} c=${c} /><${Viewers} key=${'v' + c.id} c=${c} />`}</div>`;
}
const lookAt = id => { if (here().ch !== id) act(() => { here().ch = id; }, 'move', () => restoreScroll(0)); };
function ChanPick({ c, list }) {
  const { open, by, close, flip, room } = usePop(), pick = id => { close(true); lookAt(id); };
  const keys = e => { const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!n) return; e.preventDefault(); const l = [...e.currentTarget.querySelectorAll('button')]; l[(l.indexOf(document.activeElement) + n + l.length) % l.length].focus(); };
  if (!list.length) return 'Analyse';
  const row = (x, sign, name, more) => html`<li key=${x?.id || 'alle'}><button type="button" aria-pressed=${c === x} data-first=${c === x} onClick=${() => pick(x?.id || null)}>${sign}<span><b>${name}</b>${more && html`<em>${more}</em>`}</span>${c === x && html`<${Icon} n="check" s=${16} />`}</button></li>`;
  return html`<span class="chan-pick" ...${room}><button type="button" ref=${by} class="chan-b" aria-haspopup="dialog" aria-expanded=${open} aria-label=${`Kanal wählen, jetzt ${c ? tabName(c) : 'alle Kanäle'}`} onClick=${flip}>${c && html`<${Face} c=${c} s=${46} />`}<span>${c ? tabName(c) : 'Alle Kanäle'}</span><${Icon} n="caret-down" s=${24} /></button>
    ${open && html`<${Pop} by=${by} label="Kanal wählen" cls="chan-pop" onClose=${() => close()}><ul onKeyDown=${keys}>${row(null, html`<span class="chan-all" aria-hidden="true">${list.slice(0, 4).map(x => html`<${Mark} key=${x.id} p=${x.p} s=${15} />`)}</span>`, 'Alle Kanäle')}
      ${list.map(x => row(x, html`<${Face} c=${x} s=${38} />`, PLATFORMS[x.p].name, x.name))}</ul></${Pop}>`}</span>`;
}
const RangePick = () => { const h = here(); return html`<${Seg} label="Zeitraum" value=${h.range ?? 30} options=${RANGES} onPick=${v => { h.range = v; draw(); }} />`; };

// Shorts and click rate only appear once there is something to show
const metricsOf = (c, all) => { const l = METRICS[PLATFORMS[c.p].wide ? 'wide' : 'clip']; return isLive(c) ? [...l.filter(m => m.id !== 'ctr' || sumOf(all, 'shown')), ...(PLATFORMS[c.p].wide && sumOf(all, 'short') ? [{ id: 'short', name: 'Shorts', fmt: num }] : [])] : l; };

// One channel: the numbers are the switch for the curve below
function Numbers({ c }) {
  const h = here(), all = seriesOf(c), list = metricsOf(c, all), m = list.find(x => x.id === h.metric) || list[0];
  const n = h.range ?? 30, len = n && n < all.length ? n : all.length, from = all.length - len, rows = all.slice(from), before = n && from > 0 ? all.slice(Math.max(0, from - len), from) : [];
  const full = before.length === len;
  const facts = list.map(x => {
    if (x.total) { const add = sumOf(rows, x.id); return [x.id, x.name, x.fmt(x.id === 'fans' && isLive(c) ? c.fans : sumOf(all, x.id)), len < all.length && `${add < 0 ? '−' : '+'}${num(Math.abs(add))} in ${len} Tagen`]; }
    if (x.rate) return [x.id, x.name, x.fmt(rateOf(rows)), full && `davor ${x.fmt(rateOf(before))}`];
    const a = sumOf(rows, x.id), b = sumOf(before, x.id); return [x.id, x.name, x.fmt(a), full && b ? `davor ${x.fmt(b)}` : null];
  });
  // running total for goals, seven-day average for rates, single days for the rest
  // TikTok and Instagram tell no past, there the count starts with what was there on the first day
  let acc = m.id === 'fans' && netOf(c) ? c.fans - sumOf(rows, 'fans') : sumOf(all.slice(0, from), m.id);
  const data = rows.map((r, k) => m.total ? { d: r.d, v: acc += r[m.id] } : m.rate ? { d: r.d, v: rateOf(all.slice(Math.max(0, from + k - 6), from + k + 1)) } : { d: r.d, v: r[m.id], ...(full && { p: before[k][m.id] }) });
  if (m.rate) while (data.length > 1 && !data[0].v) data.shift(); // nothing measured yet
  const target = m.goal && c.goals?.[m.goal]; let goal = null;
  if (target) {
    const lastV = data.at(-1).v, pace = sumOf(all.slice(-14), m.id) / Math.min(14, all.length), left = pace > 0 ? Math.ceil((target - lastV) / pace) : Infinity;
    goal = lastV >= target ? { v: target, label: `${num(target)} ${m.unit} erreicht` } : { v: target, at: left < Math.max(45, len * 1.6) ? addDays(rows.at(-1).d, left) : null, label: left < 400 ? `${num(target)} ${m.unit}, im jetzigen Tempo am ${fDate(addDays(rows.at(-1).d, left))}` : `${num(target)} ${m.unit}` };
  }
  const kind = PLATFORMS[c.p].wide ? 'long' : 'clip';
  const marks = kind === 'long' ? scoped(c.id).filter(i => i.state === 'online' && i.kind === kind && nextPost(i, c.id) && midnight(nextPost(i, c.id).at) >= rows[0].d && midnight(nextPost(i, c.id).at) <= rows.at(-1).d).map(i => ({ i, d: midnight(nextPost(i, c.id).at) })) : [];
  return html`<section class="block"><${ChartFrame} head=${html`<${Facts} label="Kennzahl" list=${facts} on=${m.id} onPick=${id => { h.metric = id; draw(); }} />`} side=${html`<${RangePick} />`} table=${{ head: ['Tag', m.name, ...(full && !m.total && !m.rate ? ['Zeitraum davor'] : [])], rows: [...data].reverse().map(r => [fDay(r.d), m.fmt(r.v), ...(r.p != null ? [m.fmt(r.p)] : [])]) }}>
    <${LineChart} key=${c.id + m.id + n} rows=${data} fmt=${m.fmt} prev=${full && !m.total && !m.rate ? 'Davor' : null} marks=${marks} goal=${goal} label=${`${m.name} pro Tag, ${PLATFORMS[c.p].name}`} />
  </${ChartFrame}></section>`;
}

// Nothing to draw yet. The frame stands all the same, with what is known, and shows the weeks the curve is going to fill
function Blank({ c, facts, title, children }) {
  const n = 28, tab = c?.id || 'alle', soon = scoped(tab).map(i => ({ i, p: i.state !== 'online' && nextPost(i, tab) })).filter(x => x.p && dayDiff(x.p.at) >= 0 && dayDiff(x.p.at) <= n);
  return html`<section class="block"><figure class="chart"><figcaption><div class="facts">${facts.map(([t, v, sub], k) => html`<div key=${t} class=${'fact' + (k ? ' low' : '')}><span>${t}</span><b>${v}</b><em>${sub || ' '}</em></div>`)}</div></figcaption>
    <div class="plot blank"><div class="blank-say"><h2>${title}</h2>${children}</div><div class="blank-x"><span class="sum-wait" aria-hidden="true" />${soon.map(({ i, p }) => html`<button key=${i.id} class="mark" style=${`left:${dayDiff(p.at) / n * 100}%`} aria-label=${`${i.title}, geplant für den ${fDate(p.at)}`} onClick=${() => openVideo(i.id)}><${Pic} i=${i} /></button>`)}
      <p aria-hidden="true">${[0, 7, 14, 21, 28].map(d => html`<span key=${d}>${d ? fShort(addDays(TODAY, d)) : 'Heute'}</span>`)}</p></div></div></figure></section>`;
}

// Nothing is online and nobody has watched anything: a chart would only show a line at zero
const onlineOn = l => D().items.filter(i => i.state === 'online' && i.posts.some(p => l.some(c => c.id === p.ch)));
const countedOn = l => tally(onlineOn(l).flatMap(i => i.posts.filter(p => l.some(c => c.id === p.ch)).map(p => +p.views || 0)));
const nothingYet = l => !onlineOn(l).length && !D().log.some(o => l.some(c => c.id === o.ch)) && !l.some(c => seriesOf(c).some(r => r.views || r.short || r.hours || r.likes || r.fans));
// Then the page says what is going to stand here and when, true to what the platforms tell and from how many videos on something is drawn. c: one channel, own: all of them
function Dawn({ c, own, facts }) {
  const l = c ? [c] : own, on = l.some(isLive), tab = c?.id || 'alle', next = sorted(scoped(tab).filter(i => i.state !== 'online' && l.some(x => nextPost(i, x.id)?.at > iso(new Date()))), i => nextPost(i, tab).at)[0], fans = tally(l.map(x => x.fans || 0)), wide = c && PLATFORMS[c.p].wide;
  const says = facts || [['Aufrufe', '0'], ...(l.some(x => x.fans != null) ? [['Abos und Follower', num(fans)]] : [])];
  const steps = [
    next ? ['Dein erstes Video', html`<button class="dawn-v" data-card=${next.id} onClick=${e => openVideo(next.id, null, e.currentTarget)}><span class=${'thumb' + (next.kind === 'clip' ? ' v' : '')}><${Pic} i=${next} pos=${next.pos} /></span><span><b>${next.title}</b>${when(nextPost(next, tab).at, true)}</span></button>`] : ['Dein erstes Video', 'Sobald es online ist, wird mitgezählt.'],
    !c ? ['Zwei bis drei Tage danach', 'Aufrufe pro Tag, alle Kanäle übereinander.'] : wide ? ['Zwei bis drei Tage danach', 'Aufrufe und Wiedergabezeit pro Tag, und wie man dich gefunden hat.'] : ['Zwei Tage danach', 'Aufrufe, Follower und Likes als Kurve.'],
    !c ? ['Ab zwei Clips auf mehreren Kanälen', 'Derselbe Clip im Vergleich, Kanal für Kanal.'] : wide ? ['Ab drei Videos', 'Welche angeklickt und welche zu Ende geschaut werden.'] : ['Ab zwei Clips', 'Alle Clips in einer Tabelle, geordnet nach dem, was du wissen willst.'],
  ];
  return html`<section class="dawn-a"><div class="dawn-top"><div><h2>${on ? 'Noch nichts zu messen.' : 'Noch ist kein Kanal verbunden.'}</h2><p>${on ? 'Mit deinem ersten Video füllt sich diese Seite von selbst.' : 'Verbinde einen, dann füllt sich diese Seite mit deinem ersten Video von selbst.'}</p></div>
      ${on && html`<dl class="dawn-f">${says.map(([t, v, sub]) => html`<div key=${t}><dt>${t}</dt><dd>${v}</dd>${sub && html`<dd class="tile-s">${sub}</dd>`}</div>`)}</dl>`}</div>
    <ol>${steps.map(([t, x], k) => html`<li key=${k}><i class=${k ? '' : 'now'} aria-hidden="true" /><h3>${t}</h3>${typeof x === 'string' ? html`<p>${x}</p>` : x}</li>`)}</ol>
    ${!on ? html`<button class="pill" onClick=${() => openSheet({ type: 'connect', p: c && WANTS[c.p] ? c.p : undefined })}>Verbinden</button>` : !next && html`<button class="pill" onClick=${() => c ? go({ v: 'start' }, c.id) : goSection('make')}>Erstes Video anlegen</button>`}</section>`;
}

// All channels: their sum, and beside it what each place brought. Each of these is the way into that channel
function Totals() {
  const h = here(), [lit, setLit] = useState(null), n = h.range ?? 30, own = ownOpen();
  const sets = own.flatMap(c => { const s = seriesOf(c); return PLATFORMS[c.p].wide ? [{ id: c.id, c, name: PLATFORMS[c.p].name, k: 'views', s }, { id: c.id + '-s', c, name: PLATFORMS[c.p].clip, k: 'short', s }] : [{ id: c.id, c, name: PLATFORMS[c.p].name, k: 'short', s }]; }).filter(x => x.s.length > 1);
  if (!own.length) return html`<p class="wait">Öffne einen eigenen Kanal, um Zahlen zu sehen.</p>`;
  if (S.mode === 'own' && nothingYet(own)) return html`<${Dawn} own=${own} />`;
  if (!sets.length) return own.some(isLive) ? html`<${Blank} facts=${[['Aufrufe', num(countedOn(own))]]} title="Noch keine Tageswerte."><p>In zwei bis drei Tagen beginnt hier die Kurve, mit den Aufrufen aller Kanäle übereinander.</p></${Blank}>`
    : html`<${Blank} facts=${[['Aufrufe', countedOn(own) ? num(countedOn(own)) : '–']]} title="Noch ist kein Kanal verbunden."><p>Verbinde einen, dann liegen hier die Aufrufe aller Kanäle übereinander.</p><button class="pill" onClick=${() => openSheet({ type: 'connect' })}>Verbinden</button></${Blank}>`;
  // YouTube reports two to three days late. The picture ends where all of them have reported, otherwise it would show a drop.
  const start = Math.min(...sets.map(x => +x.s[0].d)), yest = new Date(Math.max(+addDays(TODAY, -5), Math.min(...sets.map(x => +x.s.at(-1).d)))), total = Math.round((yest - start) / DAY) + 1, len = n ? Math.min(n, total) : total, days = [...Array(len)].map((_, k) => addDays(yest, k - len + 1));
  const val = (x, d) => { const k = Math.round((d - x.s[0].d) / DAY); return k < 0 ? 0 : x.s[k]?.[x.k] || 0; };
  const series = sets.map(x => ({ ...x, rows: days.map(d => val(x, d)) })), sum = x => tally(x.rows), one = series.length === 1, was = total >= len * 2 && tally(sets.flatMap(x => days.map(d => val(x, addDays(d, -len)))));
  return html`<section class="block"><${ChartFrame} side=${html`<${RangePick} />`} table=${{ head: ['Tag', ...series.map(s => s.name)], rows: days.map((d, k) => [fDay(d), ...series.map(s => num(s.rows[k]))]).reverse() }}
    head=${html`<div class="facts" role="group" aria-label="Aufrufe je Kanal">${!one && html`<div class="fact"><span>Aufrufe</span><b>${num(tally(series.map(sum)))}</b><em>${was ? `davor ${num(was)}` : ' '}</em></div>`}${series.map((s, k) => html`<button key=${s.id} class=${'fact link' + (one ? '' : ' low')} onPointerEnter=${() => setLit(s.id)} onPointerLeave=${() => setLit(null)} onFocus=${() => setLit(s.id)} onBlur=${() => setLit(null)} onClick=${() => lookAt(s.c.id)}><span><i class="key" style=${shadeOf(series, k)} />${s.name}</span><b>${num(sum(s))}</b><em> </em></button>`)}</div>`}>
    <${StackChart} days=${days} series=${series} lit=${lit} label="Aufrufe pro Tag nach Kanal" />
  </${ChartFrame}></section>`;
}

// Second block: which videos work. In "Alle" the same clip side by side on every platform.
function Second({ c }) {
  const out = scoped(c?.id || 'alle').filter(i => i.state === 'online');
  if (!c) {
    const own = ownOpen(), clips = out.filter(i => i.kind === 'clip' && i.posts.filter(p => p.views).length > 1), h = here(), by = h.by && own.some(o => o.id === h.by) ? h.by : null;
    if (clips.length < 2 || own.length < 2) return null;
    const v = (i, id) => +i.posts.find(p => p.ch === id)?.views || 0, max = Object.fromEntries(own.map(o => [o.id, Math.max(...clips.map(i => v(i, o.id)))]));
    const list = sorted(clips, i => by ? v(i, by) : viewsOf(i), true).slice(0, 20);
    return html`<section class="block"><header class="block-head"><h2>Derselbe Clip auf ${{ 2: 'zwei', 3: 'drei', 4: 'vier' }[own.length] || own.length} Kanälen</h2><p>Je länger der Balken, desto näher am besten Clip dieses Kanals.</p></header>
      <div class="matrix" style=${`--n:${own.length}`}><span />${own.map(o => html`<button class="mh" aria-pressed=${by === o.id} title="Danach ordnen" onClick=${() => act(() => h.by = by === o.id ? null : o.id, 'move')}><${Mark} p=${o.p} s=${16} />${PLATFORMS[o.p].clip}</button>`)}
      ${list.map(i => html`<button key=${i.id} class="ml" data-card=${i.id} onClick=${e => openVideo(i.id)}><span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span><span>${i.title}</span></button>
        ${own.map(o => { const x = v(i, o.id); return html`<span class=${'mc on-' + o.p}><b>${x ? short(x) : '–'}</b><u style=${`width:${(x / (max[o.id] || 1) * 100).toFixed(1)}%`} /></span>`; })}`)}</div></section>`;
  }
  const wide = PLATFORMS[c.p].wide, val = i => { const p = i.posts.find(q => q.ch === c.id); return wide ? [+p?.ctr, +p?.hold] : [+p?.stay, +p?.full]; };
  const pts = out.filter(i => i.kind === (wide ? 'long' : 'clip')).map(i => ({ i, x: val(i)[0], y: val(i)[1] })).filter(p => p.x > 0 && p.y > 0);
  const x = wide ? { label: 'Klickrate', fmt: pct } : { label: 'Bleiben nach 3 Sekunden', fmt: v => num(v) + ' %' }, y = { label: wide ? 'Angesehen' : 'Sehen bis zum Ende', fmt: v => num(v) + ' %' };
  if (pts.length < 3) return null;
  return html`<section class="block"><${ChartFrame} title=${wide ? 'Wer klickt, wer bleibt' : 'Wer bleibt, wer zu Ende schaut'} table=${{ head: ['Video', x.label, y.label], rows: [...pts].sort((a, b) => b.x - a.x).map(p => [p.i.title, x.fmt(p.x), y.fmt(p.y)]) }}
    note=${wide ? 'Nach rechts wird häufiger geklickt, nach oben länger geschaut. Die Linien sind die Mitte deiner Videos.' : 'Nach rechts bleiben mehr Leute dran, nach oben schauen mehr bis zum Schluss. Die Linien sind die Mitte deiner Clips.'}>
    <${MapChart} pts=${pts} x=${x} y=${y} tall=${!wide} label=${`${x.label} und ${y.label} je Video`} corners=${wide ? ['Titel und Bild tauschen', 'Mehr davon', 'Abhaken', 'Einstieg straffen'] : ['Ersten Moment tauschen', 'Mehr davon', 'Abhaken', 'Kürzer schneiden']} />
  </${ChartFrame}></section>`;
}

/* ---------- Analyse, own entries ---------- */

const FIELDS = c => PLATFORMS[c.p].wide ? [['fans', 'Abos'], ['hours', 'Stunden in 365 Tagen'], ['views', 'Aufrufe gesamt']] : [['fans', PLATFORMS[c.p].fans], ['views', 'Aufrufe gesamt']];
const parseNum = s => { const n = parseFloat(String(s).trim().replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };

// YouTube, TikTok and Instagram fill themselves, Snapchat is typed in
function Mine({ c }) {
  const [byHand, setByHand] = useState(false), y = S.yt, n = netOf(c);
  if (n) {
    if (n.mine && c.net && !isLive(c)) return html`<${OwnNumbers} c=${c} />`;
    if (!n.signed && !n.mine) return byHand || D().log.some(l => l.ch === c.id) ? html`<${OwnNumbers} c=${c} /><p class="fresh"><button class="quiet" onClick=${() => openSheet({ type: 'connect', p: c.p })}>Mit ${PLATFORMS[c.p].name} verbinden</button></p>` : html`<${ConnectNet} p=${c.p} onSkip=${() => setByHand(true)} />`;
    if (!n.mine) return html`<section class="connect done"><h1>${n.trouble ? 'Das hat noch nicht geklappt.' : 'Deine Zahlen werden geladen.'}</h1><p>${n.trouble?.kind === 'login' ? `${WANTS[c.p]} möchte, dass du dich neu anmeldest.` : n.trouble?.text || 'Beim ersten Mal dauert das einen Moment.'}</p>
      ${!S.phone && html`<footer>${n.trouble?.kind === 'login' ? html`<button class="pill" disabled=${!!S.asking} onClick=${() => renew(c.p)}>Anmelden</button>` : html`<button class="pill" disabled=${n.busy} onClick=${() => zentrale.sync(c.p)}>${n.busy ? 'Lädt' : 'Noch einmal abrufen'}</button>`}</footer>`}</section>`;
    if (nothingYet([c])) return html`<${Dawn} c=${c} facts=${[['Follower', num(c.fans || 0)], ['Aufrufe', '0'], ['Likes', '0']]} /><${Fresh} p=${c.p} />`;
    if (daysOf(c).length > 1) return html`<${Numbers} c=${c} /><${Fresh} p=${c.p} />`;
    const all = k => n.mine.videos.reduce((a, v) => a + (v[k] || 0), 0);
    return html`<${Blank} c=${c} facts=${[['Follower', num(c.fans)], ['Aufrufe aller Clips', num(all('views'))], ['Likes', num(all('likes'))]]} title="In zwei Tagen beginnt hier die Kurve."><p>${PLATFORMS[c.p].name} nennt nur den heutigen Stand, keinen Verlauf. Die Zentrale merkt ihn sich ab jetzt jeden Tag.</p></${Blank}><${Fresh} p=${c.p} />`;
  }
  if (c.p !== 'yt' || (y.mine && !isLive(c))) return html`<${OwnNumbers} c=${c} />`;
  if (!y.signed && !y.mine) return byHand || D().log.some(l => l.ch === c.id) ? html`<${OwnNumbers} c=${c} /><p class="fresh"><button class="quiet" onClick=${() => openSheet({ type: 'connect', p: 'yt' })}>Mit YouTube verbinden</button></p>` : html`<${Connect} onSkip=${() => setByHand(true)} />`;
  if (y.mine && nothingYet([c])) return html`<${Dawn} c=${c} facts=${[['Aufrufe', '0'], ['Wiedergabezeit', '0 Std.', c.goals?.hours && `Ziel ${num(c.goals.hours)}`], ['Abos', num(c.fans || 0), c.goals?.fans && `Ziel ${num(c.goals.fans)}`]]} /><${Fresh} />`;
  if (!live.days.length && y.mine) return html`<${Blank} c=${c} facts=${[['Aufrufe', num(tally(y.mine.videos.map(v => v.views || 0)))], ['Wiedergabezeit', '0 Std.', c.goals?.hours && `Ziel ${num(c.goals.hours)} Std.`], ['Abos', num(c.fans || 0), c.goals?.fans && `Ziel ${num(c.goals.fans)}`]]} title="Noch keine Tageswerte."><p>YouTube meldet die ersten Tageswerte zwei bis drei Tage danach. Sie erscheinen dann von selbst.</p></${Blank}><${Fresh} />`;
  if (!live.days.length) return html`<section class="connect done"><h1>${y.trouble ? 'Das hat noch nicht geklappt.' : 'Deine Zahlen werden geladen.'}</h1><p>${y.trouble?.text || 'Beim ersten Mal dauert das einen Moment.'}</p>
    ${!S.phone && html`<footer>${y.trouble?.kind === 'login' || y.trouble?.kind === 'nochannel' ? html`<button class="pill" disabled=${S.asking} onClick=${signIn}>Mit Google anmelden</button>` : html`<button class="pill" disabled=${y.busy} onClick=${() => zentrale.sync()}>${y.busy ? 'Lädt' : 'Noch einmal abrufen'}</button>`}</footer>`}</section>`;
  return html`<${Numbers} c=${c} /><${Fresh} />`;
}

// The person types today's figures from the platform's own statistics, the curve grows with every entry
function OwnNumbers({ c }) {
  const h = here(), F = FIELDS(c), log = D().log.filter(l => l.ch === c.id).sort((a, b) => a.d < b.d ? -1 : 1), last = log.at(-1), m = F.find(f => f[0] === h.metric) || F[0];
  const key = iso(TODAY).slice(0, 10), [open, setOpen] = useState(!log.length), [f, setF] = useState({});
  const add = e => {
    e.preventDefault(); const row = { id: `${c.id}-${key}`, ch: c.id, d: key }; let any = false;
    for (const [k] of F) { const n = parseNum(f[k] ?? ''); const v = n ?? last?.[k]; if (n != null) any = true; if (v != null) row[k] = v; }
    if (!any) return; const l = D().log, k = l.findIndex(x => x.id === row.id); k < 0 ? l.push(row) : l[k] = row; own.save('log', row); setF({}); setOpen(false); draw();
  };
  const rows = log.filter(l => l[m[0]] != null).map(l => ({ d: midnight(l.d + 'T00:00'), v: l[m[0]] })), target = c.goals?.[m[0]];
  const prev = log.at(-2);
  const list = F.map(([k, t]) => [k, t, last?.[k] != null ? exact(last[k]) : '–', prev?.[k] != null && last[k] != null && `${last[k] >= prev[k] ? '+' : '−'}${exact(Math.abs(last[k] - prev[k]))} seit ${fShort(prev.d + 'T00:00')}`]);
  return html`<section class="block"><${ChartFrame} head=${log.length > 0 && html`<${Facts} label="Kennzahl" list=${list} on=${m[0]} onPick=${id => { h.metric = id; draw(); }} />`} side=${log.length > 0 && !open && html`<button class="pill" onClick=${() => setOpen(true)}>Stand eintragen</button>`} table=${{ head: ['Tag', ...F.map(x => x[1])], rows: [...log].reverse().map(l => [fDay(l.d + 'T00:00'), ...F.map(x => l[x[0]] != null ? exact(l[x[0]]) : '–')]) }}>
    ${open && html`<form class="entry" onSubmit=${add}><h2>${log.length ? 'Stand von heute' : `Wo steht ${PLATFORMS[c.p].name} heute?`}</h2>
      <div class="entry-f">${F.map(([k, t]) => html`<label for=${'n-' + k}><span>${t}</span><input id=${'n-' + k} inputmode="decimal" autocomplete="off" placeholder=${last?.[k] != null ? exact(last[k]) : '0'} value=${f[k] ?? ''} onInput=${e => setF({ ...f, [k]: e.currentTarget.value })} /></label>`)}</div>
      <footer><button class="pill">Eintragen</button>${log.length > 0 && html`<button type="button" class="pill ghost" onClick=${() => setOpen(false)}>Abbrechen</button>`}<p>Die Zahlen stehen in ${c.p === 'yt' ? 'YouTube Studio unter „Analytics“' : `den Statistiken der ${PLATFORMS[c.p].name}-App`}.${c.p === 'sc' ? ' ' + SNAP : ''}</p></footer></form>`}
    ${rows.length === 1 && !open && html`<p class="hint">Mit dem nächsten Eintrag beginnt hier die Kurve. Einmal pro Woche reicht.</p>`}
    ${rows.length > 1 && html`<${LineChart} key=${m[0]} rows=${rows} fmt=${exact} dots goal=${target && { v: target, label: rows.at(-1).v >= target ? `${num(target)} erreicht` : `Ziel ${num(target)}` }} label=${m[1]} />`}
  </${ChartFrame}></section>`;
}
