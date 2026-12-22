// The four sections and the new-tab page.

const byDate = l => sorted(l, i => nextPost(i)?.at || '9');
const byNew = l => sorted(l, i => nextPost(i)?.at || '', true);

/* ---------- Start ---------- */

// The big picture on top: the next release, on the work page the video itself
function Stage({ i, work, children, cls = '' }) {
  const p = nextPost(i), st = stepNow(i), h = here(), clip = i.kind === 'clip';
  const pick = (id, el) => work ? (h.step = id, draw()) : openVideo(i.id, id, el);
  return html`<section class=${`stage ${work ? 'work' : 'next'}${clip ? ' clip' : ''}${i.cover ? '' : ' bare'} ${cls}`} data-id=${i.id}>
    ${i.cover && html`<div class="stage-pic">${clip && html`<${Blur} src=${coverUrl(i.cover, false, 480)} />`}<${Pic} key=${i.cover} i=${i} big pos=${clip ? i.pos : FOCUS[i.cover]} /></div>`}
    ${children || html`<div class="stage-in">
      <p class="stage-when">${p ? html`${S.tab === 'alle' && html`<${Glyphs} posts=${i.posts.filter(q => q.at === p.at)} />`}${when(p.at, true)}` : i.state === 'idea' ? 'Idee' : 'Noch ohne Termin'}</p>
      <h1>${i.title}</h1>
      ${!work && html`<button class="pill light" onClick=${e => openVideo(i.id, null, e.currentTarget)}><${Icon} n="play-fill" s=${18} />${st ? st.go : 'Veröffentlichen'}</button>`}
    </div>`}
    <${Scrub} i=${i} now=${work ? h.step : null} onPick=${pick} />
  </section>`;
}

function NewIdea() {
  const [t, setT] = useState('');
  const add = e => { e.preventDefault(); if (!t.trim()) return; const c = chan(S.tab); addItem({ title: t.trim(), kind: c?.own && !PLATFORMS[c.p].wide ? 'clip' : 'long', ch: c?.own ? c.id : undefined }); setT(''); draw(); };
  return html`<form class="idea new" onSubmit=${add}>
    <label class="sr" for="idea-in">Neue Idee</label>
    <textarea id="idea-in" rows="3" placeholder="Neue Idee" value=${t} onInput=${e => setT(e.currentTarget.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey) add(e); }} />
    <button class="round light" aria-label="Idee speichern" disabled=${!t.trim()}><${Icon} n="arrow-up" s=${18} /></button>
  </form>`;
}
function begin(i) {
  const before = beginItem(i), p = i.posts[0]; openVideo(i.id, 'idee');
  toast(p ? `Geplant für ${fFull(p.at)}` : 'In Arbeit', () => { Object.assign(i, before); save(i); closeVideo(); });
}
const Idea = ({ i }) => html`<article class="idea" data-card=${i.id}>
  <button class="idea-hit" onClick=${() => openVideo(i.id, 'idee')}>${i.title}</button>
  <button class="pill small" onClick=${() => begin(i)}>Beginnen</button>
</article>`;

