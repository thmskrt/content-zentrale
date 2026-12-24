// What the engine is taught: fields, rules, pieces, a written-down style, and what of it reaches Claude
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const { setup, item, until, wait } = require('./mac.js'), Feed = require('../main/engine/feed.js'), { CRAFT } = require('../main/engine/rules.js');
const JPG = fs.readFileSync(path.join(__dirname, '../app/img/hotel.jpg')), html = body => ({ status: 200, type: 'text/html; charset=utf-8', body });
const begin = async (t, o = {}) => { const x = await setup(t, o); x.a = x.e.parts.teach.asks; x.st = () => x.a.get('yt'); x.job = k => x.e.jobs.list.find(j => j.kind === k); x.read = id => until(() => x.st().feed.find(p => p.id === id)?.read); x.sys = b => b.system.map(s => s.text).join('\n'); return x; };

test('a new rule stands in the next question for titles, script and thumbnail, and only where it belongs', async t => {
  const { e, a, f, sys, data } = await begin(t), ask = async part => { await e.think(data.all.items[0], { what: 'x', for: part, messages: 'Los' }); return sys(f.asked.at(-1)); };
  const before = await ask('titel'); assert(before.includes('has not taught you anything about this channel yet')); assert.equal(before, await ask('titel'), 'the same question has the same text, so it comes out of the cache');
  assert(a.rule('yt', { text: 'Immer mit einem Gegenstand beginnen' }).id); a.rule('yt', { text: 'Der Titel ist eine Aussage' }); a.rule('yt', { text: 'Keine Ausrufezeichen' }); a.words('yt', { never: '- Clickbait\nMusik mit Gesang', tone: 'Trocken, nah', tell: 'Vom Ende her', thumb: 'Viel Schwarz' });
  for (const p of ['titel', 'skript', 'verpackung']) {
    const s = await ask(p), rules = /<rules>[\s\S]*<\/rules>/.exec(s)[0], never = /<never>[\s\S]*<\/never>/.exec(s)[0];
    assert(rules.includes('- Immer mit einem Gegenstand beginnen')); assert(never.includes('- Clickbait') && never.includes('- Musik mit Gesang') && never.includes('- Keine Ausrufezeichen')); assert(!rules.includes('Ausrufezeichen'));
    assert.equal(rules.includes('Der Titel ist eine Aussage'), p === 'titel'); assert(s.includes(CRAFT[p])); assert(s.indexOf('</craft>') < s.indexOf('<style>') && s.indexOf('<style>') < s.indexOf('<rules>') && s.indexOf('<rules>') < s.indexOf('<never>')); assert(!s.includes('has not taught you'));
    assert.equal(s.includes('Tone: Trocken, nah'), p !== 'verpackung'); assert.equal(s.includes('Way of telling: Vom Ende her'), p === 'skript'); assert.equal(s.includes('Thumbnails: Viel Schwarz'), p === 'verpackung'); assert.equal(s.includes('main typeface Playfair Display'), p === 'verpackung');
  }
  assert(!(await ask('schnitt')).includes(CRAFT.skript)); const all = e.teach.brief('yt'); for (const k in CRAFT) assert(all.includes(CRAFT[k]));
  a.lang('yt', 'de'); assert((await ask('titel')).includes('videos of this channel are in German')); a.lang('yt', 'klingon'); assert.equal(e.teach.state('yt').lang, 'de');
});

