// The close look: at one of his videos, at who watches his channel, and at the channels he only observes.
// Everything here is worked out from what the platforms really tell. What they keep to themselves is left out, never guessed.

const { Seen, Deep, Viewers, Every, SeenSheet } = (() => {
const share = v => v < 1 && v > 0 ? 'unter 1 %' : num(v) + ' %', rate = v => v > 0 && v < .05 ? 'unter 0,1 %' : (v < 10 ? nf1.format(v) : num(v)) + ' %', signed = n => `${n < 0 ? '−' : '+'}${short(Math.abs(n))}`;
const middle = l => { if (!l.length) return null; const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const length = s => s < 3600 ? `${clock(s)} Min.` : `${clock(s)} Std.`, age = d => Math.max(1, (Date.now() - new Date(d)) / DAY), LONG = 180;

/* ---------- pieces ---------- */

const Tiles = ({ list, label }) => { const l = list.filter(x => x && x[1] != null); return l.length > 0 && html`<dl class="tiles" aria-label=${label}>${l.map(([t, v, sub]) => html`<div key=${t}><dt>${t}</dt><dd>${v}</dd>${sub && html`<dd class="tile-s">${sub}</dd>`}</div>`)}</dl>`; };
// Shares as bars, the longest fills the row. rows: [name, value, text?]
function Bars({ title, rows, fmt, most = 6, note }) {
  const l = rows.filter(r => r[1] > 0); if (!l.length) return null; const sum = l.reduce((a, r) => a + r[1], 0), max = Math.max(...l.map(r => r[1]));
  return html`<section class="bars"><h3>${title}</h3><ul>${l.slice(0, most).map(([t, v, s]) => html`<li key=${t}><span>${t}${s && html`<em>${s}</em>`}</span><b>${fmt ? fmt(v) : share(v / sum * 100)}</b><i aria-hidden="true"><u style=${`width:${(v / max * 100).toFixed(1)}%`} /></i></li>`)}</ul>${note && html`<p>${note}</p>`}</section>`;
}
// Curve with a switch above it. sets: [{ id, name, fmt, rows: [{ d, v }] }]
function Curve({ title, sets, start, side }) {
  const [on, setOn] = useState(start), l = sets.filter(s => s.rows.length > 1), s = l.find(x => x.id === on) || l[0]; if (!s) return null;
  return html`<div class="curve"><${ChartFrame} title=${title} side=${html`${side}${l.length > 1 && html`<${Seg} label="Kennzahl" value=${s.id} options=${l.map(x => [x.id, x.name])} onPick=${setOn} />`}`} table=${{ head: ['Tag', s.name], rows: [...s.rows].reverse().map(r => [fDay(r.d), s.fmt(r.v)]) }}>
    <${LineChart} key=${s.id + s.rows.length} rows=${s.rows} fmt=${s.fmt} height=${260} label=${s.name} /></${ChartFrame}></div>`;
}
const asDay = d => midnight(d + 'T00:00');
// From totals to what came in per day. After a gap it is spread evenly over the days in between
function perDay(days, k) {
  const l = days.filter(r => r[k] != null), out = [];
  for (let n = 1; n < l.length; n++) { const a = asDay(l[n - 1].d), gap = Math.max(1, Math.round((asDay(l[n].d) - a) / DAY)); for (let g = 1; g <= gap; g++) out.push({ d: addDays(a, g), v: Math.max(0, (l[n][k] - l[n - 1][k]) / gap) }); }
  return out;
}
const trailRows = l => perDay((l || []).map(([d, v]) => ({ d, v })), 'v');
// How much a total has moved since about n days ago, and since when that is really known
function moved(days, k, n) {
  const l = days.filter(r => r[k] != null); if (l.length < 2) return null; const from = l.find(r => dayDiff(asDay(r.d)) >= -n) || l[0], last = l.at(-1); if (from === last) return null;
  return { by: last[k] - from[k], days: Math.round((asDay(last.d) - asDay(from.d)) / DAY) };
}
const movedText = m => m && `${signed(m.by)} in ${m.days === 1 ? 'einem Tag' : m.days + ' Tagen'}`;

/* ---------- a channel he observes ---------- */

const lookOf = c => S.mode === 'own' ? S.yt.watched?.[c.id] : null;
const pageOf = c => { const h = (c.handle || '').replace(/^@/, ''); return { yt: `https://www.youtube.com/${/^UC[\w-]{22}$/.test(h) ? 'channel/' + h : '@' + h}`, ig: `https://www.instagram.com/${h}/`, tt: `https://www.tiktok.com/@${h}` }[c.p]; };
const bladeOf = c => { const h = (c.handle || '').replace(/^@/, ''); return { yt: `https://socialblade.com/youtube/${/^UC[\w-]{22}$/.test(h) ? 'channel/' + h : 'handle/' + h}`, ig: `https://socialblade.com/instagram/user/${h}`, tt: `https://socialblade.com/tiktok/user/${h}` }[c.p]; };
// All of its videos in one shape. Numbers typed in by hand or from the example only know title, date and views
function videosOf(c) {
  const w = lookOf(c), l = w?.all?.length ? w.all.map(v => ({ ...v, id: plainId('r', v.vid), ch: c.id })) : D().radar.filter(r => r.ch === c.id), hand = w?.all?.length ? D().radar.filter(r => r.ch === c.id && !r.auto) : [];
  return [...l, ...hand].map(v => { const t = (w?.trail?.[v.vid] || []), a = t.at(-2), b = t.at(-1); return { ...v, trail: t, pace: a && b ? (b[1] - a[1]) / Math.max(1, Math.round((asDay(b[0]) - asDay(a[0])) / DAY)) : null }; });
}

function Seen({ c, cards }) {
  const all = videosOf(c), w = lookOf(c), h = here(), wide = PLATFORMS[c.p].wide, kinds = wide && all.some(v => v.dur > LONG) && all.some(v => v.dur && v.dur <= LONG), kind = kinds ? h.seenKind || 'all' : 'all', order = h.seenOrder || 'new';
  const list = all.filter(v => kind === 'all' || (kind === 'long') === v.dur > LONG), counted = list.filter(v => v.views != null), days = w?.days || [];
  const liked = middle(counted.filter(v => v.likes != null && v.views > 0).map(v => v.likes / v.views * 100)), talked = middle(counted.filter(v => v.comments != null && v.views > 0).map(v => v.comments / v.views * 1000));
  const lately = list.filter(v => age(v.at) <= 90), span = list.length ? Math.min(90, age(list.reduce((a, v) => v.at < a ? v.at : a, list[0].at))) : 0, monthly = span >= 14 ? lately.length / span * 30.4 : null;
  const usual = kind === 'all' ? c.usual : middle(counted.filter(v => age(v.at) > 7).map(v => v.views)) ?? c.usual, sorts = { new: v => v.at, top: v => v.views ?? -1, pace: v => v.pace ?? -1, talk: v => v.views > 0 && v.comments != null ? v.comments / v.views : -1 };
  const shown = sorted(list, sorts[order] || sorts.new, true), [some, end] = useSome('seen' + kind + order, shown, 18), set = (k, v) => { h[k] = v; draw(); };
  const daily = perDay(days, 'views'), fans = PLATFORMS[c.p].fans, total = w?.total, week = daily.slice(-7);
  if (!all.length) return null;
  const orders = [['new', 'Neueste'], ['top', 'Meiste Aufrufe'], ...(list.some(v => v.pace != null) ? [['pace', 'Wächst gerade']] : []), ...(list.some(v => v.comments != null) ? [['talk', 'Meiste Diskussion']] : [])];
  return html`${kinds && html`<div class="seen-pick"><${Seg} label="Art der Videos" value=${kind} options=${[['all', 'Alles'], ['long', 'Über 3 Minuten'], ['short', 'Kürzer']]} onPick=${v => set('seenKind', v)} /></div>`}
    <${Tiles} label="Kennzahlen" list=${[
      total && [fans, total.fans != null ? short(total.fans) : null, movedText(moved(days, 'fans', 30))],
      total?.views != null && ['Aufrufe gesamt', short(total.views), movedText(moved(days, 'views', 30))],
      week.length > 0 && ['Aufrufe am Tag', short(sumOf(week, 'v') / week.length), week.length > 1 ? `Schnitt aus ${week.length} Tagen` : 'seit gestern'],
      ['Üblich je Video', usual ? short(usual) : null, usual && c.fans ? `${share(usual / c.fans * 100)} der ${fans}` : null],
      ['Neue Videos', monthly != null ? `${nfs.format(monthly)} im Monat` : null, total?.n != null ? `${num(total.n)} insgesamt` : null],
      ['Likes', liked != null ? rate(liked) : null, 'der Aufrufe'],
      ['Kommentare', talked != null ? nfs.format(talked) : null, 'je 1.000 Aufrufe'],
      ['Übliche Länge', middle(list.filter(v => v.dur).map(v => v.dur)) != null ? length(middle(list.filter(v => v.dur).map(v => v.dur))) : null],
    ]} />
    ${cards.echo(list, usual)}
    ${days.length > 0 && (days.length > 2 ? html`<${Curve} title="Verlauf" sets=${[{ id: 'views', name: 'Aufrufe am Tag', fmt: num, rows: daily }, { id: 'fans', name: fans, fmt: num, rows: days.filter(r => r.fans != null).map(r => ({ d: asDay(r.d), v: r.fans })) }]} />`
      : html`<p class="seen-note">Der Verlauf wächst ab jetzt mit. ${PLATFORMS[c.p].name} verrät bei fremden Kanälen nur den Stand von heute, deshalb schreibt die Zentrale ihn jeden Tag auf. Die Kurve steht in zwei Tagen hier.</p>`)}
    <${Works} list=${counted} />
    <section class="shelf"><header><h2>${wide ? 'Videos' : 'Beiträge'}</h2>${orders.length > 1 && html`<${Seg} label="Reihenfolge" value=${order} options=${orders} onPick=${v => set('seenOrder', v)} />`}</header>
      <div class="outs">${some.map(v => cards.card(v, usual, line(v, order)))}${end}</div></section>
    ${S.mode === 'own' && pageOf(c) && html`<p class="seen-links"><button class="pill small ghost" onClick=${() => zentrale.open(pageOf(c)).catch(say)}>Auf ${PLATFORMS[c.p].name} ansehen</button><button class="pill small ghost" onClick=${() => zentrale.open(bladeOf(c)).catch(say)}>Auf Social Blade ansehen</button></p>`}`;
}
// What stands under a video in the list
const line = v => [v.dur && clock(v.dur), v.likes != null && v.views > 0 && `${rate(v.likes / v.views * 100)} Likes`, v.comments != null && `${short(v.comments)} Kommentare`, v.pace > 0 && `${signed(v.pace)} am Tag`].filter(Boolean).join(' · ');

// What does well there: by day of the week and by length, always the middle of the views and never the average, one hit would bend that
const SPANS = [[0, 60, 'Bis 1 Minute'], [60, 180, '1 bis 3 Minuten'], [180, 480, '3 bis 8 Minuten'], [480, 900, '8 bis 15 Minuten'], [900, 1800, '15 bis 30 Minuten'], [1800, 1e9, 'Über 30 Minuten']];
function Works({ list }) {
  const old = list.filter(v => age(v.at) > 7); if (old.length < 8) return null; const many = n => `${n} ${n === 1 ? 'Video' : 'Videos'}`;
  const group = (of, names) => names.map((t, k) => { const l = old.filter(v => of(v) === k); return [t, l.length >= 3 ? middle(l.map(v => v.views)) : 0, many(l.length)]; });
  const week = [1, 2, 3, 4, 5, 6, 0].map(d => fWeekday(new Date(2024, 0, 7 + d))), byDay = group(v => (new Date(v.at).getDay() + 6) % 7, week), byLength = group(v => v.dur ? SPANS.findIndex(([a, b]) => v.dur > a && v.dur <= b) : -1, SPANS.map(s => s[2]));
  const full = rows => rows.filter(r => r[1] > 0).length > 1; if (!full(byDay) && !full(byLength)) return null;
  return html`<section class="shelf"><header><h2>Was dort zieht</h2></header><div class="bars-row">${full(byLength) && html`<${Bars} title="Nach Länge" rows=${byLength} fmt=${short} />`}${full(byDay) && html`<${Bars} title="Nach Wochentag" rows=${byDay} fmt=${short} most=${7} />`}</div><p class="seen-note">Übliche Aufrufe je Video, das älter als eine Woche ist. Gezählt wird ab drei Videos.</p></section>`;
}

// One foreign video on its own
function SeenSheet() {
  const c = chan(S.sheet.ch), all = c ? videosOf(c) : [], v = all.find(x => x.id === S.sheet.id); if (!v) return null;
  const w = lookOf(c), rank = 1 + all.filter(x => x.views > v.views).length, rows = trailRows(v.trail), link = v.link || (c.p === 'yt' && v.vid && `https://www.youtube.com/watch?v=${v.vid}`), noted = D().items.some(i => i.from === v.id);
  const same = all.filter(x => x.views > 0 && age(x.at) > 7), usually = k => middle(same.filter(x => x[k] != null).map(x => x[k] / x.views * (k === 'likes' ? 100 : 1000)));
  return html`<${Sheet} label="Statistik des Videos" cls="seen-sheet"><header><span class="thumb"><${Pic} i=${v} big /></span><div><h2>${v.title}</h2><p>${c.name} · ${fDate(v.at)}, ${ago(v.at)}</p></div></header>
    <${Tiles} label="Kennzahlen" list=${[
      ['Aufrufe', v.views != null ? num(v.views) : null, all.length > 2 ? `Platz ${rank} von ${all.length}` : null],
      ['Im Vergleich', c.usual && v.views != null ? `${v.views / c.usual < 10 ? nf1.format(v.views / c.usual) : num(v.views / c.usual)}×` : null, `üblich sind ${short(c.usual || 0)}`],
      ['Am Tag, seit Beginn', v.views != null ? short(v.views / age(v.at)) : null, v.pace != null ? `zuletzt ${short(Math.max(0, v.pace))}` : null],
      [`Je ${PLATFORMS[c.p].fans === 'Follower' ? 'Follower' : 'Abo'}`, c.fans && v.views != null ? `${nfs.format(v.views / c.fans)} Aufrufe` : null],
      ['Likes', v.likes != null ? short(v.likes) : null, v.likes != null && v.views > 0 ? `${rate(v.likes / v.views * 100)}${usually('likes') != null ? `, üblich ${rate(usually('likes'))}` : ''}` : null],
      ['Kommentare', v.comments != null ? short(v.comments) : null, v.comments != null && v.views > 0 ? `${nfs.format(v.comments / v.views * 1000)} je 1.000${usually('comments') != null ? `, üblich ${nfs.format(usually('comments'))}` : ''}` : null],
      ['Länge', v.dur ? length(v.dur) : null],
    ]} />
    ${rows.length > 1 ? html`<${Curve} title="Aufrufe am Tag" sets=${[{ id: 'v', name: 'Aufrufe', fmt: num, rows }]} />` : w && age(v.at) < 60 && html`<p class="seen-note">Ab jetzt schreibt die Zentrale jeden Tag mit, wie viele Aufrufe dazukommen.</p>`}
    <footer>${link && S.mode === 'own' && html`<button class="pill ghost" onClick=${() => zentrale.open(link).catch(say)}>Auf ${PLATFORMS[c.p].name} ansehen</button>`}${noted ? html`<p class="noted-s">Als Idee gemerkt</p>` : html`<button class="pill" data-focus onClick=${() => S.sheet.note()}>Als Idee merken</button>`}</footer></${Sheet}>`;
}

/* ---------- his own videos ---------- */

const SOURCES = { YT_SEARCH: 'YouTube-Suche', SUBSCRIBER: 'Startseite und Abos', RELATED_VIDEO: 'Vorgeschlagene Videos', SHORTS: 'Shorts-Feed', EXT_URL: 'Andere Websites und Apps', YT_CHANNEL: 'Kanalseite', NO_LINK_OTHER: 'Direkt oder unbekannt', NO_LINK_EMBEDDED: 'Eingebettet', NOTIFICATION: 'Benachrichtigungen', PLAYLIST: 'Playlists', YT_PLAYLIST_PAGE: 'Playlist-Seiten', END_SCREEN: 'Abspann', ANNOTATION: 'Infokarten', CAMPAIGN_CARD: 'Kampagnen', ADVERTISING: 'Werbung', HASHTAGS: 'Hashtags', SOUND_PAGE: 'Sound-Seiten', VIDEO_REMIXES: 'Remixe', LIVE_REDIRECT: 'Livestream', YT_OTHER_PAGE: 'Andere YouTube-Seiten' };
const DEVICES = { MOBILE: 'Handy', DESKTOP: 'Computer', TV: 'Fernseher', TABLET: 'Tablet', GAME_CONSOLE: 'Spielkonsole', UNKNOWN_PLATFORM: 'Unbekannt' }, SUBS = { SUBSCRIBED: 'Mit Abo', UNSUBSCRIBED: 'Ohne Abo' }, SEX = { female: 'Frauen', male: 'Männer', user_specified: 'Andere' };
const landName = (() => { const n = new Intl.DisplayNames(['de'], { type: 'region' }); return k => { if (k === 'ZZ') return 'Unbekannt'; try { return n.of(k); } catch { return k; } }; })();
const named = (l, names) => l.map(([k, v]) => [names[k] || k, v]), added = l => { const m = new Map(); for (const [k, v] of l) m.set(k, (m.get(k) || 0) + v); return [...m]; };

const looked = new Map(); // what YouTube told, kept for as long as the answer counts on the Mac
function useDetail(vid, n, on) {
  const key = vid || 'alle' + n, [, set] = useState(0), had = looked.get(key);
  useEffect(() => { if (!on || (had && (had.busy || Date.now() - had.asked < 36e5))) return; looked.set(key, { ...had, busy: true, asked: Date.now() }); zentrale.detail(vid, n).then(d => looked.set(key, { d, asked: Date.now() }), e => looked.set(key, { d: had?.d, asked: 0, no: e.message.replace(/^Error invoking.*?Error: /, '') })).then(() => set(x => x + 1)); }, [key, on]);
  return on ? looked.get(key) || { busy: true } : {};
}
function Origins({ d }) {
  const ages = added(d.people.map(([a, , v]) => [a.replace('age', '').replace('65-', 'ab 65').replace('-', ' bis '), v])), sexes = named(added(d.people.map(([, g, v]) => [g, v])), SEX);
  const parts = [d.sources.length, d.words.length, d.lands.length, d.devices.length, ages.length, d.subs.length]; if (!parts.some(Boolean)) return html`<p class="hint">Woher die Zuschauer kommen, zeigt YouTube erst ab einer gewissen Zahl von Aufrufen, meist zwei bis drei Tage später.</p>`;
  return html`<div class="bars-row"><${Bars} title="So wurde es gefunden" rows=${named(d.sources, SOURCES)} most=${8} /><${Bars} title="Gesucht nach" rows=${d.words} fmt=${num} most=${8} /><${Bars} title="Länder" rows=${d.lands.map(([k, v]) => [landName(k), v])} most=${8} />
    <${Bars} title="Geräte" rows=${named(d.devices, DEVICES)} /><${Bars} title="Alter" rows=${ages} most=${7} /><${Bars} title="Geschlecht" rows=${sexes} /><${Bars} title="Mit und ohne Abo" rows=${named(d.subs, SUBS)} /></div>`;
}
const rawOf = q => { const c = chan(q.ch); return q.vid && isLive(c) ? (c.p === 'yt' ? S.yt.mine : netOf(c)?.mine)?.videos.find(v => v.vid === q.vid) : null; };

// Under the first four figures of a published video: everything else there is to know about it
function Deep({ i }) {
  if (S.mode !== 'own') return null;
  return i.posts.map(q => { const c = chan(q.ch); return c && rawOf(q) && html`<${c.p === 'yt' ? DeepTube : DeepClip} key=${q.ch + q.vid} c=${c} v=${rawOf(q)} many=${i.posts.length > 1} />`; });
}
const Where = ({ c, many }) => many && html`<h3 class="deep-h"><${Mark} p=${c.p} s=${20} />${PLATFORMS[c.p].clip}</h3>`;
function DeepTube({ c, v, many }) {
  const { d, busy, no } = useDetail(v.vid, 0, true), s = d?.sum;
  if (!d) return html`<section class="deep"><${Where} c=${c} many=${many} /><p class="hint" role="status">${busy ? 'Genaue Zahlen werden geladen.' : no ? `Die genauen Zahlen ließen sich nicht laden. ${no}` : S.phone ? 'Die genauen Zahlen erscheinen hier, sobald du das Video einmal am Mac geöffnet hast.' : 'Zu diesem Video gibt es noch keine genauen Zahlen.'}</p></section>`;
  return html`<section class="deep"><${Where} c=${c} many=${many} />
    <${Tiles} label="Genaue Zahlen" list=${s ? [
      ['Wiedergabezeit', `${exact(s.hours)} Std.`], ['Im Schnitt gesehen', length(s.seconds), `${share(s.hold)} des Videos`],
      ['Likes', num(s.likes), s.views > 0 ? `${rate(s.likes / s.views * 100)} der Aufrufe` : null], ['Kommentare', num(s.comments)], ['Geteilt', num(s.shares)],
      ['Abos', signed(s.gained - s.lost), `${num(s.gained)} neu, ${num(s.lost)} weg`], v.shown && ['Bild gezeigt', short(v.shown), v.ctr != null ? `${rate(v.ctr)} klicken` : null],
    ] : []} />
    <${Curve} title="Seit der Veröffentlichung" sets=${[{ id: 'views', name: 'Aufrufe', fmt: num, rows: alive(d.days, 'views') }, { id: 'hours', name: 'Stunden', fmt: exact, rows: alive(d.days, 'hours') }]} />
    <${Origins} d=${d} /></section>`;
}
const alive = (days, k) => { const a = days.findIndex(r => r.views > 0); return a < 0 ? [] : days.slice(a).map(r => ({ d: asDay(r.d), v: r[k] })); };
function DeepClip({ c, v, many }) {
  const rows = trailRows(netOf(c).mine.trail?.[v.vid]), of = x => x != null && v.views > 0 ? `${rate(x / v.views * 100)} der Aufrufe` : null;
  const list = [['Likes', v.likes != null ? num(v.likes) : null, of(v.likes)], ['Kommentare', v.comments != null ? num(v.comments) : null, of(v.comments)], ['Geteilt', v.shares != null ? num(v.shares) : null, of(v.shares)], ['Gespeichert', v.saved != null ? num(v.saved) : null, of(v.saved)], ['Erreichte Konten', v.reach != null ? num(v.reach) : null, v.reach > 0 && v.views ? `${nfs.format(v.views / v.reach)} Aufrufe je Konto` : null], ['Im Schnitt gesehen', v.watch != null ? `${nfs.format(v.watch)} Sek.` : null]];
  return html`<section class="deep"><${Where} c=${c} many=${many} /><${Tiles} label=${`Genaue Zahlen, ${PLATFORMS[c.p].name}`} list=${list} />${rows.length > 1 && html`<${Curve} title="Neue Aufrufe am Tag" sets=${[{ id: 'v', name: 'Aufrufe', fmt: num, rows }]} />`}</section>`;
}

/* ---------- his own channel ---------- */

function Viewers({ c }) {
  const n = here().range ?? 28, on = S.mode === 'own' && c?.p === 'yt' && isLive(c), { d, no } = useDetail(null, n, on); if (!on || (!d && !no)) return null;
  return html`<section class="block deep"><header class="block-head"><h2>Wer zuschaut</h2><p>${n ? `Die letzten ${n} Tage` : 'Seit Beginn'}, alle Videos zusammen.</p></header>${d ? html`<${Origins} d=${d} />` : html`<p class="hint">${no}</p>`}</section>`;
}

// Every published video in one table, ordered by whichever figure he taps
const COLS = [['at', 'Datum', v => fShort(v.at)], ['views', 'Aufrufe', v => num(v.views)], ['likes', 'Likes', v => rate(v.likes / v.views * 100), v => v.views > 0 && v.likes != null ? v.likes / v.views : null], ['comments', 'Kommentare', v => num(v.comments)], ['shares', 'Geteilt', v => num(v.shares)], ['saved', 'Gespeichert', v => num(v.saved)], ['ctr', 'Klickrate', v => rate(v.ctr)], ['hold', 'Angesehen', v => share(v.hold)], ['stay', 'Bleiben nach 3 Sek.', v => share(v.stay)], ['fans', 'Neue Abos', v => num(v.fans)]];
function Every({ c }) {
  const h = here(), m = c && isLive(c) ? (c.p === 'yt' ? S.yt.mine : netOf(c)?.mine) : null, [n, setN] = useState(12); if (!m || m.videos.length < 2) return null;
  const of = col => col[3] || (v => v[col[0]]), cols = COLS.filter(x => m.videos.some(v => of(x)(v) != null)), by = cols.find(x => x[0] === h.every) || cols.find(x => x[0] === 'views') || cols[0], list = sorted(m.videos, v => of(by)(v) ?? -1, true), mine = byVid(c);
  return html`<section class="block"><header class="block-head"><h2>Alle Videos</h2><p>Tippe auf eine Spalte, um danach zu ordnen.</p></header><div class="tbl every" tabindex="0"><table><thead><tr><th scope="col">Video</th>${cols.map(x => html`<th scope="col" key=${x[0]} aria-sort=${x === by ? 'descending' : 'none'}><button onClick=${() => { h.every = x[0]; draw(); }}>${x[1]}</button></th>`)}</tr></thead>
    <tbody>${list.slice(0, n).map(v => { const i = mine.get(v.vid); return html`<tr key=${v.vid} data-card=${i?.id}><th scope="row">${i ? html`<button onClick=${() => openVideo(i.id)}><span class=${'thumb' + (i.kind === 'clip' ? ' v' : '')}><${Pic} i=${i} pos=${i.pos} /></span><span>${v.title || i.title}</span></button>` : v.title}</th>${cols.map(x => html`<td key=${x[0]} class=${x === by ? 'on' : ''}>${of(x)(v) != null ? x[2](v) : '–'}</td>`)}</tr>`; })}</tbody></table></div>
    ${list.length > n && html`<button class="pill ghost more-v" onClick=${() => setN(n + 24)}>Mehr laden</button>`}</section>`;
}
return { Seen, Deep, Viewers, Every, SeenSheet };
})();