function Start() {
  const c = chan(S.tab), h = here();
  if (c && !c.own) return html`<${Watched} c=${c} />`;
  if (S.mode === 'own' && S.own.state !== 'ok') return html`<${Waiting} />`;
  const all = scoped(), work = byDate(all.filter(i => i.state === 'work')), ideas = all.filter(i => i.state === 'idea'), out = byNew(all.filter(i => i.state === 'online'));
  const clipOnly = c && !PLATFORMS[c.p].wide, main = clipOnly ? 'clip' : 'long';
  const hero = work.find(i => i.kind === main) || work[0], rest = work.filter(i => i !== hero && i.kind === main);
  const clips = clipOnly ? [] : [...work, ...out].filter(i => i.kind === 'clip' && i !== hero), online = out.filter(i => i.kind === main);
  const best = h.sort === 'top' ? sorted(online, i => viewsOf(i), true) : online;
  return html`<${StartPage} ...${{ c, h, hero, main, clipOnly, any: out.length, rest, ideas, clips, best }} />`;
}
function StartPage({ c, h, hero, main, clipOnly, any, rest, ideas, clips, best }) {
  const [restS, restE] = useSome('work', rest), [ideaS, ideaE] = useSome('ideas', ideas, 12), [clipS, clipE] = useSome('clips', clips, 16), [bestS, bestE] = useSome('online', best);
  return html`<div class="page start">
    ${hero ? html`<${Stage} key=${hero.id} i=${hero} />` : html`<${First} main=${main} any=${any} />`}
    ${rest.length > 0 && html`<${Shelf} title="In Arbeit"><div class=${'grid' + (clipOnly ? ' tall' : ' three')}>${restS.map(i => html`<${Card} key=${i.id} i=${i} tall=${clipOnly} />`)}${restE}</div></${Shelf}>`}
    <${Shelf} title="Ideen"><${Rail} cls="ideas"><${NewIdea} />${ideaS.map(i => html`<${Idea} key=${i.id} i=${i} />`)}${ideaE}</${Rail}></${Shelf}>
    ${clips.length > 0 && html`<${Shelf} title=${c ? PLATFORMS[c.p].clip : 'Clips'}><${Rail} cls="clips">${clipS.map(i => html`<${Card} key=${i.id} i=${i} tall />`)}${clipE}</${Rail}></${Shelf}>`}
    ${best.length > 0 && html`<${Shelf} title="Online" side=${best.length > 2 && html`<${Seg} label="Reihenfolge" value=${h.sort || 'new'} options=${[['new', 'Neueste'], ['top', 'Beliebteste']]} onPick=${v => act(() => h.sort = v, 'move')} />`}>
      <div class=${'grid' + (clipOnly ? ' tall' : '')}>${bestS.map(i => html`<${Card} key=${i.id} i=${i} tall=${clipOnly} />`)}${bestE}</div></${Shelf}>`}
    ${S.phone && S.tab === 'alle' && html`<${PhoneLine} />`}
    ${S.mode === 'demo' && S.tab === 'alle' && html`<p class="foot">Alle Videos, Kanäle und Zahlen in diesem Bereich sind erfunden. Unter „Meins“ ist dein eigener Kanal.</p>`}
  </div>`;
}

// Nothing in production: the stage itself asks for the next video
function First({ main, any }) {
  const [t, setT] = useState('');
  const go2 = e => { e.preventDefault(); if (!t.trim()) return; const c = chan(S.tab), ch = c?.id || D().channels.find(x => x.own && (main === 'clip' || PLATFORMS[x.p].wide))?.id; const o = addItem({ title: t.trim(), kind: main, state: 'work', ch }); if (ch) { o.posts = [{ ch, at: freeSlot(ch) }]; save(o); } openVideo(o.id, stepsOf(o)[0].id); };
  return html`<form class="stage next bare first" onSubmit=${go2}>${S.phone ? html`<${Room} />` : html`<${Zeichen} size=${Math.round(Math.min(430, Math.max(260, innerWidth * .27)))} big follow hold cls="first-z" />`}<div class="stage-in">
    <label class="first-q" for="first-in">${any ? 'Was kommt als Nächstes?' : 'Was wird dein erstes Video?'}</label>
    <input id="first-in" autocomplete="off" placeholder="Arbeitstitel" value=${t} onInput=${e => setT(e.currentTarget.value)} />
    <button class="pill light" disabled=${!t.trim()}><${Icon} n="play-fill" s=${18} />Anfangen</button>
  </div></form>`;
}
const Waiting = () => html`<div class="page"><p class="wait" role="status">${{ load: '', idle: '', lost: 'Deine Einträge ließen sich nicht lesen. Bitte starte die Zentrale neu.' }[S.own.state]}</p></div>`;

/* ---------- Plan ---------- */

let dragPost = null;
function movePost(i, ch, day) {
  const p = i.posts.find(x => x.ch === ch), old = p.at, to = iso(at(day, fTimeRaw(p.at))); if (old === to) return;
  act(() => { p.at = to; save(i); }, 'move');
  toast(`${i.title}: ${fFull(to)}`, () => { p.at = old; save(i); });
}
const fTimeRaw = d => d.slice(11, 16);

