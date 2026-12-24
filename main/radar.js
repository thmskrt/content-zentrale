// Looks for channels and videos that could interest him, by itself once a day. No Electron in here, so it can be tested on its own.
// What fits and what it is worth is decided in app/js/signal.js, here is only the way through YouTube's Data API:
//   search.list          own bucket at Google, 100 calls a day, 1 each
//   channels, videos, playlistItems, channelSections   1 unit each from the 10,000 a day that the hourly numbers need too
// One run costs about 10 searches and 50 to 70 units. https://developers.google.com/youtube/v3/determine_quota_cost
const S = require('../app/js/signal.js'), { seconds, median, picture } = require('./youtube.js');

const DAY = 864e5, HOUR = 36e5;
const RUN = 10, SEARCHES = 50, UNITS = 600;      // searches in one run, and what the radar allows itself in one day
const DEEP = 24, KEEP = 40, GIANT = 2.5e6;       // channels looked at closely, suggestions kept, too big to learn from
const YOUNG = 75 * DAY, DEAD = 45 * DAY, LONG = 180, STALE = 21 * DAY;
// Google counts its day in California
const googleDay = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Los_Angeles' });
const enough = () => Object.assign(new Error('Für heute ist genug gesucht. Morgen geht es weiter.'), { kind: 'quota' });
const chunks = (l, n = 50) => Array.from({ length: Math.ceil(l.length / n) }, (_, k) => l.slice(k * n, k * n + n));

// What to ask next: strong topics first, those asked lately last. The second time with longer videos, then by views
function questions(topics, asked, now, n) {
  const l = [...topics.values()].filter(t => t.q || (t.own && t.id.includes(' ') && t.w > .3) || (!t.id.startsWith('f:') && t.id.includes(' ') && t.w > .24));
  return l.map(t => { const q = t.q || t.say, a = asked[q]; return { q, id: t.id, n: a?.n || 0, w: t.w * (a ? Math.min(1, (now - a.at) / (12 * DAY)) : 1.15) }; })
    .filter((x, k, all) => all.findIndex(y => y.q === x.q) === k).sort((a, b) => b.w - a.w || (a.q < b.q ? -1 : 1)).slice(0, n)
    .map(x => ({ q: x.q, id: x.id, videoDuration: x.n % 2 ? 'long' : 'medium', order: x.n % 4 < 2 ? 'relevance' : 'viewCount' }));
}

// One channel with its latest uploads, as a suggestion. null: not for him, whatever the topics say
function judge(ch, uploads, topics, tip, now) {
  const long = uploads.filter(v => v.open && !v.live && v.dur > LONG).sort((a, b) => a.at < b.at ? 1 : -1), old = v => now - new Date(v.at);
  if (long.length < 3 || old(long[0]) > DEAD) return null;
  if (!S.english(long.slice(0, 10).map(v => v.title).join(' . ')) || long.filter(v => v.lang && !v.lang.startsWith('en')).length > long.length / 2) return null;
  const settled = long.filter(v => old(v) > 7 * DAY), usual = median((settled.length >= 3 ? settled : long).map(v => v.views)), recent = (settled.length >= 3 ? settled : long).slice(0, 6), typical = median(recent.map(v => v.views));
  const { f: near, hits } = S.nearChannel(long.slice(0, 12).map(v => v.title), ch.desc, topics), month = long.filter(v => old(v) < 60 * DAY).length / 2, best = Math.max(...long.filter(v => old(v) < 120 * DAY).map(v => v.views));
  const { score } = S.rate({ near, typical, usual, best, fans: ch.fans, month, tip }); if (near < .22 || typical < 500) return null;
  const worth = v => S.potential({ views: v.views, usual, fans: ch.fans, at: v.at, fit: S.near(v.title, topics).f }, now).score;
  const videos = long.filter(v => old(v) < 180 * DAY).map(v => [worth(v), v]).sort((a, b) => b[0] - a[0] || (a[1].vid < b[1].vid ? -1 : 1)).slice(0, 4).map(([, { vid, title, at, views, cover, dur }]) => ({ vid, title, at, views, cover, dur }));
  return { id: ch.id, name: ch.name, handle: ch.handle, face: ch.face, fans: ch.fans, usual, typical, month, near, score, at: now, ...(tip && { tip }), hits: hits.map(({ id, say, like }) => ({ id, say, ...(like && { like }) })), videos };
}

class Scout {
  // tube: YouTube from youtube.js. box: get() and set(o), kept on this Mac. entries(): what he has entered. numbers(): the latest answers { mine, watched }
  constructor({ tube, box, entries, numbers, tell = () => {}, now = Date.now }) { Object.assign(this, { tube, box, entries, numbers, tell, now, busy: false, trouble: null, seen: null }); }

  /* ---------- quota ---------- */

