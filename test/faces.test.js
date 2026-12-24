// Profile pictures and the clock behind the numbers (main/pace.js)
const test = require('node:test'), assert = require('node:assert/strict'), { dueOf, restOf, faceOf, FACE } = require('../main/pace.js'), { YouTube } = require('../main/youtube.js');
const MIN = 6e4, NOW = 1.8e12;
function desk(web) { const disk = new Map(), asked = []; let n = 0; return { disk, asked, web, load: async u => { asked.push(u); return web[u.split('?')[0]] || null; }, kept: async id => disk.get(id) || null, keep: b => { const id = 'asset:' + ++n; disk.set(id, b); return id; } }; }
const A = Buffer.from('alt'), B = Buffer.from('neu');

test('the same address with a new picture: the new one counts at once', async () => {
  const d = desk({ x: A }), one = await faceOf('x?sig=1', null, { ...d, now: NOW }); d.web.x = B;
  const two = await faceOf('x?sig=1', one, { ...d, now: NOW + 5 * MIN }); assert.notEqual(two.id, one.id); assert.equal(d.disk.get(two.id), B);
});
test('a new address with the same picture changes nothing', async () => {
  const d = desk({ x: A, 'other/y': Buffer.from('alt') }), one = await faceOf('x?sig=1', null, d), two = await faceOf('other/y?sig=2', one, d); assert.equal(two.id, one.id); assert.equal(d.disk.size, 1);
});
test('no address, or a picture that does not load, keeps the last one', async () => {
  const d = desk({ x: A }), one = await faceOf('x', null, d); assert.equal(await faceOf(null, one, d), one); assert.equal(await faceOf('weg', one, d), one); assert.equal(await faceOf(null, null, d), null);
});
test('what an earlier version has stored is compared too, however young it is', async () => {
  const d = desk({ x: B }); d.disk.set('asset:old', A); const old = { id: 'asset:old', from: 'x', at: NOW - MIN }, now = await faceOf('x?s', old, { ...d, now: NOW }); assert.equal(d.disk.get(now.id), B);
  const lost = await faceOf('x', { id: 'asset:gone', from: 'x', at: NOW }, d); assert.equal(d.disk.get(lost.id), B, 'a copy that is gone is made anew');
});
test('watched channels are asked every few hours', async () => {
  const d = desk({ x: A }), one = await faceOf('x', null, { ...d, now: NOW }); d.web.x = B; assert.equal(await faceOf('x', one, { ...d, every: FACE, now: NOW + 60 * MIN }), one); assert.equal(d.asked.length, 1); assert.notEqual((await faceOf('x', one, { ...d, every: FACE, now: NOW + FACE })).id, one.id);
});

test('what is due: light looks often, deep ones less, and a pause after trouble', () => {
  const at = m => NOW - m * MIN; assert.equal(dueOf('yt', {}, false, NOW), 'deep');
  assert.equal(dueOf('yt', { at: at(10) }, false, NOW), null); assert.equal(dueOf('yt', { at: at(15) }, false, NOW), 'quick'); assert.equal(dueOf('yt', { at: at(40), seen: at(10) }, false, NOW), null); assert.equal(dueOf('yt', { at: at(60), seen: at(1) }, false, NOW), 'deep');
  assert.equal(dueOf('yt', { at: at(6) }, true, NOW), 'quick'); assert.equal(dueOf('yt', { at: at(20), seen: at(4) }, true, NOW), null); assert.equal(dueOf('tt', { at: at(6) }, true, NOW), 'deep'); assert.equal(dueOf('ig', { at: at(15) }, false, NOW), 'quick'); assert.equal(dueOf('ig', { at: at(30), seen: at(1) }, false, NOW), 'deep');
  assert.equal(dueOf('yt', { at: at(500), until: NOW + 1 }, true, NOW), null);
  assert.equal(restOf({ kind: 'quota' }), 60 * MIN); assert.equal(restOf({ kind: 'login' }), 60 * MIN); assert.equal(restOf({ kind: 'service' }), 15 * MIN); assert.equal(restOf({ kind: 'service', rest: 60 * MIN }), 60 * MIN); assert.equal(restOf({ status: 500 }), 15 * MIN); assert.equal(restOf(new Error('net::ERR')), MIN);
});
// One day, a tick every five minutes, forty videos and ten watched channels
test('a day of YouTube stays far below its quota', () => {
  const day = (near, n) => { let at = 0, seen = 0, units = 0; for (let t = NOW; t < NOW + 1440 * MIN; t += 5 * MIN + 1) { const how = dueOf('yt', { at, seen }, near, t); if (how) { units += 1 + 2 * Math.ceil(n / 50) + (how === 'deep' ? 30 : 0); how === 'deep' ? at = t : seen = t; } } return units + 60 + 600; }; // 60: the ten channels gone through once a day, 600: the radar
  assert.ok(day(false, 40) < 2000, day(false, 40)); assert.ok(day(true, 500) < 9000, day(true, 500));
});
test('YouTube, light look: views and name of what is known, a new video asks for more', () => {
  const y = new YouTube(null), old = { at: 1, days: ['d'], reach: 'r', channel: { fans: 1 }, videos: [{ vid: 'a', title: 'A', views: 5, hold: 50 }, { vid: 'b', title: 'B', views: 1 }] }, a = { channel: { fans: 2 } }, v = (vid, views, o) => ({ vid, title: vid, views, likes: 1, comments: 0, cover: null, open: true, live: false, ...o });
  const q = y.quick(old, a, [v('a', 9)], NOW); assert.deepEqual([q.at, q.seen, q.days, q.reach, q.channel.fans], [1, NOW, ['d'], 'r', 2]); assert.deepEqual([q.videos[0].views, q.videos[0].hold, q.videos[1].views], [9, 50, 1]);
  assert.equal(y.quick(old, a, [v('c', 1)]), null); assert.ok(y.quick(old, a, [v('c', 1, { open: false }), v('d', 0, { live: true })]));
});
