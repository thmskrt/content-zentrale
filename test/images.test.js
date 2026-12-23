const test = require('node:test'), assert = require('node:assert/strict'), { Images, wish, why, MODELS, A_DAY } = require('../main/images.js'), fake = require('./fake.js');
const item = (id, more) => ({ id, kind: 'long', state: 'idea', title: 'Titel ' + id, cover: null, posts: [], made: '2026-12-22T10:00', ...more });

async function setup(items, mode = {}) {
  const f = fake(), base = await f.listen(), box = { key: {}, mem: {} }, saved = [], told = []; Object.assign(f.mode, mode);
  const o = { all: items, time: Date.parse('2026-12-22T15:00:00Z'), got: [] };
  o.make = () => new Images({ vault: { get: () => box.key, set: x => box.key = x }, mem: { get: () => box.mem, set: x => box.mem = x }, fetch: (u, q) => fetch(base + '/' + encodeURIComponent(u), q), items: () => o.all, save: b => { saved.push(b); return `bild-${saved.length}.jpg`; }, clock: () => o.time, pause: 1e6, tell: s => told.push(s),
    done: (was, now) => { o.got.push(was.id); o.all = o.all.map(x => x.id === was.id ? now : x); } });
  const im = o.make(), on = async () => { await im.connect({ token: f.KEY }); clearTimeout(im.timer); };
  return Object.assign(o, { f, im, on, box, saved, told, get: id => o.all.find(x => x.id === id) });
}

