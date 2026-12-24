// The house tab: how the active channels are doing, what came out last and which ideas are waiting.
// Only for looking, nothing is made here. Everything lives in one function, so its small helpers take no name away from the
// other files. The parts that only count are handed out too, for the tests.

const Home = (() => {
/* ---------- counting, without a page ---------- */

const SPAN = 30, WEEK = 7 * DAY, plus = l => l.reduce((a, b) => a + b, 0);

// The last 30 reported days of a channel, rows holds one entry per day. YouTube reports two to three days late: the span ends with
// the last day that has arrived, up to yesterday every comparison would show a drop. After five silent days the rest counts as empty.
function lately(rows, today = TODAY) {
  if (rows.length < 2) return null;
  const end = Math.max(+rows.at(-1).d, +addDays(today, -5)), len = Math.round((end - rows[0].d) / DAY) + 1, n = Math.min(SPAN, len);
  const days = Array.from({ length: len }, (_, k) => rows[k] ? rows[k].views + rows[k].short : 0), last = rows.slice(len - n);
  return { days, line: days.slice(-n), sum: plus(days.slice(-n)), shorts: plus(last.map(r => r.short)), more: plus(last.map(r => r.fans)), since: len < SPAN ? rows[0].d : null, end };
}
// Now against before, over spans of the same length that every channel has reported in full. Young channels are compared by the week
function growth(all) {
  const n = all.length && [SPAN, 14, 7].find(n => all.every(d => d.length >= 2 * n)); if (!n) return null;
  return { n, now: plus(all.map(d => plus(d.slice(-n)))), was: plus(all.map(d => plus(d.slice(-2 * n, -n)))) };
}
// 1.38 -> "38 % mehr als"
function ratio(f) {
  const p = Math.round((f - 1) * 100);
  return f >= 1.95 ? `${nfs.format(f)}\u2011mal so viele wie` : p > 2 ? `${p} % mehr als` : p < -2 ? `${-p} % weniger als` : 'so viele wie';
}

// What is usual: the middle of the last twenty videos of the same kind on the same channel that have been out for a week.
// Below five there is no usual yet.
function shelfOf(items, now = Date.now()) {
  const by = new Map();
  for (const i of items) if (i.state === 'online') for (const p of i.posts) if (known(p.views) && p.at && now - new Date(p.at) >= WEEK) { const k = p.ch + i.kind; if (!by.has(k)) by.set(k, []); by.get(k).push([p.at, +p.views, i.id]); }
  for (const l of by.values()) { l.sort((a, b) => a[0] < b[0] ? 1 : -1); l.length = Math.min(l.length, 21); }
  return by;
}
const known = v => v != null && v !== '';
const middle = l => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
// How many times the usual views a video has, on all its places together. In its first week a video is still collecting,
// so until then only the good news is told.
function against(i, posts, by, now = Date.now()) {
  let v = 0, u = 0; const l = posts.filter(p => known(p.views));
  for (const p of l) { const rest = (by.get(p.ch + i.kind) || []).filter(x => x[2] !== i.id).slice(0, 20); if (rest.length >= 5) { v += +p.views; u += middle(rest.map(x => x[1])); } }
  if (!u) return null; const f = v / u, young = l.some(p => now - new Date(p.at) < WEEK);
  return young && f < 1.15 ? null : { f, young };
}
const usually = ({ f, young }) => (young ? 'schon ' : '') + (f >= 1.95 ? `${nfs.format(f)}× üblich` : Math.abs(f - 1) < .13 ? 'wie üblich' : ratio(f) + ' üblich');

/* ---------- what is known about a channel ---------- */

const linkable = p => p === 'yt' || NETS.includes(p);
// fans, and the views as sum (of the last 30 days) or total (since the beginning, where no days are known yet). note: what has to be said about the views.
// say, go, act: what stands there instead as long as there is no number at all. bad: what is in the way, the errands on the left have the way out of it
function standing(c) {
  const rows = seriesOf(c), l = lately(rows), on = isLive(c), y = S.mode === 'own' && linkable(c.p) ? stateOf(c.p) : {}, bad = y.trouble && (on || !y.mine) ? troubleOf(c.p) : null;
  const x = { c, bad, fans: on ? c.fans : l ? plus(rows.map(r => r.fans)) : null };
  if (l) return { ...x, ...l, note: l.since ? `seit ${fShort(l.since)}` : '' };
  if (on) { // connected, but no days yet: the state of today is all there is. Nothing at all is nothing in 30 days too
    const m = y.mine, total = c.p === 'yt' ? m.channel.views : plus(m.videos.map(v => v.views || 0)); return { ...x, total, note: total ? 'insgesamt' : '' };
  }
  const log = D().log.filter(o => o.ch === c.id).sort((a, b) => a.d < b.d ? -1 : 1), last = log.at(-1), day = o => fShort(o.d + 'T00:00');
  if (last) {
    const k = last.views != null ? 'views' : 'fans', was = log.filter(o => o[k] != null).at(-2), up = was && last[k] - was[k], since = up > 0 ? `+${exact(up)} seit ${day(was)}` : `Stand vom ${day(last)}`;
    return { ...x, fans: last.fans ?? null, total: last.views ?? null, ...(k === 'views' ? { note: 'insgesamt, ' + since } : { fanNote: since }) };
  }
  if (S.mode !== 'own') return x;
  if (!linkable(c.p) || y.mine) return { ...x, say: 'Noch kein Stand', go: 'Stand eintragen', act: () => go({ v: 'analyse' }, c.id) };
  if (!y.signed) return { ...x, bad: null, say: 'Noch nicht verbunden', go: 'Verbinden', act: () => openSheet({ type: 'connect', p: c.p }) };
  return { ...x, say: y.trouble ? 'Noch keine Zahlen' : 'Wird geladen' };
}

/* ---------- the numbers ---------- */

// The way the views of all channels went together, over the days that every one of them has reported. Fewer than a week is no way yet
function together(list) {
  if (!list.length) return null; const end = Math.min(...list.map(x => x.end)), n = Math.min(SPAN, ...list.map(x => x.days.length - Math.round((x.end - end) / DAY))); if (n < 7) return null;
  return Array.from({ length: n }, (_, k) => plus(list.map(x => x.days[x.days.length - 1 - Math.round((x.end - end) / DAY) - (n - 1 - k)])));
}
// No axes: the number stands beside it, the exact curve is in Analyse. Before there is anything to draw, the line it will start on
function Trace({ line }) {
  const top = line && Math.max(...line); if (!top) return html`<span class="sum-wait" aria-hidden="true" />`;
  const W = 600, H = 100, pts = line.map((v, k) => [k / (line.length - 1) * W, 4 + (1 - v / top) * (H - 8)]), d = curveOf(pts);
  return html`<span class="trace" aria-hidden="true"><svg viewBox=${`0 0 ${W} ${H}`} preserveAspectRatio="none"><path class="line" d=${d} /></svg><i style=${`top:${pts.at(-1)[1]}%`} /></span>`;
}
// "38 % mehr als davor", nothing where there is nothing to compare
const versus = (g, before = 'davor') => !g || (!g.was && !g.now) ? '' : g.was ? `${ratio(g.now / g.was)} ${before}` : '';

// One column per own channel. A click anywhere in it leads to its numbers. tabName is long where two channels share a platform, there the name alone will do beside the face
function Channels({ list }) {
  const name = c => list.some(x => x.c !== c && x.c.p === c.p) && c.name || PLATFORMS[c.p].name, none = x => x.fans == null && x.sum == null && x.total == null, alone = list.length === 1;
  const cell = (n, note) => html`<b>${n == null ? '–' : num(n)}</b>${n != null && note ? html` <small>${note}</small>` : ''}`;
  return html`<div class="tab-box"><div><table class="chans" aria-label="Deine Kanäle"><thead><tr><td />${list.map(x => html`<th key=${x.c.id} scope="col" data-ch=${x.c.id}><button class="ch-hit" title=${`${tabName(x.c)}: zur Analyse`} onClick=${() => go({ v: 'analyse' }, x.c.id)}><${Face} c=${x.c} s=${40} /><span>${name(x.c)}</span></button>${x.bad && html`<i class="ch-bad" role="img" aria-label=${x.bad.text} title=${x.bad.text} />`}</th>`)}</tr></thead>
    <tbody><tr><th scope="row">Abos</th>${list.map(x => none(x) && x.say ? html`<td key=${x.c.id} class="ch-say">${x.say}</td>` : html`<td key=${x.c.id}>${cell(x.fans, x.more ? `${x.more > 0 ? '+' : '−'}${num(Math.abs(x.more))}` : x.fanNote)}</td>`)}</tr>
      <tr><th scope="row">Aufrufe, <span>30 Tage</span></th>${list.map(x => none(x) && x.say ? html`<td key=${x.c.id}>${x.go && html`<button class="pill small ghost ch-go" disabled=${!!S.asking} onClick=${x.act}>${x.go}</button>`}</td>` : html`<td key=${x.c.id}>${cell(x.sum ?? x.total, x.note || (x.days && !alone && versus((g => g?.n === SPAN && g)(growth([x.days])))))}</td>`)}</tr></tbody></table></div></div>`;
}

// All views together, in a dark field of their own. It only adds up what belongs together: days with days
function Total({ list }) {
  const daily = list.filter(x => x.days), totals = list.filter(x => x.total != null), some = daily.length ? daily : totals, n = some.length ? plus(some.map(x => x.sum ?? x.total)) : null, days = daily.length > 0 || n === 0;
  const out = list.filter(x => !some.includes(x) && (x.total > 0 || x.bad)).map(x => tabName(x.c)), g = growth(daily.map(x => x.days)), young = daily.length > 0 && daily.every(x => x.since) && new Date(Math.min(...daily.map(x => x.since)));
  const says = n == null ? list.some(x => x.go) ? 'Verbinde einen Kanal, dann zählt er hier mit.' : 'Noch keine Zahlen.' : !days ? 'seit Beginn. Die letzten 30 Tage stehen hier, sobald ein paar Tage gezählt sind.'
    : (young ? `seit dem ${fDate(young)}` : 'in den letzten 30 Tagen') + (out.length ? `, ohne ${out.join(' und ')}` : '') + (versus(g) ? g.n === SPAN ? `, ${versus(g)}` : `. Die letzten ${g.n} Tage ${versus(g, `die ${g.n} davor`)}.` : '');
  return html`<section class=${'total' + (list.length === 1 ? ' on-' + list[0].c.p : '')} aria-label="Aufrufe insgesamt"><p class="total-n">${n != null && html`<b>${num(n)}</b>`}<span><strong>Aufrufe insgesamt</strong>${says}</span></p><${Trace} line=${together(daily)} /></section>`;
}

function Figures({ list }) {
  if (!list.length) return html`<div><h1 class="sum-say">Kein Kanal offen.</h1><p class="sum-why">Öffne oben den Tab eines eigenen Kanals, dann steht hier, wie er läuft.</p></div>`;
  return html`<div><h1 class="sr">Start</h1><div class=${'figs' + (list.length === 1 ? ' one' : '')}><${Channels} list=${list} /><${Total} list=${list} /></div><${AllFresh} list=${list} /></div>`;
}

// One small line for the whole page: how fresh the numbers are. What is in the way stands with the errands on the left, only the iPhone has none and says it here
function AllFresh({ list }) {
  const ps = [...new Set(list.filter(x => isLive(x.c)).map(x => x.c.p))], all = ps.map(stateOf), bad = S.phone ? [...new Set(list.filter(x => x.bad).map(x => x.bad.text))] : []; if (!ps.length && !bad.length) return null;
  const at0 = ps.length && new Date(Math.min(...all.map(y => y.mine.at))), busy = all.some(y => y.busy), last = ps.includes('yt') && live.days.at(-1);
  return html`<p class="fresh" role="status"><span>${bad.length ? bad.join(' ') + ' ' : ''}${busy ? 'Neue Zahlen werden geladen.' : at0 ? `Abgerufen ${dayDiff(at0) === 0 ? 'heute' : when(at0).toLowerCase()} um ${fTime(at0)}${last ? `, YouTube bis zum ${fDate(last.d)}` : ''}.` : ''}</span>
    ${!S.phone && html`<button class="quiet" disabled=${busy} onClick=${() => ps.forEach(p => zentrale.sync(p))}>Aktualisieren</button>`}</p>`;
}

/* ---------- the videos and the ideas ---------- */

// Upright and wide pictures stand at the same height, like frames on a strip. On the iPhone they lie below each other.
function Latest({ i, posts, by }) {
  const clip = i.kind === 'clip', told = posts.filter(p => known(p.views)), v = plus(told.map(p => +p.views)), x = against(i, posts, by), first = posts.reduce((a, p) => p.at && (!a || p.at < a) ? p.at : a, '');
  return html`<article class=${'last' + (clip ? ' v' : '')} data-card=${i.id}><button class="last-hit" onClick=${e => openVideo(i.id, null, e.currentTarget)}>
    <span class="thumb"><${Pic} i=${i} pos=${clip ? i.pos : null} />${!clip && i.dur && html`<span class="dur">${clock(i.dur)}</span>`}</span>
    <span class="last-t"><span class="last-v">${told.length ? html`<b>${clip ? short(v) : num(v)}</b> Aufrufe` : 'Aufrufe unbekannt'}</span>${x && html`<span class="last-x">${usually(x)}</span>`}
      <span class="last-n">${i.title}</span><span class="last-m"><${Glyphs} posts=${posts} />${first && ago(first)}</span></span>
  </button></article>`;
}
function Online({ open }) {
  const mine = new Set(open.map(c => c.id)), items = D().items, h = here(), posts = i => i.posts.filter(p => mine.has(p.ch)), at = i => posts(i).reduce((a, p) => p.at > a ? p.at : a, '');
  const out = sorted(items.filter(i => i.state === 'online' && i.posts.some(p => mine.has(p.ch))), at, true), by = shelfOf(items);
  const [some, end] = useSome('last', out, 16), n = h.many?.below || 6, tile = i => html`<${Latest} key=${i.id} i=${i} posts=${posts(i)} by=${by} />`;
  if (!out.length) { const next = byDate(items.filter(i => i.state === 'work' && (i.posts.length ? i.posts.some(p => mine.has(p.ch)) : mine.has(homeOf(i)))))[0]; return next ? html`<${Soon} i=${next} />` : html`<${Still} title="Zuletzt online" text="Noch nichts. Dein erstes Video steht hier, sobald es online ist." />`; }
  return html`<${Shelf} title="Zuletzt online">${S.phone ? html`<div class="lasts">${out.slice(0, n).map(tile)}</div>${out.length > n && html`<button class="quiet" onClick=${() => { (h.many ||= {}).below = n + 12; draw(); }}>Ältere zeigen</button>`}` : html`<${Rail} cls="strip-pics">${some.map(tile)}${end}</${Rail}>`}</${Shelf}>`;
}
// As long as nothing is online, that place belongs to the first video: as wide as the page, with how far it has come. Only to look at, a click opens it
function Soon({ i }) {
  const clip = i.kind === 'clip';
  return html`<section class=${`stage soon${clip ? ' clip' : ''}${i.cover ? '' : ' bare'}`} data-id=${i.id} aria-label=${clip ? 'Dein erster Clip' : 'Dein erstes Video'}>
    <${StagePic} i=${i} />
    <div class="stage-in"><p class="stage-when"><span>${clip ? 'Dein erster Clip' : 'Dein erstes Video'}</span><span class="soon-at">${due(i)}</span></p><h2><button class="soon-hit" data-still onClick=${e => openVideo(i.id, null, e.currentTarget)}>${i.title}</button></h2></div>
    <${Scrub} i=${i} still />
  </section>`;
}
// Which channel an idea is for is only said where there is more than one
function Ideas() {
  const all = sorted(D().items.filter(i => i.state === 'idea'), i => i.made || '', true), [some, end] = useSome('ideas', all), many = D().channels.filter(c => c.own).length > 1;
  if (!all.length) return html`<${Still} title="Ideen" text="Noch keine gesammelt. Neue schreibst du im Tab deines Kanals auf." />`;
  const tile = i => { const c = many && chan(homeOf(i)); return html`<article key=${i.id} class=${'thought' + (i.kind === 'clip' ? ' v' : '')} data-card=${i.id}><button class="last-hit" onClick=${e => openVideo(i.id, null, e.currentTarget)}>
    <span class="thumb"><${Pic} i=${i} pos=${i.pos} /></span><span class="last-t"><span class="last-n">${i.title}</span>${c && html`<span class="last-m"><${Mark} p=${c.p} s=${14} />${tabName(c)}</span>`}</span></button></article>`; };
  return html`<${Shelf} title="Ideen">${S.phone ? html`<div class="thoughts">${some.map(tile)}${end}</div>` : html`<${Rail} cls=${'thoughts' + (all.length < 4 ? ' few' : '')}>${some.map(tile)}${end}</${Rail}>`}</${Shelf}>`;
}
const Still = ({ title, text }) => html`<section class="still"><h2>${title}</h2><p>${text}</p></section>`;

// On the iPhone the logo stands large on the empty page. When the first numbers arrive, it flies up into the header
function Logo() { useLayoutEffect(() => () => queueMicrotask(() => Logo3.show()), []); return html`<${Room} />`; }

function Home() {
  const open = ownOpen(), list = open.map(standing), empty = !list.some(x => x.fans != null || x.total != null) && !D().items.some(i => i.state === 'online');
  return html`<div class="page home"><div key="z">${S.phone && empty && html`<${Logo} />`}</div>
    <${Figures} key="sum" list=${list} /><${Online} key="last" open=${open} /><${Ideas} key="ideas" />
    ${S.phone && html`<${PhoneLine} key="mac" />`}
    ${S.mode === 'demo' && html`<p class="foot">Alle Videos, Kanäle und Zahlen in diesem Bereich sind erfunden. Unter „Meins“ ist dein eigener Kanal.</p>`}
  </div>`;
}
return Object.assign(Home, { lately, growth, together, ratio, shelfOf, against, usually, standing });
})();