  spent() { const s = this.box.get().spent, day = googleDay(this.now()); return s?.day === day ? s : { day, searches: 0, units: 0 }; }
  get left() { const s = this.spent(); return s.shut || s.units > UNITS - 80 ? 0 : Math.max(0, SEARCHES - s.searches); }
  keep(o) { this.box.set({ ...this.box.get(), ...o }); }
  async ask(what, o) {
    const s = this.spent(), k = what === 'search' ? 'searches' : 'units'; if (s[k] >= (k === 'units' ? UNITS : SEARCHES)) throw enough();
    this.keep({ spent: { ...s, [k]: s[k] + 1 } }); // counted before the answer: Google counts failed calls too
    try { return await this.tube.data(what, o); } catch (e) { if (e.kind === 'quota') this.keep({ spent: { ...this.spent(), shut: true } }); throw e; }
  }

  /* ---------- what the page sees ---------- */

  // Channels he has, watches or has judged do not come up again
  known() {
    const { channels, log } = this.entries(), { mine, watched = {} } = this.numbers(), ids = new Set([mine?.channel?.id]), handles = new Set([mine?.channel?.handle?.toLowerCase()]);
    for (const c of channels) if (c.p === 'yt') { ids.add(c.yt).add(watched[c.id]?.id).add((c.handle || '').replace(/^@/, '')); handles.add(c.handle?.toLowerCase()); }
    for (const v of S.judged(log)) ids.add(v.id.slice(2)); return c => ids.has(c.id) || (!!c.handle && handles.has(c.handle.toLowerCase()));
  }
  // aside: suggestions he has hidden. The page keeps them out of sight and can bring them back at once
  refused() { const no = new Set(S.judged(this.entries().log).filter(l => l.radar === 'no').map(l => l.id.slice(2))); return (this.box.get().found || []).filter(c => no.has(c.id)); }
  state() { const b = this.box.get(), known = this.known(); return { at: b.at || 0, busy: this.busy, trouble: this.trouble, seen: this.seen, left: this.left, found: (b.found || []).filter(c => !known(c)), aside: this.refused() }; }
  clear() { this.trouble = null; const { spent } = this.box.get(); this.box.set(spent ? { spent } : {}); }
  // Once a day. After a failure not before an hour has passed
  get due() { const b = this.box.get(), now = this.now(); return !this.busy && this.left > 0 && now - (b.at || 0) > 20 * HOUR && now - (b.tried || 0) > HOUR; }
  topics() {
    const { items, channels, radar, log } = this.entries(), { watched = {} } = this.numbers(), usual = c => watched[c.id]?.usual || c.usual, seen = channels.filter(c => !c.own);
    return S.topics({ items, log, channels: seen.map(c => ({ ...c, usual: usual(c) })), radar: [...radar.filter(r => !r.auto), ...seen.flatMap(c => (watched[c.id]?.videos || []).map(v => ({ ...v, ch: c.id })))] });
  }

  /* ---------- the search ---------- */

  async run() {
    if (this.busy) return; this.busy = true; this.trouble = null; this.seen = { videos: 0, channels: 0 }; this.keep({ tried: this.now() }); this.tell(this.state());
    try { if (!this.left) throw enough(); await this.search(); }
    catch (e) { this.trouble = e.kind ? { kind: e.kind, text: e.message } : e.status ? { kind: 'google', text: `YouTube antwortet mit einem Fehler: ${e.message}` } : { kind: 'offline', text: 'Keine Verbindung zu YouTube.' }; }
    this.busy = false; this.tell(this.state());
  }
  async looks(ids) {
    const out = [];
    for (const l of chunks(ids)) out.push(...((await this.ask('videos', { part: 'snippet,contentDetails,statistics,status', id: l.join(','), maxResults: 50 })).items || []));
    return out.map(v => ({ vid: v.id, ch: v.snippet.channelId, title: v.snippet.title, at: v.snippet.publishedAt, lang: v.snippet.defaultAudioLanguage?.toLowerCase() || null, live: (v.snippet.liveBroadcastContent || 'none') !== 'none', open: v.status?.privacyStatus !== 'private', dur: seconds(v.contentDetails?.duration), views: +v.statistics?.viewCount || 0, cover: picture(v.snippet.thumbnails) }));
  }
  // Channels that watched channels recommend on their own page. That changes rarely, so each is asked once a month
  async tips() {
    const { channels } = this.entries(), { watched = {} } = this.numbers(), now = this.now(), tips = { ...this.box.get().tips }, by = new Map();
    const seen = channels.filter(c => !c.own && !c.mute && c.p === 'yt').map(c => ({ name: watched[c.id]?.name || c.name, id: watched[c.id]?.id || c.yt })).filter(c => c.id);
    for (const c of seen.filter(c => !(now - tips[c.id]?.at < 30 * DAY)).slice(0, 10)) { const r = await this.ask('channelSections', { part: 'snippet,contentDetails', channelId: c.id }).catch(e => { if (e.kind || !e.status) throw e; return {}; }); tips[c.id] = { at: now, ids: (r.items || []).filter(s => /^multipleChannels$/i.test(s.snippet?.type)).flatMap(s => s.contentDetails?.channels || []).slice(0, 30) }; }
    this.keep({ tips: Object.fromEntries(seen.filter(c => tips[c.id]).map(c => [c.id, tips[c.id]])) });
    for (const c of seen) for (const id of tips[c.id]?.ids || []) if (!by.has(id)) by.set(id, c.name); return by;
  }