function Entry({ i, p, cell }) {
  const busy = i.state === 'work';
  return html`<button class=${`ev${i.kind === 'clip' ? ' v' : ''}${busy ? '' : ' done'}`} data-card=${i.id} draggable=${busy} style=${`view-transition-name:ev-${i.id}-${p.ch}`}
    onDragStart=${e => { dragPost = { i, ch: p.ch }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', i.title); }} onDragEnd=${() => { dragPost = null; document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); }}
    onClick=${e => openVideo(i.id, null, null)}>
    <span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span>
    <span class="ev-t"><b>${fTime(p.at)}</b><span>${i.title}</span></span>
  </button>`;
}
const dropOn = (ch, d) => ({
  onDragOver: e => { if (dragPost?.ch === ch && d >= TODAY) { e.preventDefault(); e.currentTarget.classList.add('over'); } },
  onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('over'); },
  onDrop: e => { e.preventDefault(); e.currentTarget.classList.remove('over'); if (dragPost) movePost(dragPost.i, ch, d); dragPost = null; },
});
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
  const posts = sorted(scoped().filter(i => i.state !== 'idea').flatMap(i => postsIn(i).filter(p => p.at > from0 && p.at < to0).map(p => ({ i, p, day: +midnight(p.at) }))), x => x.p.at);
  const on = (d, ch) => posts.filter(x => x.day === +d && x.p.ch === ch);
  // the rhythm counts what the channel lives on: videos on YouTube, clips elsewhere
  const count = (ch, from) => posts.filter(x => x.p.ch === ch.id && x.day >= +from && x.day < +addDays(from, 7) && (x.i.kind === 'long') === !!PLATFORMS[ch.p].wide).length;
  const mo = fMonth, end = days.at(-1);
  const title = c ? (mo(mon) === mo(end) ? mo(mon) : `${mo(mon)} und ${mo(end)}`) : { 0: 'Diese Woche', 1: 'Nächste Woche', '-1': 'Letzte Woche' }[w] || `${fShort(mon)} bis ${fShort(end)}`;
  const move = d => act(() => { h.week = w + d; }, 'move');
  const wd = fWd;
  const head = html`<header class="page-head"><h1>${title}</h1>${c && html`<${Takt} c=${c} have=${count(c, mon)} />`}<div class="pager">
    ${w !== 0 && html`<button class="pill ghost" onClick=${() => move(-w)}>Heute</button>`}
    <button class="round" aria-label="Früher" onClick=${() => move(c ? -4 : -1)}><${Icon} n="caret-left" s=${20} /></button><button class="round" aria-label="Später" onClick=${() => move(c ? 4 : 1)}><${Icon} n="caret-right" s=${20} /></button></div></header>`;
  const [ref, width] = useWidth();
  const agenda = width > 0 && width < 640;
  const plus = (ch, d) => d >= TODAY && html`<button class="cell-add" aria-label=${`Am ${fFull(d)} etwas planen${c ? '' : ', ' + PLATFORMS[chan(ch).p].name}`} onClick=${() => addAt(ch, d)}><${Icon} n="plus" s=${18} /></button>`;
  let body;
  if (agenda) body = html`<ol class="agenda">${days.filter(d => !c || d >= TODAY || rows.some(r => on(d, r.id).length)).map(d => html`<li class=${+d === +TODAY ? 'today' : d < TODAY ? 'past' : ''}>
      <div class="ag-d"><span>${wd(d)}</span><b>${d.getDate()}</b></div>
      <div class="ag-l">${posts.filter(x => x.day === +d && rows.some(r => r.id === x.p.ch)).map(x => html`<div class="ag-e">${!c && html`<${Mark} p=${chan(x.p.ch).p} s=${16} />`}<${Entry} i=${x.i} p=${x.p} /></div>`)}</div>
      ${d >= TODAY && html`<button class="round" aria-label=${`Am ${fFull(d)} etwas planen`} onClick=${() => addAt((c || rows[0]).id, d)}><${Icon} n="plus" s=${18} /></button>`}</li>`)}</ol>`;
  else if (c) body = html`<div class="month">
      ${days.slice(0, 7).map(d => html`<span class="wd">${wd(d)}</span>`)}
      ${days.map(d => html`<div key=${+d} class=${`cell${+d === +TODAY ? ' today' : ''}${d < TODAY ? ' past' : ''}`} ...${dropOn(c.id, d)}><span class="dn">${d.getDate() === 1 ? fShort(d) : d.getDate()}</span>${on(d, c.id).map(x => html`<${Entry} key=${x.i.id} i=${x.i} p=${x.p} />`)}${plus(c.id, d)}</div>`)}
    </div>`;
  else body = html`<div class="week" style=${`--rows:${rows.length}`}>
      <span />${days.map(d => html`<div class=${`wh${+d === +TODAY ? ' today' : ''}${d < TODAY ? ' past' : ''}`}><span>${wd(d)}</span><b>${d.getDate()}</b></div>`)}
      ${rows.map(r => html`<div class="rh"><p><${Mark} p=${r.p} s=${18} /><b>${tabName(r)}</b></p><${Takt} c=${r} have=${count(r, mon)} /></div>
        ${days.map(d => html`<div key=${r.id + +d} class=${`cell${d < TODAY ? ' past' : ''}`} ...${dropOn(r.id, d)}>${on(d, r.id).map(x => html`<${Entry} key=${x.i.id} i=${x.i} p=${x.p} />`)}${plus(r.id, d)}</div>`)}`)}
    </div>`;
  return html`<div class="page plan">${head}<div ref=${ref}>${body}</div></div>`;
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
const sumOf = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
const rateOf = rows => sumOf(rows, 'shown') ? sumOf(rows, 'clicks') / sumOf(rows, 'shown') * 100 : 0;

