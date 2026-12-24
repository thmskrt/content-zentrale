// A stand-in for Google with the shapes from its documentation. Used only by the tests.
const http = require('node:http');
const D = 864e5, day = d => new Date(d).toLocaleDateString('sv-SE');
module.exports = function fake(opt = {}) {
  const log = [], now = Date.now(), first = now - 40 * D, mode = { fail: null, ...opt }, pic = require('node:fs').readFileSync(require('node:path').join(__dirname, '../app/img/chair-s.jpg')); let grown = 0; // mode.pics: { path: bytes }, or null for a picture that does not load. mode.ttFace, mode.igFace: another address of the own picture
  const vids = [['aB-_1234567', 'Why You Never Hear Your Own Villain Story', 30, 'PT9M12S', 8421], ['bB-_1234567', 'Your Life as a Pawn', 22, 'PT8M', 5210], ['cB-_1234567', 'The Trolley Problem Is a Trap', 12, 'PT10M5S', 12950], ['dB-_1234567', 'One question', 9, 'PT41S', 40210]];
  const other = Array.from({ length: 12 }, (_, k) => ['w' + String(k).padStart(10, '0'), 'Fremdes Video ' + (k + 1), 5 + k * 9, 'PT14M', k === 2 ? 900000 : 100000 + k * 1000]);
  const table = (names, rows) => ({ columnHeaders: names.map(name => ({ name })), rows });
  const vid = ([id, title, ago, duration, viewCount]) => ({ id, snippet: { title, publishedAt: new Date(now - ago * D).toISOString(), liveBroadcastContent: 'none', thumbnails: { high: { url: `https://i.ytimg.com/vi/${id}/hq.jpg` } } }, contentDetails: { duration }, statistics: { viewCount: String(viewCount), likeCount: '77', commentCount: String(Math.round(viewCount / 500)) }, status: { privacyStatus: 'public' } });
  function api(u, body) {
    const p = u.pathname, q = u.searchParams;
    if (u.host === 'raw.githubusercontent.com') { const f = mode.update && require('node:path').join(mode.update, p.split('/').pop()); return f && require('node:fs').existsSync(f) ? [200, f.endsWith('.gz') ? require('node:fs').readFileSync(f) : JSON.parse(require('node:fs').readFileSync(f))] : [404, {}]; }
    if (u.host === 'open.tiktokapis.com') {
      if (p.endsWith('/token/')) return mode.tt === 'grant' ? [400, { error: 'invalid_grant', error_description: 'x' }] : [200, { access_token: 'tat', expires_in: 86400, refresh_token: 'trt', scope: 'user.info.basic,user.info.stats,video.list' }];
      if (p.endsWith('/user/info/') && q.get('fields').startsWith('avatar')) return mode.face === false ? [401, { error: { code: 'scope_not_authorized', message: 'x' } }] : [200, { data: { user: { [q.get('fields').split(',')[0]]: (mode.ttFace || 'https://p16.tiktokcdn.com/ich.jpg') + '?x-expires=' + now + log.length } }, error: { code: 'ok' } }]; if (p.endsWith('/user/info/')) return [200, { data: { user: { open_id: 'tt1', display_name: 'The Antagonist', follower_count: 1204 + grown * 6, likes_count: 9000, video_count: 22 } }, error: { code: 'ok' } }];
      const { cursor } = JSON.parse(body), all = [['71', 'One question. #philosophy', 9, 41, 88000], ['72', 'You are the trolley\n#fyp', 4, 33, 15400], ...Array.from({ length: 20 }, (_, k) => [String(80 + k), 'Alter Clip ' + (k + 1), 40 + k * 3, 20 + k, 1000 + k])];
      return [200, { data: { videos: all.slice(cursor ? 20 : 0, cursor ? 40 : 20).map(([id, title, ago, duration, n]) => ({ id, title, video_description: title, create_time: Math.round((now - ago * D) / 1000), duration, cover_image_url: 'https://p16.tiktokcdn.com/' + id + '.jpg', view_count: n + grown * 250, like_count: 50 + grown, comment_count: 1, share_count: 1 })), cursor: 5, has_more: !cursor }, error: { code: 'ok' } }];
    }
    if (u.host === 'yt3.ggpht.com' || u.host === 'p16.tiktokcdn.com' || u.host === 'scontent.cdninstagram.com') { const b = mode.pics?.[p]; return b === null ? [500, {}] : [200, b || pic, { 'cache-control': 'max-age=1209600' }]; }
    if (u.host === 'graph.instagram.com' || u.host === 'graph.facebook.com') {
      const key = q.get('access_token'), old = u.host === 'graph.instagram.com';
      if (mode.ig === 'out' || key !== (old ? 'IGold' : 'EAAnew')) return [400, { error: { code: 190, message: 'Invalid OAuth access token' } }];
      if (p.endsWith('/refresh_access_token')) return [200, { access_token: 'IGold', expires_in: 5183944 }];
      if (p.endsWith('/me')) return [200, { user_id: 'ig1' }]; if (p.endsWith('/assigned_instagram_accounts')) return [200, { data: mode.ig === 'none' ? [] : [{ id: 'ig1', username: 'an_antagonist' }] }];
      const who = /business_discovery\.username\((\w[\w.]*)\)/.exec(q.get('fields') || '')?.[1];
      if (who === 'leer') return [400, { error: { code: 4, message: 'limit' } }]; if (who && who !== 'quiet') return [400, { error: { code: 110, message: 'The requested user cannot be found' } }];
      if (who) return mode.igLess && q.get('fields').includes('permalink') ? [400, { error: { code: 100, message: 'field' } }] : [200, { id: 'ig1', business_discovery: { id: 'ig9', username: 'quiet', name: 'Quiet Rooms', followers_count: 48200 + grown * 90, media_count: 311, profile_picture_url: 'https://scontent.cdninstagram.com/q.jpg', media: { data: Array.from({ length: 12 }, (_, k) => ({ id: String(17000 + k), caption: 'Quiet Clip ' + (k + 1) + ' #x', timestamp: new Date(now - (2 + k * 4) * D).toISOString().replace('Z', '+0000'), media_type: k === 5 ? 'IMAGE' : 'VIDEO', like_count: 900 + k, comments_count: 40, ...(k !== 5 && { view_count: k === 1 ? 420000 : 21000 + k * 100 + grown * 500 }), permalink: 'https://www.instagram.com/reel/x' + k, thumbnail_url: 'https://scontent.cdninstagram.com/q' + k + '.jpg' })) } } }];
      if (p.endsWith('/ig1') && q.get('fields') === 'profile_picture_url') return mode.igFace === false ? [500, { error: { code: 2, message: 'x' } }] : [200, { id: 'ig1', profile_picture_url: mode.igFace || 'https://scontent.cdninstagram.com/ich.jpg?oe=1' }]; if (p.endsWith('/ig1') && q.get('fields') === 'biography,media_count') return mode.about === false ? [400, { error: { code: 100, message: 'x' } }] : [200, { id: 'ig1', biography: 'Du bist nicht der Held.', media_count: 9 }]; if (p.endsWith('/ig1')) return [200, { id: 'ig1', username: 'an_antagonist', name: 'The Antagonist', followers_count: 310 + grown }];
      if (p.endsWith('/ig1/media')) return [200, { data: [{ id: '901', caption: 'One question. Which one are you?', media_type: 'VIDEO', media_product_type: 'REELS', timestamp: new Date(now - 9 * D).toISOString().replace('Z', '+0000'), thumbnail_url: 'https://scontent.cdninstagram.com/901.jpg', like_count: 210 }, { id: '902', media_type: 'VIDEO', timestamp: new Date(now - 3 * D).toISOString().replace('Z', '+0000'), like_count: 12 }, { id: '903', caption: 'Bild', media_type: 'IMAGE', timestamp: new Date(now - 2 * D).toISOString() }], paging: { cursors: { after: 'z' } } }];
      if (p.endsWith('/insights')) return mode.insights === false ? [500, { error: { code: 2, message: 'x' } }] : mode.skip === false && q.get('metric').includes('skip') ? [400, { error: { code: 100, message: 'metric' } }] : [200, { data: [{ name: 'views', values: [{ value: p.includes('901') ? 6200 : 700 }] }, ...(q.get('metric').includes('skip') ? [{ name: 'reels_skip_rate', values: [{ value: 38.5 }] }] : []), ...(q.get('metric').includes('saved') ? [{ name: 'shares', values: [{ value: 18 }] }, { name: 'saved', values: [{ value: 33 }] }, { name: 'reach', values: [{ value: 5100 }] }] : []), ...(q.get('metric').includes('watch') ? [{ name: 'ig_reels_avg_watch_time', values: [{ value: 7400 }] }] : [])] }];
    }
    if (u.host === 'oauth2.googleapis.com') { if (mode.fail === 'grant') return [400, { error: 'invalid_grant' }]; return [200, { access_token: 'at', expires_in: 3600, refresh_token: 'rt', scope: 'https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube.readonly' }]; }
    if (mode.fail === 'disabled') return [403, { error: { status: 'PERMISSION_DENIED', message: 'x', errors: [{ reason: 'accessNotConfigured' }] } }];
    const found = foreign(p, q, now, mode, vid); if (found) return found;
    if (p.endsWith('/channels')) { if (q.get('mine')) return [200, { items: [{ id: 'UCmine', snippet: { title: 'The Antagonist', customUrl: '@an-tag-o-nist', description: 'You are not the hero.\n\nA new video every week.', thumbnails: { high: { url: 'https://yt3.ggpht.com/ich=s800' } }, publishedAt: new Date(first).toISOString() }, statistics: { subscriberCount: '412', viewCount: '66791', videoCount: '31' }, contentDetails: { relatedPlaylists: { uploads: 'UUmine' } } }] }]; return [200, q.get('forHandle') === '@veritasium' ? { items: [{ id: 'UCo', snippet: { title: 'Veritasium', customUrl: '@veritasium', publishedAt: '2010-07-21T07:18:02Z' }, statistics: { subscriberCount: '17000000', viewCount: String(3100000000 + grown * 4200000), videoCount: '412' }, contentDetails: { relatedPlaylists: { uploads: 'UUo' } } }] } : {}]; }
    if (p.endsWith('/playlistItems')) return [200, { items: (q.get('playlistId') === 'UUmine' ? vids : other).map(v => ({ contentDetails: { videoId: v[0] } })) }];
    if (p.endsWith('/videos')) { const ids = q.get('id').split(','); return [200, { items: [...vids, ...other].filter(v => ids.includes(v[0])).map(vid) }]; }
    if (u.host === 'youtubeanalytics.googleapis.com') {
      const dim = q.get('dimensions') || '', only = (q.get('filters') || '').includes('dB-_1234567'), W = ['views', 'estimatedMinutesWatched'], part = { // the closer look, video dB has too few views for it
        '': [['views', 'estimatedMinutesWatched', 'averageViewDuration', 'averageViewPercentage', 'likes', 'comments', 'shares', 'subscribersGained', 'subscribersLost'], [[8421, 37200, 265, 48.2, 612, 84, 131, 46, 3]]],
        insightTrafficSourceType: [['insightTrafficSourceType', ...W], [['RELATED_VIDEO', 4100, 1], ['SUBSCRIBER', 2500, 1], ['YT_SEARCH', 1200, 1], ['EXT_URL', 621, 1]]], insightTrafficSourceDetail: [['insightTrafficSourceDetail', ...W], [['villain story', 420, 1], ['the antagonist', 210, 1]]],
        country: [['country', ...W], [['US', 3900, 1], ['GB', 1200, 1], ['DE', 700, 1], ['ZZ', 20, 1]]], deviceType: [['deviceType', ...W], [['MOBILE', 5200, 1], ['TV', 1900, 1], ['DESKTOP', 1321, 1]]],
        'ageGroup,gender': [['ageGroup', 'gender', 'viewerPercentage'], [['age18-24', 'male', 31.5], ['age18-24', 'female', 14.5], ['age25-34', 'male', 30], ['age25-34', 'female', 14], ['age65-', 'male', 10]]], subscribedStatus: [['subscribedStatus', ...W], [['UNSUBSCRIBED', 7100, 1], ['SUBSCRIBED', 1321, 1]]],
      }[dim]; if (part) return only && dim ? [400, { error: { message: 'The query is not supported.' } }] : [200, table(...part)];
      const days = Array.from({ length: 28 }, (_, k) => day(now - (30 - k) * D));
      if (dim === 'day,creatorContentType') return [200, table(['day', 'creatorContentType', 'views', 'estimatedMinutesWatched'], days.flatMap((d, k) => [[d, 'VIDEO_ON_DEMAND', 600 + k * 20, 2400], ...(k > 20 ? [[d, 'SHORTS', 3000, 900]] : [])]))];
      if (dim === 'day') return [200, table(['day', 'views', 'estimatedMinutesWatched', 'subscribersGained', 'subscribersLost', 'likes'], days.map((d, k) => [d, 600 + k * 20 + (k > 20 ? 3000 : 0), 2400 + (k > 20 ? 900 : 0), 16, 1, 20]))];
      if (dim.startsWith('video')) return dim.includes(',') && mode.noType ? [400, { error: { message: 'bad' } }] : [200, table(['video', 'creatorContentType', 'views', 'averageViewPercentage', 'subscribersGained'], vids.map((v, k) => [v[0], k === 3 ? 'SHORTS' : 'VIDEO_ON_DEMAND', v[4], [48.2, 41.7, 55.1, 92][k], 40 + k]))];
      return [200, table(['elapsedVideoTimeRatio', 'audienceWatchRatio'], Array.from({ length: 100 }, (_, k) => [(k + 1) / 100, k < 2 ? 1.1 : .75 - k * .005]))];
    }
    if (p === '/v1/jobs') return body ? [200, { id: 'job1' }] : [200, {}];
    if (p.endsWith('/reports')) return [200, { reports: [{ startTime: 'a', createTime: '1', downloadUrl: 'https://youtubereporting.googleapis.com/v1/media/old' }, { startTime: 'a', createTime: '2', downloadUrl: 'https://youtubereporting.googleapis.com/v1/media/new' }, { startTime: 'b', createTime: '2', downloadUrl: 'https://evil.example/x' }] }];
    if (p.includes('/media/')) return [200, `date,channel_id,video_id,video_thumbnail_impressions,video_thumbnail_impressions_ctr\n${vids.slice(0, 3).map((v, k) => `${day(now - 5 * D).replace(/-/g, '')},UCmine,${v[0]},1000,${[.052, .034, .081][k]}`).join('\n')}\n`];
    return [404, { error: { message: 'nicht da ' + u } }];
  }
  // GitHub: one private repository with contents, blobs, commits. mode.gh: 'public', 'late' (next write loses the race), 'lost' (next write arrives, its answer does not)
  const hub = { files: new Map(), n: 0, writes: 0, date: 0 }, sha = b => require('node:crypto').createHash('sha1').update(b).digest('hex');
  function github(u, body, q) {
    const p = u.pathname, d = body && JSON.parse(body), full = 'ich/zentrale-daten', key = (q.headers.authorization || '').replace('Bearer ', '');
    if (key !== 'github_pat_11AAAAAAA0123456789abcdef') return [401, { message: 'Bad credentials' }]; if (mode.gh === 'down') return [502, {}];
    if (p === '/user') return [200, { login: 'ich' }]; if (p === '/user/repos') return [200, []]; if (!p.startsWith('/repos/' + full)) return [404, {}]; const r = p.slice(7 + full.length);
    if (!r) return [200, { full_name: full, private: mode.gh !== 'public', default_branch: 'main' }];
    if (r.startsWith('/contents/')) {
      const name = r.slice(10), f = hub.files.get(name);
      if (q.method === 'PUT') {
        if (mode.gh === 'late') { mode.gh = null; return [409, {}]; } if (mode.race) { mode.race--; return [409, { message: 'is at c1 but expected c0' }]; } if ((f?.sha || undefined) !== d.sha) return [f && !d.sha ? 422 : 409, { message: `${name} does not match ${d.sha}` }];
        const b = Buffer.from(d.content, 'base64'), s = sha(b); hub.files.set(name, { b, sha: s }); hub.writes++; hub.date = Date.now(); if (mode.gh === 'lost') { mode.gh = null; return [502, {}]; } return [f ? 200 : 201, { content: { sha: s } }];
      }
      if (!f) { const l = [...hub.files.keys()].filter(x => x.startsWith(name + '/')); return l.length ? [200, l.map(x => ({ name: x.split('/').pop() }))] : [404, {}]; }
      if (q.headers['if-none-match'] === `"${f.sha}"`) return [304, '']; const big = f.b.length > 1e6;
      return [200, { sha: f.sha, size: f.b.length, content: big ? '' : f.b.toString('base64').replace(/.{60}/g, '$&\n'), encoding: big ? 'none' : 'base64' }, { etag: `"${f.sha}"` }];
    }
    if (r.startsWith('/git/blobs/')) return [200, [...hub.files.values()].find(f => f.sha === r.slice(11)).b];
    if (r === '/git/ref/heads/main') return [200, { object: { sha: 'c' + hub.writes } }]; if (r === '/git/commits' && q.method === 'POST') { hub.fresh = d; return [201, { sha: 'neu' }]; }
    if (r.startsWith('/git/commits/')) return [200, { tree: { sha: 'baum' }, committer: { date: new Date(hub.date).toISOString() } }]; if (r === '/git/refs/heads/main' && q.method === 'PATCH') { hub.moved = d; return [200, {}]; }
    return [404, {}];
  }
  // Cloudflare Workers AI. mode.cf: 'quota', 'busy' (once), 'old' (first model gone), 'nsfw', 'raw' (bytes instead of JSON), 'silent' (does not name the account), 'out'. mode.wait: milliseconds a picture takes. paint: what was asked for
  const paint = [], ACCOUNT = '0123456789abcdef0123456789abcdef', KEY = 'cfut_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd';
  function cloudflare(u, body, q) {
    const p = u.pathname.replace('/client/v4', ''), no = (status, code, message) => [status, { success: false, result: null, errors: [{ code, message }], messages: [] }], yes = result => [200, { success: true, result, errors: [], messages: [] }];
    if (q.headers.authorization !== 'Bearer ' + KEY || mode.cf === 'out') return no(401, 10000, 'Authentication error'); if (p === '/accounts') return yes(mode.cf === 'silent' ? [] : [{ id: ACCOUNT, name: 'Ich' }]);
    if (!p.startsWith(`/accounts/${ACCOUNT}/`)) return no(403, 10000, 'Authentication error'); if (p.endsWith('/ai/models/search')) return yes([]);
    const model = p.split('/ai/run/')[1], field = n => new RegExp(`name="${n}"\\r\\n\\r\\n([^\\r]*)`).exec(body)?.[1], is = /multipart/.test(q.headers['content-type']) ? { prompt: field('prompt'), width: +field('width'), height: +field('height'), seed: +field('seed'), refs: (body.match(/name="input_image_\d"/g) || []).length } : JSON.parse(body); paint.push({ model, ...is });
    if (mode.cf === 'quota') return no(429, 3036, 'You have used up your daily free allocation of 10,000 neurons, please upgrade to Cloudflare\'s Workers Paid plan'); if (mode.cf === 'busy') { mode.cf = null; return no(429, 3040, 'Capacity temporarily exceeded'); }
    if (mode.cf === 'old' && /flux-2/.test(model)) return no(400, 5007, 'No such model'); if (mode.cf === 'nsfw' && /Villain/.test(is.prompt)) return no(400, 3030, 'Input prompt contains NSFW content.');
    const file = require('node:fs').readFileSync(require('node:path').join(__dirname, '../app/img', (is.height > is.width ? 'lighthouse' : ['boulder', 'pawn', 'doors', 'hotel'][paint.length % 4]) + '.jpg')); return mode.cf === 'raw' ? [200, file] : yes({ image: file.toString('base64') });
  }
  const asked = [], spoken = [], more = [require('./fake/claude.js')(mode, asked), require('./fake/eleven.js')(mode, spoken), require('./fake/gemini.js')(mode, spoken, asked), require('./fake/abo.js')(mode, asked), u => mode.web?.(u)]; // everything the engine talks to. mode.web(url): any other place on the net, { status, type, body } or nothing
  const server = http.createServer((q, r) => {
    let b = ''; q.on('data', x => b += x); q.on('end', async () => {
      if (q.url.startsWith('/consent?')) { const s = new URLSearchParams(q.url.slice(9)); log.push('consent ' + s.get('code_challenge_method') + (s.get('client_key') ? ' tt ' + s.get('code_challenge') : '')); r.writeHead(302, { location: `${s.get('redirect_uri').replace(/\/?$/, '/')}?code=c&state=${s.get('state')}` }); return r.end(); }
      const u = new URL(decodeURIComponent(q.url.slice(1))); log.push(u.href);
      for (const m of more) { const a = await m(u, b, q); if (a) { r.writeHead(a.status, { ...a.headers, 'content-type': a.type }); r.end(a.body); return; } }
      if (u.host === 'api.cloudflare.com') { const [n, d] = cloudflare(u, b, q), pic = Buffer.isBuffer(d); return setTimeout(() => { r.writeHead(n, { 'content-type': pic ? 'image/jpeg' : 'application/json' }); r.end(pic ? d : JSON.stringify(d)); }, u.pathname.includes('/ai/run/') && mode.wait || 0); }
      if (mode.slow && u.pathname.endsWith('/search')) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, mode.slow);
      const [n, d, h] = u.host === 'api.github.com' ? github(u, b, q) : api(u, b); r.writeHead(n, { ...h, 'content-type': Buffer.isBuffer(d) ? 'image/jpeg' : typeof d === 'string' ? 'text/csv' : 'application/json' }); r.end(typeof d === 'string' || Buffer.isBuffer(d) ? d : JSON.stringify(d));
    });
  });
  return { server, log, mode, hub, paint, asked, spoken, KEY, ACCOUNT, CLAUDE: require('./fake/claude.js').KEY, ELEVEN: require('./fake/eleven.js').KEY, GEMINI: require('./fake/gemini.js').KEY, grow: () => grown++, listen: () => new Promise(ok => server.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${server.address().port}`))) };
};

/* ---------- the radar: search, recommended channels, and channels nobody watches yet ---------- */

// name: subscribers, usual views, titles, what is special about it
const FOREIGN = {
  UCmidnight: ['Midnight Thesis', 42000, 60000, ['Your Life as the Last Librarian', 'Your Life as a Lighthouse Nobody Sees', 'What If You Could Never Forget', 'Your Life as a Clock', 'The Paradox of Being Remembered', 'You Are the Only One Awake'], { top: 700000 }],
  UCinfinity: ['Small Infinity', 12400, 21000, ['The Paradox That Broke Logic', 'A Thought Experiment You Cannot Win', 'Free Will Is a Trick', 'The Ship of Theseus Has a Twin', 'Why You Are Not Your Memories', 'The Paradox of Tomorrow'], { top: 96000 }],
  UChollow: ['Hollow Hours', 91000, 58000, ['You Are the Ghost in This House', 'You Wake Up in 1348', 'Your Life as a Ferryman', 'You Have One Hour Left', 'You Are the Town Liar', 'Your Life as a Mirror'], { tip: true, top: 240000 }],
  UCdilemma: ['Third Lever', 230000, 88000, ['The Trolley Problem Has a Third Lever', 'A Moral Dilemma Nobody Solves', 'Would You Save One Friend?', 'The Moral Dilemma of the Lifeboat', 'Human Nature in One Room', 'The Lever You Never Saw'], { top: 410000 }],
  UCgiant: ['Giant Brain', 9100000, 4000000, ['The Greatest Paradox Ever', 'What If You Fell Into Philosophy', 'Thought Experiment Marathon', 'Your Life as a Star', 'Free Will Explained', 'Paradox'], {}],
  UCdeutsch: ['Alte Fragen', 30000, 80000, ['Warum du nicht der Held bist und das Paradox', 'Das Paradox der Zeit und wir', 'Was ist ein Thought Experiment', 'Philosophie für die Nacht', 'Der freie Wille ist eine Lüge', 'Das Schiff und der Mann'], {}],
  UCdead: ['Gone Quiet', 50000, 90000, ['A Paradox Before Sleep', 'Your Life as a Statue', 'Thought Experiment One', 'What If You Stayed', 'Free Will at Night', 'You Are the Echo'], { late: 80 }],
  UCshorts: ['Fast Paradox', 60000, 500000, ['Paradox in a Minute', 'Your Life as a Bee', 'Thought Experiment Quickie', 'What If You Blink', 'Free Will Fast', 'You Are the Joke'], { dur: 'PT45S' }],
  UCpasta: ['Pasta Lab', 40000, 300000, ['Ten Sauces From Sicily', 'Perfect Gnocchi Paradox', 'Fresh Tagliatelle', 'Slow Ragu', 'Lemon Risotto', 'Cheap Olive Oil'], {}],
};
function foreign(p, q, now, mode, vid) {
  const all = Object.entries(FOREIGN).flatMap(([ch, [, , usual, titles, o]]) => Array.from({ length: 12 }, (_, k) => ({ ...vid([ch.slice(2, 8) + String(k).padStart(5, '0'), titles[k % 6] + (k > 5 ? ', Part Two' : ''), 3 + k * 6 + (o.late || 0), o.dur || 'PT14M', k === 1 && o.top || Math.round(usual * (.8 + (k * 7 % 5) / 10))]), ch }))).map(({ ch, ...v }) => ({ ...v, snippet: { ...v.snippet, channelId: ch } }));
  if (p.endsWith('/search')) {
    if (mode.search === 'quota') return [403, { error: { message: 'x', errors: [{ reason: 'quotaExceeded' }] } }];
    const words = q.get('q').toLowerCase().match(/[a-z]{4,}/g) || [];
    return [200, { items: all.filter(v => words.some(w => v.snippet.title.toLowerCase().includes(w.slice(0, 7)))).slice(0, 50).map(v => ({ id: { kind: 'youtube#video', videoId: v.id }, snippet: { channelId: v.snippet.channelId, title: v.snippet.title } })) }];
  }
  if (p.endsWith('/channelSections')) return [200, { items: [{ snippet: { type: 'recentUploads' } }, { snippet: { type: 'multipleChannels', title: 'Friends' }, contentDetails: { channels: Object.keys(FOREIGN).filter(k => FOREIGN[k][4].tip) } }] }];
  const ids = (q.get('id') || '').split(',');
  if (p.endsWith('/channels') && FOREIGN[ids[0]] || p.endsWith('/channels') && /^@(midnightthesis|hollowhours|smallinfinity|thirdlever)$/i.test(q.get('forHandle') || '')) return [200, { items: Object.entries(FOREIGN).filter(([id, [name]]) => ids.includes(id) || '@' + name.replace(/ /g, '').toLowerCase() === q.get('forHandle')?.toLowerCase()).map(([id, [name, fans]]) => ({ id, snippet: { title: name, customUrl: '@' + name.replace(/ /g, '').toLowerCase(), description: name + ' tells stories.', thumbnails: { high: { url: 'https://yt3.ggpht.com/' + id } } }, statistics: { subscriberCount: String(fans), videoCount: '12' }, contentDetails: { relatedPlaylists: { uploads: 'UU' + id.slice(2) } } })) }];
  if (p.endsWith('/playlistItems') && FOREIGN['UC' + (q.get('playlistId') || '').slice(2)]) return [200, { items: all.filter(v => v.snippet.channelId.slice(2) === q.get('playlistId').slice(2)).map(v => ({ contentDetails: { videoId: v.id } })) }];
  if (p.endsWith('/videos') && all.some(v => ids.includes(v.id))) return [200, { items: all.filter(v => ids.includes(v.id)) }];
}
module.exports.FOREIGN = FOREIGN;
