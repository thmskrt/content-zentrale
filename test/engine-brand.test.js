// One brand: whatever was taught on one of the person's channels holds on all of them, and the older records, one per channel, are put together without losing anything
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { setup, item, until, wait } = require('./mac.js'), Brand = require('../main/engine/brand.js');
const CHANNELS = [{ id: 'yt', p: 'yt', own: true, name: 'The Antagonist', n: 1 }, { id: 'tt', p: 'tt', own: true, name: 'The Antagonist', n: 2 }, { id: 'ig', p: 'ig', own: true, name: 'The Antagonist', n: 3 }, { id: 'n1', p: 'yt', own: false, name: 'Veritasium', n: 4 }];
const ITEMS = [item('a', { home: 'yt', secs: [{ id: 's0', text: 'You are the pawn.', bild: '', ton: '' }] }), item('b', { home: 'tt', kind: 'clip', title: 'One question', topic: 'One question', secs: [{ id: 's0', text: 'Who moves you?', bild: '', ton: '' }] })];
const place = (box, more = {}) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-')); fs.writeFileSync(path.join(dir, 'zentrale.json'), JSON.stringify({ channels: CHANNELS, items: ITEMS, log: [], radar: [] })); if (box) fs.writeFileSync(path.join(dir, 'stil.box'), JSON.stringify(box)); for (const [f, x] of Object.entries(more)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), x); } return dir; };
const stored = dir => JSON.parse(fs.readFileSync(path.join(dir, 'stil.box'), 'utf8')), kept = dir => fs.readdirSync(path.join(dir, 'Sicherungen')).filter(f => f.startsWith('stil')).sort(), sys = b => b.system.map(s => s.text).join('\n');

const rule = (id, at, text, l = []) => ({ id, at, text, for: l, from: 'ich' }), piece = (id, at, more) => ({ id, at, kind: 'text', like: true, note: '', title: id, text: id + '.txt', words: 2, mark: 'm-' + id, read: at, takes: `Aus ${id}`, for: [], ...more });
const OLD = () => ({
  yt: { voice: { id: 'v1', name: 'Adam', settings: { speed: 1 } }, lang: 'en', words: { vibe: 'Ruhiger Abend.', never: 'Emojis\nMusik mit Gesang' }, look: { font: 'Anton' }, rules: [rule('r1', 10, 'Höchstens vier Wörter im Thumbnail', ['verpackung']), rule('r2', 30, 'Kurze Sätze', ['skript'])], offers: [{ id: 'o1', at: 5, text: 'Mehr Humor', for: [], from: 'gespräch' }], no: ['Fragen im Titel'], feed: [piece('p1', 11), piece('p2', 12, { note: 'Der Anfang' })], probes: [{ id: 'x1', at: 20, topic: 'Türen', text: 'Eins', rules: [], stamp: 's' }], heard: ['a'], looked: 40 },
  tt: { voice: { id: 'v2', name: 'Bella', settings: { speed: 1.1 } }, words: { vibe: 'Schnell und nah.', never: 'emojis\nClickbait', tone: 'Trocken' }, look: { accent: '#ff0000' }, rules: [rule('r3', 20, 'höchstens vier Wörter im Thumbnail.', ['titel']), rule('r1', 50, 'Immer mit einem Gegenstand beginnen')], offers: [{ id: 'o2', at: 6, text: 'Kurze Sätze', for: [], from: 'gespräch' }], feed: [piece('p3', 13, { mark: 'm-p2', note: 'Das Ende', own: true, takes: 'Meine Worte' }), piece('p4', 14, { gone: Date.now() })], heard: ['b'], looked: 15, neu: { x: 1 } },
  weg: { rules: [rule('r9', 1, 'Von einem Kanal, den es nicht mehr gibt')] },
});

test('whichever own channel is meant, it is the same record, and nobody else has one', async t => {
  const { e, dir } = await setup(t, { dir: place() }), a = e.parts.teach.asks;
  a.rule('yt', { text: 'Keine Ausrufezeichen' }); a.words('tt', { tone: 'Trocken' }); a.look('ig', { font: 'Anton' }); a.voice('alle', { id: 'v1', name: 'Adam', settings: {} }); const { id } = await a.feed('tt', { text: 'Ein Satz.' });
  for (const ch of ['yt', 'tt', 'ig', 'alle', undefined]) { const x = e.teach.state(ch); assert.deepEqual([x.id, x.rules[0].text, x.words.tone, x.look.font, x.voice.name, x.feed[0].id], ['alle', 'Keine Ausrufezeichen', 'Trocken', 'Anton', 'Adam', id]); assert.equal(e.teach.voice(ch).name, 'Adam'); assert.equal(e.teach.look(ch).font, 'Anton'); }
  assert.deepEqual([e.teach.state('n1').rules, e.teach.voice('n1')], [[], null]); assert.throws(() => a.rule('n1', { text: 'x' }), /Kanal/); assert.deepEqual(Object.keys(stored(dir)), ['alle']); assert.equal(await a.text('yt', id), 'Ein Satz.'); assert.equal(kept(dir).length, 0, 'nothing old, nothing to keep');
  assert(/called "The Antagonist" and lives on TikTok/.test(e.teach.brief('tt', 'skript'))); assert(/belongs to a brand: "The Antagonist" on YouTube, "The Antagonist" on TikTok, "The Antagonist" on Instagram\./.test(e.teach.brief('alle')));
});