function Analyse() {
  if (S.mode === 'own' && S.own.state !== 'ok') return html`<${Waiting} />`;
  const c = chan(S.tab), h = here();
  if (S.mode === 'own') return html`<div class="page analyse">${c ? html`<${Mine} key=${c.id} c=${c} />` : html`<${OwnTotals} />${ownOpen().filter(x => isLive(x) && daysOf(x).length > 1).length > 1 && html`<${Totals} />`}`}${(!c || c.p !== 'yt' || isLive(c) || D().log.some(l => l.ch === c.id)) && html`<${Second} c=${c} />`}</div>`;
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
    if (x.total) { const add = sumOf(rows, x.id); return { x, big: x.fmt(x.id === 'fans' && isLive(c) ? c.fans : sumOf(all, x.id)), sub: len < all.length ? `${add < 0 ? '−' : '+'}${num(Math.abs(add))} in ${len} Tagen` : null }; }
    if (x.rate) return { x, big: x.fmt(rateOf(rows)), sub: full ? `davor ${x.fmt(rateOf(before))}` : null };
    const a = sumOf(rows, x.id), b = sumOf(before, x.id); return { x, big: x.fmt(a), sub: full && b ? `davor ${x.fmt(b)}` : null };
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
  const marks = kind === 'long' ? scoped().filter(i => i.state === 'online' && i.kind === kind && midnight(nextPost(i).at) >= rows[0].d && midnight(nextPost(i).at) <= rows.at(-1).d).map(i => ({ i, d: midnight(nextPost(i).at) })) : [];
  return html`<section class="block"><${ChartFrame} side=${html`<${RangePick} />`} table=${{ head: ['Tag', m.name, ...(full && !m.total && !m.rate ? ['Zeitraum davor'] : [])], rows: [...data].reverse().map(r => [fDay(r.d), m.fmt(r.v), ...(r.p != null ? [m.fmt(r.p)] : [])]) }}>
    <div class="facts" role="group" aria-label="Kennzahl">${facts.map(f => html`<button key=${f.x.id} class="fact" aria-pressed=${f.x === m} onClick=${() => { h.metric = f.x.id; draw(); }}><span>${f.x.name}</span><b>${f.big}</b><em>${f.sub || ' '}</em></button>`)}</div>
    <${LineChart} key=${c.id + m.id + n} rows=${data} fmt=${m.fmt} prev=${full && !m.total && !m.rate ? 'Davor' : null} marks=${marks} goal=${goal} label=${`${m.name} pro Tag, ${PLATFORMS[c.p].name}`} />
  </${ChartFrame}></section>`;
}

