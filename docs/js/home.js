// The house tab: how the active channels are doing, what came out last and which ideas are waiting.
// Only for looking, nothing is made here. Everything lives in one function, so its small helpers take no name away from the
// other files. The parts that only count are handed out too, for the tests.

const Home = (() => {
/* ---------- counting, without a page ---------- */

const SPAN = 28, WEEK = 7 * DAY, plus = l => l.reduce((a, b) => a + b, 0);

// The last 28 reported days of a channel, rows holds one entry per day. YouTube reports two to three days late: the span ends with
// the last day that has arrived, up to yesterday every comparison would show a drop. After five silent days the rest counts as empty.
function lately(rows, today = TODAY) {
  if (rows.length < 2) return null;
  const end = Math.max(+rows.at(-1).d, +addDays(today, -5)), len = Math.round((end - rows[0].d) / DAY) + 1, n = Math.min(SPAN, len);
  const days = Array.from({ length: len }, (_, k) => rows[k] ? rows[k].views + rows[k].short : 0), last = rows.slice(len - n);
  return { days, line: days.slice(-n), sum: plus(days.slice(-n)), shorts: plus(last.map(r => r.short)), more: plus(last.map(r => r.fans)), since: len < SPAN ? rows[0].d : null };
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
function standing(c) {
  const rows = seriesOf(c), l = lately(rows), on = isLive(c), x = { c, fans: on ? c.fans : l ? plus(rows.map(r => r.fans)) : null };
  if (l) return { ...x, ...l };
  if (on) { // connected, but no days yet: the state of today is all there is
    const m = stateOf(c.p).mine, total = c.p === 'yt' ? m.channel.views : plus(m.videos.map(v => v.views || 0));
    return { ...x, total, note: c.p === 'yt' ? 'YouTube liefert die ersten Tageswerte zwei bis drei Tage nach dem ersten Video.' : 'Der Verlauf kommt in zwei Tagen dazu.', brief: 'insgesamt' };
  }
  const log = D().log.filter(o => o.ch === c.id).sort((a, b) => a.d < b.d ? -1 : 1), last = log.at(-1), day = o => fShort(o.d + 'T00:00');
  if (last) {
    const k = last.views != null ? 'views' : 'fans', l = log.filter(o => o[k] != null), was = l.at(-2), up = was && last[k] - was[k];
    const since = up > 0 ? `+${exact(up)} seit ${day(was)}` : `Stand vom ${day(last)}`;
    return { ...x, fans: last.fans ?? null, total: last.views ?? null, dots: l.map(o => [+midnight(o.d + 'T00:00'), o[k]]), note: up > 0 ? `${exact(up)} mehr seit dem ${day(was)}` : since, brief: k === 'views' ? 'insgesamt, ' + since : since };
  }
  if (S.mode !== 'own') return x;
  const y = stateOf(c.p), name = PLATFORMS[c.p].name;
  if (!linkable(c.p) || y.mine) return { ...x, say: 'Noch kein Stand eingetragen', long: `${name} trägst du von Hand ein, einmal pro Woche reicht.`, go: 'Stand eintragen', act: () => go({ v: 'analyse' }, c.id) };
  if (!y.signed) return { ...x, say: 'Noch nicht verbunden', long: `Verbinde ${name}, dann steht hier jeden Tag, wie oft deine Videos gesehen werden.`, go: 'Verbinden', act: () => openSheet({ type: 'connect', p: c.p }) };
  if (!y.trouble) return { ...x, say: 'Zahlen werden geladen', long: 'Beim ersten Mal dauert das einen Moment.', busy: true };
  const again = y.trouble.kind === 'login' || y.trouble.kind === 'nochannel', say = y.trouble.kind === 'login' ? wantsBack(c.p) : y.trouble.text;
  return { ...x, say, long: say, bad: true, ...(!S.phone && (again ? { go: 'Anmelden', act: () => renew(c.p) } : { go: 'Noch einmal abrufen', act: () => zentrale.sync(c.p) })) };
}
const wantsBack = p => `${WANTS[p]} möchte, dass du dich neu ${S.phone ? 'am Mac ' : ''}anmeldest.`;

/* ---------- the numbers ---------- */

// The way the views went, as large as the place it gets. No axes: the numbers stand beside it, the exact curve is in Analyse
function Trace({ x, big }) {
  const p = x.dots || x.line?.map((v, k) => [k, v]); if (!p || p.length < 2) return null;
  const W = 600, H = 100, a = p[0][0], z = p.at(-1)[0], v = p.map(q => q[1]), low = x.dots ? Math.min(...v) * .98 : 0, top = Math.max(...v) - low || 1;
  const pts = p.map(q => [(q[0] - a) / (z - a) * W, 4 + (1 - (q[1] - low) / top) * (H - 8)]), d = curveOf(pts);
  return html`<span class=${'trace' + (big ? ' big' : '')} aria-hidden="true"><svg viewBox=${`0 0 ${W} ${H}`} preserveAspectRatio="none">${!x.dots && html`<path class="area" d=${`${d}L${W} ${H}L0 ${H}Z`} />`}<path class="line" d=${d} /></svg><i style=${`top:${pts.at(-1)[1]}%`} /></span>`;
}
const Fans = ({ x }) => x.fans == null ? null : html`${num(x.fans)} ${PLATFORMS[x.c.p].fans}${x.more ? html` <em>${x.more > 0 ? '+' : '−'}${num(Math.abs(x.more))}</em>` : ''}`;
const Way = ({ x }) => x.go ? html`<button class="way" disabled=${!!S.asking} onClick=${x.act}>${x.go}</button>` : null;
const Trend = ({ g }) => {
  if (!g || (!g.was && !g.now)) return null; const f = g.was ? g.now / g.was : 2, up = f > 1.02, down = f < .98, span = n => `in den ${n} ${n === SPAN ? 'Tagen ' : ''}davor`;
  return html`<p class="trend">${(up || down) && html`<${Icon} n=${up ? 'arrow-up' : 'arrow-down'} s=${20} />`}<span>${g.n < SPAN ? `In den letzten ${g.n} Tagen ` : ''}${g.was ? `${ratio(f)} ${span(g.n)}` : `${span(g.n)} waren es keine`}</span></p>`;
};

// One line per channel, the whole line leads to its numbers
function Line({ x }) {
  const g = x.days && !x.since && growth([x.days]), n = x.sum ?? x.total;
  return html`<li class=${'ch on-' + x.c.p}><${Face} c=${x.c} s=${46} /><div class="ch-n"><button class="ch-hit" title="Zur Analyse" onClick=${() => go({ v: 'analyse' }, x.c.id)}>${tabName(x.c)}</button><p><${Fans} x=${x} /></p></div>
    ${x.dawn ? html`<span class="sum-wait" aria-hidden="true" /><p class="ch-v"><span>${x.say}</span></p>` : n != null || x.dots ? html`<${Trace} x=${x} /><p class="ch-v">${n != null && html`<b>${num(n)}</b>`}<span>${x.since ? `seit ${fShort(x.since)}` : !g ? x.brief : g.was ? html`${ratio(g.now / g.was).replace(/ (als|wie)$/, '')}<i> ${/als$/.test(ratio(g.now / g.was)) ? 'als' : 'wie'} davor</i>` : 'davor keine'}</span></p>`
      : html`<p class=${'ch-say' + (x.bad ? ' bad' : '')}><span>${x.say}</span><${Way} x=${x} /></p>`}</li>`;
}

function Figures({ list }) {
  const daily = list.filter(x => x.days), totals = list.filter(x => x.total != null), with1 = daily.length ? daily : totals;
  // With numbers from a single channel, that channel is the headline. Its number does not appear a second time below
  const lead = list.length === 1 ? list[0] : with1.length === 1 ? with1[0] : null, rest = list.filter(x => x !== lead);
  const n = lead ? lead.sum ?? (lead.total || null) : with1.length ? plus(with1.map(x => x.sum ?? x.total)) : null, fansOnly = lead && n == null && lead.fans > 0 && !lead.say && lead.total == null;
  const others = daily.length && !lead ? totals.map(x => tabName(x.c)) : [];
  const label = fansOnly ? PLATFORMS[lead.c.p].fans : !daily.length ? 'Aufrufe insgesamt' : lead?.since ? `Aufrufe seit dem ${fDate(lead.since)}` : 'Aufrufe in 28 Tagen' + (others.length ? `, ohne ${others.join(' und ')}` : '');
  const part = lead?.shorts > 0 && lead.shorts < lead.sum && PLATFORMS[lead.c.p].wide ? `, ${num(lead.shorts)} davon ${PLATFORMS[lead.c.p].clip}` : ''; // Analyse counts them apart
  const say = !list.length ? ['Kein Kanal offen.', 'Öffne oben den Tab eines eigenen Kanals, dann steht hier, wie er läuft.'] : !lead ? [list.some(x => x.fans != null) ? 'Noch keine Aufrufe.' : 'Noch keine Zahlen.', 'Verbinde deine Kanäle, dann steht hier jeden Tag, wie oft deine Videos gesehen werden.']
    : lead.busy ? ['Deine Zahlen werden geladen.', lead.long] : lead.bad ? ['Das hat noch nicht geklappt.', lead.long] : lead.total === 0 ? ['Noch keine Aufrufe.', lead.note] : ['Noch keine Zahlen.', lead.long];
  const has = n != null || fansOnly, wide = lead && has, dawn = lead && !has && lead.total === 0;
  const part2 = lead && has && html`<p aria-hidden="true">${label + part}</p>`;
  return html`<div><section class=${'sum' + (lead ? ' on-' + lead.c.p : '') + (wide ? ' lead' : '') + (has ? '' : dawn ? ' dawn' : ' bare')} aria-label="Zahlen">
    ${dawn ? html`<h1 class="sr">${say[0]}</h1><ul class="chs"><${Line} x=${{ ...lead, say: 'Noch keine Aufrufe', dawn }} /></ul>` : html`
    ${lead && html`<div class="sum-c"><${Face} c=${lead.c} s=${46} /><div><button class="ch-hit" title="Zur Analyse" onClick=${() => go({ v: 'analyse' }, lead.c.id)}>${tabName(lead.c)}</button>${part2}</div></div>`}
    ${has ? html`<div class="sum-top"><h1><span class=${lead ? 'sr' : ''}>${label + part}</span> <b style=${`--len:${num(fansOnly ? lead.fans : n).length}`}>${num(fansOnly ? lead.fans : n)}</b></h1>${lead && !fansOnly && lead.fans != null ? html`<p class="sum-f"><b>${num(lead.fans)}</b> <span>${PLATFORMS[lead.c.p].fans}${lead.more ? html` <em>${lead.more > 0 ? '+' : '−'}${num(Math.abs(lead.more))}</em>` : ''}</span></p>` : null}${!lead && daily.length > 0 && html`<${Trend} g=${growth(daily.map(x => x.days))} />`}</div>
        ${lead && (daily.length ? html`<${Trend} g=${growth([lead.days])} />` : lead.note && html`<p class="trend"><span>${lead.note}</span></p>`)}${lead && html`<${Trace} x=${lead} big />`}`
      : html`<h1 class="sum-say">${say[0]}</h1><p class="sum-why">${say[1]} ${lead && html`<${Way} x=${lead} />`}</p>${lead && html`<span class="sum-wait" aria-hidden="true" />`}`}`}
  </section>
  ${rest.length > 0 && html`<ul class="chs" aria-label="Kanäle">${rest.map(x => html`<${Line} key=${x.c.id} x=${x} />`)}</ul>`}<${AllFresh} list=${list} note=${dawn && say[1]} /></div>`;
}

// One line for the whole page: how fresh the numbers are, or what is in the way
function AllFresh({ list, note }) {
  const ps = [...new Set(list.filter(x => isLive(x.c)).map(x => x.c.p))], all = ps.map(stateOf); if (!ps.length) return null;
  const at0 = new Date(Math.min(...all.map(y => y.mine.at))), busy = all.some(y => y.busy), last = ps.includes('yt') && live.days.at(-1), bad = ps.filter(p => stateOf(p).trouble), login = bad.filter(p => stateOf(p).trouble.kind === 'login');
  return html`<p class="fresh" role="status">${note && html`<span>${note}</span>`}${bad.length > 0 && html`<b>${[...new Set(bad.map(p => login.includes(p) ? wantsBack(p) : stateOf(p).trouble.text))].join(' ')}</b>`}<span>${busy ? 'Neue Zahlen werden geladen.' : `Abgerufen ${dayDiff(at0) === 0 ? 'heute' : when(at0).toLowerCase()} um ${fTime(at0)}.`}${last && !busy && !note ? ` YouTube liefert die Tageswerte bis zum ${fDate(last.d)}.` : ''}</span>
    ${S.phone ? null : login.length ? html`<button class="pill small" disabled=${!!S.asking} onClick=${() => renew(login[0])}>Anmelden</button>` : html`<button class="quiet" disabled=${busy} onClick=${() => ps.forEach(p => zentrale.sync(p))}>Aktualisieren</button>`}</p>`;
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
return Object.assign(Home, { lately, growth, ratio, shelfOf, against, usually, standing });
})();
