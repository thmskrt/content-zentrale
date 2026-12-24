const test = require('node:test'), assert = require('node:assert/strict'), fake = require('./fake.js'), A = require('../app/js/sync.js');
const TOKEN = 'github_pat_11AAAAAAA0123456789abcdef', item = (id, more) => ({ id, kind: 'long', title: id, script: '', tasks: { idee: [{ t: 'a', done: false }, { t: 'b', done: false }] }, posts: [], ...more });
const state = (...items) => ({ channels: [], items, radar: [], log: [] });

test('both devices changed the same video', () => {
  const was = item('x', { titles: ['eins'], posts: [{ ch: 'yt', at: '1', views: 1 }] });
  const mac = item('x', { titles: ['eins', 'zwei'], posts: [{ ch: 'yt', at: '1', views: 9 }], tasks: { idee: [{ t: 'a', done: true }, { t: 'b', done: false }] } });
  const phone = item('x', { titles: ['drei'], posts: [{ ch: 'yt', at: '2', views: 1 }], note: 'neu', tasks: { idee: [{ t: 'a', done: false }, { t: 'b', done: true }, { t: 'c', done: false }] } });
  const r = A.merge(was, mac, phone);
  assert.deepEqual(r.posts, [{ ch: 'yt', at: '2', views: 9 }]); assert.deepEqual(r.tasks.idee, [{ t: 'a', done: true }, { t: 'b', done: true }, { t: 'c', done: false }]); assert.deepEqual(r.titles, ['zwei', 'drei']); assert.equal(r.note, 'neu');
});
test('texts written on both sides are both kept', () => {
  assert.equal(A.merge('a', 'a b', 'a b c', 'script'), 'a b c'); const t = A.merge('a', 'links', 'rechts', 'script'); assert.ok(t.includes('links') && t.includes('rechts')); assert.equal(A.merge('a', 'links', 'rechts', 'title'), 'links');
});
test('the potential of an idea stays in one piece, the newer judgement counts', () => {
  const old = { v: 40, why: 'alt', at: 1, by: 'radar' }, now = { v: 82, why: 'neu', at: 2, by: 'engine', of: 'x' }; assert.deepEqual(A.merge(undefined, old, now, 'pot'), now); assert.deepEqual(A.merge(undefined, now, old, 'pot'), now);
  const r = A.merge(item('a', { pot: old }), item('a', { pot: now }), item('a', { pot: old, title: 'anders' })); assert.deepEqual(r.pot, now); assert.equal(r.title, 'anders');
});
test('deleting counts, unless the other side went on working', () => {
  const a = item('a'), b = item('b'), b2 = item('b', { note: 'mehr' });
  assert.deepEqual(A.joinAll(state(a, b), state(b), state(a, b2)).all.items, [b2]); assert.deepEqual(A.joinAll(state(a, b), state(), state(a, b2)).all.items, [b2]); assert.deepEqual(A.joinAll(state(a), state(a), state()).patches, [['items', 'a', a, null]]);
});
test('encryption: only the right key, only the right name', async () => {
  const k = A.newKey(), b = await A.seal(k, 'x', { geheim: 'ü' }); assert.deepEqual(await A.open(k, 'x', b), { geheim: 'ü' }); await assert.rejects(A.open(A.newKey(), 'x', b), { kind: 'key' }); await assert.rejects(A.open(k, 'y', b), { kind: 'key' });
  b[20] ^= 1; await assert.rejects(A.open(k, 'x', b), { kind: 'key' }); assert.ok(!Buffer.from(b).toString('latin1').includes('geheim'));
});
test('pairing code', () => { const l = { repo: 'ich/zentrale-daten', token: TOKEN, key: A.newKey() }; assert.deepEqual(A.readCode(A.codeOf(l)), l); assert.equal(A.readCode('https://example.com'), null); assert.equal(A.readCode('cz1|../x|y|z'), null); });

