const test = require('node:test'), assert = require('node:assert/strict');
const S = require('../app/js/signal.js'), { Google } = require('../main/google.js'), { YouTube } = require('../main/youtube.js'), { Scout, questions, googleDay, RUN, SEARCHES } = require('../main/radar.js'), fake = require('./fake.js');
const DAY = 864e5, NOW = Date.parse('2026-12-22T12:00:00Z'), ago = n => new Date(NOW - n * DAY).toISOString(), client = JSON.stringify({ installed: { client_id: 'id', client_secret: 'geheim' } });
const own = ['Your Life as a Pawn', 'You Are the Villain in Someone’s Story', 'The Hotel That Is Always Full'].map((title, k) => ({ id: 'v' + k, kind: 'long', title, made: String(k) }));

test('potential: each part follows its rule and unknown parts are left out', () => {
  const base = { views: 100000, usual: 10000, fans: 20000, at: ago(0), fit: 1 };
  assert.equal(S.potential(base, NOW).score, 100); assert.equal(S.potential({ views: 10000, usual: 10000, fans: 100000, at: ago(600), fit: 0 }, NOW).score, 0);
  const p = S.potential({ views: 404900, usual: 48200, fans: 412000, at: ago(4), fit: .5 }, NOW); assert.ok(Math.abs(p.factor - 8.4) < .01); assert.equal(Math.round(p.perDay), 101225); assert.equal(p.score, Math.round(p.part.lift * 40 + p.part.fit * 25 + p.part.fresh * 20 + p.part.reach * 15));
  const hidden = S.potential({ ...base, fans: 0 }, NOW); assert.equal(hidden.part.reach, undefined); assert.equal(hidden.perFan, null); assert.equal(hidden.score, 100);
  const up = k => S.potential({ ...base, views: 30000, at: ago(20), fit: .4, ...k }, NOW).score; assert.ok(up({ views: 60000 }) > up({})); assert.ok(up({ at: ago(5) }) > up({})); assert.ok(up({ fit: .8 }) > up({})); assert.ok(up({ fans: 5000 }) > up({}));
  assert.ok(S.potential({ views: 900, usual: 50, fans: 80, at: ago(3), fit: .5 }, NOW).part.lift === 0, 'a handful of views is no proof');
  assert.ok(S.outlier({ views: 90000, usual: 50000, at: ago(9) }, NOW)); assert.ok(!S.outlier({ views: 60000, usual: 50000, at: ago(9) }, NOW)); assert.ok(!S.outlier({ views: 900000, usual: 50000, at: ago(200) }, NOW)); assert.ok(!S.outlier({ views: 9e5, usual: 0, at: ago(2) }, NOW));
});
test('topics: how a title is built and what it is about, not single small words', () => {
  const t = [...S.termsOf('Your Life as a Royal Food Taster').keys()]; assert.ok(t.includes('f:life') && t.includes('food taster')); assert.ok(!t.some(x => ['a', 'as', 'your'].includes(x)));
  assert.equal(S.stem('paradoxes'), S.stem('paradox')); assert.equal(S.stem('philosophical'), S.stem('philosophy')); assert.ok(S.termsOf('Is Free Will Real?').has('free will')); assert.ok(S.termsOf('Ship of Theseus, Explained').has('ship of theseus'));
  const T = S.topics({ items: own }); assert.equal(S.near('Your Life as a Shadow', T).hits[0].like, 'Your Life as a Pawn'); assert.ok(S.near('Your Life as a Shadow', T).f > .7); assert.equal(S.near('10 Best Pasta Recipes', T).f, 0); assert.ok(S.near('The Man Who Stole the Sea', T).f < .5, 'a very common form says little');
  assert.ok(S.topics({}).size > 10, 'the niche is known without any entry'); assert.ok(S.topics({}).get('thought experiment').w > S.topics({ items: Array.from({ length: 60 }, (_, k) => ({ ...own[0], id: 'x' + k })) }).get('thought experiment').w, 'and counts less the more there is of his own');
  const seen = S.topics({ channels: [{ id: 'c', usual: 1000 }], radar: [{ ch: 'c', title: 'The Silent Library', views: 9000 }, { ch: 'c', title: 'Plain Office Tour', views: 900 }] }); assert.ok(seen.has('silent ' + S.stem('library')) && !seen.has('plain office'), 'only what did better than usual counts');
  assert.ok(S.english('Why you are not the hero') && S.english('Mind Games') && !S.english('Warum du nicht der Held bist') && !S.english('思考実験'));
});
test('learning: a no lowers the topics that led there, a yes lifts them', () => {
  const w = log => S.topics({ log }).get('paradox').w, no = { id: 'r-UC1', radar: 'no', words: ['paradox'] }, base = w([]);
  assert.ok(w([no]) < base); assert.ok(w([no, no, no]) < w([no])); assert.ok(w([no, no, no, no, no, no, no, no, no, no]) > .15 * base, 'never to nothing'); assert.ok(w([{ ...no, radar: 'yes' }]) > base); assert.equal(w([{ ...no, radar: 'off' }]), base); assert.equal(w([{ id: 'yt-2026-12-22', ch: 'yt', fans: 3 }]), base);
});
test('learning: a watched channel that is hidden teaches nothing', () => {
  const T = mute => S.topics({ channels: [{ id: 'c', usual: 1000, ...(mute && { mute: '2026-12-24' }) }], radar: [{ ch: 'c', title: 'The Silent Library', views: 9000 }] }); assert.ok(T(false).has('silent ' + S.stem('library')) && !T(true).has('silent ' + S.stem('library')));
});
test('order: at most two of one channel in three, and new topics before more of the same', () => {
  const l = [['a', 9], ['a', 8], ['a', 7], ['b', 6], ['a', 5], ['c', 4]], d = S.deal(l, x => x[0]); assert.deepEqual(d.map(x => x[1]), [9, 8, 6, 7, 5, 4]); assert.equal(S.deal([['a', 3], ['a', 2], ['a', 1]], x => x[0]).length, 3, 'one channel alone is still shown');
  assert.deepEqual(S.mixed([['x', 90], ['x', 88], ['y', 80]], c => c[1], c => c[0]).map(c => c[1]), [90, 80, 88]);
});
test('questions: strongest first, the same one later and differently', () => {
  const T = S.topics({ items: own }), a = questions(T, {}, NOW, 8); assert.equal(a.length, 8); assert.equal(new Set(a.map(x => x.q)).size, 8); assert.ok(a.some(x => x.q === '"your life as a"')); assert.ok(a.every(x => x.videoDuration === 'medium' && x.order === 'relevance')); assert.deepEqual(a, questions(T, {}, NOW, 8));
  const asked = Object.fromEntries(a.map(x => [x.q, { at: NOW, n: 1 }])), b = questions(T, asked, NOW, 5); assert.ok(b.every(x => !asked[x.q])); assert.equal(questions(T, asked, NOW + 12 * DAY, 40).find(x => x.q === a[0].q).videoDuration, 'long');
});

