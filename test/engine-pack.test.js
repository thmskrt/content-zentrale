// The packaging: a thumbnail for every new video, versions that change only where they are meant to, and the text below the video. Nothing is painted for money, the studio is a stand-in
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { setup, item, until, wait } = require('./mac.js'), { change, hand, far, plain } = require('../main/engine/parts/pack.js'), Secs = require('../app/js/secs.js');
const LOOK = { font: 'Playfair Display', ink: '#ffffff' }, JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(200).fill(7)]), now = () => new Date().toISOString().slice(0, 16), C = (part, value) => ({ part, value });
const TASKS = () => ({ idee: [{ t: 'Kernfrage in einem Satz', done: false }, { t: 'Quellen geprüft', done: false }], verpackung: [{ t: 'Titel gewählt', done: false }, { t: 'Bild gewählt', done: false }], upload: [{ t: 'Beschreibung', done: false }, { t: 'Kapitelmarken', done: false }] });
const fresh = (id, o) => item(id, { made: now(), titles: [o?.title || 'Your Life as a Pawn'], tasks: TASKS(), ...o });
// The studio notes every recipe it was given and answers a picture that is different each time. bad: how often it breaks down first
async function begin(t, o = {}, bad = 0) {
  const x = await setup(t, o), set = [], { e, f } = x; let n = 0; e.studio.run = async (what, s) => { if (bad-- > 0) throw e.fault('later', 'Das Studio öffnet sich nicht.'); set.push({ what, ...structuredClone(s) }); return { bytes: Buffer.concat([JPEG, Buffer.from([++n])]), box: null }; };
  const w = id => e.work.get(id || 'a'), quiet = () => until(() => !e.jobs.list.some(j => ['waiting', 'running'].includes(j.state)), 6000), asks = n => f.asked.filter(a => a.task === n).length, tell = text => { e.call('chat', 'send', 'a', 'verpackung', text); return until(() => w().chats.verpackung?.at(-1).who === 'engine', 6000).then(() => w().chats.verpackung.at(-1)); };
  return { ...x, set, w, quiet, asks, tell, made: (n = 1, id = 'a') => until(() => w(id).covers.length === n, 6000) };
}
const files = (dir, all) => { const root = path.join(dir, 'Filme'); return fs.existsSync(root) ? fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.jpg') && (all || !f.includes('Frühere'))).map(f => path.basename(f)).sort() : []; };

test('a change touches only what it names', () => {
  const spec = { ...plain(LOOK), picture: { prompt: 'A chair.', seed: 5, grey: true } }; spec.text.words = 'not your move'; spec.crop = { zoom: 130, x: 30, y: 60, flip: true };
  const less = change(spec, [C('words', 'Move.')]); assert.equal(less.paint, null); assert.deepEqual(less.spec, { ...spec, text: { ...spec.text, words: 'Move.' } });
  const dark = change(spec, [C('bright', '70 %'), C('vignette', '60')]); assert.deepEqual(dark.spec, { ...spec, light: { ...spec.light, bright: 70, vignette: 60 } }); assert.equal(dark.paint, null);
  assert.deepEqual(change(spec, [C('place', 'bottom right')]).spec.text, { ...spec.text, valign: 'bottom', align: 'right' }); assert.deepEqual(change(spec, [C('focus', '70 40'), C('flip', 'no')]).spec.crop, { zoom: 130, x: 70, y: 40, flip: false });
  assert.deepEqual(change(spec, [C('font', 'Comic Sans'), C('size', 'riesig'), C('place', 'überall'), C('color', 'rot'), C('gibtsnicht', 'x'), C('repaint', '  ')]).spec, spec, 'nonsense changes nothing'); assert.equal(change(spec, [C('size', '900')]).spec.text.size, 45);
  const rework = change(spec, [C('rework', 'The same photograph "as" the reference image, with a larger figure.')]); assert.equal(rework.paint, 'like'); assert.ok(!/"/.test(rework.spec.picture.prompt)); assert.notEqual(rework.spec.picture.seed, 5); assert.deepEqual(rework.spec.crop, spec.crop); assert.deepEqual(rework.spec.text, spec.text); assert.equal(rework.spec.picture.grey, true);
  const other = change(spec, [C('repaint', 'An empty stage.'), C('grey', 'no')]); assert.equal(other.paint, 'new'); assert.equal(other.spec.picture.grey, false); assert.deepEqual(other.spec.crop, { zoom: 100, x: 50, y: 50, flip: false }); assert.equal(spec.picture.prompt, 'A chair.');
  const by = hand(spec, { text: { words: 'a\u0000  b\n\n c', font: 'Arial', size: 1e9, x: null, align: 'nowhere' }, light: { bright: '80' }, picture: { prompt: 'mine' }, evil: 1 }); assert.deepEqual([by.text.words, by.text.font, by.text.size, by.text.align, by.light.bright, by.picture.prompt, by.evil], ['a b\nc', 'Playfair Display', 60, 'left', 80, 'A chair.', undefined]);
  assert.equal(far('Your Life as a Pawn', 'Your Life as the Pawn'), false); assert.equal(far('Law of Attraction', 'How the Law of Attraction Really Works'), true);
});

test('a new video gets its thumbnail by itself, an old one does not', async t => {
  const x = await begin(t, { items: [item('old', { made: '2024-01-01T10:00' })] }), { e, f, i, save, dir } = x; await wait(80); assert.equal(f.paint.length, 0);
  save(fresh('a')); assert.ok(e.covers(i('a')), 'the painter of placeholders stays away'); assert.ok(await x.made()); await x.quiet(); const c = x.w().covers[0];
  assert.equal(i('a').cover, c.cover); assert.equal(i('a').base, c.base); assert.equal(i('a').drawn, c.cover, 'nobody has chosen it'); assert.equal(f.paint.length, 1); assert.equal(x.asks('thumbnail'), 1); assert.equal(x.asks('thumbnail check'), 1);
  assert.match(f.paint[0].prompt, /pawn/); assert.match(f.paint[0].prompt, /Black and white photograph/); assert.deepEqual([f.paint[0].width, f.paint[0].height], [1536, 864]); assert.equal(x.set[0].w, 1280); assert.ok(await until(() => files(dir).length)); assert.deepEqual(files(dir), ['LAW OF ATTRACTION THUMBNAIL 1.jpg']); assert.equal(x.w().covers[0].file, 'Thumbnail/LAW OF ATTRACTION THUMBNAIL 1.jpg');
  save({ ...i('a'), note: 'x' }); e.call('pack', 'open', 'a'); e.call('pack', 'open', 'old'); await wait(80); await x.quiet(); assert.equal(x.w().covers.length, 1); assert.ok(e.covers(i('old')) || x.w('old').covers.length, 'whoever looks at an old one gets one as well');
  save(fresh('s', { kind: 'clip' })); assert.ok(await x.made(1, 's')); assert.deepEqual([f.paint.at(-1).width, f.paint.at(-1).height], [864, 1536]); assert.deepEqual([x.set.at(-1).w, x.set.at(-1).h], [720, 1280]);
  save(fresh('cut', { kind: 'clip', parent: 'a' })); save(fresh('has', { cover: 'asset:x.jpg' })); save(fresh('on', { state: 'online' })); await wait(80); assert.deepEqual(['cut', 'has', 'on'].map(id => x.w(id).covers.length), [0, 0, 0]);
});

test('without Claude or Cloudflare the old painter goes on', async t => {
  const x = await begin(t, { on: false }), { e, i, save } = x; save(fresh('b')); await wait(60); assert.equal(e.covers(i('b')), false); assert.equal(e.jobs.list.length, 0); e.call('pack', 'open', 'b'); assert.equal(e.jobs.list.length, 0);
  await e.claude.connect(x.f.CLAUDE); e.call('pack', 'make', 'b', 1); assert.ok(await until(() => e.jobs.list[0]?.state === 'needs')); assert.equal(e.jobs.list[0].error.service, 'bilder'); assert.equal(x.asks('thumbnail'), 0, 'nothing is paid for before it is clear that it can be painted');
});

test('the way of the pen: topic, titles, another title', async t => {
  const x = await begin(t, { items: [] }), { e, f, i, save, w } = x; f.mode.claudeWait = 40; save(fresh('a', { title: 'Law of Attraction', titles: ['Law of Attraction'], state: 'idea' })); e.call('idea', 'titles', 'a'); assert.ok(await x.made()); await x.quiet();
  const l = w().titles[0].list, best = l[0]; assert.equal(w().covers[0].title, best.title, 'it waits for the titles and goes with the one that is recommended'); assert.equal(i('a').title, 'Law of Attraction'); assert.equal(files(x.dir).length, 0, 'an idea has no folder yet');
  e.call('idea', 'take', 'a', best.id); await wait(120); await x.quiet(); assert.equal(w().covers.length, 1, 'it fits already');
  e.call('idea', 'take', 'a', l[1].id); assert.ok(await x.made(2)); await x.quiet(); assert.equal(w().covers[1].title, l[1].title); assert.equal(i('a').cover, w().covers[1].cover); assert.equal(f.paint.length, 2);
  for (const s of ['N', 'Nob', 'Nobody Mo', 'Nobody Moves', 'Nobody Moves Back']) { save({ ...i('a'), title: s }); await wait(12); } assert.ok(await x.made(3)); await x.quiet(); assert.equal(w().covers[2].title, 'Nobody Moves Back', 'not for every letter'); assert.equal(f.paint.length, 3);
  save({ ...i('a'), title: l[1].title }); assert.ok(await until(() => i('a').cover === w().covers[1].cover), 'back to a title there is a picture for'); await wait(80); assert.equal(f.paint.length, 3); save({ ...i('a'), title: 'Something Entirely Different Now' }); await wait(120); await x.quiet(); assert.equal(f.paint.length, 3, 'and after three it only goes on when asked');
  e.call('pack', 'make', 'a', 1); assert.ok(await x.made(4)); await x.quiet(); assert.equal(i('a').cover, w().covers[3].cover);
});

test('what the person has chosen stays', async t => {
  const x = await begin(t, { items: [] }), { e, f, i, save, w } = x, mine = e.savePicture(JPEG); save(fresh('a')); assert.ok(await x.made()); await x.quiet(); const c = w().covers[0];
  { const { drawn, ...rest } = i('a'); save({ ...rest, cover: mine }); } assert.ok(await until(() => w().covers.length === 2)); assert.equal(w().covers[1].own, true); assert.equal(i('a').base, undefined, 'what lay under the old one is gone'); save({ ...i('a'), title: 'Something Entirely Different Now' }); await wait(120); await x.quiet(); assert.equal(i('a').cover, mine); assert.equal(f.paint.length, 1);
  e.call('pack', 'make', 'a', 3); assert.ok(await x.made(5)); await x.quiet(); assert.equal(i('a').cover, mine, 'three directions lie beside it'); assert.equal(new Set(w().covers.slice(2).map(c => c.spec.name)).size, 3); assert.equal(f.paint.length, 4); assert.equal(w().making?.[Object.keys(w().making)[0]], undefined);
  const id = await e.call('pack', 'hand', 'a', w().covers[1].id, { text: { words: 'Zug um Zug', size: 30 } }), v = w().covers.find(c => c.id === id); assert.equal(w().covers.length, 6); assert.equal(v.base, mine); assert.equal(i('a').base, mine); assert.equal(v.label, 'Mit Schrift'); assert.equal(w().covers[1].cover, mine, 'the original stays'); assert.equal(f.paint.length, 4, 'by hand costs nothing');
  assert.equal(await e.call('pack', 'hand', 'a', id, { ...v.spec, light: { ...v.spec.light, bright: 80 } }), id, 'it goes on with the same version'); assert.equal(w().covers.length, 6); assert.equal(i('a').cover, w().covers.find(c => c.id === id).cover); assert.equal(i('a').drawn, undefined);
  e.call('pack', 'choose', 'a', c.id); assert.equal(i('a').cover, c.cover); assert.ok(i('a').tasks.verpackung[1].done); save({ ...i('a'), title: 'And Once More Another Title' }); await wait(120); assert.equal(f.paint.length, 4); assert.ok(await until(() => w().covers.every(c => c.file))); assert.equal(files(x.dir).length, 6);
  await assert.rejects(async () => e.call('pack', 'choose', 'a', 'gibtsnicht'), /gibt es nicht mehr/);
});

test('a wish changes only what is meant', async t => {
  const x = await begin(t, { items: [] }), { e, f, i, save, w } = x; save(fresh('a')); assert.ok(await x.made()); await x.quiet(); const c = structuredClone(w().covers[0]), was = i('a').cover;
  let m = await x.tell('Weniger Text, bitte'); assert.equal(f.paint.length, 1); assert.equal(m.offer.label, 'Weniger Text'); assert.deepEqual(m.offer.spec, { ...c.spec, text: { ...c.spec.text, words: 'Move.' } }); assert.equal(m.offer.base, c.base); assert.equal(i('a').cover, was, 'only a proposal');
  const seen = f.asked.at(-1).messages.at(-1).content; assert.ok(seen.some(b => b.type === 'image'), 'Claude sees the picture'); assert.match(seen[0].text, /words: not your move/);
  const v = await e.call('chat', 'take', 'a', 'verpackung', m.id); assert.equal(i('a').cover, m.offer.cover); assert.equal(w().covers.length, 2); assert.equal(w().covers[0].cover, c.cover); assert.ok(await until(() => files(x.dir).length === 2)); assert.deepEqual(files(x.dir), ['LAW OF ATTRACTION THUMBNAIL 1.jpg', 'LAW OF ATTRACTION THUMBNAIL 2.jpg']);
  await e.call('work', 'back', 'a', 'verpackung', v); assert.equal(i('a').cover, was); assert.equal(i('a').drawn, was); assert.equal(w().covers.length, 2, 'nothing is lost'); await e.call('chat', 'take', 'a', 'verpackung', m.id); assert.equal(w().covers.length, 2, 'taking it again makes no double');
  m = await x.tell('Jetzt dunkler'); assert.equal(f.paint.length, 1); assert.deepEqual([m.offer.spec.light.bright, m.offer.spec.text.words, m.offer.base], [70, 'Move.', c.base]);
  m = await x.tell('Die Figur größer'); assert.equal(f.paint.length, 2); assert.equal(f.paint[1].refs, 1, 'with the present one as its model'); assert.notEqual(m.offer.base, c.base); assert.equal(m.offer.spec.text.words, 'Move.'); assert.equal(x.asks('thumbnail check'), 1, 'there is nothing to correct in it');
  m = await x.tell('Etwas ganz anderes'); assert.equal(f.paint.length, 3); assert.equal(f.paint[2].refs, 0); assert.equal(m.offer.spec.text.words, 'gone'); m = await x.tell('Unsinn'); assert.equal(m.offer, undefined); m = await x.tell('Ist das gut so?'); assert.equal(m.offer, undefined);
  m = await x.tell('Andere Titel'); assert.deepEqual(m.offer.titles, ['Nobody Moves a Pawn Back', 'You Were Never Playing']); assert.equal(m.offer.cover, undefined); await e.call('chat', 'take', 'a', 'verpackung', m.id); assert.deepEqual(i('a').titles, ['Your Life as a Pawn', 'Nobody Moves a Pawn Back', 'You Were Never Playing']); assert.equal(i('a').title, 'Your Life as a Pawn');
});

test('a restart in the middle pays for nothing twice', async t => {
  const x = await begin(t, { items: [], mode: { wait: 150 } }), { e, f, dir, save } = x; save(fresh('a')); assert.ok(await until(() => Object.values(x.w().making || {})[0]?.length === 1)); await wait(20); e.end(); await wait(250); const paid = f.paint.length; assert.equal(paid, 1);
  const y = await begin(t, { dir, items: [] }); y.e.start(); assert.ok(await y.made()); await y.quiet(); assert.equal(y.asks('thumbnail'), 0, 'the design was there already'); assert.equal(y.f.paint.length, 1); assert.equal(y.i('a').cover, y.w().covers[0].cover);
});
test('when the studio breaks down the painting is kept', async t => { const x = await begin(t, { items: [] }, 2); x.save(fresh('a')); assert.ok(await x.made()); await x.quiet(); assert.equal(x.f.paint.length, 1); assert.equal(x.asks('thumbnail'), 1); });
test('what the image model refuses is designed anew, more gently', async t => { const x = await begin(t, { items: [] }), p = x.e.images.paint.bind(x.e.images); let n = 0; x.e.images.paint = async o => { if (!n++) throw x.e.fault('refused', 'Cloudflare malt dazu kein Bild.'); return p(o); }; x.save(fresh('a')); assert.ok(await x.made()); await x.quiet(); assert.equal(x.w().covers[0].spec.name, 'Ganz sanft'); assert.equal(x.asks('thumbnail'), 2); });

const secs = () => [['The first square stands open.', 'Anfang'], ['Nobody asks the pawn anything at all.'], ['Then it reaches the other side of the board.', 'Ende'], ['And it is still a pawn.'], ['The hand puts it back into the box.']].map(([text, chap], k) => ({ id: 's' + k, text, bild: '', ton: '', ...(chap && { chap }) }));
test('the text below the video, with chapters that are true', async t => {
  const x = await begin(t, { items: [fresh('a', { made: '2024-01-01T10:00', secs: secs(), desc: '', sources: [{ claim: 'x', title: 'A Study', url: 'https://example.org/1' }, { claim: 'y', title: 'Again', url: 'https://example.org/1' }] })] }), { e, i, save, w } = x;
  e.work.change('a', w => { for (const [k, s] of i('a').secs.entries()) { w.takes[s.id] = [{ id: 't' + k, at: 1, file: `Vocal/${k}.mp3`, text: s.text, dur: 11.6 + k, gap: .4, words: [] }]; w.take[s.id] = 't' + k; } });
  e.call('pack', 'describe', 'a'); assert.ok(await until(() => i('a').desc)); const d = i('a').desc.split('\n'); assert.equal(d[0], 'You believe you are the one who moves.'); assert.ok(i('a').desc.includes('Chapters:\n0:00 The first square\n0:25 Who holds the hand\n0:54 The far side\n')); assert.equal(i('a').desc.match(/example\.org/g).length, 1); assert.ok(!/Nowhere/.test(i('a').desc)); assert.equal(d.at(-1), '#philosophy #stoicism #chess'); assert.ok(i('a').tasks.upload.every(t => t.done));
  assert.deepEqual(e.call('pack', 'times', 'a'), { rough: false, off: false }); e.work.change('a', w => { w.takes.s0[0].dur = 20; }); assert.deepEqual(e.call('pack', 'times', 'a'), { rough: false, off: true }); save({ ...i('a'), desc: 'Mine first.\n' + i('a').desc }); const was = e.call('pack', 'retime', 'a'); assert.ok(was.startsWith('Mine first.')); assert.ok(i('a').desc.startsWith('Mine first.\n')); assert.ok(i('a').desc.includes('0:33 Who holds the hand'));
  const text = i('a').desc; e.call('pack', 'describe', 'a'); assert.ok(await until(() => w().text.open)); assert.equal(i('a').desc, text, 'what stands there stays'); assert.equal(e.call('pack', 'text', 'a', true), text); assert.notEqual(i('a').desc, text); assert.equal(e.call('pack', 'text', 'a', true), null);
});
test('without recordings the times are only estimated, too short means none', async t => {
  const long = secs().map(s => ({ ...s, text: Array(60).fill('word').join(' ') })), x = await begin(t, { items: [fresh('a', { made: '2024-01-01T10:00', secs: long, desc: '' }), fresh('k', { made: '2024-01-01T10:00', secs: secs(), desc: '' }), fresh('s', { kind: 'clip', made: '2024-01-01T10:00', secs: secs(), desc: '', tasks: { upload: [{ t: 'Text zum Clip', done: false }] } })] }), { e, i } = x;
  for (const id of ['a', 'k', 's']) e.call('pack', 'describe', id); assert.ok(await until(() => ['a', 'k', 's'].every(id => i(id).desc))); assert.match(i('a').desc, /0:00 .+\n0:48 .+\n1:36 /); assert.equal(e.call('pack', 'times', 'a').rough, true); assert.deepEqual(i('a').tasks.upload.map(t => t.done), [true, false]); assert.ok(!/0:00/.test(i('k').desc)); assert.equal(i('s').desc, 'Eight squares, one direction. Count yours.\n#philosophy'); assert.ok(i('s').tasks.upload[0].done);
});
test('asked for on the iPhone', async t => { const x = await begin(t, { items: [] }), { i, save } = x; save(fresh('a')); assert.ok(await x.made()); await x.quiet(); save({ ...i('a'), paint: true }); assert.ok(await x.made(2)); await x.quiet(); assert.equal(i('a').paint, undefined); assert.equal(i('a').cover, x.w().covers[1].cover); });