test('rules: none twice, changing, taking away and back, bans apart from limits', async t => {
  const { a, st, e } = await begin(t), r = a.rule('yt', { text: 'Höchstens vier Wörter im Thumbnail' });
  assert.deepEqual(st().rules[0].for, ['verpackung'], 'the part is read out of the sentence'); assert.deepEqual(a.rule('yt', { text: 'höchstens vier Wörter im Thumbnail.' }), { same: r.id }); assert(a.rule('yt', { text: 'Höchstens drei Wörter im Thumbnail' }).id, 'another number is another rule'); assert.equal(a.rule('yt', { text: '  ' }), null);
  const s = a.rule('yt', { text: 'Nicht länger als zehn Minuten im Skript' }).id; assert(/<rules>[\s\S]*Nicht länger/.test(e.teach.brief('yt', 'skript')) && !e.teach.brief('yt', 'skript').includes('<never>'));
  a.rule('yt', { id: s, text: 'Nicht länger als acht Minuten', for: ['skript', 'stimme', 'quatsch'] }); assert.deepEqual([st().rules[2].text, st().rules[2].for], ['Nicht länger als acht Minuten', ['skript', 'stimme']]); a.rule('yt', { id: s, for: ['titel', 'verpackung', 'skript', 'stimme', 'schnitt'] }); assert.deepEqual(st().rules[2].for, [], 'all parts are the same as everywhere');
  const old = st().rules[0]; a.unrule('yt', old.id); assert.equal(st().rules.length, 2); a.rule('yt', old, 0); assert.deepEqual(st().rules[0], old, 'back in its old place');
  assert.throws(() => a.rule('../x', { text: 'Hallo' }), /Kanal/);
});

test('a proposal counts only after a yes, comes once, and never again after a no', async t => {
  const { e, a, st, data, said } = await begin(t), i = data.all.items[0], id = e.teach.propose(i, 'Nie mit einer Frage anfangen'); assert(id); assert.equal(said.findLast(x => x[0] === 'style')[1].news, id);
  assert.deepEqual([st().offers.length, st().offers[0].title, st().offers[0].from], [1, 'Your Life as a Pawn', 'gespräch']); assert(!e.teach.brief('yt', 'skript').includes('Frage anfangen')); assert.equal(e.teach.propose(i, 'Nie mit einer Frage anfangen.'), null);
  const o = st().offers[0]; a.no('yt', id); assert.equal(st().offers.length, 0); assert.equal(e.teach.propose(i, 'Niemals mit Fragen anfangen'), null, 'refused is refused, in other words too');
  a.undecide('yt', o); a.yes('yt', id, { text: 'Nie mit einer Frage beginnen' }); assert.deepEqual([st().offers.length, st().rules[0].text, st().rules[0].from], [0, 'Nie mit einer Frage beginnen', 'gespräch']); assert(/<never>[\s\S]*Frage beginnen/.test(e.teach.brief('yt', 'titel')));
  a.undecide('yt', o); assert.deepEqual([st().rules.length, st().offers.length], [0, 1]); e.teach.propose(i, 'Mehr Humor'); a.rule('yt', { text: 'Mehr Humor' }); assert.equal(st().offers.length, 1, 'typed by hand, so it needs no yes');
});

