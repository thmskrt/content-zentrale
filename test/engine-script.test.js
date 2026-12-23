// The script: sections and their numbers, planning and writing in parts, changes from the conversation, reading it through, the file.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), Secs = require('../app/js/secs.js'), { setup, item, until, wait } = require('./mac.js');
const sec = (id, text = id, more) => ({ id, text, bild: '', ton: '', ...more }), ids = l => l.map(s => s.id).join(''), nrs = l => Secs.numbered(l).map(s => s.id + s.nr).join(' '), ok = { idee: '2026-12-23T10:00' };
const five = [sec('a'), sec('b'), sec('c', 'c', { chap: 'Zwei' }), sec('d'), sec('e', 'e', { chap: '' })];

/* ---------- sections ---------- */

test('numbers follow from the order, whatever is done to it', () => {
  assert.equal(nrs(five), 'a1.1 b1.2 c2.1 d2.2 e3.1'); const was = JSON.stringify(five);
  assert.equal(nrs(Secs.move(five, 'c', 'a', 'before')), 'c1.1 a1.2 b1.3 d2.1 e3.1'); assert.equal(Secs.move(five, 'c', 'a').find(s => s.id === 'd').chap, 'Zwei'); // the name stays with its part
  assert.equal(nrs(Secs.move(five, 'e', 'b')), 'a1.1 b1.2 e1.3 c2.1 d2.2'); assert.equal(Secs.move(five, 'a', 'a'), five); assert.equal(nrs(Secs.step(five, 'b', 1)), 'a1.1 b2.1 c2.2 d2.3 e3.1'); assert.equal(Secs.step(five, 'b', 1)[1].chap, 'Zwei');
  assert.equal(nrs(Secs.step(five, 'c', -1)), 'a1.1 b1.2 c1.3 d2.1 e3.1'); assert.equal(Secs.step(five, 'a', -1), five); assert.equal(Secs.step(five, 'e', 1), five); assert.equal(nrs(Secs.step(five, 'd', -1)), 'a1.1 b1.2 d2.1 c2.2 e3.1');
  assert.equal(nrs(Secs.drop(five, 'a')), 'b1.1 c2.1 d2.2 e3.1'); assert.equal(nrs(Secs.drop(five, 'e')), 'a1.1 b1.2 c2.1 d2.2'); assert.equal(nrs(Secs.part(five, 'b', 'Neu')), 'a1.1 b2.1 c3.1 d3.2 e4.1'); assert.equal(nrs(Secs.part(five, 'c', null)), 'a1.1 b1.2 c1.3 d1.4 e2.1');
  assert.equal(nrs(Secs.add(five, sec('x'))), 'x1.1 a1.2 b1.3 c2.1 d2.2 e3.1'); assert.equal(nrs(Secs.add(five, sec('x'), 'c', 'before')), 'a1.1 b1.2 x2.1 c2.2 d2.3 e3.1'); assert.equal(ids(Secs.add([], sec('x'))), 'x'); assert.equal(JSON.stringify(five), was);
  for (const s of Secs.move(five, 'e', 'b')) if (!'e'.includes(s.id)) assert.equal(s, five.find(x => x.id === s.id)); // what was not touched is the very same
});
test('a deleted section comes back to its place, whatever happened since', () => {
  for (const id of 'abcde') { const l = Secs.drop(five, id); assert.deepEqual(Secs.undrop(l, five, id), five, id); const typed = l.map(s => ({ ...s, text: s.text + '!' })), b = Secs.undrop(typed, five, id); assert.equal(nrs(b), nrs(five)); assert.ok(b.every(s => s.id === id || s.text.endsWith('!'))); }
  const single = [sec('a'), sec('b', 'b', { chap: 'Zwei' }), sec('c', 'c', { chap: 'Drei' })]; for (const id of 'abc') assert.deepEqual(Secs.undrop(Secs.drop(single, id), single, id), single, id); assert.equal(Secs.undrop(five, five, 'a'), five); assert.equal(ids(Secs.undrop([], five, 'c')), 'c');
});
test('cutting and joining at the caret', () => {
  const l = [sec('a', 'One two three.', { bild: 'Ein Tor', ton: 'Wind' }), sec('b', 'Four.', { bild: 'Zu' })], c = Secs.cut(l, 'a', 7, 'n'); assert.deepEqual(c.map(s => s.text), ['One two', 'three.', 'Four.']); assert.equal(c[0].bild, 'Ein Tor'); assert.equal(c[1].bild, '');
  const j = Secs.join(c, 'n'); assert.equal(j.secs[0].text, 'One two three.'); assert.deepEqual([j.id, j.at], ['a', 8]); assert.equal(Secs.join(l, 'a'), null); const k = Secs.join(l, 'b'); assert.equal(k.secs[0].bild, 'Ein Tor\nZu'); assert.equal(k.secs[0].ton, 'Wind');
  assert.equal(ids(Secs.cut(l, 'a', 0, 'n')), 'nab'); assert.equal(ids(Secs.cut(l, 'a', 99, 'n')), 'anb'); const p = Secs.join(five, 'c'); assert.equal(nrs(p.secs), 'a1.1 b1.2 d2.1 e3.1'); assert.equal(p.secs[1].text, 'b c'); assert.equal(p.secs[2].chap, 'Zwei');
  assert.deepEqual(Secs.timed([sec('a', 'x '.repeat(75)), sec('b', 'y')]).map(s => [s.words, s.at, s.dur]), [[75, 0, 30], [1, 30, .4]]);
});
test('proposed changes: only what they name, never over what somebody has written since', () => {
  const l = five.map(s => ({ ...s, text: 'Text ' + s.id, bild: 'Bild ' + s.id })), order = l.map(s => s.id), edit = (id, now, was) => ({ do: 'edit', id, now, was: was || Object.fromEntries(Object.keys(now).map(f => [f, l.find(s => s.id === id)[f]])) });
  const all = [edit('b', { text: 'neu' }), { do: 'insert', id: 'x', s: { text: 'x', bild: '', ton: '' }, to: 'b', side: 'after' }, { do: 'insert', id: 'y', s: { text: 'y', bild: '', ton: '' }, to: 'b', side: 'after' }, { do: 'delete', id: 'd', was: { text: 'Text d', bild: 'Bild d', ton: '' } }, { do: 'move', id: 'e', to: 'a', side: 'before' }];
  const r = Secs.change(l, all, order); assert.equal(nrs(r.secs), 'e1.1 a1.2 b1.3 x1.4 y1.5 c2.1'); assert.deepEqual(r.left, []); for (const id of 'ac') assert.equal(r.secs.find(s => s.id === id), l.find(s => s.id === id));
  const mine = l.map(s => s.id === 'b' ? { ...s, text: 'von mir' } : s.id === 'd' ? { ...s, ton: 'von mir' } : s), m = Secs.change(mine, [edit('b', { text: 'neu', bild: 'neues Bild' }), all[3]], order); assert.deepEqual(m.left, [0, 1]); assert.equal(m.secs[1].text, 'von mir'); assert.equal(m.secs[1].bild, 'neues Bild'); assert.ok(m.secs.some(s => s.id === 'd'));
  const gone = Secs.change(Secs.drop(l, 'b'), all, order); assert.equal(ids(gone.secs), 'eaxyc'); assert.deepEqual(gone.left, [0]); assert.equal(Secs.change(l, [{ do: 'part', id: 'c', was: 'Zwei', chap: null }], order).secs[2].chap, undefined);
});
test('what can be counted: repetitions and sections too long for one picture', () => {
  const l = [sec('a', 'Nobody asks you where you want to stand. Never.'), sec('b', 'x '.repeat(80)), sec('c', 'And again: nobody asks you, where you want to go.')], f = Secs.flaws(l); assert.deepEqual(f.map(n => [n.sec, n.kind]), [['b', 'laenge'], ['c', 'wiederholung']]); assert.equal(f[1].quote, 'nobody asks you, where you want to'); assert.equal(f[1].with, 'a');
  assert.ok(f.every(n => Secs.holds(n, l))); assert.ok(!Secs.holds(f[1], [sec('a', 'Ganz anders.'), l[1], l[2]])); assert.ok(!Secs.holds(f[0], [l[0], sec('b', 'kurz'), l[2]])); const n = { sec: 'a', quote: 'Never.' }; assert.ok(Secs.holds(n, l)); assert.ok(!Secs.holds(n, [sec('a', 'Always.')])); assert.ok(!Secs.holds({ sec: 'a', print: Secs.print(l[0]) }, [sec('a', 'x')])); assert.ok(!Secs.holds(n, []));
});