// All channels: one number per place, each is the way into that channel
function Totals() {
  const h = here(), [lit, setLit] = useState(null), n = h.range ?? 28, own = ownOpen();
  const sets = own.flatMap(c => { const s = seriesOf(c); return PLATFORMS[c.p].wide ? [{ id: c.id, c, name: PLATFORMS[c.p].name, k: 'views', s }, { id: c.id + '-s', c, name: PLATFORMS[c.p].clip, k: 'short', s }] : [{ id: c.id, c, name: PLATFORMS[c.p].name, k: 'short', s }]; }).filter(x => x.s.length);
  if (!sets.length) return html`<p class="wait">Öffne einen eigenen Kanal, um Zahlen zu sehen.</p>`;
  // YouTube reports two to three days late. The picture ends where all of them have reported, otherwise it would show a drop.
  const start = Math.min(...sets.map(x => +x.s[0].d)), yest = new Date(Math.max(+addDays(TODAY, -5), Math.min(...sets.map(x => +x.s.at(-1).d)))), total = Math.round((yest - start) / DAY) + 1, len = n ? Math.min(n, total) : total, days = [...Array(len)].map((_, k) => addDays(yest, k - len + 1));
  const val = (x, d) => { const k = Math.round((d - x.s[0].d) / DAY); return k < 0 ? 0 : x.s[k]?.[x.k] || 0; };
  const series = sets.map(x => ({ ...x, rows: days.map(d => val(x, d)) })), sum = x => x.rows.reduce((a, b) => a + b, 0);
  return html`<section class="block"><${ChartFrame} title="Aufrufe" side=${html`<${RangePick} />`} table=${{ head: ['Tag', ...series.map(s => s.name)], rows: days.map((d, k) => [fDay(d), ...series.map(s => num(s.rows[k]))]).reverse() }}>
    <div class="facts" role="group" aria-label="Aufrufe je Kanal">${series.map((s, n) => html`<button key=${s.id} class="fact link" onPointerEnter=${() => setLit(s.id)} onPointerLeave=${() => setLit(null)} onFocus=${() => setLit(s.id)} onBlur=${() => setLit(null)} onClick=${() => go({ v: 'analyse', range: n }, s.c.id)}><span><i class=${'key s' + n} />${s.name}</span><b>${num(sum(s))}</b></button>`)}</div>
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
    return html`<section class="block"><header class="block-head"><h2>Derselbe Clip auf ${{ 2: 'zwei', 3: 'drei', 4: 'vier' }[own.length] || own.length} Kanälen</h2><p>Je kräftiger das Feld, desto näher am besten Clip dieses Kanals.</p></header>
      <div class="matrix" style=${`--n:${own.length}`}><span />${own.map(o => html`<button class="mh" aria-pressed=${by === o.id} title="Danach ordnen" onClick=${() => act(() => h.by = by === o.id ? null : o.id, 'move')}><${Mark} p=${o.p} s=${16} />${PLATFORMS[o.p].clip}</button>`)}
      ${list.map(i => html`<button key=${i.id} class="ml" data-card=${i.id} onClick=${e => openVideo(i.id)}><span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span><span>${i.title}</span></button>
        ${own.map(o => { const x = v(i, o.id), f = (x / (max[o.id] || 1)) ** .75; return html`<span class=${'mc' + (f > .42 ? ' hi' : '')} style=${`--f:${Math.round(f * 100)}%`}>${x ? short(x) : '–'}</span>`; })}`)}</div></section>`;
  }
  const wide = PLATFORMS[c.p].wide, val = i => { const p = i.posts.find(q => q.ch === c.id); return wide ? [+p?.ctr, +p?.hold] : [+p?.stay, +p?.full]; };
  const pts = out.filter(i => i.kind === (wide ? 'long' : 'clip')).map(i => ({ i, x: val(i)[0], y: val(i)[1] })).filter(p => p.x > 0 && p.y > 0);
  const x = wide ? { label: 'Klickrate', fmt: pct } : { label: 'Bleiben nach 3 Sekunden', fmt: v => num(v) + ' %' }, y = { label: wide ? 'Angesehen' : 'Sehen bis zum Ende', fmt: v => num(v) + ' %' };
  if (pts.length < 3) return S.mode === 'own' && !(netOf(c) && isLive(c)) === 'own' && html`<section class="block"><header class="block-head"><h2>Wer klickt, wer bleibt</h2><p>Sobald drei Videos online sind und du bei ihnen ${wide ? 'Klickrate und angesehenen Anteil' : 'die Haltewerte'} einträgst, siehst du hier, was du öfter machen und was du ändern solltest.</p></header></section>`;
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
    return html`<section class="block"><div class="facts wide">${[['Follower', c.fans], ['Aufrufe aller Clips', all('views')], ['Likes', all('likes')]].map(([t, v]) => html`<div class="fact"><span>${t}</span><b>${num(v)}</b></div>`)}</div><p class="hint">${PLATFORMS[c.p].name} nennt nur den heutigen Stand, keinen Verlauf. Die Zentrale merkt ihn sich ab jetzt, in zwei Tagen steht hier die Kurve.</p></section><${Fresh} p=${c.p} />`;
  }
  if (c.p !== 'yt' || (y.mine && !isLive(c))) return html`<${OwnNumbers} c=${c} />`;
  if (!y.signed && !y.mine) return byHand || D().log.some(l => l.ch === c.id) ? html`<${OwnNumbers} c=${c} /><p class="fresh"><button class="quiet" onClick=${() => openSheet({ type: 'connect', p: 'yt' })}>Mit YouTube verbinden</button></p>` : html`<${Connect} onSkip=${() => setByHand(true)} />`;
  if (!live.days.length) return html`<section class="connect done"><h1>${y.trouble && !y.mine ? 'Das hat noch nicht geklappt.' : y.mine ? 'Noch keine Tageswerte.' : 'Deine Zahlen werden geladen.'}</h1><p>${y.trouble?.text || (y.mine ? 'YouTube liefert die ersten zwei bis drei Tage nach dem ersten Video. Die Kurve erscheint dann von selbst.' : 'Beim ersten Mal dauert das einen Moment.')}</p>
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
  return html`<section class="block"><${ChartFrame} side=${log.length > 0 && !open && html`<button class="pill" onClick=${() => setOpen(true)}>Stand eintragen</button>`} table=${{ head: ['Tag', ...F.map(x => x[1])], rows: [...log].reverse().map(l => [fDay(l.d + 'T00:00'), ...F.map(x => l[x[0]] != null ? exact(l[x[0]]) : '–')]) }}>
    ${log.length > 0 && html`<div class="facts" role="group" aria-label="Kennzahl">${F.map(x => html`<button class="fact" aria-pressed=${x === m} onClick=${() => { h.metric = x[0]; draw(); }}><span>${x[1]}</span><b>${last[x[0]] != null ? exact(last[x[0]]) : '–'}</b><em>${prev?.[x[0]] != null && last[x[0]] != null ? `${last[x[0]] >= prev[x[0]] ? '+' : '−'}${exact(Math.abs(last[x[0]] - prev[x[0]]))} seit ${fShort(prev.d + 'T00:00')}` : ' '}</em></button>`)}</div>`}
    ${open && html`<form class="entry" onSubmit=${add}><h2>${log.length ? 'Stand von heute' : `Wo steht ${PLATFORMS[c.p].name} heute?`}</h2>
      <div class="entry-f">${F.map(([k, t]) => html`<label for=${'n-' + k}><span>${t}</span><input id=${'n-' + k} inputmode="decimal" autocomplete="off" placeholder=${last?.[k] != null ? exact(last[k]) : '0'} value=${f[k] ?? ''} onInput=${e => setF({ ...f, [k]: e.currentTarget.value })} /></label>`)}</div>
      <footer><button class="pill">Eintragen</button>${log.length > 0 && html`<button type="button" class="pill ghost" onClick=${() => setOpen(false)}>Abbrechen</button>`}<p>Die Zahlen stehen in ${c.p === 'yt' ? 'YouTube Studio unter „Analytics“' : `den Statistiken der ${PLATFORMS[c.p].name}-App`}.${c.p === 'sc' ? ' ' + SNAP : ''}</p></footer></form>`}
    ${rows.length === 1 && !open && html`<p class="hint">Mit dem nächsten Eintrag beginnt hier die Kurve. Einmal pro Woche reicht.</p>`}
    ${rows.length > 1 && html`<${LineChart} key=${m[0]} rows=${rows} fmt=${exact} dots goal=${target && { v: target, label: rows.at(-1).v >= target ? `${num(target)} erreicht` : `Ziel ${num(target)}` }} label=${m[1]} />`}
  </${ChartFrame}></section>`;
}
function OwnTotals() {
  const list = ownOpen();
  return html`<section class="block"><div class="facts wide" role="group" aria-label="Kanäle">${list.map(c => { const l = D().log.filter(x => x.ch === c.id).sort((a, b) => a.d < b.d ? -1 : 1).at(-1); const fans = isLive(c) ? c.fans : l?.fans; return html`<button class="fact link" onClick=${() => go({ v: 'analyse' }, c.id)}><span>${tabName(c)}</span><b>${fans != null ? num(fans) : '–'}</b><em>${fans != null ? PLATFORMS[c.p].fans : c.p === 'yt' || netOf(c) ? 'Verbinden' : 'Stand eintragen'}</em></button>`; })}</div></section>`;
}

