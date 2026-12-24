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

// What is being dragged: { i, chs: its places, at: the date they have or null }
let dragPost = null;
// Gives places of a video another date, or none. The one that was just moved keeps the focus, wherever it stands now
function moveTo(i, chs, to) {
  if (chs.every(ch => (i.posts.find(p => p.ch === ch)?.at || null) === to)) return; let undo;
  act(() => { undo = setDate(i, chs, to); }, 'move', () => { if (document.activeElement === document.body) document.querySelector(`.plan [data-card="${CSS.escape(i.id)}"] .termin-b`)?.focus({ preventScroll: true }); });
  toast(`${i.title}: ${to ? fFull(to) : 'TBD'}`, () => undo());
}
const dragged = (i, chs, at) => ({
  onDragStart: e => { dragPost = { i, chs, at }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', i.title); const plan = e.currentTarget.closest('.plan'), group = plan.querySelector('.tbd'), top = document.getElementById('main').getBoundingClientRect().top; if (at && !(group?.getBoundingClientRect().bottom > top + 60)) setTimeout(() => dragPost && plan.classList.add('taking')); }, // later: what changes under the pointer at once ends the drag
  onDragEnd: () => { dragPost = null; document.querySelector('.plan.taking')?.classList.remove('taking'); document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); },
});
const drop = (fits, put) => ({
  onDragOver: e => { if (dragPost && fits(dragPost)) { e.preventDefault(); e.currentTarget.classList.add('over'); } },
  onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('over'); },
  onDrop: e => { e.preventDefault(); e.currentTarget.classList.remove('over'); const x = dragPost; dragPost = null; if (x && fits(x)) put(x); },
});
const dropOn = (ch, d) => drop(x => x.chs.includes(ch) && d >= TODAY, ({ i, at: old }) => moveTo(i, [ch], iso(at(d, old ? old.slice(11, 16) : hourOf(i.kind)))));
const dropTbd = drop(x => !!x.at, ({ i, chs }) => moveTo(i, chs, null));

// The title opens the video, the hour is the way to another date
function Entry({ i, p }) {
  const busy = i.state !== 'online';
  return html`<article class=${`ev${i.kind === 'clip' ? ' v' : ''}${busy ? '' : ' done'}`} data-card=${i.id} draggable=${busy} style=${`view-transition-name:ev-${i.id}-${p.ch}`} ...${busy ? dragged(i, [p.ch], p.at) : {}}>
    <span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span>
    <div class="ev-t">${busy ? html`<${Termin} at=${p.at} ch=${p.ch} kind=${i.kind} label=${`Termin für „${i.title}“`} onPick=${to => moveTo(i, [p.ch], to)}>${fTime(p.at)}</${Termin}>` : html`<b>${fTime(p.at)}</b>`}<button class="ev-hit" onClick=${() => openVideo(i.id, null, null)}>${i.title}</button></div>
  </article>`;
}

// What has no date yet, the furthest along in front. An idea only when it already has a place, the others stand in their own shelf.
// A clip that has a date on one platform and none on the other stands here for the other
function tbdIn(rows) {
  const ids = new Set(rows.map(r => r.id)), l = D().items.filter(i => i.state === 'work' || (i.state === 'idea' && i.posts.length));
  return byWay(l).map(i => ({ i, chs: (i.posts.length ? i.posts.filter(p => !p.at).map(p => p.ch) : [homeOf(i)]).filter(ch => ids.has(ch)) })).filter(x => x.chs.length);
}
function Tbd({ rows, c }) {
  const all = tbdIn(rows), [list, end] = useSome('tbd', all, 12);
  return html`${all.length > 0 && html`<section class="tbd" aria-label="TBD" ...${dropTbd}><header><h2>TBD</h2><span>${all.length}</span></header><${Rail} cls=${'tbds' + (all.length < 4 ? ' few' : '')}>
      ${list.map(({ i, chs }) => html`<article key=${i.id} class=${'tb' + (i.kind === 'clip' ? ' v' : '')} data-card=${i.id} draggable style=${`view-transition-name:ev-${i.id}-${chs[0]}`} ...${dragged(i, chs, null)}>
        <span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span>
        <button class="ev-hit" onClick=${() => openVideo(i.id, null, null)}>${i.title}</button>
        <div class="tb-low"><${Termin} at=${null} ch=${chs[0]} kind=${i.kind} label=${`Termin für „${i.title}“`} onPick=${to => moveTo(i, chs, to)}><${Icon} n="calendar-blank" s=${16} />Termin</${Termin}><span class="meta">${!c && html`<${Glyphs} posts=${chs.map(ch => ({ ch }))} />`}${stepNow(i)?.name || 'Bereit'}</span></div>
      </article>`)}${end}</${Rail}></section>`}
    <div class="tbd-zone" aria-hidden="true" ...${dropTbd}>TBD</div>`;
}
const fMonth = df({ month: 'long' }), fWd = df({ weekday: 'short' });
const addAt = (ch, d) => openSheet({ type: 'create', ch, date: iso(at(d, PLATFORMS[chan(ch).p].wide ? '17:00' : '18:00')) });