test('titles, script, voice and thumbnail of a video on one channel follow what was taught on another', async t => {
  const { e, f, i, save } = await setup(t, { dir: place() }), a = e.parts.teach.asks; for (const x of ['a', 'b']) save({ ...i(x), ok: { idee: 'x', skript: 'x' } });
  a.rule('ig', { text: 'Immer mit einem Gegenstand beginnen' }); a.voice('yt', { id: 'v1', name: 'Adam', settings: { speed: 1 } }); a.look('yt', { font: 'Anton' });
  for (const id of ['a', 'b']) { f.asked.length = 0; await e.call('idea', 'titles', id); assert(await until(() => f.asked.some(b => /mit einem Gegenstand beginnen/.test(sys(b)))), 'titles for ' + id); for (const part of ['verpackung', 'skript', 'stimme']) { await e.think(i(id), { what: 'x', for: part, messages: 'Los' }); assert(/<rules>[\s\S]*Gegenstand beginnen/.test(sys(f.asked.at(-1)))); } }
  await e.call('voice', 'start', 'b'); assert(await until(() => f.spoken.length)); assert(await until(() => Object.keys(e.work.get('b').take).length === 1)); assert.equal(e.work.get('b').takes.s0[0].how.voice.name, 'Adam', 'the voice chosen on YouTube speaks the video on TikTok');
  e.teach.propose(i('b'), 'Nie mit einer Frage anfangen'); assert.equal(e.teach.state('yt').offers.length, 1); for (const [id, ref] of [['a', 'x'], ['a', 'y'], ['b', 'z']]) e.asks.work.rate(id, { step: 'verpackung', ref, what: 'T', v: -1, note: 'Zu viel Schrift' }); assert(await until(() => f.asked.some(b => b.task === 'lernen')), 'ratings on two channels count together');
});

test('several records become one: everything joined, nothing twice, the old state kept', async t => {
  const old = OLD(), dir = place(old, { 'Stilproben/yt/p1.txt': 'Aus YouTube', 'Stilproben/tt/p3.txt': 'Aus TikTok' }), { e } = await setup(t, { dir }), x = stored(dir).alle, st = e.teach.state('yt');
  assert.deepEqual(Object.keys(stored(dir)), ['alle']); assert.deepEqual(kept(dir), ['stil-je-kanal.json']); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'Sicherungen', 'stil-je-kanal.json'))), old);
  assert.deepEqual(st.rules.map(r => r.text), ['Von einem Kanal, den es nicht mehr gibt', 'höchstens vier Wörter im Thumbnail.', 'Kurze Sätze', 'Immer mit einem Gegenstand beginnen']); assert.deepEqual(st.rules[1].for, ['verpackung', 'titel']); assert.equal(new Set(st.rules.map(r => r.id)).size, 4);
  assert.equal(st.words.vibe, 'Ruhiger Abend.\n\nSchnell und nah.'); assert.equal(st.words.never, 'Emojis\nMusik mit Gesang\nClickbait'); assert.equal(st.words.tone, 'Trocken'); assert.deepEqual([st.look.font, st.look.accent, st.lang], ['Anton', '#ff0000', 'en']);
  assert.deepEqual(st.offers.map(o => o.text), ['Mehr Humor'], 'what is a rule already needs no yes'); assert.deepEqual(x.no, ['Fragen im Titel']); assert.deepEqual([x.heard, x.looked, x.neu], [['a', 'b'], 15, { x: 1 }]); assert.equal(st.probes.length, 1);
  assert.deepEqual(st.feed.map(p => p.id), ['p1', 'p3']); assert.equal(st.feed[1].takes, 'Meine Worte'); assert.equal(st.feed[1].note, 'Das Ende\n\nDer Anfang'); assert(x.feed.some(p => p.gone)); assert(!('dir' in st.feed[0]));
  const a = e.parts.teach.asks; assert.equal(await a.text('alle', 'p1'), 'Aus YouTube'); assert.equal(await a.text('alle', 'p3'), 'Aus TikTok', 'the files stay where they are'); await a.piece('alle', 'p3', { text: 'Neu eingefügt' }); assert.equal(fs.readFileSync(path.join(dir, 'Stilproben/tt/p3.txt'), 'utf8'), 'Neu eingefügt');
});