/* ---------- Radar ---------- */

const RADAR = 18, factor = r => r.views / (chan(r.ch)?.usual || r.views);
const times = f => nf1.format(f) + '×';
function Out({ r, big, channel }) {
  const done = D().items.some(i => i.from === r.id);
  return html`<article class=${'out' + (big ? ' big' : '')}>
    <div class="out-pic"><span class="thumb">${r.cover && html`<${Pic} i=${r} big=${big} />`}</span><b class="x">${times(factor(r))}</b></div>
    <h3>${r.title}</h3><p class="meta">${channel && html`<span>${chan(r.ch).name}</span>`}${short(r.views)} Aufrufe · ${ago(r.at)}</p>
    ${done ? html`<p class="noted"><${Icon} n="check" s=${16} />Als Idee gemerkt</p>` : html`<button class="pill small ghost" onClick=${() => openSheet({ type: 'create', kind: 'idea', from: r.id })}>Als Idee merken</button>`}
  </article>`;
}
function Radar() {
  const c = chan(S.tab), seen = D().channels.filter(x => !x.own && (!c || x.p === c.p)), ids = seen.map(x => x.id);
  const list = sorted(D().radar.filter(r => ids.includes(r.ch) && factor(r) >= 1.5), factor, true), [some, end] = useSome('radar', list, RADAR);
  if (!list.length) return html`<div class="page radar"><header class="page-head tall"><h1>${seen.length ? 'Gerade kein Ausreißer.' : `Du beobachtest noch niemanden${c ? ' auf ' + PLATFORMS[c.p].name : ''}.`}</h1>
    <p>Hier erscheinen Videos fremder Kanäle, die weit über deren üblichen Aufrufen liegen.</p><button class="pill" onClick=${() => { S.preset = { p: c?.p, own: false }; go({}, 'neu', () => document.getElementById('new-handle')?.focus()); }}>Kanal beobachten</button></header></div>`;
  return html`<div class="page radar"><header class="page-head tall"><h1>Ausreißer</h1><p>Videos beobachteter Kanäle, die ein Vielfaches ihrer üblichen Aufrufe erreichen.</p></header>
    <div class="outs">${some.map((r, k) => html`<${Out} key=${r.id} r=${r} big=${k === 0} channel />`)}${end}</div></div>`;
}