function Takt({ c, have }) {
  return html`<div class="takt"><span class="dots" aria-hidden="true">${[...Array(Math.max(c.takt, have))].map((_, k) => html`<i class=${k < have ? 'on' : ''} />`)}</span>
    <label><span class="sr">Videos pro Woche auf ${PLATFORMS[c.p].name}</span><select value=${c.takt} onChange=${e => { c.takt = +e.currentTarget.value; saveChannels(); draw(); }}>${[1, 2, 3, 4, 5, 6, 7].map(n => html`<option value=${n}>${n} ${PLATFORMS[c.p].wide ? 'Video' + (n > 1 ? 's' : '') : 'Clip' + (n > 1 ? 's' : '')} pro Woche</option>`)}</select></label></div>`;
}

function Plan() {
  const c = chan(S.tab), h = here(), w = h.week || 0, n = c ? 35 : 7;
  const mon = addDays(TODAY, -((TODAY.getDay() + 6) % 7) + w * 7), days = [...Array(n)].map((_, k) => addDays(mon, k)), rows = c ? [c] : ownOpen();
  const from0 = iso(addDays(mon, -1)), to0 = iso(addDays(mon, n + 1));
  const posts = sorted(scoped().flatMap(i => postsIn(i).filter(p => p.at > from0 && p.at < to0).map(p => ({ i, p, day: +midnight(p.at) }))), x => x.p.at);
  const on = (d, ch) => posts.filter(x => x.day === +d && x.p.ch === ch);
  // the rhythm counts what the channel lives on: videos on YouTube, clips elsewhere
  const count = (ch, from) => posts.filter(x => x.p.ch === ch.id && x.day >= +from && x.day < +addDays(from, 7) && (x.i.kind === 'long') === !!PLATFORMS[ch.p].wide).length;
  const mo = fMonth, end = days.at(-1);
  const title = c ? (mo(mon) === mo(end) ? mo(mon) : `${mo(mon)} und ${mo(end)}`) : { 0: 'Diese Woche', 1: 'Nächste Woche', '-1': 'Letzte Woche' }[w] || `${fShort(mon)} bis ${fShort(end)}`;
  const move = d => act(() => { h.week = w + d; }, 'move');
  const wd = fWd;
  const head = html`<header class="page-head"><h1>${title}</h1><div class="pager">${c && html`<${Takt} c=${c} have=${count(c, mon)} />`}
    ${w !== 0 && html`<button class="pill ghost" onClick=${() => move(-w)}>Heute</button>`}
    <button class="round" aria-label="Früher" onClick=${() => move(c ? -4 : -1)}><${Icon} n="caret-left" s=${20} /></button><button class="round" aria-label="Später" onClick=${() => move(c ? 4 : 1)}><${Icon} n="caret-right" s=${20} /></button></div></header>`;
  const [ref, width] = useWidth();
  const agenda = width > 0 && width < 640;
  // The next place the rhythm leaves free is shown as one, so an empty calendar says where to begin. Nothing is set there by itself
  const free = Object.fromEntries(rows.map(r => [r.id, freeSlot(r.id)])), isFree = (ch, d) => free[ch]?.slice(0, 10) === iso(d).slice(0, 10);
  const plus = (ch, d) => d >= TODAY && html`<button class=${'cell-add' + (isFree(ch, d) ? ' free' : '')} aria-label=${`Am ${fFull(d)} etwas planen${c ? '' : ', ' + PLATFORMS[chan(ch).p].name}${isFree(ch, d) ? ', nächster freier Platz' : ''}`} onClick=${() => addAt(ch, d)}><${Icon} n="plus" s=${18} />${isFree(ch, d) && html`<span>Nächster freier Platz<b>${fTime(free[ch])}</b></span>`}</button>`;
  // The current week runs like a video: the line is bright up to this hour, and there stands the playhead
  const week0 = addDays(TODAY, -((TODAY.getDay() + 6) % 7)), day = (d, first = true) => `cell${+d === +TODAY ? ' today' : ''}${d < TODAY ? ' past' : ''}${first && d >= week0 && d <= TODAY ? ' run' : ''}`, clockNow = d => +d === +TODAY ? `--now:${((Date.now() - TODAY) / DAY).toFixed(3)}` : null;
  let body;
  if (agenda) body = html`<ol class="agenda">${days.filter(d => d >= TODAY || (!c && w < 0) || rows.some(r => on(d, r.id).length)).map(d => html`<li class=${+d === +TODAY ? 'today' : d < TODAY ? 'past' : ''}>
      <div class="ag-d"><span>${wd(d)}</span><b>${d.getDate()}</b></div>
      <div class="ag-l">${posts.filter(x => x.day === +d && rows.some(r => r.id === x.p.ch)).map(x => html`<div class="ag-e">${!c && html`<${Mark} p=${chan(x.p.ch).p} s=${16} />`}<${Entry} i=${x.i} p=${x.p} /></div>`)}</div>
      ${d >= TODAY && html`<button class="round" aria-label=${`Am ${fFull(d)} etwas planen`} onClick=${() => addAt((c || rows[0]).id, d)}><${Icon} n="plus" s=${18} /></button>`}</li>`)}</ol>`;
  else if (c) body = html`<div class="month">
      ${days.slice(0, 7).map(d => html`<span class="wd">${wd(d)}</span>`)}
      ${days.map(d => html`<div key=${+d} class=${day(d)} style=${clockNow(d)} ...${dropOn(c.id, d)}><span class="dn">${d.getDate() === 1 ? fShort(d) : d.getDate()}</span>${on(d, c.id).map(x => html`<${Entry} key=${x.i.id} i=${x.i} p=${x.p} />`)}${plus(c.id, d)}</div>`)}
    </div>`;
  else body = html`<div class="week" style=${`--rows:${rows.length}`}>
      <span />${days.map(d => html`<div class=${`wh${+d === +TODAY ? ' today' : ''}${d < TODAY ? ' past' : ''}`}><span>${wd(d)}</span><b>${d.getDate()}</b></div>`)}
      ${rows.map((r, k) => html`<div class="rh"><p><${Mark} p=${r.p} s=${18} /><b>${tabName(r)}</b></p><${Takt} c=${r} have=${count(r, mon)} /></div>
        ${days.map(d => html`<div key=${r.id + +d} class=${day(d, !k)} style=${clockNow(d)} ...${dropOn(r.id, d)}>${on(d, r.id).map(x => html`<${Entry} key=${x.i.id} i=${x.i} p=${x.p} />`)}${plus(r.id, d)}</div>`)}`)}
    </div>`;
  return html`<div class="page plan">${head}<${Tbd} rows=${rows} c=${c} /><div ref=${ref}>${body}</div></div>`;
}

