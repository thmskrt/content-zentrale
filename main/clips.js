// TikTok and Instagram: totals of the account and of every clip. Both only tell the total so far,
// so the daily curve is made here, from the difference between two visits.
const crypto = require('node:crypto'), { askInBrowser, NeedsLogin } = require('./login.js');
const { addDay, addViews } = require('./trail.js'), { median } = require('./youtube.js');
const DAY = 864e5, day = d => new Date(d).toLocaleDateString('sv-SE');
const firstLine = t => { const l = (t || '').split('\n').map(x => x.replace(/#[^\s#]+/g, '').trim()).find(Boolean) || ''; return l.length > 100 ? l.slice(0, 97).trimEnd() + ' …' : l; };

class TikTok {
  constructor({ vault, fetch, open }) { Object.assign(this, { vault, fetch, open }); this.access = null; }
  get ready() { return !!this.vault.get().refresh; }
  get hasClient() { return !!this.vault.get().client; }
  async connect(input) {
    const key = String(input?.key || '').trim(), secret = String(input?.secret || '').trim(), client = key && secret ? { key, secret } : this.vault.get().client;
    if (!client) throw new Error('Es fehlen noch Client Key und Client Secret.');
    this.pending?.(); this.vault.set({ ...this.vault.get(), client });
    const verifier = crypto.randomBytes(48).toString('base64url'), challenge = crypto.createHash('sha256').update(verifier).digest('hex'); // TikTok wants hex here, unlike everybody else
    const { code, redirect } = await askInBrowser({ keeper: this, open: this.open, path: '/callback/', link: (redirect_uri, state) => `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({ client_key: client.key, response_type: 'code', scope: 'user.info.basic,user.info.stats,video.list', redirect_uri, state, code_challenge: challenge, code_challenge_method: 'S256' })}` });
    const t = await this.token({ grant_type: 'authorization_code', code, redirect_uri: redirect, code_verifier: verifier });
    if (!['user.info.stats', 'video.list'].every(s => (t.scope || '').split(',').includes(s))) throw new Error('TikTok hat nicht alle Zugriffe bekommen. Bitte „user.info.stats“ und „video.list“ einschalten und erlauben.');
  }
  disconnect() { this.pending?.(); this.access = null; this.vault.set({ client: this.vault.get().client }); }
  async token(more) {
    const { client } = this.vault.get();
    const r = await this.fetch('https://open.tiktokapis.com/v2/oauth/token/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_key: client.key, client_secret: client.secret, ...more }).toString() });
    const t = await r.json().catch(() => ({}));
    if (!t.access_token) { if (more.grant_type === 'refresh_token' && r.status < 500) throw new NeedsLogin(); throw new Error(`TikTok lehnt die Anmeldung ab: ${t.error_description || t.error || r.status}`); }
    this.vault.set({ client, refresh: t.refresh_token }); this.access = { token: t.access_token, until: Date.now() + (t.expires_in - 120) * 1000 }; return t;
  }
  async call(path, body, again) {
    if (!this.access || Date.now() > this.access.until) { const { refresh } = this.vault.get(); if (!refresh) throw new NeedsLogin(); await this.token({ grant_type: 'refresh_token', refresh_token: refresh }); }
    const r = await this.fetch('https://open.tiktokapis.com/v2/' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + this.access.token, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
    const d = await r.json().catch(() => ({})), code = d.error?.code;
    if (code === 'access_token_invalid' && !again) { this.access = null; return this.call(path, body, true); }
    if (code === 'access_token_invalid') throw new NeedsLogin();
    if (!r.ok || (code && code !== 'ok')) throw Object.assign(new Error(code === 'rate_limit_exceeded' ? 'TikTok bremst gerade. In einer Stunde geht es weiter.' : `TikTok antwortet mit einem Fehler: ${d.error?.message || r.status}`), { kind: 'service', ...(code === 'rate_limit_exceeded' && { rest: 36e5 }) });
    return d.data;
  }
  async account() {
    const { user } = await this.call('user/info/?fields=open_id,display_name,follower_count,likes_count,video_count');
    const face = await this.call('user/info/?fields=avatar_large_url,avatar_url').then(x => x.user.avatar_large_url || x.user.avatar_url || null, () => null); // asked for on its own: without it the numbers still come
    return { id: user.open_id, name: user.display_name, handle: null, fans: user.follower_count ?? 0, count: user.video_count ?? null, face };
  }
  async read(old, channel) {
    channel ||= await this.account(); const videos = []; let cursor;
    do {
      const d = await this.call('video/list/?fields=id,title,video_description,create_time,duration,cover_image_url,view_count,like_count,comment_count,share_count', { max_count: 20, ...(cursor && { cursor }) });
      videos.push(...(d.videos || [])); cursor = d.has_more ? d.cursor : null;
    } while (cursor && videos.length < 500);
    return { channel, videos: videos.map(v => ({ vid: String(v.id), title: firstLine(v.title || v.video_description), at: new Date(v.create_time * 1000).toISOString(), dur: v.duration || null, views: v.view_count ?? null, likes: v.like_count ?? null, comments: v.comment_count ?? null, shares: v.share_count ?? null, cover: v.cover_image_url || null })) };
  }
}

// Meta has two doors. Apps made since autumn 2026 get a key for graph.facebook.com that usually does not run out,
// older ones a key for graph.instagram.com that lasts sixty days. Which one it is shows at the first call.
const DOORS = { fb: 'https://graph.facebook.com/v26.0', ig: 'https://graph.instagram.com/v26.0' };
class Instagram {
  constructor({ vault, fetch }) { Object.assign(this, { vault, fetch }); }
  get ready() { return !!this.vault.get().token; }
  get hasClient() { return this.ready; }
  async connect(input) {
    const token = String(input?.token || '').replace(/\s+/g, ''); if (!token) throw new Error('Es fehlt noch der Zugangsschlüssel.');
    const known = [];
    for (const door of ['ig', 'fb']) {
      const box = { token, door, since: Date.now() };
      try {
        if (door === 'ig') box.id = String((await this.call('/me', { fields: 'user_id' }, box)).user_id);
        else { const l = (await this.call('/me/assigned_instagram_accounts', { fields: 'id,username' }, box)).data || []; if (!l.length) { known.push('none'); continue; } box.id = l[0].id; }
        this.vault.set(box); return;
      } catch (e) { if (!e.kind) throw e; if (e.kind !== 'login') known.push(e.message); }
    }
    throw new Error(known.includes('none') ? 'Der Schlüssel gilt, aber es hängt kein Instagram-Konto daran. Bitte zuerst die Einladung in Instagram annehmen, dann einen neuen erzeugen.' : 'Instagram kennt diesen Zugangsschlüssel nicht. Erzeuge bitte einen neuen und kopiere ihn ganz.');
  }
  disconnect() { this.vault.set({}); }
  async call(path, o = {}, box = this.vault.get()) {
    if (!box.token) throw new NeedsLogin();
    const q = new URLSearchParams(Object.entries({ ...o, access_token: box.token }).filter(([, v]) => v != null)), r = await this.fetch(`${DOORS[box.door]}${path}?${q}`), d = await r.json().catch(() => ({}));
    if (r.ok && !d.error) return d;
    if (d.error?.code === 190) throw new NeedsLogin();
    throw Object.assign(new Error([4, 17, 32, 613].includes(d.error?.code) ? 'Instagram bremst gerade. In einer Stunde geht es weiter.' : `Instagram antwortet mit einem Fehler: ${d.error?.message || r.status}`), { kind: 'service', status: r.status, code: d.error?.code, ...([4, 17, 32, 613].includes(d.error?.code) && { rest: 36e5 }) });
  }
  // The sixty-day key is renewed every week, so it never runs out while the app is used
  async renew() {
    const box = this.vault.get(); if (box.door !== 'ig' || Date.now() - box.since < 7 * DAY) return;
    try { const r = await this.fetch(`https://graph.instagram.com/refresh_access_token?${new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: box.token })}`), t = await r.json(); if (t.access_token) this.vault.set({ ...box, token: t.access_token, since: Date.now() }); } catch { /* the old key still works, the next visit tries again */ }
  }
  async account() {
    await this.renew();
    const { id } = this.vault.get(), me = await this.call('/' + id, { fields: 'id,username,name,followers_count' }), face = await this.call('/' + id, { fields: 'profile_picture_url' }).then(x => x.profile_picture_url, () => null), about = await this.call('/' + id, { fields: 'biography,media_count' }).catch(() => ({}));
    return { id, name: me.name || me.username, handle: '@' + me.username, fans: me.followers_count ?? 0, bio: about.media_count == null ? null : about.biography || '', count: about.media_count ?? null, face };
  }
  async read(old, channel) {
    channel ||= await this.account(); const media = []; let next = `/${channel.id}/media`, o = { fields: 'id,caption,media_type,media_product_type,timestamp,thumbnail_url,like_count,comments_count', limit: 50 };
    while (next && media.length < 300) {
      const d = await this.call(next, o); media.push(...(d.data || []));
      const after = d.paging?.next && d.paging.cursors?.after; if (!after) next = null; o = { ...o, after };
    }
    const seen = old?.insights || {}, insights = {}, list = media.filter(m => m.media_type === 'VIDEO');
    for (const m of list) {
      const age = Date.now() - new Date(m.timestamp), had = seen[m.id];
      insights[m.id] = had && Date.now() - had.at < (age < 14 * DAY ? 0 : DAY) ? had : await this.insight(m.id, had); // young clips every time, old ones once a day
    }
    const u = Object.values(insights).some(x => x.skip > 1) ? 1 : 100;
    return { insights, channel, videos: list.map(m => { const x = insights[m.id]; return { vid: m.id, title: firstLine(m.caption), at: new Date(m.timestamp).toISOString(), dur: null, views: x.views ?? null, likes: m.like_count ?? null, comments: m.comments_count ?? null, shares: x.shares ?? null, saved: x.saved ?? null, reach: x.reach ?? null, watch: x.watch ?? null, stay: x.skip != null ? 100 - x.skip * u : null, cover: m.thumbnail_url || null }; }) };
  }
  // Another creator's or company's account by its name. Only keys for graph.facebook.com may ask that, and private people are not shown
  get looks() { const b = this.vault.get(); return !!b.token && b.door === 'fb'; }
  async watch(handle, old, now = Date.now()) {
    const name = handle.replace(/^@/, ''); if (!/^[\w.]{1,30}$/.test(name)) return { missing: true };
    const ask = async (user, post) => (await this.call('/' + this.vault.get().id, { fields: `business_discovery.username(${name}){${user}media.limit(50){${post}}}` })).business_discovery;
    const post = 'id,caption,timestamp,media_type,like_count,comments_count'; let b;
    try { b = await ask('id,username,name,biography,profile_picture_url,followers_count,media_count,', post + ',view_count,permalink,media_url,thumbnail_url').catch(e => { if (e.status === 400) return ask('id,username,name,followers_count,media_count,', post + ',view_count'); throw e; }); }
    catch (e) { if ([100, 110].includes(e.code)) return { missing: true }; throw e; } // 110: no such name, or a private person
    if (!b) return { missing: true };
    const same = old?.id === b.id ? old : null, all = (b.media?.data || []).map(m => ({ vid: m.id, title: firstLine(m.caption), at: new Date(m.timestamp).toISOString(), views: m.view_count ?? null, likes: m.like_count ?? null, comments: m.comments_count ?? null, dur: null, link: m.permalink || null, clip: m.media_type === 'VIDEO', cover: m.thumbnail_url || (m.media_type !== 'VIDEO' && m.media_url) || null }));
    const total = { fans: b.followers_count ?? null, n: b.media_count ?? null }, clips = all.filter(v => v.clip && v.views != null), settled = clips.filter(v => now - new Date(v.at) > 7 * DAY);
    return { id: b.id, name: b.name || b.username, handle: '@' + b.username, face: b.profile_picture_url || null, bio: b.biography ?? null, count: total.n, fans: total.fans || 0, total, at: now, usual: median((settled.length >= 3 ? settled : clips).map(v => v.views)), all, days: addDay(same?.days, total, now), trail: addViews(same?.trail, all, now), videos: clips.slice(0, 30).map(({ vid, title, at, views, cover }) => ({ vid, title: title || 'Clip', at, views, cover })) };
  }
  async insight(id, had) {
    const get = async metric => Object.fromEntries((await this.call(`/${id}/insights`, { metric })).data.map(x => [x.name, x.values?.[0]?.value ?? x.total_value?.value]));
    // Not every clip knows every figure, and one unknown name spoils the whole question. So it is asked again with fewer
    const MORE = 'shares,saved,reach', ASK = [`views,reels_skip_rate,${MORE},ig_reels_avg_watch_time`, `views,reels_skip_rate,${MORE}`, `views,${MORE}`, 'views,reels_skip_rate', 'views'], first = this.level || 0;
    const less = k => get(ASK[k]).then(v => { if (this.last === k) this.level = k; this.last = k; return v; }, e => { if (e.status === 400 && k < ASK.length - 1) return less(k + 1); throw e; }); // two in a row settle where the next one starts
    try { const v = await less(first); return { at: Date.now(), views: v.views, skip: v.reels_skip_rate ?? null, shares: v.shares ?? null, saved: v.saved ?? null, reach: v.reach ?? null, watch: v.ig_reels_avg_watch_time != null ? v.ig_reels_avg_watch_time / 1000 : null }; }
    catch (e) { if (e.kind === 'login' || e.status !== 400) throw e; return had || { at: Date.now(), views: null, skip: null }; }
  }
}

// Adds what came in since the last visit to the day of this visit, after a longer pause evenly to the days in between.
// A clip that was out before but had no number yet only sets its starting point.
function grow(old, now, time = Date.now()) {
  const same = old?.base && old.channel?.id === now.channel.id, before = same ? old.base.v : {}, v = {}, gain = { short: 0, likes: 0, fans: same ? now.channel.fans - old.base.fans : 0 };
  for (const x of now.videos) {
    const was = before[x.vid]; if (x.views == null) { if (was) v[x.vid] = was; continue; }
    const is = v[x.vid] = [x.views, x.likes ?? was?.[1] ?? 0];
    if (was || +new Date(x.at) > (old?.base?.at || 0) - 2 * DAY) { gain.short += Math.max(0, is[0] - (was?.[0] || 0)); gain.likes += Math.max(0, is[1] - (was?.[1] || 0)); }
  }
  const base = { fans: now.channel.fans, v, at: time }; if (!same) return { base, days: {} };
  const days = structuredClone(old.days || {}), list = [], end = day(time);
  for (const t = new Date(day(old.base.at) + 'T12:00'); day(t) <= end; t.setDate(t.getDate() + 1)) list.push(day(t));
  if (list.length > 1) list.shift(); // the day of the last visit is already told
  list.forEach((d, i) => { const r = days[d] ||= { short: 0, likes: 0, fans: 0 }; for (const k in gain) r[k] += Math.round(gain[k] * (i + 1) / list.length) - Math.round(gain[k] * i / list.length); });
  return { base, days };
}
// Today is not over yet, so the curve ends yesterday
const rowsOf = (days, today = day(Date.now())) => Object.entries(days || {}).filter(([d]) => d < today).sort(([a], [b]) => a < b ? -1 : 1).map(([d, r]) => ({ d, views: 0, hours: 0, clicks: 0, shown: 0, ...r }));

module.exports = { TikTok, Instagram, grow, rowsOf, firstLine };