// Tab of a channel one only watches: its uploads, newest first
function Watched({ c }) {
  const list = sorted(D().radar.filter(r => r.ch === c.id), r => r.at, true), [some, end] = useSome('watched', list, RADAR), [f, setF] = useState({ t: '', v: '' });
  const own1 = S.mode === 'own' && !S.yt.watched[c.id]?.videos;
  const add = e => { e.preventDefault(); const v = parseNum(f.v); if (!f.t.trim() || v == null) return; const r = { id: uid(), ch: c.id, title: f.t.trim(), cover: null, at: iso(new Date()), views: v }; D().radar.push(r); own.save('radar', r); setF({ t: '', v: '' }); draw(); };
  return html`<div class="page radar"><header class="page-head tall"><h1>${c.name}</h1>
    ${c.missing ? html`<p>YouTube findet keinen Kanal mit dem Namen ${c.handle}. Schließe den Tab und öffne ihn mit dem Link zum Kanal.</p>` : own1 && c.p === 'yt' && S.yt.signed ? html`<p>Die Videos werden geladen.</p>` : own1 ? html`<label class="usual" for="usual">Übliche Aufrufe je Video<input id="usual" inputmode="numeric" placeholder="0" value=${c.usual ? num(c.usual) : ''} onChange=${e => { c.usual = parseNum(e.currentTarget.value) || 0; saveChannels(); draw(); }} /></label>`
      : html`<p>${short(c.fans)} ${PLATFORMS[c.p].fans}, üblich sind ${num(c.usual)} Aufrufe je Video.</p>`}</header>
    ${own1 && !(c.p === 'yt' && S.yt.signed) && html`<form class="line-form" onSubmit=${add}><label class="sr" for="w-t">Titel des Videos</label><input id="w-t" placeholder="Titel eines Videos" autocomplete="off" value=${f.t} onInput=${e => setF({ ...f, t: e.currentTarget.value })} /><label class="sr" for="w-v">Aufrufe</label><input id="w-v" class="n" placeholder="Aufrufe" inputmode="numeric" autocomplete="off" value=${f.v} onInput=${e => setF({ ...f, v: e.currentTarget.value })} /><button class="pill">Merken</button></form>`}
    <div class="outs even">${some.map(r => html`<${Out} key=${r.id} r=${r} />`)}${end}</div></div>`;
}

