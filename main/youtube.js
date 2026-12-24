// Turns YouTube's answers into the few shapes the page draws. No Electron in here, so it can be tested on its own.
const DATA = 'https://www.googleapis.com/youtube/v3', STATS = 'https://youtubeanalytics.googleapis.com/v2/reports', BULK = 'https://youtubereporting.googleapis.com/v1';
const REACH = 'channel_reach_basic_a1', DAY = 864e5;
const { addDay, addViews } = require('./trail.js'), LAST = 50, ALL = 200; // uploads of a watched channel looked at every time, and once a day

const q = o => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v != null))).toString();
const day = d => new Date(d).toLocaleDateString('sv-SE');
const seconds = s => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
const picture = t => (t?.maxres || t?.standard || t?.high || t?.medium || t?.default)?.url || null;
const rowsOf = r => (r.rows || []).map(x => Object.fromEntries(r.columnHeaders.map((h, k) => [h.name, x[k]])));
const median = l => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

function csv(text) {
  const [head, ...rest] = text.trim().split(/\r?\n/).map(l => l.split(',').map(x => x.replace(/^"|"$/g, '')));
  return rest.map(r => Object.fromEntries(head.map((h, k) => [h, r[k]])));
}

class YouTube {
  constructor(google) { this.g = google; }
  data(what, o) { return this.g.call(`${DATA}/${what}?${q(o)}`); }
  async stats(o) { return rowsOf(await this.g.call(`${STATS}?${q({ ids: 'channel==MINE', ...o })}`)); }

  async uploads(list, max) {
    const ids = []; let pageToken;
    do {
      let r; try { r = await this.data('playlistItems', { part: 'contentDetails', playlistId: list, maxResults: Math.min(50, max - ids.length), pageToken }); }
      catch (e) { if (e.status === 404) return ids; throw e; } // a channel without uploads has no list yet
      ids.push(...r.items.map(i => i.contentDetails.videoId)); pageToken = r.nextPageToken;
    } while (pageToken && ids.length < max);
    return ids;
  }
  async videos(ids) {
    const out = [];
    for (let k = 0; k < ids.length; k += 50) out.push(...(await this.data('videos', { part: 'snippet,contentDetails,statistics,status', id: ids.slice(k, k + 50).join(','), maxResults: 50 })).items);
    return out.map(v => ({ vid: v.id, title: v.snippet.title, at: v.snippet.publishedAt, live: v.snippet.liveBroadcastContent !== 'none', open: v.status?.privacyStatus === 'public', dur: seconds(v.contentDetails?.duration), views: +v.statistics?.viewCount || 0, likes: v.statistics?.likeCount != null ? +v.statistics.likeCount : null, comments: v.statistics?.commentCount != null ? +v.statistics.commentCount : null, cover: picture(v.snippet.thumbnails) }));
  }

  // The account alone, for one unit, and its videos with their views, for two units per fifty
  async account() {
    const ch = (await this.data('channels', { part: 'snippet,statistics,contentDetails', mine: 'true' })).items?.[0];
    if (!ch) throw Object.assign(new Error('Zu diesem Google-Konto gehört kein YouTube-Kanal. Wähle bei der Anmeldung den Kanal aus.'), { kind: 'nochannel' });
    const channel = { id: ch.id, name: ch.snippet.title, handle: ch.snippet.customUrl || null, fans: +ch.statistics.subscriberCount || 0, views: +ch.statistics.viewCount || 0, face: picture(ch.snippet.thumbnails), bio: ch.snippet.description || '', count: +ch.statistics.videoCount || 0 };
    return { channel, uploads: ch.contentDetails.relatedPlaylists.uploads, since: ch.snippet.publishedAt };
  }
  async list(a) { return this.videos(await this.uploads(a.uploads, 500)); }
  // The latest views in what is known already. null: something is new, that needs a deep look
  quick(old, a, list, now = Date.now()) {
    const by = new Map(list.map(v => [v.vid, v])), had = new Set(old.videos.map(v => v.vid)); if (list.some(v => v.open && !v.live && !had.has(v.vid))) return null;
    return { ...old, seen: now, channel: a.channel, videos: old.videos.map(v => { const n = by.get(v.vid); return n ? { ...v, title: n.title, views: n.views, likes: n.likes, comments: n.comments, cover: n.cover } : v; }) };
  }