/* ---------- Analyse ---------- */

const RANGES = [[7, '7 Tage'], [28, '28 Tage'], [90, '90 Tage'], [0, 'Alles']];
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

function Analyse() {
  if (S.mode === 'own' && S.own.state !== 'ok') return html`<${Waiting} />`;
  const c = chan(S.tab), h = here();
  if (S.mode === 'own') return html`<div class="page analyse">${c ? html`<${Mine} key=${c.id} c=${c} />` : html`<${Totals} />`}${(!c || c.p !== 'yt' || isLive(c) || D().log.some(l => l.ch === c.id)) && html`<${Second} c=${c} />`}${c && html`<${Every} key=${'e' + c.id} c=${c} /><${Viewers} key=${'v' + c.id} c=${c} />`}</div>`;
  return html`<div class="page analyse">${c ? html`<${Numbers} c=${c} />` : html`<${Totals} />`}<${Second} c=${c} /></div>`;
}
const RangePick = () => { const h = here(); return html`<${Seg} label="Zeitraum" value=${h.range ?? 28} options=${RANGES} onPick=${v => { h.range = v; draw(); }} />`; };

// Shorts and click rate only appear once there is something to show
const metricsOf = (c, all) => { const l = METRICS[PLATFORMS[c.p].wide ? 'wide' : 'clip']; return isLive(c) ? [...l.filter(m => m.id !== 'ctr' || sumOf(all, 'shown')), ...(PLATFORMS[c.p].wide && sumOf(all, 'short') ? [{ id: 'short', name: 'Shorts', fmt: num }] : [])] : l; };