test('ratings: one says nothing, three with a note are looked at once', async t => {
  const { e, a, f, st } = await begin(t), rate = (ref, v, note) => e.asks.work.rate('a', { step: 'verpackung', ref, what: 'Thumbnail „' + ref + '“', v, note }), learned = () => f.asked.filter(b => b.task === 'lernen');
  rate('c1', -1, 'Zu viel Schrift'); rate('c2', 1); rate('c3', -1, 'Schrift zu klein'); await wait(60); assert.equal(learned().length, 0);
  rate('c4', -1, 'Schon wieder so viel Schrift'); assert(await until(() => st().offers.length)); assert.deepEqual([st().offers[0].text, st().offers[0].from, st().offers[0].for[0]], ['Höchstens drei Wörter im Thumbnail', 'bewertung', 'verpackung']); assert(st().offers[0].why); assert(/disliked: Thumbnail „c4“\. Note: "Schon wieder/.test(JSON.stringify(learned()[0].messages).replaceAll('\\"', '"')));
  rate('c5', -1, 'Schrift'); await wait(60); assert.equal(learned().length, 1, 'not again for a single new one'); assert.equal(st().rules.length, 0);
});

test('feeding a text: kept, read once, its notes go along, the piece itself does not', async t => {
  const { e, a, f, st, read, dir } = await begin(t), text = 'It was 3:14 in the lobby. The clock had stopped.\n\nNobody noticed.', { id } = await a.feed('yt', { text, note: 'Genau dieser Anfang' }); assert(await read(id));
  const p = st().feed[0]; assert.deepEqual([p.kind, p.title, p.words, p.like, p.for[0]], ['text', 'Leerer Flur', 12, true, 'skript']); assert(p.takes.startsWith('Der erste Satz nennt')); assert.equal(await a.text('yt', id), text); assert.deepEqual(await a.feed('yt', { text: ' ' + text }), { same: id });
  const b = f.asked.find(b => b.task === 'stil'), said = JSON.stringify(b.messages); assert(said.includes('Genau dieser Anfang') && said.includes('<piece>')); const s = e.teach.brief('yt', 'skript'); assert(/<examples>[\s\S]*In this direction:\n- "Leerer Flur" \(the person says: Genau dieser Anfang\): Der erste Satz/.test(s)); assert(!s.includes('3:14')); assert(!e.teach.brief('yt', 'verpackung').includes('<examples>'), 'only where it helps');
  await a.piece('yt', id, { takes: 'Meine eigenen Worte' }); assert(e.teach.brief('yt', 'skript').includes('Meine eigenen Worte')); await a.piece('yt', id, { like: false }); assert(/Away from this:\n- "Leerer Flur"/.test(e.teach.brief('yt', 'skript'))); await wait(40); assert.equal(f.asked.filter(b => b.task === 'stil').length, 1, 'own words are not read over');
  a.unfeed('yt', id); assert.equal(st().feed.length, 0); assert(!e.teach.brief('yt', 'skript').includes('Leerer Flur')); a.refeed('yt', id); assert.equal(st().feed.length, 1); assert(fs.existsSync(path.join(dir, 'Stilproben', 'alle', id + '.txt')));
  await assert.rejects(a.feed('yt', { text: '  ' }), /noch nichts/); const page = await a.feed('yt', { text: '<!DOCTYPE html><title>x</title><p>Nur der Text zählt.</p>' }); assert.equal(await a.text('yt', page.id), 'Nur der Text zählt.');
});

test('pictures: shown to Claude, handed to the painter, at most four, the newest first', async t => {
  const { e, a, f, st, read } = await begin(t), ids = []; for (let k = 0; k < 6; k++) ids.push((await a.feed('yt', { bytes: Buffer.concat([JPG, Buffer.from([k])]), like: k !== 5 })).id); for (const id of ids) assert(await read(id));
  assert.equal(f.asked[0].messages[0].content[0].source.media_type, 'image/jpeg'); assert.equal(st().feed[0].title, 'Leerer Flur'); const l = await e.teach.pictures('yt', true); assert.deepEqual(l.map(b => b.at(-1)), [4, 3, 2, 1]); assert.deepEqual((await e.teach.pictures('yt', false)).map(b => b.at(-1)), [5]); assert((await a.picture('yt', ids[0])).length > 1000);
  await assert.rejects(a.feed('yt', { bytes: Buffer.from('PK\x03\x04 a zip') }), /nichts anfangen/); await assert.rejects(a.feed('yt', { bytes: Buffer.concat([JPG, Buffer.alloc(2.1e7)]) }), /zu groß/);
});

test('a PDF goes to Claude as a document, one that is too long does not', async t => {
  const { a, f, read, job } = await begin(t), pdf = n => Buffer.from('%PDF-1.4\n' + '<< /Type /Page /Parent 1 0 R >>\n'.repeat(n) + '<< /Type /Pages >>'), { id } = await a.feed('yt', { bytes: pdf(3), title: 'Handbuch.pdf' });
  assert(await read(id)); const doc = f.asked[0].messages[0].content[0]; assert.deepEqual([doc.type, doc.source.media_type], ['document', 'application/pdf']);
  await a.feed('yt', { bytes: pdf(80) }); assert(await until(() => job('stil')?.state === 'error')); assert(/80 Seiten/.test(job('stil').error.text)); assert.equal(f.asked.length, 1, 'nothing was paid for it');
  const packed = Buffer.concat([Buffer.from('%PDF-1.5\n1 0 obj << /Type /ObjStm >>\nstream\n'), zlib.deflateSync('<< /Type /Page >> << /Type /Page >>'), Buffer.from('\nendstream')]); assert.equal(Feed.pagesOf(packed), 2);
});

test('links: a page, a video without Google, a page that says nothing', async t => {
  const mode = { web: u => u.host === 'www.youtube.com' ? u.searchParams.get('url').endsWith('goneGONE123') ? { status: 404, type: 'text/plain', body: 'Not Found' } : { status: 200, type: 'application/json', body: JSON.stringify({ title: 'The Door', author_name: 'Somebody' }) } : u.host === 'i.ytimg.com' ? { status: 200, type: 'image/jpeg', body: JPG } : u.host === 'essay.example.org' ? html(`<title>Über Türen</title><nav>Menü Start</nav><script>alert("x")</script><article><h1>Über Türen</h1><p>${'Eine Tür ist ein Satz, der noch offen ist. '.repeat(12)}</p></article><footer>Impressum</footer>`) : u.host === 'leer.example.org' ? html('<title>App</title><div id="root"></div>') : null };
  const { a, f, st, read, job, e } = await begin(t, { mode }), one = await a.feed('yt', { url: 'https://essay.example.org/tueren' }); assert(await read(one.id)); const p = st().feed[0]; assert.deepEqual([p.kind, p.title], ['link', 'Über Türen']); const text = await a.text('yt', one.id); assert(text.includes('noch offen ist') && !/Menü|Impressum|alert/.test(text));
  const v = await a.feed('yt', { url: 'https://youtu.be/abcABC12345?t=30', like: false }); assert(await read(v.id)); const w = st().feed[1]; assert.deepEqual([w.kind, w.title, w.who, w.file, w.views, w.url], ['video', 'The Door', 'Somebody', true, undefined, 'https://www.youtube.com/watch?v=abcABC12345']); assert.equal((await e.teach.pictures('yt')).length, 0, "somebody else's thumbnail is no reference for painting"); assert.deepEqual(await a.feed('yt', { url: 'https://www.youtube.com/watch?v=abcABC12345' }), { same: v.id });
  const content = f.asked.at(-1).messages[0].content; assert.equal(content[0].type, 'image'); assert(/Title: The Door\nChannel: Somebody[\s\S]*What is said in it is not known/.test(content[1].text));
  await a.piece('yt', v.id, { text: '1\n00:00:01,000 --> 00:00:03,000\nThere is a door.\n\n2\n00:00:03,000 --> 00:00:05,000\nIt was open.' }); assert(await until(() => st().feed[1].read)); assert.equal(await a.text('yt', v.id), 'There is a door. It was open.'); assert(JSON.stringify(f.asked.at(-1).messages).includes('There is a door.'));
  const n = f.asked.length, bad = await a.feed('yt', { url: 'leer.example.org'.replace(/^/, 'https://') }); assert(await until(() => job('stil')?.state === 'error')); assert(/kaum Text/.test(job('stil').error.text)); assert.equal(f.asked.length, n); await a.piece('yt', bad.id, { text: 'Dann eben von Hand eingefügt.' }); assert(await read(bad.id)); assert.equal(job('stil'), undefined);
  await a.feed('yt', { url: 'https://youtu.be/goneGONE123' }); assert(await until(() => /gibt es nicht/.test(job('stil')?.error?.text))); for (const url of ['http://localhost:8080/x', 'http://192.168.1.1/', 'file:///etc/passwd', 'http://a.local/']) await assert.rejects(a.feed('yt', { url }), /keine Adresse/);
});

test('with access to Google a video brings its numbers', async t => {
  const { a, st, read, e } = await begin(t, { mode: { web: u => u.host === 'i.ytimg.com' ? { status: 200, type: 'image/jpeg', body: JPG } : null } }); e.youtube = async id => ({ vid: id, title: 'The Door', views: 1234567, cover: 'https://i.ytimg.com/vi/x/hq.jpg' });
  const { id } = await a.feed('yt', { url: 'https://youtube.com/shorts/abcABC12345' }); assert(await read(id)); assert.deepEqual([st().feed[0].title, st().feed[0].views], ['The Door', 1234567]);
});

test('without Claude a piece is kept and read as soon as there is one, a restart reads it only once', async t => {
  const o = await begin(t, { on: false }), { id } = await o.a.feed('yt', { text: 'Ein Satz.' }); assert(await until(() => o.job('stil')?.state === 'needs')); assert.equal(o.st().feed.length, 1);
  await o.e.claude.connect(o.f.CLAUDE); o.e.jobs.wake(['login']); assert(await o.read(id)); assert.equal(o.f.asked.length, 1); o.e.start(); await wait(60); assert.equal(o.f.asked.length, 1);
  o.e.box; const x = o.boxes.stil; x.alle.feed[0].read = null; o.e.parts.teach.start(); assert(await until(() => o.f.asked.length === 2), 'what was never read is read at the next start');
});

test('a pile of pieces is read one after the other and does not hold up the person', async t => {
  const { e, a, st, f } = await begin(t, { mode: { claudeWait: 40 } }); for (let k = 0; k < 8; k++) await a.feed('yt', { text: `Text ${k}` }); a.probe('yt', 'Thema'); assert(await until(() => st().probes.length)); assert(st().feed.filter(p => p.read).length < 4); assert.equal(e.jobs.list.filter(j => j.kind === 'stil' && j.state === 'running').length, 1); assert(await until(() => st().feed.every(p => p.read))); assert.equal(f.asked.length, 9);
});

test('what was thrown away is gone for good after a month', async t => {
  const { e, a, st, read, dir } = await begin(t), { id } = await a.feed('yt', { text: 'Weg damit.' }); await read(id); a.unfeed('yt', id); const file = path.join(dir, 'Stilproben', 'alle', id + '.txt'); e.parts.teach.start(); await wait(20); assert(fs.existsSync(file));
  e.clock = () => Date.now() + 31 * 864e5; e.parts.teach.start(); assert(await until(() => !fs.existsSync(file))); assert.equal(st().feed.length, 0);
});

const STYLE = `# Mein Kanal\n\n## Vibe\nWie ein ruhiger Abend am Fenster.\n\n### Musik\nFast keine.\n\n## Ton\nRuhig, nah.\n\n## Nie\n- Emojis\n\n## Regeln\n- Titel, Thumbnail: Keine Fragen\n- Skript: Jeder Absatz endet auf einem Gegenstand\n- Alles: Zahlen ausschreiben\n- Achtung: das hier ist keine Zuordnung\n\n## Sprache\nDeutsch\n\n## Look\nHauptschrift: anton\nGrundfarbe: #101010\nAkzent: rot\nSchwarzweiß: nein\n\n## Rechtliches\nEgal.`;
test('a written-down style fills only what is empty, after a look at it, and can be taken back', async t => {
  const { a, st } = await begin(t); a.words('yt', { tone: 'Mein eigener Ton' }); a.rule('yt', { text: 'Zahlen ausschreiben' }); const s = a.file('yt', STYLE);
  assert.deepEqual(Object.keys(s.words), ['vibe', 'never']); assert.equal(s.words.vibe, 'Wie ein ruhiger Abend am Fenster.\n\nMusik\nFast keine.'); assert.deepEqual(s.kept, ['tone']); assert.deepEqual(s.rules, [{ text: 'Keine Fragen', for: ['titel', 'verpackung'] }, { text: 'Jeder Absatz endet auf einem Gegenstand', for: ['skript'] }, { text: 'Achtung: das hier ist keine Zuordnung', for: [] }]); assert.deepEqual([s.lang, s.look, s.other], ['de', { font: 'Anton', paper: '#101010', bw: false }, ['Rechtliches']]);
  assert.equal(st().words.vibe, undefined, 'looking changes nothing'); const was = a.fill('yt', STYLE), x = st(); assert.deepEqual([x.words.tone, x.words.never, x.lang, x.look.font, x.look.accent, x.rules.length], ['Mein eigener Ton', '- Emojis', 'de', 'Anton', '#ffffff', 4]);
  a.unfill('yt', was); assert.deepEqual([st().words, st().lang, st().look.font, st().rules.length], [{ tone: 'Mein eigener Ton' }, 'en', 'Playfair Display', 1]); assert.equal(a.file('yt', '# Vibe\nNur eine Überschrift'), null); assert.equal(a.file('yt', 'Ein ganz normaler Text.\n\nMit zwei Absätzen.'), null);
});

test('a sample is written while one watches, and grows old when something changes', async t => {
  const { e, a, st, f, said } = await begin(t); a.probe('yt', 'Law of Attraction'); assert(await until(() => st().probes.length)); assert(said.some(x => x[0] === 'live' && x[1].x.startsWith('Think of'))); assert.equal(st().stale, false); assert(e.jobs.list.length === 0);
  a.rule('yt', { text: 'Kurze Sätze' }); assert.equal(st().stale, true); a.probe('yt', 'Law of Attraction'); assert(await until(() => st().probes.length === 2)); assert(st().probes[1].text.startsWith('You saw')); assert.deepEqual(st().probes.map(p => p.rules), [[], ['Kurze Sätze']]); assert.equal(st().stale, false);
  a.words('yt', { thumb: 'Viel Schwarz' }); assert.equal(st().stale, false, 'the thumbnail has nothing to do with a paragraph'); a.rate('yt', st().probes[1].id, -1, 'zu kalt'); assert.deepEqual([st().probes[1].v, st().probes[1].note], [-1, 'zu kalt']); assert.throws(() => a.probe('yt', ' '), /Worum/); assert.equal(f.asked.length, 2);
});

test('look and voice as the other parts get them', async t => {
  const { e, a, st, said } = await begin(t); assert.deepEqual(e.teach.look('yt'), { font: 'Playfair Display', second: 'Archivo Black', paper: '#000000', ink: '#ffffff', accent: '#ffffff', bw: true });
  a.look('yt', { font: 'Anton', accent: '#ff0000', paper: 'schwarz', second: 'Comic Sans', bw: 'nein', x: 1 }); assert.deepEqual(e.teach.look('yt'), { font: 'Anton', second: 'Archivo Black', paper: '#000000', ink: '#ffffff', accent: '#ff0000', bw: true });
  a.voice('yt', { id: 'v1', name: 'Adam' }); assert.deepEqual(e.teach.voice('yt'), { id: 'v1', name: 'Adam' }); assert.equal(said.findLast(x => x[0] === 'style')[1].voice.name, 'Adam'); assert.equal(st().fonts.length, 6); assert(e.teach.brief('yt', 'stimme').includes('The voice: Adam.')); assert.deepEqual(e.teach.voice('other'), { id: 'v1', name: 'Adam' }, 'a channel the Mac has not stored yet belongs to the same brand');
});

test('reading what the net has: broken pages, other alphabets, addresses', () => {
  assert.equal(Feed.readable('<p>Eins &amp; zwei &#8211; <b>drei').text, 'Eins & zwei – drei'); assert(Feed.readable('<nav><p>' + 'Ein Menü, das nie zugeht. '.repeat(20)).text.length > 200); assert.equal(Feed.readable('<meta property="og:title" content="Der &quot;Titel&quot;"><title>x</title>').title, 'Der "Titel"');
  assert.equal(Feed.decode(Buffer.from([0x54, 0xfc, 0x72]), 'text/html; charset=iso-8859-1'), 'Tür'); assert.equal(Feed.linkOf('www.example.org/a'), 'https://www.example.org/a'); assert.equal(Feed.linkOf('Das ist https://example.org'), null); assert.equal(Feed.videoOf('https://www.youtube.com/watch?list=x&v=abcABC12345'), 'abcABC12345'); assert.equal(Feed.videoOf('https://www.youtube.com/@somebody'), null);
  const t = Date.now(); Feed.readable('<'.repeat(2e5)); Feed.readable('<div '.repeat(1e5)); Feed.readable('<script>'.repeat(5e4)); assert(Date.now() - t < 1500, 'a page full of nonsense takes no time');
});
