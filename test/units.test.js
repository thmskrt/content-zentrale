const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const { Data } = require('../main/data.js'), { Google, readClient } = require('../main/google.js'), { YouTube, seconds, median, csv } = require('../main/youtube.js'), fake = require('./fake.js'), { TikTok, Instagram, grow, rowsOf, firstLine } = require('../main/clips.js');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'zentrale-'));
const client = JSON.stringify({ installed: { client_id: 'id', client_secret: 'geheim' } });

async function setup(opt) {
  const f = fake(opt), base = await f.listen(); let box = {};
  const get = (u, o) => fetch(base + '/' + encodeURIComponent(u), o);
  const g = new Google({ vault: { get: () => box, set: o => box = o }, fetch: get, open: u => fetch(base + '/consent?' + u.split('?')[1]) });
  return { f, g, tube: new YouTube(g), box: () => box };
}

test('entries survive a restart and keep their order', async () => {
  const d = tmp(), a = new Data(d); await a.save('items', 'x', { title: '1' }); await a.save('items', 'y', { title: '2' }); await a.save('items', 'x', { title: '3' });
  assert.deepEqual(new Data(d).all.items.map(i => i.title), ['3', '2']); await a.save('items', 'x', null); assert.equal(new Data(d).all.items.length, 1);
});
test('many quick changes go out together and none is lost', async () => {
  const d = tmp(), a = new Data(d); let n = 0; const put = a.pen.put; a.pen.put = function () { n++; return put.call(this); };
  const all = Array.from({ length: 60 }, (_, k) => a.save('items', 'i' + k, { title: String(k) })); assert.equal(a.all.items.length, 60); await Promise.all(all);
  assert.equal(new Data(d).all.items.length, 60); assert.ok(n < 4, n + ' writes'); assert.deepEqual(fs.readdirSync(d).filter(f => /neu|ende/.test(f)), []);
});
test('what is on its way when the app closes still reaches the disk', async () => {
  const d = tmp(), a = new Data(d); const one = a.save('items', 'x', { title: '1' }), two = a.save('items', 'x', { title: '2' }); await new Promise(ok => setImmediate(ok)); a.pen.end(); assert.equal(new Data(d).all.items[0].title, '2');
  await Promise.allSettled([one, two]); assert.equal(new Data(d).all.items[0].title, '2'); a.pen.end(); assert.deepEqual(fs.readdirSync(d).filter(f => /ende/.test(f)), []);
});
test('a disk that refuses is told, the next change tries again', async () => {
  const d = tmp(), a = new Data(d), file = a.pen.file; a.pen.file = path.join(d, 'fehlt', 'x.json'); await assert.rejects(a.save('items', 'x', { title: '1' })); a.pen.file = file; await a.save('items', 'y', { title: '2' }); assert.equal(new Data(d).all.items.length, 2);
});
test('a damaged file falls back to the newest readable backup and is kept', async () => {
  const d = tmp(), a = new Data(d); await a.save('items', 'x', { title: 'da' }); a.backup();
  fs.writeFileSync(path.join(d, 'Sicherungen', '2999-01-01.json'), '{'); fs.writeFileSync(path.join(d, 'zentrale.json'), '{"items":');
  const b = new Data(d); assert.equal(b.all.items[0].title, 'da'); assert.ok(b.restored); assert.ok(fs.readdirSync(d).some(f => f.startsWith('beschädigt-')));
});
test('a lost file comes back from the backup, fourteen are kept', async () => {
  const d = tmp(), a = new Data(d); await a.save('items', 'x', { title: 'da' });
  for (let k = 1; k < 20; k++) fs.copyFileSync(a.file, path.join(d, 'Sicherungen', `2020-01-${String(k).padStart(2, '0')}.json`));
  a.backup(); assert.equal(a.saved().length, 14); fs.unlinkSync(a.file); assert.equal(new Data(d).all.items[0].title, 'da');
});
test('foreign kinds and names are refused', () => { const a = new Data(tmp()); assert.throws(() => a.save('../x', 'a', {})); assert.throws(() => a.save('items', '', {})); });
test('only a desktop client is accepted', () => { assert.throws(() => readClient('x')); assert.throws(() => readClient('{"web":{}}'), /Desktop-App/); assert.equal(readClient(client).id, 'id'); });
test('durations, median, csv', () => { assert.equal(seconds('PT1H2M3S'), 3723); assert.equal(median([3, 1, 2]), 2); assert.equal(median([]), 0); assert.deepEqual(csv('a,b\n1,"2"\n'), [{ a: '1', b: '2' }]); });

