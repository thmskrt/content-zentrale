// The counting behind the house tab. home.js is a plain script of the page, so it is put together here with the little it needs.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const js = n => fs.readFileSync(path.join(__dirname, '../app/js', n), 'utf8'), DAY = 864e5;
const { Home, addDays, TODAY } = new Function(`${js('data.js')}\nconst nfs = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });\n${js('home.js')}\nreturn { Home, addDays, TODAY };`)();
// n days of which the last one was `late` days ago
const rows = (n, late, of = () => 10) => Array.from({ length: n }, (_, k) => ({ d: addDays(TODAY, k - n + 1 - late), views: of(k), short: 0, fans: 1 }));

test('the span ends with the last reported day, not with yesterday', () => {
  const x = Home.lately(rows(62, 3, k => k < 32 ? 10 : 20)); assert.equal(x.sum, 30 * 20); assert.equal(x.more, 30); assert.equal(x.line.length, 30); assert.equal(x.since, null);
  assert.deepEqual(Home.growth([x.days]), { n: 30, now: 600, was: 300 });
});
test('long videos and Shorts count together', () => { const r = rows(30, 1); r[29].short = 500; const x = Home.lately(r); assert.equal(x.sum, 800); assert.equal(x.shorts, 500); });
test('after five silent days the rest counts as empty', () => { const x = Home.lately(rows(40, 10)); assert.equal(x.days.length, 45); assert.equal(x.sum, 25 * 10); assert.deepEqual(x.line.slice(-5), [0, 0, 0, 0, 0]); });
test('a young channel says since when it counts and is compared by the week', () => {
  const r = rows(17, 1, k => k < 10 ? 10 : 15), x = Home.lately(r); assert.equal(+x.since, +r[0].d); assert.equal(x.sum, 205); assert.deepEqual(Home.growth([x.days]), { n: 7, now: 105, was: 70 });
  assert.equal(Home.growth([Home.lately(rows(13, 1)).days]), null); assert.equal(Home.lately(rows(1, 1)), null); assert.equal(Home.lately([]), null); assert.equal(Home.growth([]), null);
});
test('several channels are only compared over days that all of them have reported', () => {
  const a = Home.lately(rows(90, 3)).days, b = Home.lately(rows(30, 1, () => 5)).days; assert.deepEqual(Home.growth([a, b]), { n: 14, now: 210, was: 210 }); assert.equal(Home.growth([a, b.slice(0, 9)]), null);
});
test('one curve for all: the same day under the same day, only days that all have reported', () => {
  const a = Home.lately(rows(40, 3, k => k)), b = Home.lately(rows(12, 1, k => 100 * k)); // a ends two days earlier, so the last two of b are left out
  const l = Home.together([a, b]); assert.equal(l.length, 10); assert.equal(l.at(-1), 39 + 900); assert.equal(l[0], 30); assert.equal(Home.together([a]).length, 30); assert.equal(Home.together([a, Home.lately(rows(6, 3))]), null); assert.equal(Home.together([]), null);
});
test('in words', () => {
  const t = f => Home.ratio(f).replace('\u2011', '-'); assert.deepEqual([3.43, 1.38, 1.01, .62].map(t), ['3,4-mal so viele wie', '38 % mehr als', 'so viele wie', '38 % weniger als']);
  assert.deepEqual([{ f: 2.5 }, { f: 1.05 }, { f: .6 }, { f: 1.4, young: true }].map(Home.usually), ['2,5× üblich', 'wie üblich', '40 % weniger als üblich', 'schon 40 % mehr als üblich']);
});

const ago = d => new Date(Date.now() - d * DAY).toISOString(), clip = (id, d, posts) => ({ id, kind: 'clip', state: 'online', posts: Object.entries(posts).map(([ch, views]) => ({ ch, at: ago(d), views })) });
const against = (i, all) => Home.against(i, i.posts, Home.shelfOf(all));
test('compared with what is usual, from five other videos on', () => {
  const all = [100, 200, 300, 400, 500].map((v, k) => clip('o' + k, 20 + k, { tt: v })), i = clip('x', 10, { tt: 900 });
  assert.deepEqual(against(i, [...all, i]), { f: 3, young: false }); assert.equal(against(i, [...all.slice(1), i]), null);
  const long = { ...clip('l', 10, { tt: 900 }), kind: 'long' }; assert.equal(against(long, [...all, long]), null);
});
test('in the first week only good news, and young videos do not set what is usual', () => {
  const all = Array.from({ length: 5 }, (_, k) => clip('o' + k, 20 + k, { tt: 100 })), fresh = Array.from({ length: 9 }, (_, k) => clip('f' + k, 2, { tt: 1 }));
  assert.equal(against(clip('x', 3, { tt: 60 }), [...all, ...fresh]), null); assert.deepEqual(against(clip('x', 3, { tt: 160 }), [...all, ...fresh]), { f: 1.6, young: true }); assert.equal(against(clip('x', 30, { tt: 60 }), [...all, ...fresh]).f, .6);
});
test('the same clip on several channels: together against together, unknown views are left out', () => {
  const all = Array.from({ length: 6 }, (_, k) => clip('o' + k, 20 + k, { tt: 100, ig: 300 }));
  assert.equal(against(clip('x', 10, { tt: 200, ig: 600, yt: 9999 }), all).f, 2); assert.equal(against(clip('x', 10, { tt: 200, ig: null }), all).f, 2); assert.equal(against(clip('x', 10, { yt: 5 }), all), null);
});
test('usual is what the last twenty did, not the early days', () => { const all = Array.from({ length: 40 }, (_, k) => clip('o' + k, 10 + k, { tt: k < 20 ? 1000 : 10 })); assert.equal(against(clip('x', 9, { tt: 2000 }), all).f, 2); });