  async search() {
    const now = this.now(), topics = this.topics(), box = this.box.get(), asked = { ...box.asked }, cold = Object.fromEntries(Object.entries(box.cold || {}).filter(([, t]) => now - t < 14 * DAY)), hits = new Map(); let cut = null;
    for (const { q, videoDuration, order } of questions(topics, asked, now, Math.min(RUN, this.left))) {
      this.seen = { ...this.seen, now: q.replace(/"/g, '') }; this.tell(this.state());
      let r; try { r = await this.ask('search', { part: 'snippet', type: 'video', q, order, videoDuration, maxResults: 50, relevanceLanguage: 'en', publishedAfter: new Date(now - YOUNG).toISOString().replace(/\.\d+Z/, 'Z') }); }
      catch (e) { if (e.kind === 'quota' && hits.size) { cut = e; break; } throw e; } // what is there already is still worth looking at
      asked[q] = { at: now, n: (asked[q]?.n || 0) + 1 };
      for (const x of r.items || []) if (x.id?.videoId) hits.set(x.id.videoId, x.snippet.channelId);
      this.seen = { ...this.seen, videos: hits.size, channels: new Set(hits.values()).size };
    }
    this.keep({ asked }); const tips = await this.tips(), known = this.known(), skip = id => cold[id] || known({ id });

    // Which of the channels deserve a closer look: their video that was found tells
    const worth = new Map();
    for (const v of await this.looks([...hits].filter(([, ch]) => !skip(ch)).map(([vid]) => vid))) { if (v.dur <= LONG || (v.lang && !v.lang.startsWith('en')) || !S.english(v.title)) continue; const f = S.near(v.title, topics).f, w = f * Math.log10(10 + v.views), o = worth.get(v.ch) || { w: 0, n: 0 }; o.w = Math.max(o.w, w); o.n++; worth.set(v.ch, o); }
    for (const id of tips.keys()) if (!skip(id)) worth.set(id, { w: 5, n: 1 });
    const before = (box.found || []).filter(c => !known(c) && now - c.at < STALE); for (const c of before) if (now - c.at > 6 * DAY) worth.set(c.id, { w: 9, n: 1 }); // fresh numbers for older suggestions
    const list = [...worth].sort(([a, x], [b, y]) => y.w * Math.sqrt(y.n) - x.w * Math.sqrt(x.n) || (a < b ? -1 : 1)).map(([id]) => id).slice(0, 150), chans = [];
    for (const l of chunks(list)) chans.push(...((await this.ask('channels', { part: 'snippet,statistics,contentDetails', id: l.join(','), maxResults: 50 })).items || []));
    const by = new Map(chans.map(c => [c.id, { id: c.id, name: c.snippet.title, handle: c.snippet.customUrl || null, desc: c.snippet.description || '', face: picture(c.snippet.thumbnails), fans: c.statistics?.hiddenSubscriberCount ? 0 : +c.statistics?.subscriberCount || 0, uploads: c.contentDetails?.relatedPlaylists?.uploads }]));
    for (const c of by.values()) if (c.fans > GIANT || !c.uploads) { cold[c.id] = now; by.delete(c.id); } else if (known(c)) by.delete(c.id);
    this.seen = { ...this.seen, now: null }; this.tell(this.state());

    // Their latest uploads: what is usual there, how often, and whether it carries
    const near = list.map(id => by.get(id)).filter(Boolean).slice(0, DEEP), own = new Map();
    for (const c of near) own.set(c.id, await this.ask('playlistItems', { part: 'contentDetails', playlistId: c.uploads, maxResults: 20 }).then(r => (r.items || []).map(i => i.contentDetails.videoId), e => { if (e.status === 404) return []; throw e; }));
    const videos = new Map((await this.looks([...own.values()].flat())).map(v => [v.vid, v])), found = [];
    for (const c of near) { const s = judge(c, own.get(c.id).map(id => videos.get(id)).filter(Boolean), topics, tips.get(c.id), now); if (s) found.push(s); else cold[c.id] = now; }
    const all = [...found, ...before.filter(c => !found.some(f => f.id === c.id) && !cold[c.id])].sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
    this.keep({ at: now, cold, found: S.mixed(all, c => c.score, c => c.hits[0]?.id).slice(0, KEEP).concat(this.refused().filter(c => now - c.at < STALE)) });
    if (cut) throw cut;
  }
}
module.exports = { Scout, questions, judge, googleDay, RUN, SEARCHES, UNITS };