test('sign-in, then a full fetch', async t => {
  const { f, g, tube, box } = await setup(); t.after(() => f.server.close());
  g.setClient(client); await g.signIn(); assert.equal(box().refresh, 'rt'); assert.ok(f.log.includes('consent S256'));
  const m = await tube.mine();
  assert.equal(m.channel.fans, 412); assert.equal(m.channel.bio, 'You are not the hero.\n\nA new video every week.'); assert.equal(m.channel.count, 31); assert.equal(m.days.length, 28); assert.equal(m.days[0].views, 600); assert.equal(m.days[27].short, 3000); assert.equal(m.days[27].views, 600 + 27 * 20); assert.equal(m.days[27].hours, 40); assert.equal(m.days[0].fans, 15);
  assert.equal(m.videos.length, 4); assert.equal(m.videos[3].clip, true); assert.equal(m.videos[0].clip, false); assert.ok(Math.abs(m.videos[0].ctr - 5.2) < 1e-9); assert.equal(m.videos[3].ctr, null);
  assert.ok(m.days.some(d => d.shown === 3000 && Math.abs(d.clicks - 167) < 1e-6));
  assert.equal(f.log.filter(x => /media/.test(x)).length, 1); assert.ok(!f.log.some(x => /evil/.test(x)));
  await tube.mine(m); assert.equal(f.log.filter(x => /media/.test(x)).length, 1, 'a file is loaded once');
  assert.equal((await tube.retention('aB-_1234567', Date.now() - 864e5)).length, 100);
});
test('a watched channel: usual views without the outlier', async t => {
  const { f, g, tube } = await setup(); t.after(() => f.server.close()); g.setClient(client); await g.signIn();
  const w = await tube.watch('@veritasium'); assert.equal(w.name, 'Veritasium'); assert.ok(w.usual < 120000); assert.equal(w.videos.length, 12); assert.deepEqual(await tube.watch('@gibtsnicht'), { missing: true });
});
test('expired sign-in and missing interface are named', async t => {
  const { f, g, tube } = await setup({ noType: true }); t.after(() => f.server.close()); g.setClient(client); await g.signIn();
  assert.equal((await tube.mine()).videos.length, 4);
  f.mode.fail = 'disabled'; await assert.rejects(tube.mine(), e => e.kind === 'disabled' && /Data API/.test(e.message));
  f.mode.fail = 'grant'; g.access = null; await assert.rejects(tube.mine(), e => e.kind === 'login');
});

async function net(Kind, opt) {
  const f = fake(opt), base = await f.listen(); let box = {}; const get = (u, o) => fetch(base + '/' + encodeURIComponent(u), o);
  return { f, box: () => box, api: new Kind({ vault: { get: () => box, set: o => box = o }, fetch: get, open: u => fetch(base + '/consent?' + u.split('?')[1]) }) };
}
test('TikTok: sign-in with a hex challenge, all pages, expired key', async t => {
  const { f, api, box } = await net(TikTok); t.after(() => f.server.close());
  await assert.rejects(api.connect({}), /fehlen/); await api.connect({ key: 'k', secret: 's' }); assert.equal(box().refresh, 'trt'); assert.ok(f.log.some(x => /^consent S256 tt [0-9a-f]{64}$/.test(x)));
  const m = await api.read(); assert.equal(m.channel.fans, 1204); assert.equal(m.channel.count, 22); assert.match(m.channel.face, /ich\.jpg/); f.mode.face = false; assert.equal((await api.read()).channel.face, null); assert.equal(m.videos.length, 22); assert.equal(m.videos[0].title, 'One question.'); assert.equal(m.videos[1].title, 'You are the trolley'); assert.equal(m.videos[0].views, 88000);
  f.mode.tt = 'grant'; api.access = null; await assert.rejects(api.read(), e => e.kind === 'login'); assert.ok(box().client);
});
test('Instagram: both kinds of keys, reels only, missing metric', async t => {
  for (const [token, door] of [['IGold', 'ig'], [' EAA\nnew ', 'fb']]) {
    const { f, api, box } = await net(Instagram, { skip: door === 'ig' }); t.after(() => f.server.close());
    await assert.rejects(api.connect({ token: 'falsch' }), /kennt diesen/); await api.connect({ token }); assert.equal(box().door, door);
    const m = await api.read(); assert.equal(m.channel.fans, 310); assert.equal(m.channel.bio, 'Du bist nicht der Held.'); assert.equal(m.channel.count, 9); f.mode.about = false; { const x = (await api.read()).channel; assert.equal(x.bio, null); assert.equal(x.fans, 310); } assert.equal(m.videos.length, 2); assert.equal(m.videos[0].views, 6200); assert.equal(m.videos[0].stay, door === 'ig' ? 61.5 : null); assert.equal(m.videos[1].title, '');
    f.mode.ig = 'out'; await assert.rejects(api.read(m), e => e.kind === 'login');
  }
  const { f, api } = await net(Instagram, { ig: 'none' }); t.after(() => f.server.close()); await assert.rejects(api.connect({ token: 'EAAnew' }), /Einladung/);
});
test('Instagram: a sixty-day key is renewed, the lasting one is left alone', async t => {
  const { f, api, box } = await net(Instagram); t.after(() => f.server.close()); await api.connect({ token: 'IGold' }); box().since = Date.now() - 8 * 864e5; await api.read(); assert.ok(Date.now() - box().since < 5000); assert.ok(f.log.some(x => x.includes('refresh_access_token')));
});
test('daily curve from totals', () => {
  const T = d => +new Date(d), st = (views, fans, more = []) => ({ channel: { id: 'c', fans }, videos: [{ vid: 'a', views, likes: 1, at: '2026-01-01' }, ...more] });
  let o = { ...st(100, 10), ...grow(null, st(100, 10), T('2026-12-01T12:00')) }; assert.deepEqual(o.days, {});
  const next = (n, when) => { o = { ...n, ...grow(o, n, T(when)) }; };
  next(st(150, 12), '2026-12-01T18:00'); assert.deepEqual(o.days, { '2026-12-01': { short: 50, likes: 0, fans: 2 } });
  next(st(180, 11), '2026-12-02T09:00'); assert.equal(o.days['2026-12-02'].short, 30); assert.equal(o.days['2026-12-02'].fans, -1);
  next(st(280, 11), '2026-12-05T09:00'); assert.deepEqual(['03', '04', '05'].map(d => o.days['2026-12-' + d].short).reduce((a, b) => a + b), 100); assert.equal(o.days['2026-12-02'].short, 30);
  next(st(280, 11, [{ vid: 'old', views: 9000, likes: 5, at: '2026-02-01' }, { vid: 'new', views: 40, likes: 5, at: '2026-12-05T10:00' }]), '2026-12-05T12:00'); assert.equal(Object.values(o.days).reduce((a, d) => a + d.short, 0), 220);
  next(st(null, 11), '2026-12-05T13:00'); next(st(290, 11), '2026-12-05T14:00'); assert.equal(Object.values(o.days).reduce((a, d) => a + d.short, 0), 230);
  assert.equal(rowsOf(o.days, '2026-12-05').at(-1).d, '2026-12-04'); assert.equal(firstLine('#a #b\n\nHallo #c'), 'Hallo');
});