async function setup(entries = {}, opt = {}) {
  const f = fake(opt), base = await f.listen(); let vault = {}, box = {}, t = Date.now(); const get = (u, o) => fetch(base + '/' + encodeURIComponent(u), o);
  const g = new Google({ vault: { get: () => vault, set: o => vault = o }, fetch: get, open: u => fetch(base + '/consent?' + u.split('?')[1]) }); g.setClient(client); await g.signIn();
  const tube = new YouTube(g), all = { items: [], channels: [], radar: [], log: [], ...entries }, cache = {}, told = [];
  const make = () => new Scout({ tube, box: { get: () => box, set: o => box = JSON.parse(JSON.stringify(o)) }, entries: () => all, numbers: () => cache, tell: s => told.push(s), now: () => t });
  return { f, all, cache, tube, told, scout: make(), make, later: ms => t += ms, box: () => box, calls: what => f.log.filter(x => x.includes('/youtube/v3/' + what + '?')) };
}
test('search: finds fitting small channels, leaves out giants, the dead, other languages, Shorts and other topics', async t => {
  const x = await setup(); t.after(() => x.f.server.close()); assert.ok(x.scout.due); await x.scout.run(); const s = x.scout.state();
  assert.equal(s.trouble, null); assert.equal(s.busy, false); assert.deepEqual(s.found.map(c => c.name).sort(), ['Hollow Hours', 'Midnight Thesis', 'Small Infinity', 'Third Lever']);
  const m = s.found.find(c => c.id === 'UCmidnight'); assert.equal(m.fans, 42000); assert.ok(m.usual > 40000 && m.usual < 90000); assert.equal(m.videos[0].views, 700000); assert.ok(m.hits.length && m.score > 60); assert.equal(m.month, 5); assert.equal(m.tip, undefined);
  assert.ok(!x.scout.due, 'once a day'); x.later(21 * 36e5); assert.ok(x.scout.due);
  const q = new URL(x.calls('search')[0]).searchParams; assert.deepEqual([q.get('type'), q.get('relevanceLanguage'), q.get('maxResults'), q.get('videoDuration')], ['video', 'en', '50', 'medium']); assert.match(q.get('publishedAfter'), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.ok(x.calls('search').length <= RUN); assert.ok(x.box().spent.units < 40, x.box().spent.units + ' units'); assert.equal(x.told[0].busy, true); assert.ok(x.told.some(s => s.seen.now && s.seen.channels > 0));
  assert.deepEqual(x.make().state().found, s.found, 'still there after a restart');
});
test('search: channels recommended by watched ones, without those he has or judged', async t => {
  const x = await setup({ channels: [{ id: 'k1', p: 'yt', own: false, handle: '@veritasium', name: 'Veritasium' }, { id: 'k2', p: 'yt', own: false, handle: '@SmallInfinity', name: 'Small Infinity' }], log: [{ id: 'r-UCdilemma', radar: 'no', words: ['moral dilemma'] }] }); t.after(() => x.f.server.close());
  x.cache.watched = { k1: await x.tube.watch('@veritasium') }; assert.equal(x.cache.watched.k1.id, 'UCo'); await x.scout.run();
  assert.deepEqual(x.scout.state().found.map(c => c.name).sort(), ['Hollow Hours', 'Midnight Thesis']); assert.equal(x.scout.state().found.find(c => c.id === 'UChollow').tip, 'Veritasium'); assert.equal(x.calls('channelSections').length, 1);
  await x.scout.run(); assert.equal(x.calls('channelSections').length, 1, 'recommendations are asked for once a month'); x.all.log.push({ id: 'r-UChollow', radar: 'no', words: [] }); assert.deepEqual(x.scout.state().found.map(c => c.name), ['Midnight Thesis']);
});
test('quota: own ceiling, the end of Google\'s, and a new day in California', async t => {
  const x = await setup(); t.after(() => x.f.server.close()); for (let k = 0; k < 8; k++) await x.scout.run(); assert.equal(x.calls('search').length, SEARCHES); assert.equal(x.scout.left, 0); assert.equal(x.scout.state().trouble.kind, 'quota'); assert.ok(x.scout.state().found.length > 0, 'what was found stays');
  x.later(25 * 36e5); assert.equal(x.scout.left, SEARCHES); x.f.mode.search = 'quota'; await x.scout.run(); assert.equal(x.scout.trouble.kind, 'quota'); assert.equal(x.scout.left, 0, 'no further try today'); assert.ok(!x.scout.due);
  assert.equal(googleDay(Date.parse('2026-12-22T07:59:00Z')), '2026-12-21'); assert.equal(googleDay(Date.parse('2026-12-22T08:01:00Z')), '2026-12-22');
});
test('no connection: said, tried again an hour later', async () => {
  const x = await setup(); x.f.server.closeAllConnections(); await new Promise(ok => x.f.server.close(ok)); await x.scout.run(); assert.equal(x.scout.trouble.kind, 'offline'); assert.equal(x.scout.busy, false); assert.ok(!x.scout.due); x.later(61 * 6e4); assert.ok(x.scout.due);
});
test('hidden: a refused one stays away, waits aside through a search and comes back as soon as it may', async t => {
  const x = await setup(); t.after(() => x.f.server.close()); await x.scout.run(); x.all.log.push({ id: 'r-UChollow', radar: 'no', words: [] }); await x.scout.run(); const s = x.scout.state();
  assert.ok(!s.found.some(c => c.id === 'UChollow')); assert.deepEqual(s.aside.map(c => c.id), ['UChollow']); x.all.log.pop(); assert.ok(x.scout.state().found.some(c => c.id === 'UChollow')); assert.equal(x.scout.state().aside.length, 0);
});
test('hidden: a silent watched channel stays known, its recommendations no longer count', async t => {
  const x = await setup({ channels: [{ id: 'k1', p: 'yt', own: false, handle: '@veritasium', name: 'Veritasium', mute: '2026-12-24' }] }); t.after(() => x.f.server.close()); x.cache.watched = { k1: await x.tube.watch('@veritasium') }; await x.scout.run();
  assert.equal(x.calls('channelSections').length, 0); assert.ok(!x.scout.state().found.some(c => c.tip || c.id === 'UCo'));
});