const take = (at, voice) => ({ id: 't' + at, at, file: 'x', text: 'x', dur: 1, words: [], how: { voice } });
test('the voice that was heard last stays, the other one lies in the backup', async t => {
  const record = (id, at, voice) => JSON.stringify({ id, takes: { s0: [take(at, voice)] }, take: { s0: 't' + at } });
  for (const [a, b, name] of [[100, 200, 'Bella'], [300, 200, 'Adam']]) { const dir = place(OLD(), { 'Werkstatt/a.json': record('a', a, { id: 'v1', name: 'Adam' }), 'Werkstatt/b.json': record('b', b, { id: 'v2', name: 'Bella' }) }), { e } = await setup(t, { dir }); assert.equal(e.teach.voice('ig').name, name); assert.equal(Object.values(JSON.parse(fs.readFileSync(path.join(dir, 'Sicherungen', 'stil-je-kanal.json')))).filter(x => x.voice).length, 2); }
  const { e } = await setup(t, { dir: place(OLD()) }); assert.equal(e.teach.voice('yt').name, 'Bella', 'without a recording the channel somebody worked on last');
});

test('the move can break off anywhere and be done again, and the same comes out', async t => {
  const old = OLD(), dir = place(old), one = await setup(t, { dir }), done = stored(dir); one.e.end();
  fs.writeFileSync(path.join(dir, 'stil.box'), JSON.stringify(old)); const two = await setup(t, { dir }); assert.deepEqual(stored(dir), done, 'broken off after the backup: once more, with the same result'); assert.deepEqual(kept(dir), ['stil-je-kanal.json'], 'and no second copy'); two.e.end();
  const three = await setup(t, { dir }); assert.deepEqual(stored(dir), done, 'a further start changes nothing'); three.e.end();
  fs.writeFileSync(path.join(dir, 'stil.box'), JSON.stringify({ ...done, tt: { rules: [rule('n', 60, 'Mit der älteren Fassung geschrieben'), old.yt.rules[0]] } })); const four = await setup(t, { dir }); assert.equal(four.e.teach.state('yt').rules.length, 5, 'an older version has written once more: joined again'); assert.deepEqual(kept(dir), ['stil-je-kanal 2.json', 'stil-je-kanal.json'], 'another state never replaces the first copy');
});

test('without room for the backup nothing is changed, but everything can be read', async t => {
  const old = OLD(), dir = place(old); fs.mkdirSync(path.join(dir, 'Sicherungen/stil-je-kanal.json.neu'), { recursive: true }); const err = console.error; console.error = () => {}; t.after(() => { console.error = err; });
  const { e } = await setup(t, { dir }), a = e.parts.teach.asks; assert.equal(e.teach.state('tt').rules.length, 4); assert.deepEqual(stored(dir), old); assert.throws(() => a.rule('yt', { text: 'Noch eine' }), /Platz frei/); assert.deepEqual(stored(dir), old);
  fs.rmdirSync(path.join(dir, 'Sicherungen/stil-je-kanal.json.neu')); a.rule('yt', { text: 'Noch eine' }); assert.equal(stored(dir).alle.rules.length, 5); assert.deepEqual(kept(dir), ['stil-je-kanal.json']);
});

test('what was begun for one channel goes on for the brand, once', async t => {
  const old = { tt: { feed: [piece('p1', 1, { read: null, takes: undefined })] } }, job = { id: 'j1', kind: 'stil', key: 'stil tt p1', title: 'Liest', item: null, step: null, about: 'tt/p1', input: { channel: 'tt', id: 'p1' }, state: 'needs', error: { kind: 'login', service: 'claude', text: 'x' }, at: 1, quiet: true };
  const dir = place(old, { 'Stilproben/tt/p1.txt': 'Ein Satz.' }); fs.writeFileSync(path.join(dir, 'auftraege.box'), JSON.stringify({ list: [job] })); const { e, f } = await setup(t, { dir }); assert.deepEqual([e.jobs.list[0].about, e.jobs.list[0].key], ['alle/p1', 'stil alle p1']);
  e.start(); e.jobs.wake(['login']); assert(await until(() => e.teach.state('yt').feed[0].read)); await wait(40); assert.equal(f.asked.filter(b => b.task === 'stil').length, 1); assert(JSON.stringify(f.asked[0].messages).includes('Ein Satz.'));
});

test('joining by itself: one record stays as it is, texts are not said twice, no meaning is lost', () => {
  const one = { words: { tone: 'Nah' }, rules: [rule('r', 5, 'x'), rule('s', 1, 'y')], feed: [piece('p', 1)] }, x = Brand.merge({ tt: one }); assert.deepEqual([x.rules, x.words, x.feed[0].dir], [one.rules, one.words, 'tt']); assert.deepEqual(Brand.merge({}), {}); assert(!Brand.split({ alle: one }) && Brand.split({ alle: one, yt: {} }));
  const tone = (a, b) => Brand.merge({ yt: { words: { tone: a } }, tt: { words: { tone: b } } }).words.tone; assert.equal(tone('Ruhig, nah.', 'ruhig nah'), 'Ruhig, nah.'); assert.equal(tone('Nicht ruhig', 'Ruhig'), 'Nicht ruhig\n\nRuhig'); assert.equal(tone('Nah', 'Nah\nTrocken'), 'Nah\nTrocken'); assert.equal(tone('', 'Nah'), 'Nah');
});