// One channel: the numbers are the switch for the curve below
function Numbers({ c }) {
  const h = here(), all = seriesOf(c), list = metricsOf(c, all), m = list.find(x => x.id === h.metric) || list[0];
  const n = h.range ?? 28, len = n && n < all.length ? n : all.length, from = all.length - len, rows = all.slice(from), before = n && from > 0 ? all.slice(Math.max(0, from - len), from) : [];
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
  const marks = kind === 'long' ? scoped().filter(i => i.state === 'online' && i.kind === kind && nextPost(i) && midnight(nextPost(i).at) >= rows[0].d && midnight(nextPost(i).at) <= rows.at(-1).d).map(i => ({ i, d: midnight(nextPost(i).at) })) : [];
  return html`<section class="block"><${ChartFrame} head=${html`<${Facts} label="Kennzahl" list=${facts} on=${m.id} onPick=${id => { h.metric = id; draw(); }} />`} side=${html`<${RangePick} />`} table=${{ head: ['Tag', m.name, ...(full && !m.total && !m.rate ? ['Zeitraum davor'] : [])], rows: [...data].reverse().map(r => [fDay(r.d), m.fmt(r.v), ...(r.p != null ? [m.fmt(r.p)] : [])]) }}>
    <${LineChart} key=${c.id + m.id + n} rows=${data} fmt=${m.fmt} prev=${full && !m.total && !m.rate ? 'Davor' : null} marks=${marks} goal=${goal} label=${`${m.name} pro Tag, ${PLATFORMS[c.p].name}`} />
  </${ChartFrame}></section>`;
}

// Nothing to draw yet. The frame stands all the same, with what is known, and shows the weeks the curve is going to fill
function Blank({ facts, title, children }) {
  const n = 28, soon = scoped().map(i => ({ i, p: i.state !== 'online' && nextPost(i) })).filter(x => x.p && dayDiff(x.p.at) >= 0 && dayDiff(x.p.at) <= n);
  return html`<section class="block"><figure class="chart"><figcaption><div class="facts">${facts.map(([t, v, sub], k) => html`<div key=${t} class=${'fact' + (k ? ' low' : '')}><span>${t}</span><b>${v}</b><em>${sub || ' '}</em></div>`)}</div></figcaption>
    <div class="plot blank"><div class="blank-say"><h2>${title}</h2>${children}</div><div class="blank-x"><span class="sum-wait" aria-hidden="true" />${soon.map(({ i, p }) => html`<button key=${i.id} class="mark" style=${`left:${dayDiff(p.at) / n * 100}%`} aria-label=${`${i.title}, geplant für den ${fDate(p.at)}`} onClick=${() => openVideo(i.id)}><${Pic} i=${i} /></button>`)}
      <p aria-hidden="true">${[0, 7, 14, 21, 28].map(d => html`<span key=${d}>${d ? fShort(addDays(TODAY, d)) : 'Heute'}</span>`)}</p></div></div></figure></section>`;
}