  // One's own channel: totals, one row per day, one row per video, thumbnail reach
  async mine(old, a, list) {
    a ||= await this.account(); list ||= await this.list(a); const { channel } = a;
    const range = { startDate: day(a.since), endDate: day(Date.now()) };
    const [byType, byDay, byVideo] = await Promise.all([
      this.stats({ ...range, dimensions: 'day,creatorContentType', metrics: 'views,estimatedMinutesWatched' }),
      this.stats({ ...range, dimensions: 'day', metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost,likes', sort: 'day' }),
      this.stats({ ...range, dimensions: 'video,creatorContentType', metrics: 'views,averageViewPercentage,subscribersGained', sort: '-views', maxResults: 200 }).catch(e => { if (e.status === 400) return this.stats({ ...range, dimensions: 'video', metrics: 'views,averageViewPercentage,subscribersGained', sort: '-views', maxResults: 200 }); throw e; }),
    ]);
    const reach = await this.reach(old?.channel?.id === channel.id ? old.reach : null);
    return { at: Date.now(), channel, days: daysOf(byDay, byType, reach), videos: videosOf(list, byVideo, reach), reach };
  }

  // Share still watching, a hundred points along the video
  async retention(vid, from) {
    const r = await this.stats({ startDate: day(from), endDate: day(Date.now()), dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio', filters: `video==${vid}` });
    return r.sort((a, b) => a.elapsedVideoTimeRatio - b.elapsedVideoTimeRatio).map(x => x.audienceWatchRatio);
  }

  // Everything YouTube knows about one video, or about the whole channel (vid null) in the last days.
  // Each part is asked for on its own: what a small video does not have yet stays empty and the rest still comes.
  async detail(vid, from) {
    const range = { startDate: day(from), endDate: day(Date.now()) }, only = vid ? `video==${vid}` : null, W = 'views,estimatedMinutesWatched';
    const ask = o => this.stats({ ...range, filters: only, ...o }).catch(e => { if (e.status === 400) return []; throw e; });
    const [sum, days, from1, words, lands, devices, people, subs] = await Promise.all([
      ask({ metrics: W + ',averageViewDuration,averageViewPercentage,likes,comments,shares,subscribersGained,subscribersLost' }),
      ask({ dimensions: 'day', metrics: W, sort: 'day' }),
      ask({ dimensions: 'insightTrafficSourceType', metrics: W, sort: '-views' }),
      ask({ dimensions: 'insightTrafficSourceDetail', metrics: W, sort: '-views', maxResults: 10, filters: [only, 'insightTrafficSourceType==YT_SEARCH'].filter(Boolean).join(';') }),
      ask({ dimensions: 'country', metrics: W, sort: '-views' }),
      ask({ dimensions: 'deviceType', metrics: W, sort: '-views' }),
      ask({ dimensions: 'ageGroup,gender', metrics: 'viewerPercentage' }),
      ask({ dimensions: 'subscribedStatus', metrics: W }),
    ]);
    const s = sum[0], list = (l, k) => l.filter(r => r.views > 0).map(r => [r[k], r.views]);
    return {
      at: Date.now(), sum: s ? { views: s.views, hours: s.estimatedMinutesWatched / 60, seconds: s.averageViewDuration, hold: s.averageViewPercentage, likes: s.likes, comments: s.comments, shares: s.shares, gained: s.subscribersGained, lost: s.subscribersLost } : null,
      days: days.map(r => ({ d: r.day, views: r.views, hours: r.estimatedMinutesWatched / 60 })),
      sources: list(from1, 'insightTrafficSourceType'), words: list(words, 'insightTrafficSourceDetail'), lands: list(lands, 'country').slice(0, 12), devices: list(devices, 'deviceType'),
      people: people.map(r => [r.ageGroup, r.gender, r.viewerPercentage]), subs: list(subs, 'subscribedStatus'),
    };
  }

  // How often thumbnails were seen and clicked. YouTube only hands this out as a daily file that has to be ordered once.
  async reach(old) {
    const keep = old || { job: null, done: {}, rows: {} };
    try {
      if (!keep.job) {
        const find = async () => ((await this.g.call(`${BULK}/jobs`)).jobs || []).find(j => j.reportTypeId === REACH)?.id;
        keep.job = await find() || (await this.g.call(`${BULK}/jobs`, { body: { reportTypeId: REACH, name: 'Content-Zentrale' } })).id;
      }
      const list = []; let pageToken;
      do { const r = await this.g.call(`${BULK}/jobs/${encodeURIComponent(keep.job)}/reports?${q({ pageSize: 100, pageToken })}`); list.push(...(r.reports || [])); pageToken = r.nextPageToken; } while (pageToken);
      const latest = new Map(); // a corrected file replaces the earlier one for the same day
      for (const r of list) if (!latest.has(r.startTime) || latest.get(r.startTime).createTime < r.createTime) latest.set(r.startTime, r);
      for (const [start, r] of latest) {
        if (keep.done[start] >= r.createTime || !r.downloadUrl.startsWith(BULK.slice(0, BULK.indexOf('/v1')))) continue;
        const rows = csv(await this.g.call(r.downloadUrl, { text: true })), dates = new Map();
        for (const x of rows) { const d = String(x.date).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3'); if (!dates.has(d)) dates.set(d, []); dates.get(d).push([x.video_id, +x.video_thumbnail_impressions || 0, +x.video_thumbnail_impressions_ctr || 0]); }
        for (const [d, l] of dates) keep.rows[d] = l;
        keep.done[start] = r.createTime;
      }
      delete keep.off;
    } catch (e) { if (e.kind === 'login') throw e; if (e.status === 404) keep.job = null; keep.off = e.message; } // everything else works without it
    return keep;
  }

  // A channel one only watches: what is usual there, its latest videos, and how it grew since the first visit
  async watch(handle, old, now = Date.now()) {
    const clean = handle.replace(/^@/, ''), by = /^UC[\w-]{22}$/.test(clean) ? { id: clean } : { forHandle: '@' + clean };
    const ch = (await this.data('channels', { part: 'snippet,statistics,contentDetails', ...by })).items?.[0]; if (!ch) return { missing: true };
    const same = old?.id === ch.id ? old : null, deep = !same?.all || now - (same.deep || 0) > DAY;
    const last = (await this.videos(await this.uploads(ch.contentDetails.relatedPlaylists.uploads, deep ? ALL : LAST))).filter(v => v.open && !v.live), list = last.slice(0, LAST);
    // Shorts and long videos draw very different numbers. Compare with the kind the channel mostly makes.
    const long = list.filter(v => v.dur > 180), pick = long.length >= 5 ? long : list, settled = pick.filter(v => Date.now() - new Date(v.at) > 7 * DAY);
    const slim = ({ vid, title, at, views, likes, comments, dur, cover }) => ({ vid, title, at, views, likes, comments, dur, cover }), seen = new Set(last.map(v => v.vid)), oldest = last.at(-1)?.at;
    const all = [...last.map(slim), ...(deep ? [] : same.all.filter(v => !seen.has(v.vid) && (!oldest || v.at < oldest)))]; // what is missing among the latest was taken down
    const total = { fans: ch.statistics.hiddenSubscriberCount ? null : +ch.statistics.subscriberCount || 0, views: +ch.statistics.viewCount || 0, n: +ch.statistics.videoCount || 0 };
    return { all, deep: deep ? now : same.deep, total, since: ch.snippet.publishedAt || null, days: addDay(same?.days, total, now), trail: addViews(same?.trail, all, now), at: now, id: ch.id, name: ch.snippet.title, handle: ch.snippet.customUrl || handle, face: picture(ch.snippet.thumbnails), bio: ch.snippet.description || '', count: +ch.statistics.videoCount || 0, fans: +ch.statistics.subscriberCount || 0, usual: median((settled.length >= 3 ? settled : pick).map(v => v.views)), videos: pick.slice(0, 30).map(({ vid, title, at, views, cover }) => ({ vid, title, at, views, cover })) };
  }
}

// The click rate comes as a fraction or in percent, the documentation leaves it open. A single value above 1 settles it.
const unit = rows => Object.values(rows).some(l => l.some(x => x[2] > 1)) ? 100 : 1;

function daysOf(byDay, byType, reach) {
  const rows = new Map();
  for (const r of byDay) rows.set(r.day, { d: r.day, views: r.views, short: 0, hours: r.estimatedMinutesWatched / 60, fans: r.subscribersGained - r.subscribersLost, likes: r.likes, clicks: 0, shown: 0 });
  for (const r of byType) { const x = rows.get(r.day); if (x && /short/i.test(r.creatorContentType)) { x.short += r.views; x.views -= r.views; x.hours -= r.estimatedMinutesWatched / 60; } } // hours from Shorts do not count towards the partner programme
  const u = unit(reach.rows);
  for (const [d, l] of Object.entries(reach.rows)) { const x = rows.get(d); if (x) for (const [, shown, ctr] of l) { x.shown += shown; x.clicks += shown * ctr / u; } }
  const l = [...rows.values()].sort((a, b) => a.d < b.d ? -1 : 1);
  // empty days before the first sign of life and after the last delivered day are not worth drawing
  const alive = x => x.views || x.short || x.fans || x.hours > 0, a = l.findIndex(alive); if (a < 0) return [];
  let z = l.length - 1; while (!alive(l[z])) z--;
  const have = new Map(l.map(x => [x.d, x])), out = [];
  for (let t = new Date(l[a].d + 'T12:00'); day(t) <= l[z].d; t.setDate(t.getDate() + 1)) out.push(have.get(day(t)) || { d: day(t), views: 0, short: 0, hours: 0, fans: 0, likes: 0, clicks: 0, shown: 0 });
  return out;
}
function videosOf(list, byVideo, reach) {
  const u = unit(reach.rows), seen = {};
  for (const l of Object.values(reach.rows)) for (const [v, shown, ctr] of l) { const s = seen[v] ||= [0, 0]; s[0] += shown; s[1] += shown * ctr / u; }
  const by = new Map(byVideo.map(r => [r.video, r]));
  return list.filter(v => v.open && !v.live).map(v => {
    const a = by.get(v.vid), s = seen[v.vid];
    return { ...v, clip: a?.creatorContentType ? /short/i.test(a.creatorContentType) : v.dur > 0 && v.dur <= 60, hold: a ? Math.min(100, a.averageViewPercentage) : null, fans: a ? a.subscribersGained : null, ctr: s?.[0] ? s[1] / s[0] * 100 : null, shown: s?.[0] || null };
  });
}
module.exports = { YouTube, daysOf, videosOf, csv, seconds, median, picture };