test('the request: upright for clips, wide for videos, key in the header only', async t => {
  const o = await setup([item('a', { title: 'Your Life as a “Pawn”', premise: 'Acht Figuren dürfen nie zurück.' }), item('b', { kind: 'clip', state: 'work', made: '2026-12-22T09:00' })]); t.after(() => o.f.server.close()); await o.on(); await o.im.run();
  const [a, b] = o.f.paint; assert.equal(a.model, MODELS[0]); assert.deepEqual([a.width, a.height, b.width, b.height], [1280, 720, 720, 1280]); assert.ok(a.seed > 0);
  assert.match(a.prompt, /^a Pawn\. /); assert.match(a.prompt, /dürfen nie zurück/); assert.match(a.prompt, /Black and white/); assert.ok(!/["“”]/.test(a.prompt));
  assert.ok(!o.f.log.some(u => u.includes(o.f.KEY))); assert.equal(o.get('a').cover, 'asset:bild-1.jpg'); assert.equal(o.get('a').drawn, o.get('a').cover); assert.ok(o.saved[0].length > 1000);
  assert.deepEqual(o.told.filter(s => s.now).map(s => s.now), ['a', 'b']); assert.equal(o.told.at(-1).now, null);
});
test('newest first, only what has no picture and is not out yet', async t => {
  const o = await setup([item('alt', { made: '2026-12-01T10:00' }), item('hat', { cover: 'asset:eigenes.jpg' }), item('raus', { state: 'online' }), item('leer', { title: ' ' }), item('neu'), item('neuer')]); t.after(() => o.f.server.close());
  await o.on(); await Promise.all([o.im.run(), o.im.run(), o.im.run()]); assert.deepEqual(o.got, ['neuer', 'neu', 'alt']); await o.im.run(); assert.equal(o.f.paint.length, 3); assert.equal(o.get('hat').cover, 'asset:eigenes.jpg');
});
test('another one is painted on request, a picture of ones own never', async t => {
  const o = await setup([item('a', { cover: 'asset:x.jpg', drawn: 'asset:x.jpg', paint: true }), item('b', { cover: 'asset:mein.jpg', drawn: 'asset:frueher.jpg', paint: true }), item('c', { made: '2026-12-23T10:00' })]); t.after(() => o.f.server.close());
  await o.on(); await o.im.run(); assert.deepEqual(o.got, ['a', 'c']); assert.equal(o.get('a').cover, 'asset:bild-1.jpg'); assert.ok(!('paint' in o.get('a'))); assert.equal(o.get('b').cover, 'asset:mein.jpg');
});
test('a picture chosen meanwhile stays, a deleted entry stays away', async t => {
  const o = await setup([item('a'), item('b', { made: '2026-12-22T09:00' })], { wait: 120 }); t.after(() => o.f.server.close()); await o.on(); const p = o.im.run(); await new Promise(ok => setTimeout(ok, 40));
  o.all = [{ ...o.get('a'), cover: 'asset:mein.jpg' }]; await p; assert.deepEqual(o.got, []); assert.equal(o.saved.length, 0); assert.equal(o.get('a').cover, 'asset:mein.jpg');
});
test('a picture for the engine that finds the quota used up says so everywhere', async t => {
  const o = await setup([item('a', { cover: 'asset:x.jpg' })], { cf: 'quota' }); t.after(() => o.f.server.close()); await o.on(); assert.ok(o.im.state().left > 0);
  await assert.rejects(o.im.paint({ prompt: 'a chair' }), e => e.kind === 'later' && e.after > 0); assert.equal(o.im.state().left, 0); assert.ok(o.im.until > 0); assert.equal(o.told.at(-1).left, 0);
});
test('used-up quota: pause until midnight UTC, also after a restart', async t => {
  const o = await setup([item('a'), item('b')], { cf: 'quota' }); t.after(() => o.f.server.close()); await o.on(); await o.im.run(); await o.im.run(); assert.equal(o.f.paint.length, 1);
  assert.equal(o.im.state().trouble.kind, 'quota'); assert.ok(o.im.until >= Date.parse('2026-12-23T00:00:00Z') && o.im.until < Date.parse('2026-12-23T00:10:00Z')); o.f.mode.cf = null;
  const again = o.make(); await again.run(); assert.equal(o.f.paint.length, 1); o.time = Date.parse('2026-12-23T00:05:00Z'); await again.run(); assert.equal(o.got.length, 2); assert.equal(again.state().trouble, null);
});
test('stops by itself after forty a day', async t => {
  const o = await setup(Array.from({ length: A_DAY + 5 }, (_, k) => item('i' + k))); t.after(() => o.f.server.close()); await o.on(); await o.im.run(); assert.equal(o.got.length, A_DAY); assert.match(o.im.state().trouble.text, /40/); await o.im.run(); assert.equal(o.f.paint.length, A_DAY);
  o.time += 864e5; await o.im.run(); assert.equal(o.got.length, A_DAY + 5); assert.equal(o.im.painted, 5);
});
test('wrong or missing key and account are explained', async t => {
  const o = await setup([item('a')]); t.after(() => o.f.server.close()); const no = (x, re) => assert.rejects(o.im.connect(x), re);
  await no({}, /fehlt noch der Schlüssel/); await no({ token: 'kurz' }, /nicht der ganze/); await no({ token: 'x'.repeat(40) , account: o.f.ACCOUNT }, /kennt diesen Schlüssel nicht/); await no({ token: o.f.KEY, account: 'f'.repeat(32) }, /Account ID gehört nicht dazu/); assert.equal(o.im.on, false);
  o.f.mode.cf = 'silent'; await assert.rejects(o.im.connect({ token: o.f.KEY }), e => e.kind === 'account'); await o.im.connect({ token: o.f.ACCOUNT, account: ` ${o.f.KEY}\n` }); clearTimeout(o.im.timer); assert.deepEqual(o.box.key, { token: o.f.KEY, account: o.f.ACCOUNT });
  o.box.key = {}; await o.im.connect({ token: `curl https://api.cloudflare.com/client/v4/accounts/${o.f.ACCOUNT}/ai/run/@cf/x -H "Authorization: Bearer ${o.f.KEY}"` }); clearTimeout(o.im.timer); assert.equal(o.im.on, true);
  o.f.mode.cf = 'out'; await o.im.run(); await o.im.run(); assert.equal(o.im.state().trouble.kind, 'login'); assert.equal(o.f.paint.length, 0); assert.equal(o.f.log.filter(u => u.includes('/ai/run/')).length, 1); o.f.mode.cf = null; await o.on(); await o.im.run(); assert.equal(o.got.length, 1);
});
test('an overloaded service gets a breather, then the same picture is tried again', async t => {
  const o = await setup([item('a')], { cf: 'busy' }); t.after(() => o.f.server.close()); await o.on(); await o.im.run(); clearTimeout(o.im.timer); assert.equal(o.im.state().trouble.kind, 'later'); await o.im.run(); assert.equal(o.f.paint.length, 1); o.time += 21e3; await o.im.run(); assert.equal(o.got.length, 1); assert.equal(o.im.state().trouble, null);
});
test('the second model steps in, raw bytes are fine as well', async t => {
  const o = await setup([item('a'), item('b')], { cf: 'old' }); t.after(() => o.f.server.close()); await o.on(); await o.im.run(); assert.deepEqual(o.f.paint.map(p => p.model), [MODELS[0], MODELS[1], MODELS[1]]); assert.equal(o.got.length, 2);
  const r = await setup([item('a')], { cf: 'raw' }); t.after(() => r.f.server.close()); await r.on(); await r.im.run(); assert.equal(r.got.length, 1);
});
test('a title Cloudflare refuses is left alone until it changes, the others go on', async t => {
  const o = await setup([item('a', { made: '2026-12-22T09:00' }), item('v', { title: 'The Villain' })], { cf: 'nsfw' }); t.after(() => o.f.server.close()); await o.on(); await o.im.run(); await o.im.run(); assert.deepEqual(o.got, ['a']); assert.equal(o.f.paint.length, 2); assert.match(o.im.state().trouble.text, /The Villain/);
  o.all = o.all.map(x => x.id === 'v' ? { ...x, title: 'The Neighbour' } : x); await o.im.run(); assert.deepEqual(o.got, ['a', 'v']); assert.equal(o.im.state().trouble, null);
});
test('errors by their code', () => {
  const k = (s, code, message = '') => why(s, { errors: [{ code, message }] }).kind; assert.equal(k(429, 3036), 'quota'); assert.equal(k(429, 4006), 'quota'); assert.equal(k(429, 0, 'free allocation of 10,000 neurons'), 'quota'); assert.equal(k(429, 3040), 'later'); assert.equal(k(403, 5035), 'model'); assert.equal(k(404, 3042), 'model'); assert.equal(k(410, 5028), 'model'); assert.equal(k(401, 10000), 'login'); assert.equal(k(400, 6003), 'login'); assert.equal(why(502, null).kind, 'later'); assert.equal(k(400, 3030), 'refused');
  assert.match(wish({ kind: 'clip', title: 'Would you pull the lever?', quote: 'Would you pull the lever?' }), /^Would you pull the lever\. .*Vertical/); assert.ok(!wish({ title: 'x' }).includes('undefined'));
});
test('two devices: "drawn" and "paint" come along, a chosen picture beats a painted one', () => {
  const { merge } = require('../app/js/sync.js'), was = item('a'), drawn = { ...was, cover: 'asset:ki.jpg', drawn: 'asset:ki.jpg' }, own = { ...was, cover: 'asset:mein.jpg' }, isDrawn = i => !!i.cover && i.cover === i.drawn;
  assert.deepEqual(merge(was, was, drawn), drawn); assert.equal(merge(drawn, drawn, { ...drawn, paint: true }).paint, true); assert.ok(!('paint' in merge({ ...drawn, paint: true }, { ...drawn, paint: true }, { ...drawn, cover: 'asset:ki2.jpg', drawn: 'asset:ki2.jpg' })));
  for (const [m, t] of [[drawn, own], [own, drawn]]) { const x = merge(was, m, t); assert.equal(x.cover, 'asset:mein.jpg'); assert.ok(!isDrawn(x)); }
  const typed = merge(was, { ...was, title: 'Neuer Titel' }, drawn); assert.equal(typed.title, 'Neuer Titel'); assert.ok(isDrawn(typed));
});