/* ---------- writing ---------- */

const quiet = (o, kind = 'script') => until(() => !o.e.jobs.list.some(j => j.kind === kind && ['waiting', 'running'].includes(j.state)), 6000), state = o => o.e.work.get('a').script || {}, asked = (o, what) => o.f.asked.filter(q => q.task === what), said = q => JSON.stringify(q.messages);
test('nothing is written before the idea is approved, then it goes on by itself', async t => {
  const o = await setup(t); o.e.call('script', 'write', 'a', { target: 240 }); assert.ok(await until(() => o.e.jobs.list[0]?.state === 'needs')); assert.equal(o.f.asked.length, 0); assert.equal(o.i('a').target, 240); await o.save({ ...o.i('a'), ok }); assert.ok(await until(() => o.i('a').secs?.length > 5, 6000));
  const l = o.i('a').secs; assert.ok(l.every(s => s.text.trim() && s.bild && s.id) && new Set(l.map(s => s.id)).size === l.length); assert.equal(l[0].text.slice(0, 12), 'You are made'); assert.ok(!/Narrator|\[|—/.test(l.map(s => s.text).join())); // no directions in what is spoken
  assert.deepEqual(l.filter(s => s.chap != null).map(s => s.chap), ['The first row', 'Two squares', 'The long middle', 'The last row']); const n = Secs.words(Secs.scriptOf(o.i('a'))); assert.ok(n > 540 && n < 720, n); assert.equal(asked(o, 'script:write').length, 1); assert.equal(state(o).draft, null); assert.match(state(o).plan.form, /Zug für Zug/); assert.equal((o.e.work.get('a').past.skript || []).length, 0);
  assert.equal(state(o).plan.parts.reduce((n, p) => n + p.seconds, 0), 240);
});
test('a long script part by part, and after a restart it goes on with the next one', async t => {
  const o = await setup(t, { items: [item('a', { ok, target: 1200 }), item('z', { title: 'Three Doors', ok, secs: ['You pick a door.', 'Nobody switches.', 'You should have.'].map((t, k) => sec('z' + k, t)) })] }); o.e.work.change('z', w => { w.script = { plan: { form: 'Ein Spiel gegen den Zuschauer.', turn: 'T', ending: 'E', at: 5 } }; });
  o.f.mode.claudeWait = 60; o.e.call('script', 'write', 'a', { wish: 'Mehr Humor' }); assert.ok(await until(() => state(o).draft?.parts.length >= 1, 6000)); const first = structuredClone(state(o).draft.parts), n = o.f.asked.length; o.e.jobs.end(); await wait(120);
  assert.match(said(asked(o, 'script:plan')[0]), /Three Doors.*Ein Spiel gegen den Zuschauer.*You pick a door/); assert.match(said(asked(o, 'script:plan')[0]), /Mehr Humor/); assert.match(said(asked(o, 'script:plan')[0]), /about 3000 spoken words/); assert.match(asked(o, 'script:plan')[0].system.map(s => s.text).join(), /advertiser/i);
  const p = await setup(t, { dir: o.dir }); p.f.mode.claudeWait = 5; p.e.start(); assert.ok(await until(() => p.i('a').secs?.length, 9000)); assert.equal(asked(p, 'script:plan').length, 0); const l = p.i('a').secs; assert.deepEqual(l.slice(0, first[0].secs.length).map(s => [s.id, s.text]), first[0].secs.map(s => [s.id, s.text])); assert.ok(n >= 2);
  const q = said(asked(p, 'script:write').at(-1)); assert.ok(q.includes(first[0].secs[0].id) && /Written so far/.test(q) && /With that it ends/.test(q)); assert.ok(l.length > 60); const w = Secs.words(Secs.scriptOf(p.i('a'))); assert.ok(w > 2700 && w < 3400, w); assert.equal(asked(p, 'script:write').length + first.length >= 4, true);
});
test('a script that is there is never replaced by itself, and the old one comes back', async t => {
  const mine = [sec('m1', 'My own first line.', { bild: 'Mein Bild' }), sec('m2', 'My second.')], o = await setup(t, { items: [item('a', { kind: 'clip', ok: { ...ok, skript: 'x' }, secs: mine, target: 40 })] }); o.e.call('script', 'write', 'a'); assert.ok(await until(() => state(o).draft?.done, 6000)); await quiet(o);
  assert.deepEqual(o.i('a').secs, mine); const d = state(o).draft; assert.equal(d.plan.parts.length, 1); assert.match(said(asked(o, 'script:write')[0]), /My own first line/); const v = o.e.call('script', 'take', 'a'); assert.equal(o.i('a').secs.length, d.parts[0].secs.length); assert.ok(o.i('a').secs.every(s => s.chap == null)); assert.equal(o.i('a').ok.skript, null); assert.equal(state(o).draft, null);
  await o.e.call('work', 'back', 'a', 'skript', v); assert.deepEqual(o.i('a').secs, mine); assert.equal(o.i('a').ok.skript, 'x'); assert.ok(state(o).draft.done); o.e.call('script', 'drop', 'a'); assert.equal(state(o).draft, null); o.e.call('script', 'undrop', 'a'); assert.equal(state(o).draft.run, d.run); assert.equal(o.e.work.get('a').past.skript.length, 2); assert.equal(o.e.call('script', 'take', 'z'), null);
});
test('stopped in the middle: what is there stays, and it goes on from there', async t => {
  const o = await setup(t, { items: [item('a', { ok, target: 1200 })] }); o.f.mode.claudeWait = 40; const id = o.e.call('script', 'write', 'a'); assert.ok(await until(() => state(o).draft?.parts.length === 1, 6000)); o.e.jobs.stop(id); await wait(60); assert.equal(Secs.secsOf(o.i('a')).length, 0); assert.throws(() => { o.e.call('script', 'write', 'a', { on: true }); o.e.call('script', 'take', 'a'); }, /noch geschrieben/);
  assert.ok(await until(() => o.i('a').secs?.length, 9000)); assert.equal(asked(o, 'script:plan').length, 1); assert.ok(o.said.some(([k, x]) => k === 'live' && x.x?.parts?.[0]?.sections?.length)); assert.ok(o.said.some(([k, x]) => k === 'live' && x.x?.plan?.question));
});
test('half an answer can be read', async t => {
  const { half } = (await setup(t)).e.parts.script, all = JSON.stringify({ parts: [{ name: 'A "b"\n', sections: [{ text: 'Eins, zwei: {drei}', bild: 'ä \\ x', ton: '' }, { text: 'Zwei', bild: 'y', ton: 'z' }] }] }); let n = 0;
  for (let k = 1; k <= all.length; k++) { const v = half(all.slice(0, k)); assert.ok(v, all.slice(0, k)); const len = v.parts?.[0]?.sections?.length || 0; assert.ok(len >= n); n = len; } assert.equal(JSON.stringify(half(all)), all); assert.equal(half('nichts'), null); assert.equal(half('{"parts":[{"name":"A","sections":[{"text":"Wei').parts[0].sections[0].text, 'Wei');
});

/* ---------- talking ---------- */

const three = () => [sec('a', 'You are made of wood. Nobody asks.', { bild: 'Holz' }), sec('b', 'Two squares. It feels like flying.'), sec('c', 'You cannot go back. Not once.', { chap: 'Zwei' })], talk = async (o, text, about) => { o.e.call('chat', 'send', 'a', 'skript', text, about); await quiet(o, 'chat'); return o.e.work.get('a').chats.skript.at(-1); };
test('the conversation changes what it names, and nothing else', async t => {
  const o = await setup(t, { items: [item('a', { secs: three() })] }), was = structuredClone(o.i('a').secs), m = await talk(o, 'Knapper', { id: 'b', label: 'SEC. 1.2' }); assert.deepEqual(m.offer.changes.map(c => [c.do, c.id]), [['edit', 'b']]); assert.deepEqual(Object.keys(m.offer.changes[0].now), ['text', 'bild']); assert.equal(m.offer.changes[0].was.text, was[1].text); assert.equal(m.offer.label, 'Knapper');
  assert.match(said(o.f.asked.at(-1)), /only about the section with the id b, which is SEC. 1.2/); assert.deepEqual(o.i('a').secs, was); const v = await o.e.call('chat', 'take', 'a', 'skript', m.id), now = o.i('a').secs; assert.equal(now[1].text, 'A hand comes down. Two squares.'); assert.equal(JSON.stringify([now[0], now[2]]), JSON.stringify([was[0], was[2]])); await o.e.call('work', 'back', 'a', 'skript', v); assert.deepEqual(o.i('a').secs, was);
  const s = await talk(o, 'Teil das', { id: 'b', label: 'SEC. 1.2' }); assert.deepEqual(s.offer.changes.map(c => c.do), ['edit', 'insert']); await o.e.call('chat', 'take', 'a', 'skript', s.id); assert.deepEqual(o.i('a').secs.map(s => s.text), [was[0].text, 'Two squares.', 'It feels like flying.', was[2].text]); assert.equal(Secs.numbered(o.i('a').secs)[3].nr, '2.1');
  assert.equal((await talk(o, 'Wie findest du es?')).offer, undefined);
});
test('moving, deleting, inserting and naming a part through an offer', async t => {
  const o = await setup(t, { items: [item('a', { secs: three() })] }), m = await talk(o, 'Umbau bitte'); assert.deepEqual(m.offer.changes.map(c => c.do), ['move', 'delete', 'insert', 'insert', 'part']); await o.e.call('chat', 'take', 'a', 'skript', m.id);
  const l = Secs.numbered(o.i('a').secs); assert.deepEqual(l.map(s => [s.nr, s.text.slice(0, 9)]), [['1.1', 'You canno'], ['1.2', 'You are m'], ['1.3', 'And then '], ['1.4', 'Nobody ca']].map((x, k) => k ? x : x)); assert.equal(l[0].chap, 'The fall');
});
test('what the person has changed meanwhile stays, and is said', async t => {
  const o = await setup(t, { items: [item('a', { secs: three() })] }), type = (id, x) => o.save({ ...o.i('a'), secs: o.i('a').secs.map(s => s.id === id ? { ...s, ...x } : s) }), m = await talk(o, 'Knapper'); await type('a', { text: 'Mein eigener Satz.' });
  await o.e.call('chat', 'take', 'a', 'skript', m.id); assert.equal(o.i('a').secs[0].text, 'Mein eigener Satz.'); assert.equal(o.i('a').secs[0].bild, 'Eine Hand füllt das ganze Bild.'); assert.deepEqual(o.e.work.get('a').chats.skript.at(-1).offer.left, [0]);
  const n = await talk(o, 'Knapper'); await type('a', { text: 'Noch einmal.', bild: 'Auch meins.' }); const past = o.e.work.get('a').past.skript.length; await assert.rejects(o.e.call('chat', 'take', 'a', 'skript', n.id), /selbst geändert/); assert.equal(o.i('a').secs[0].text, 'Noch einmal.'); assert.equal(o.e.work.get('a').past.skript.length, past); assert.equal(o.e.work.get('a').chats.skript.at(-1).offer.state, 'open');
});

/* ---------- reading, file ---------- */

test('reading it through: notes point to their place and go when it is settled', async t => {
  const o = await setup(t, { items: [item('a', { secs: [...three(), sec('d', 'And nobody knew: two squares. It feels like flying.')] })] }); o.e.call('script', 'check', 'a'); assert.ok(await until(() => state(o).checked)); const l = state(o).notes, open = () => l.filter(n => Secs.holds(n, o.i('a').secs)).map(n => n.kind);
  assert.deepEqual(l.map(n => [n.sec, n.kind]), [['a', 'hook'], ['d', 'faden'], ['b', 'fakt'], ['d', 'wiederholung']]); assert.equal(l[0].quote, 'You are made of wood.'); assert.equal(l[2].quote, undefined); assert.match(l[1].text, /\[\[a\]\]/); assert.match(said(o.f.asked[0]), /Already counted.*repeats/); assert.equal(open().length, 4);
  await o.save({ ...o.i('a'), secs: o.i('a').secs.map(s => s.id === 'a' ? { ...s, text: 'A hand comes down.' } : s.id === 'd' ? { ...s, text: 'Then silence.' } : s) }); assert.deepEqual(open(), ['fakt']); o.e.call('script', 'settle', 'a', l[2].id); assert.equal(state(o).notes.length, 3); o.e.call('script', 'settle', 'a'); assert.equal(state(o).checked, null); assert.ok(!o.e.jobs.list.length);
});
test('the script as a file: follows without filling the drawer, keeps what was written into it by hand', async t => {
  const o = await setup(t, { items: [item('a', { secs: three(), sources: [{ claim: 'Bauern', title: 'FIDE', url: 'https://fide.com' }] })] }), dir = path.join(o.dir, 'Filme', 'The Antagonist', 'Your Life as a Pawn', 'Skript'), file = n => path.join(dir, n), read = () => fs.readFileSync(file('LAW OF ATTRACTION SKRIPT.md'), 'utf8'), type = text => o.save({ ...o.i('a'), secs: o.i('a').secs.map((s, k) => k ? s : { ...s, text }) });
  await type('Noch nicht freigegeben.'); await wait(60); assert.ok(!fs.existsSync(dir)); await o.save({ ...o.i('a'), ok: { skript: 'x' } }); assert.ok(await until(() => fs.existsSync(file('LAW OF ATTRACTION SKRIPT.md')))); await wait(20); assert.match(read(), /^# Your Life as a Pawn\n\n0:0\d Minuten, \d+ Wörter\n\n## Teil 1\n\n### SEC\. 1\.1 \(0:00\)\n\nNoch nicht freigegeben\.\n\n\*\*Bild:\*\* Holz/); assert.match(read(), /## Zwei\n\n### SEC\. 2\.1/); assert.match(read(), /FIDE, https/);
  for (const x of ['E', 'Ei', 'Ein Satz.']) { await type(x); await wait(40); } assert.ok(await until(() => read().includes('Ein Satz.'))); assert.ok(!fs.existsSync(file('Frühere')));
  await wait(30); fs.appendFileSync(file('LAW OF ATTRACTION SKRIPT.md'), 'Von Hand.'); await type('Weiter.'); assert.ok(await until(() => read().includes('Weiter.'))); assert.match(fs.readFileSync(file('Frühere/LAW OF ATTRACTION SKRIPT 1.md'), 'utf8'), /Von Hand/);
  await o.save({ ...o.i('a'), topic: 'Zugzwang' }); assert.ok(await until(() => fs.existsSync(file('ZUGZWANG SKRIPT.md')))); await type('Nach dem Umbenennen.'); assert.ok(await until(() => fs.readFileSync(file('ZUGZWANG SKRIPT.md'), 'utf8').includes('Nach dem'))); assert.deepEqual(fs.readdirSync(dir).sort(), ['Frühere', 'ZUGZWANG SKRIPT.md']);
});