async function devices(...starts) {
  const f = fake(), base = await f.listen(), key = A.newKey(), get = (u, o) => fetch(base + '/' + encodeURIComponent(u), o);
  const make = all => { const d = { all, mem: {}, got: [] }; d.sync = new A.Sync({ repo: new A.Repo({ fetch: get, repo: 'ich/zentrale-daten', token: TOKEN }), key, read: () => d.all, mem: { get: () => d.mem, set: x => { d.mem = JSON.parse(JSON.stringify(x)); } },
    apply: ps => { d.got.push(...ps); for (const [k, id, , now] of ps) { d.all = { ...d.all, [k]: d.all[k].filter(x => x.id !== id) }; if (now) d.all[k].push(now); } } }); d.edit = (id, more) => { d.all = { ...d.all, items: d.all.items.map(x => x.id === id ? { ...x, ...more } : x) }; }; d.get = id => d.all.items.find(x => x.id === id); return d; };
  return { f, key, get, all: starts.map(make) };
}
test('two devices meet', async () => {
  const { f, all: [mac, ph] } = await devices(state(item('a')), state()); await mac.sync.run(); await ph.sync.run(); assert.ok(ph.get('a')); const w = f.hub.writes; await ph.sync.run(); await mac.sync.run(); assert.equal(f.hub.writes, w, 'nothing new, nothing written');
  mac.edit('a', { title: 'Mac' }); ph.edit('a', { note: 'iPhone' }); f.mode.gh = 'late'; await Promise.all([mac.sync.run(), ph.sync.run()]); await mac.sync.run(); await ph.sync.run(); assert.ok(A.sameAll(mac.all, ph.all)); assert.equal(mac.get('a').note, 'iPhone'); assert.equal(ph.get('a').title, 'Mac');
  ph.all = state(); await ph.sync.run(); await mac.sync.run(); assert.equal(mac.all.items.length, 0);
  ph.all = state(item('n')); await ph.sync.run(); f.hub.files.clear(); await mac.sync.run(); await ph.sync.run(); assert.ok(ph.get('n'), 'an emptied storage deletes nothing'); f.server.close();
});
test('an answer that got lost doubles nothing', async () => {
  const { f, all: [mac, ph] } = await devices(state(item('a', { script: 'eins' })), state()); await mac.sync.run(); await ph.sync.run(); f.mode.gh = 'lost'; ph.edit('a', { script: 'eins zwei' }); await assert.rejects(ph.sync.run(), { kind: 'later' });
  ph.edit('a', { script: 'ganz anders' }); await ph.sync.run(); await mac.sync.run(); assert.equal(mac.get('a').script, 'ganz anders'); f.server.close();
});
test('an older answer from GitHub takes nothing back', async () => {
  const { f, all: [mac] } = await devices(state(item('a'))); await mac.sync.run(); const old = f.hub.files.get('stand.bin'); mac.edit('a', { title: 'neu' }); await mac.sync.run(); const now = f.hub.files.get('stand.bin'); f.hub.files.set('stand.bin', old); await mac.sync.run(); f.hub.files.set('stand.bin', now); assert.equal(mac.get('a').title, 'neu'); assert.equal(mac.got.length, 0); f.server.close();
});
test('large contents, wrong key, quiet clean-up', async () => {
  const big = require('node:crypto').randomBytes(1.6e6).toString('base64'), { f, get, all: [mac, ph] } = await devices(state(item('a', { script: big })), state()); await mac.sync.run(); await ph.sync.run(); assert.equal(ph.get('a').script, big);
  const x = new A.Sync({ repo: mac.sync.repo, key: A.newKey(), read: () => state(), mem: { get: () => ({}), set() {} }, apply() {} }); await assert.rejects(x.run(), { kind: 'key' });
  assert.equal(await mac.sync.repo.tidy(), false); f.hub.date = Date.now() - 36e5; assert.equal(await mac.sync.repo.tidy(), true); assert.deepEqual(f.hub.fresh.parents, []); assert.equal(f.hub.moved.force, true); f.server.close();
});
test('two writes in the same moment: tried again, nothing dropped', async () => {
  const { f, all: [mac] } = await devices(state(item('a'))), r = mac.sync.repo; f.mode.race = 2; assert.ok(await r.put('iphone.bin', new Uint8Array([1]))); assert.ok(f.hub.files.has('iphone.bin')); assert.equal(await r.put('iphone.bin', new Uint8Array([2]), 'alt'), null); f.server.close();
});