/* ---------- new tab ---------- */

const HOSTS = [['yt', /youtu\.?be/], ['tt', /tiktok\./], ['ig', /instagram\./], ['sc', /snapchat\./], ['tw', /twitch\./], ['x', /(^|\/|\.)(x|twitter)\.com/]];
function NewTab() {
  const pre = S.preset || {}, [t, setT] = useState(''), [p, setP] = useState(pre.p || 'yt'), [mine, setMine] = useState(pre.own ?? true);
  useEffect(() => { delete S.preset; }, []);
  const closed = D().channels.filter(c => !c.open).sort((a, b) => (b.closed || 0) - (a.closed || 0));
  const type = v => { setT(v); const f = HOSTS.find(([, re]) => re.test(v.toLowerCase())); if (f) setP(f[0]); };
  const handle = (/@([\w.-]+)/.exec(t) || /\/([\w.-]+)\/?$/.exec(t.trim()) || [, t.trim().replace(/\s+/g, '')])[1];
  const open = e => {
    e.preventDefault(); if (!handle) return;
    const old = D().channels.find(c => c.p === p && c.handle?.toLowerCase() === '@' + handle.toLowerCase());
    // a platform the brand is not on yet joins the brand, a second channel on the same platform stands for itself
    const kin = mine && D().channels.find(x => x.own && x.brand && !D().channels.some(y => y.own && y.brand === x.brand && y.p === p));
    const c = old || { id: 'k' + uid().slice(1), p, ...(kin && { brand: kin.brand }), name: /[@/]/.test(t) ? handle : t.trim(), handle: '@' + handle, own: mine, takt: PLATFORMS[p].wide ? 1 : 3, usual: 0, fans: 0 };
    if (!old) D().channels.push(c); c.open = true; c.seen = true; saveChannels(); go({ v: 'start' }, c.id);
  };
  return html`<div class="page newtab"><form onSubmit=${open}>
    <h1><label for="new-handle">Welcher Kanal?</label></h1>
    <input id="new-handle" class="giant" autocomplete="off" autocapitalize="off" spellcheck=${false} placeholder="@name oder Link" value=${t} onInput=${e => type(e.currentTarget.value)} />
    <div class="plats" role="group" aria-label="Plattform">${Object.entries(PLATFORMS).map(([id, x]) => html`<button type="button" key=${id} aria-pressed=${p === id} onClick=${() => setP(id)}><${Mark} p=${id} s=${28} /><span>${x.name}</span></button>`)}</div>
    <footer><${Seg} label="Wem gehört der Kanal" value=${mine} options=${[[true, 'Mein Kanal'], [false, 'Nur beobachten']]} onPick=${setMine} /><button class="pill" disabled=${!handle}>Öffnen</button></footer>
  </form>
  ${closed.length > 0 && html`<section class="shelf"><header><h2>Geschlossen</h2></header><div class="closed">${closed.map(c => html`<button key=${c.id} onClick=${() => { c.open = true; saveChannels(); go({ v: 'start' }, c.id); }}><${Mark} p=${c.p} s=${20} /><span>${c.own ? tabName(c) : c.name}</span></button>`)}</div></section>`}
  </div>`;
}