test('update: fetched, checked, foreign or damaged files refused', async () => {
  const { Update } = require('../main/update.js'), zlib = require('node:zlib'), crypto = require('node:crypto'), root = tmp(); let s = {}, gz, meta;
  const Z = { gen: 1, version: '1.2.0', root, read: () => s, write: m => s = { ...s, ...m }, newer: (a, b) => a > b }, told = [];
  const pack = (version, files, more) => { gz = zlib.gzipSync(JSON.stringify(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, Buffer.from(v).toString('base64')])))); meta = { version, gen: 1, sha256: crypto.createHash('sha256').update(gz).digest('hex'), notes: ['x'], ...more }; };
  const up = () => new Update({ Z, tell: n => told.push(n.version), fetch: async u => u.endsWith('.json') ? { ok: true, json: async () => meta } : { ok: true, arrayBuffer: async () => gz } }), good = { 'main/main.js': '1', 'app/index.html': 'x' };
  pack('1.2.0', good); assert.equal(await up().look(), 'same'); pack('1.3.0', good, { gen: 2 }); assert.equal(await up().look(), 'install');
  pack('1.3.0', good, { sha256: '0'.repeat(64) }); await assert.rejects(up().look(), /beschädigt/); pack('1.3.0', { ...good, 'main/../../x': '1' }); await assert.rejects(up().look(), /fremde/); assert.equal(s.use, undefined);
  pack('1.3.0', good); assert.equal(await up().look(), 'new'); assert.equal(s.use, '1.3.0'); assert.deepEqual(told, ['1.3.0']); assert.ok(fs.existsSync(path.join(root, '1.3.0/main/main.js')));
  s.bad = ['1.3.0']; assert.equal(await up().look(), 'same');
  // asked twice at once: one look, one answer for both, also when it fails. Afterwards it looks again
  s = {}; told.length = 0; let u = up(), n = 0; const real = u.fetch; u.fetch = (...a) => { n++; return real(...a); }; assert.deepEqual(await Promise.all([u.look(), u.look()]), ['new', 'new']); assert.equal(n, 2); assert.deepEqual(told, ['1.3.0']);
  assert.equal(await u.look(), 'new'); assert.equal(n, 3); u = up(); u.fetch = async () => { throw new Error('net::ERR'); }; assert.deepEqual((await Promise.allSettled([u.look(), u.look()])).map(r => r.reason?.message), ['net::ERR', 'net::ERR']); u.fetch = real; assert.equal(await u.look(), 'new');
});

/* all files of the page share one scope, and of two functions with one name the later one silently wins. Inside a block that is a syntax error */
test('page: no name is declared twice, on the Mac and on the iPhone', () => {
  const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), whole = list => new vm.Script(`'use strict'; {${list.map(read).join('\n')}}`), mac = [...read('app/index.html').matchAll(/<script src="(js\/(?!vendor)[^"]+)"/g)].map(m => 'app/' + m[1]);
  assert.ok(mac.length > 20); whole(mac); whole([...mac.filter(f => !f.includes('/draw/')), ...['bridge', 'start', 'shell'].map(n => `phone/${n}.js`)]);
});