// All channels: their sum, and beside it what each place brought. Each of these is the way into that channel
function Totals() {
  const h = here(), [lit, setLit] = useState(null), n = h.range ?? 28, own = ownOpen();
  const sets = own.flatMap(c => { const s = seriesOf(c); return PLATFORMS[c.p].wide ? [{ id: c.id, c, name: PLATFORMS[c.p].name, k: 'views', s }, { id: c.id + '-s', c, name: PLATFORMS[c.p].clip, k: 'short', s }] : [{ id: c.id, c, name: PLATFORMS[c.p].name, k: 'short', s }]; }).filter(x => x.s.length > 1);
  if (!sets.length) return S.mode === 'own' && own.length ? own.some(isLive) ? html`<${Blank} facts=${[['Aufrufe', '0']]} title="Die Kurve beginnt mit deinem ersten Video."><p>Hier liegen dann die Aufrufe aller Kanäle übereinander.</p></${Blank}>`
      : html`<${Blank} facts=${[['Aufrufe', '–']]} title="Noch ist kein Kanal verbunden."><p>Verbinde einen, dann liegen hier die Aufrufe aller Kanäle übereinander.</p><button class="pill" onClick=${() => openSheet({ type: 'connect' })}>Verbinden</button></${Blank}>`
    : html`<p class="wait">Öffne einen eigenen Kanal, um Zahlen zu sehen.</p>`;
  // YouTube reports two to three days late. The picture ends where all of them have reported, otherwise it would show a drop.
  const start = Math.min(...sets.map(x => +x.s[0].d)), yest = new Date(Math.max(+addDays(TODAY, -5), Math.min(...sets.map(x => +x.s.at(-1).d)))), total = Math.round((yest - start) / DAY) + 1, len = n ? Math.min(n, total) : total, days = [...Array(len)].map((_, k) => addDays(yest, k - len + 1));
  const val = (x, d) => { const k = Math.round((d - x.s[0].d) / DAY); return k < 0 ? 0 : x.s[k]?.[x.k] || 0; };
  const series = sets.map(x => ({ ...x, rows: days.map(d => val(x, d)) })), sum = x => tally(x.rows), one = series.length === 1, was = total >= len * 2 && tally(sets.flatMap(x => days.map(d => val(x, addDays(d, -len)))));
  return html`<section class="block"><${ChartFrame} side=${html`<${RangePick} />`} table=${{ head: ['Tag', ...series.map(s => s.name)], rows: days.map((d, k) => [fDay(d), ...series.map(s => num(s.rows[k]))]).reverse() }}
    head=${html`<div class="facts" role="group" aria-label="Aufrufe je Kanal">${!one && html`<div class="fact"><span>Aufrufe</span><b>${num(tally(series.map(sum)))}</b><em>${was ? `davor ${num(was)}` : ' '}</em></div>`}${series.map((s, k) => html`<button key=${s.id} class=${'fact link' + (one ? '' : ' low')} onPointerEnter=${() => setLit(s.id)} onPointerLeave=${() => setLit(null)} onFocus=${() => setLit(s.id)} onBlur=${() => setLit(null)} onClick=${() => go({ v: 'analyse', range: n }, s.c.id)}><span><i class="key" style=${shadeOf(series, k)} />${s.name}</span><b>${num(sum(s))}</b><em> </em></button>`)}</div>`}>
    <${StackChart} days=${days} series=${series} lit=${lit} label="Aufrufe pro Tag nach Kanal" />
  </${ChartFrame}></section>`;
}

// Second block: which videos work. In "Alle" the same clip side by side on every platform.
function Second({ c }) {
  const out = scoped().filter(i => i.state === 'online');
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
    if (daysOf(c).length > 1) return html`<${Numbers} c=${c} /><${Fresh} p=${c.p} />`;
    const all = k => n.mine.videos.reduce((a, v) => a + (v[k] || 0), 0);
    return html`<${Blank} facts=${[['Follower', num(c.fans)], ['Aufrufe aller Clips', num(all('views'))], ['Likes', num(all('likes'))]]} title="In zwei Tagen beginnt hier die Kurve."><p>${PLATFORMS[c.p].name} nennt nur den heutigen Stand, keinen Verlauf. Die Zentrale merkt ihn sich ab jetzt jeden Tag.</p></${Blank}><${Fresh} p=${c.p} />`;
  }
  if (c.p !== 'yt' || (y.mine && !isLive(c))) return html`<${OwnNumbers} c=${c} />`;
  if (!y.signed && !y.mine) return byHand || D().log.some(l => l.ch === c.id) ? html`<${OwnNumbers} c=${c} /><p class="fresh"><button class="quiet" onClick=${() => openSheet({ type: 'connect', p: 'yt' })}>Mit YouTube verbinden</button></p>` : html`<${Connect} onSkip=${() => setByHand(true)} />`;
  if (!live.days.length && y.mine) return html`<${Blank} facts=${[['Aufrufe', num(tally(y.mine.videos.map(v => v.views || 0)))], ['Wiedergabezeit', '0 Std.', c.goals?.hours && `Ziel ${num(c.goals.hours)} Std.`], ['Abos', num(c.fans || 0), c.goals?.fans && `Ziel ${num(c.goals.fans)}`]]} title=${y.mine.videos.length ? 'Noch keine Tageswerte.' : 'Die Kurve beginnt mit deinem ersten Video.'}><p>YouTube meldet die ersten Tageswerte zwei bis drei Tage danach. Sie erscheinen dann von selbst.</p></${Blank}><${Fresh} />`;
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
