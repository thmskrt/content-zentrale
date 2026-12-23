const test = require('node:test'), assert = require('node:assert/strict'), fake = require('./fake.js');
const { YouTube } = require('../main/youtube.js'), { Google } = require('../main/google.js'), { Instagram } = require('../main/clips.js'), { addDay, addViews } = require('../main/trail.js');
const DAY = 864e5, client = JSON.stringify({ installed: { client_id: 'id', client_secret: 'geheim' } });
async function tubeOf(t) {
  const f = fake(), base = await f.listen(); t.after(() => f.server.close()); let box = {}; const get = (u, o) => fetch(base + '/' + encodeURIComponent(u), o);
  const g = new Google({ vault: { get: () => box, set: o => box = o }, fetch: get, open: u => fetch(base + '/consent?' + u.split('?')[1]) }); g.setClient(client); await g.signIn(); return { f, tube: new YouTube(g) };
}
async function insta(t, token = 'EAAnew', opt) {
  const f = fake(opt), base = await f.listen(); t.after(() => f.server.close()); let box = {}; const ig = new Instagram({ vault: { get: () => box, set: o => box = o }, fetch: (u, o) => fetch(base + '/' + encodeURIComponent(u), o) }); await ig.connect({ token }); return { f, ig };
}
test('one row per day, the last visit counts, and only young videos are followed', () => {
  const now = +new Date('2026-12-20T10:00'), a = addDay(addDay([], { fans: 1 }, now), { fans: 2 }, now + 36e5); assert.deepEqual(a, [{ d: '2026-12-20', fans: 2 }]); assert.equal(addDay(a, { fans: 3 }, now + DAY).length, 2);
  const v = [{ vid: 'a', at: new Date(now - DAY), views: 5 }, { vid: 'alt', at: new Date(now - 90 * DAY), views: 9 }, { vid: 'x', at: new Date(now), views: null }], one = addViews(null, v, now); assert.deepEqual(one, { a: [['2026-12-20', 5]] });
  assert.deepEqual(addViews(one, [{ ...v[0], views: 8 }], now + DAY).a, [['2026-12-20', 5], ['2026-12-21', 8]]);
});
test('a watched channel: totals, all uploads, and a memory that grows', async t => {
  const { f, tube } = await tubeOf(t), now = Date.now(), one = await tube.watch('@veritasium', null, now); assert.deepEqual(one.total, { fans: 17000000, views: 3100000000, n: 412 }); assert.equal(one.all.length, 12); assert.equal(one.all[0].comments, 200); assert.equal(one.days.length, 1);
  f.grow(); const two = await tube.watch('@veritasium', one, now + DAY / 2 + DAY); assert.equal(two.days.length, 2); assert.equal(two.days[1].views - two.days[0].views, 4200000); assert.equal(two.trail[one.all[0].vid].length, 2); assert.equal(two.all.length, 12);
  const soon = await tube.watch('@veritasium', { ...one, all: [...one.all, { vid: 'uralt', at: '2011-01-01T00:00:00Z', views: 1 }] }, now + 36e5); assert.equal(soon.all.at(-1).vid, 'uralt', 'older ones stay until the next full look');
  assert.equal((await tube.watch('@veritasium', { ...one, id: 'andere' }, now)).days.length, 1, 'another channel starts anew');
});
test('the close look, and one that YouTube refuses in parts', async t => {
  const { f, tube } = await tubeOf(t), d = await tube.detail('aB-_1234567', Date.now() - 30 * DAY); assert.equal(d.sum.hours, 620); assert.deepEqual(d.sources[0], ['RELATED_VIDEO', 4100]); assert.deepEqual(d.words[0], ['villain story', 420]); assert.equal(d.people.length, 5); assert.equal(d.days.length, 28);
  const asked = f.log.filter(x => x.startsWith('http')).map(x => new URL(x)).filter(u => u.searchParams.get('dimensions') === 'insightTrafficSourceDetail').at(-1).searchParams; assert.equal(asked.get('filters'), 'video==aB-_1234567;insightTrafficSourceType==YT_SEARCH'); assert.equal(asked.get('sort'), '-views');
  const less = await tube.detail('dB-_1234567', Date.now() - 9 * DAY); assert.ok(less.sum); assert.deepEqual(less.sources, []); const n = f.log.length; await tube.detail(null, Date.now() - 28 * DAY); assert.ok(f.log.slice(n).every(x => !(new URL(x).searchParams.get('filters') || '').includes('video')));
  f.mode.fail = 'disabled'; await assert.rejects(tube.detail('aB-_1234567', Date.now()));
});
test('an observed Instagram account, with fewer fields if need be', async t => {
  const { ig } = await insta(t), w = await ig.watch('@quiet'); assert.ok(ig.looks); assert.equal(w.name, 'Quiet Rooms'); assert.equal(w.total.fans, 48200); assert.equal(w.all.length, 12); assert.equal(w.videos.length, 11); assert.ok(w.usual < 30000); assert.equal(w.all[0].title, 'Quiet Clip 1');
  assert.deepEqual(await ig.watch('@niemand'), { missing: true }); assert.deepEqual(await ig.watch('@a){id}'), { missing: true }); await assert.rejects(ig.watch('@leer'), /bremst/);
  const less = await insta(t, 'EAAnew', { igLess: true }); assert.equal((await less.ig.watch('quiet')).all.length, 12); assert.equal((await insta(t, 'IGold')).ig.looks, false);
});
test('more figures per clip, also when Instagram does not know one of them', async t => {
  const a = (await (await insta(t)).ig.read()).videos[0]; assert.deepEqual([a.shares, a.saved, a.reach, a.watch, a.stay], [18, 33, 5100, 7.4, 61.5]);
  const { f, ig } = await insta(t, 'EAAnew', { skip: false }), b = (await ig.read()).videos[0]; assert.deepEqual([b.shares, b.watch, b.stay], [18, null, null]); const n = f.log.length; await ig.insight('901'); assert.equal(f.log.length - n, 1, 'it remembers what works');
});
