// The ground the engine stands on: services, jobs, records, folders, conversations. Without Electron.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), fake = require('./fake.js');
const { Data } = require('../main/data.js'), { Images } = require('../main/images.js'), { Engine } = require('../main/engine/index.js'), { wordsOf } = require('../main/engine/eleven.js'), Secs = require('../app/js/secs.js'), Abgleich = require('../app/js/sync.js');
const { setup, item, until, wait } = require('./mac.js');

/* ---------- sections ---------- */

test('a script becomes sections without losing a word, the same on both devices', () => {
  const i = { script: 'One line.\nStill one.\n\n  Second part.  \n\n\n\nThird.' }, a = Secs.secsOf(i), b = Secs.secsOf(i); assert.deepEqual(a, b); assert.deepEqual(a.map(s => s.text), ['One line.\nStill one.', 'Second part.', 'Third.']);
  Secs.put(i, a); assert.equal(i.script, ''); assert.equal(Secs.scriptOf(i), 'One line.\nStill one.\n\nSecond part.\n\nThird.'); i.script = 'From an old iPhone.'; assert.equal(Secs.secsOf(i).length, 4); assert.match(Secs.scriptOf(i), /iPhone\.$/);
  const same = Secs.secsOf({ script: 'Again.\n\nAgain.' }); assert.notEqual(same[0].id, same[1].id);
  const n = Secs.numbered([{ id: 'a' }, { id: 'b' }, { id: 'c', chap: 'Zwei' }, { id: 'd' }, { id: 'e', chap: '' }]); assert.deepEqual(n.map(s => s.nr), ['1.1', '1.2', '2.1', '2.2', '3.1']); assert.equal(n[3].name, 'SEC. 2.2');
  assert.equal(Secs.fileName({ topic: 'Law of Attraction' }, '1.4', 'SKRIPT', 'mp3'), 'SEC. 1.4 LAW OF ATTRACTION SKRIPT.mp3'); assert.equal(Secs.label({ title: 'What/If: "You"?' }), 'WHAT IF YOU'); assert.equal(Secs.clean('../..'), ''); assert.equal(Secs.label({}), 'OHNE TITEL');
});
test('two devices write in different sections, both texts arrive', () => {
  const was = { id: 'a', secs: [{ id: 'x', text: 'eins', bild: '', ton: '' }, { id: 'y', text: 'zwei', bild: '', ton: '' }] }, mine = structuredClone(was), theirs = structuredClone(was); mine.secs[0].text = 'eins neu'; theirs.secs[1].bild = 'Ein Tor';
  const m = Abgleich.merge(was, mine, theirs); assert.equal(m.secs[0].text, 'eins neu'); assert.equal(m.secs[1].bild, 'Ein Tor');
});

/* ---------- Claude ---------- */

const { obj, str, list, one, or } = require('../main/engine/claude.js').shape;
test('Claude: key, shape of a request, costs, stream', async t => {
  const o = await setup(t, { on: false }), c = o.e.claude; await assert.rejects(c.connect('hallo'), /sk-ant-/); await assert.rejects(c.connect('sk-ant-api03-' + 'x'.repeat(40)), /kennt diesen Schlüssel nicht/); assert.equal(c.on, false); await assert.rejects(c.ask({ what: 'x', messages: 'y' }), e => e.kind === 'login' && e.service === 'claude');
  await c.connect(`Hier: ${o.f.CLAUDE}\n`); assert.equal(c.on, true); let heard = ''; const r = await c.ask({ what: 'plain', system: ['Steady.', null, 'Style.'], messages: 'Hallo', onText: x => heard = x }); assert.equal(r.text, 'Eine Antwort.'); assert.equal(heard, r.text);
  const q = o.f.asked[0]; assert.equal(q.model, 'claude-opus-5-6'); assert.equal(q.fallbacks, 'default'); assert.equal(q.system.length, 3); assert.deepEqual(q.system[1].cache_control, { type: 'ephemeral' }); assert.equal(q.output_config.effort, 'medium');
  assert.ok(Math.abs(r.usd - (1200 * 4 + 800 * .2 + 4 * 20) / 1e6) < 1e-9); assert.ok(Math.abs(c.spent - r.usd) < 1e-9); assert.ok(!o.f.log.some(l => l.includes('sk-ant')));
  const v = await c.ask({ what: 'shape', messages: 'x', schema: obj({ kind: one(['a', 'b']), names: list(str('Name')), more: or(str()) }) }); assert.deepEqual(v.value, { kind: 'a', names: ['(names)', '(names)'], more: '(more)' });
});
test('Claude: what goes wrong is said, and the month has an end', async t => {
  const o = await setup(t), c = o.e.claude, ask = () => c.ask({ what: 'plain', messages: 'x' }), kind = async m => { o.f.mode.claude = m; const e = await ask().then(() => null, e => e); return e && `${e.kind} ${e.service}`; };
  assert.equal(await kind('money'), 'money claude'); assert.equal(c.state().trouble.kind, 'money'); assert.equal(await kind('login'), 'login claude'); assert.equal(await kind('busy'), 'later claude'); assert.equal(await kind('down'), 'later claude'); assert.equal(await kind('refuse'), 'refused claude'); assert.equal(await kind('cut'), 'refused claude'); o.f.mode.claude = null; await ask(); assert.equal(c.state().trouble, null);
  c.setLimit(0); await assert.rejects(ask(), e => e.kind === 'limit'); c.setLimit(5); await ask(); o.f.mode.claudeWait = 500; const s = new AbortController(), p = c.ask({ what: 'plain', messages: 'x', signal: s.signal }); setTimeout(() => s.abort(), 40); await assert.rejects(p, e => e.kind === 'stopped');
});

/* ---------- ElevenLabs and pictures ---------- */

test('ElevenLabs: voices, speech with words, sounds, music, errors', async t => {
  const o = await setup(t), v = o.e.eleven; assert.deepEqual((await v.voices()).map(x => x.name), ['Adam', 'Clara', 'Finn']); await until(() => v.plan); assert.equal(v.plan.of, 100000);
  const r = await v.speak({ voice: 'v1', text: '[calm] You are the pawn.', before: 'So.' }); assert.deepEqual(r.words.map(w => w[0]), ['You', 'are', 'the', 'pawn.']); assert.ok(r.dur > 1 && r.bytes.length > 5000); assert.equal(o.f.spoken[0].previous_text, 'So.'); assert.equal(o.f.spoken[0].model_id, 'eleven_v4');
  assert.ok((await v.sound({ text: 'door', seconds: 99 })).length); assert.equal(o.f.spoken.at(-1).duration_seconds, 30); await v.music({ prompt: 'dark', seconds: 20 }); assert.equal(o.f.spoken.at(-1).force_instrumental, true);
  for (const [m, k] of [['quota', 'quota'], ['plan', 'money'], ['login', 'login'], ['busy', 'later'], ['down', 'later']]) { o.f.mode.eleven = m; await assert.rejects(v.speak({ voice: 'v1', text: 'x' }), e => e.kind === k && e.service === 'eleven', m); } o.f.mode.eleven = null;
  assert.deepEqual(wordsOf({ characters: [...'a [b c] d'], character_start_times_seconds: [0, 1, 1, 1, 1, 1, 1, 1, 2], character_end_times_seconds: [1, 1, 1, 1, 1, 1, 1, 2, 3] }), [['a', 0, 1], ['d', 2, 3]]);
});
test('painting: sizes, pictures to go by, the free share of the day', async t => {
  const o = await setup(t), p = x => o.e.paint({ prompt: 'A door', w: 1536, h: 864, ...x }); const b = await p({ refs: [Buffer.from([1, 2, 3])] }); assert.ok(b.length > 1000); assert.deepEqual([o.f.paint[0].width, o.f.paint[0].height, o.f.paint[0].refs], [1536, 864, 1]);
  assert.ok(o.e.images.used > 155 && o.e.images.used < 170); o.e.images.note({ u: 9590 }); await assert.rejects(p(), e => e.kind === 'later' && e.after > 0); const c = o.e.savePicture(b); assert.match(c, /^asset:.+\.jpg$/); assert.equal((await o.e.readPicture(c)).length, b.length);
});

/* ---------- jobs ---------- */

test('jobs: lanes side by side, trouble, stopping, again after a restart', async t => {
  let now = 0, most = 0, fail = 2; const seen = []; const parts = () => ({ film: { jobs: { slow: { lane: 'ki', run: async (j, c) => { most = Math.max(most, ++now); c.say('Schreibt', .5); await wait(30); now--; c.check(); seen.push(j.input); return { n: j.input }; } }, shaky: { lane: 'bild', run: async () => { if (fail-- > 0) throw Object.assign(new Error('Gleich.'), { kind: 'later' }); return 'da'; } }, stuck: { lane: 'ton', run: async (j) => { o.e.need(o.i(j.item), 'skript'); return 1; } }, bad: { lane: 'ton', run: async () => { throw new TypeError('x is not a function'); } } } } });
  const o = await setup(t, { parts }), J = o.e.jobs, st = id => J.find(id)?.state; const ids = [1, 2, 3, 4, 5].map(n => J.add({ kind: 'slow', title: 'T' + n, item: 'a', about: 's' + n, input: n })); assert.equal(J.add({ kind: 'slow', title: 'T1', item: 'a', about: 's1', input: 1 }), ids[0]);
  assert.ok(await until(() => ids.every(id => st(id) === 'ready'))); assert.equal(most, 3); assert.deepEqual(J.find(ids[0]).result, { n: 1 }); J.seen('a'); assert.equal(J.list.length, 0);
  const s = J.add({ kind: 'shaky', title: 'S', item: 'a' }); assert.ok(await until(() => st(s) === 'ready')); const log = console.error; console.error = () => {}; const b = J.add({ kind: 'bad', title: 'B', item: 'a' }); assert.ok(await until(() => st(b) === 'error')); console.error = log; assert.equal(J.find(b).error.text, 'Das hat nicht geklappt.');
  const w = J.add({ kind: 'stuck', title: 'W', item: 'a' }); assert.ok(await until(() => st(w) === 'needs')); assert.match(J.find(w).error.text, /Skript frei/); await o.save({ ...o.i('a'), ok: { skript: '2026-12-23' } }); assert.ok(await until(() => st(w) === 'ready'));
  const x = J.add({ kind: 'slow', title: 'X', item: 'a', about: 'x', input: 9 }); J.stop(x); await wait(60); assert.ok(!seen.includes(9)); assert.equal(st(x), undefined);
  J.add({ kind: 'slow', title: 'Y', item: 'a', about: 'y', input: 7 }); J.end(); const again = new (require('../main/engine/jobs.js').Jobs)({ mem: { get: () => structuredClone(o.boxes.auftraege), set: () => {} } }); again.learn({ slow: { lane: 'ki', run: async j => j.input } }); again.start(); assert.ok(await until(() => again.list.find(j => j.title === 'Y')?.result === 7));
  await o.data.save('items', 'a', null); assert.equal(J.list.filter(j => j.item === 'a').length, 0);
});

test('jobs: tomorrow stays tomorrow, no net is no failure, quitting lets a paid recording arrive', async () => {
  const { Jobs } = require('../main/engine/jobs.js'), box = {}, mem = { get: () => structuredClone(box), set: x => Object.assign(box, structuredClone(x)) }; let now = 0, tries = 0, off = 7, got = 0;
  const kinds = { pic: { lane: 'bild', run: async () => { tries++; throw Object.assign(new Error('Für heute aufgebraucht.'), { kind: 'later', after: 8 * 36e5 }); } }, net: { lane: 'ki', run: async () => { if (off-- > 0) throw Object.assign(new Error('Kein Netz.'), { kind: 'offline' }); return 'da'; } }, say: { lane: 'stimme', run: async (j, c) => { for (let k = 0; k < 5; k++) { c.check(); await wait(40); got++; } } } };
  const make = () => { const J = new Jobs({ mem, clock: () => now, rest: [5, 5, 5, 5] }); J.learn(kinds); J.start(); return J; };
  let J = make(); const p = J.add({ kind: 'pic', title: 'P' }); assert.ok(await until(() => J.find(p).until > 0)); for (let k = 0; k < 6; k++) { J.end(); J = make(); await wait(15); } assert.equal(tries, 1, 'a start is no attempt'); assert.equal(J.find(p).state, 'waiting');
  J.end(); now = 9 * 36e5; J = make(); assert.ok(await until(() => tries === 2), 'the next day it goes on'); assert.equal(J.find(p).state, 'waiting'); J.stop(p);
  const n = J.add({ kind: 'net', title: 'N' }); now += 1; const run = setInterval(() => { now += 10; J.wait(n); }, 10); assert.ok(await until(() => J.find(n).state === 'ready')); clearInterval(run); assert.equal(off, -1);
  const s = J.add({ kind: 'say', title: 'S' }); await wait(15); await J.leave(2000); assert.equal(got, 1, 'the one on its way arrives, the next one is not begun'); assert.equal(J.find(s).state, 'waiting'); assert.equal(J.leave(10), null); J.end(); J = make(); assert.ok(await until(() => J.find(s)?.state === 'ready')); J.end();
});

/* ---------- records and folders ---------- */

test('folder: names as he wants them, they follow title, topic and order, nothing is lost', async t => {
  const secs = ['One.', 'Two.', 'Three.'].map((text, k) => ({ id: 's' + k, text, bild: '', ton: '' })), o = await setup(t, { items: [item('a', { secs }), item('b')] }), F = o.e.folder, W = o.e.work, has = p => fs.existsSync(path.join(o.dir, 'Filme', 'The Antagonist', p));
  for (const [k, s] of Secs.numbered(secs).entries()) { const file = await F.write(o.i('a'), 'Vocal', Secs.fileName(o.i('a'), s.nr, 'SKRIPT', 'mp3'), 'take' + k); W.change('a', w => { w.takes[s.id] = [{ id: 't' + k, file }]; w.take[s.id] = 't' + k; }); }
  assert.ok(has('Your Life as a Pawn/Vocal/SEC. 1.2 LAW OF ATTRACTION SKRIPT.mp3')); await o.save({ ...o.i('a'), secs: [secs[2], secs[0], secs[1]] }); assert.ok(await until(() => W.get('a').takes.s2[0].file.includes('1.1')));
  assert.equal(String(await F.read(o.i('a'), 'Vocal/SEC. 1.1 LAW OF ATTRACTION SKRIPT.mp3')), 'take2'); assert.equal(String(await F.read(o.i('a'), 'Vocal/SEC. 1.3 LAW OF ATTRACTION SKRIPT.mp3')), 'take1');
  await o.save({ ...o.i('a'), title: 'What If / You: Win?', topic: 'Zugzwang' }); assert.ok(await until(() => has('What If You Win/Vocal/SEC. 1.1 ZUGZWANG SKRIPT.mp3'))); assert.equal(W.get('a').takes.s0[0].file, 'Vocal/SEC. 1.2 ZUGZWANG SKRIPT.mp3'); assert.match(F.url(o.i('a'), W.get('a').takes.s0[0].file), /^zentrale:\/\/werk\/a\/Vocal\/SEC\.%201\.2%20ZUGZWANG/);
  const again = await F.write(o.i('a'), 'Vocal', 'SEC. 1.2 ZUGZWANG SKRIPT.mp3', 'newer'); assert.equal(W.get('a').takes.s0[0].file, 'Vocal/Frühere/SEC. 1.2 ZUGZWANG SKRIPT 1.mp3'); assert.equal(String(await F.read(o.i('a'), again)), 'newer'); F.rename(o.i('a'), [[W.get('a').takes.s0[0].file, again]]); assert.equal(String(await F.read(o.i('a'), again)), 'take0');
  await o.save({ ...o.i('b'), title: 'What If / You: Win?' }); F.make(o.i('b')); assert.ok(has('What If You Win 2')); assert.throws(() => F.path(o.i('a'), '../../x')); assert.throws(() => F.path(o.i('a'), '/etc/passwd')); assert.throws(() => W.get('../x'));
});

/* ---------- conversations ---------- */

const desk = e => ({ pack: { chat: { verpackung: { system: 'Craft.', schema: obj({ title: str('New title') }), context: i => e.facts(i), offer: (i, v) => ({ label: 'Neuer Titel', title: v.title, was: i.title }), snapshot: i => i.title, apply: (i, o) => e.change(i.id, x => { x.title = o.title; }), restore: (i, d) => e.change(i.id, x => { x.title = d; }) } } } });
test('chat: an offer counts only after a yes, and can be taken back', async t => {
  const o = await setup(t, { parts: desk }), C = o.e.chats, l = () => o.e.work.get('a').chats.verpackung || [], done = n => until(() => l().length === n && !o.e.jobs.running('chat'));
  C.send('a', 'verpackung', 'Kürzer bitte'); assert.ok(await done(2)); assert.equal(l()[1].offer.state, 'open'); assert.equal(o.i('a').title, 'Your Life as a Pawn'); const v = await C.take('a', 'verpackung', l()[1].id); assert.equal(o.i('a').title, '(title)'); assert.equal(l()[1].offer.state, 'taken'); assert.equal(await C.take('a', 'verpackung', l()[1].id), null);
  await C.back('a', 'verpackung', v); assert.equal(o.i('a').title, 'Your Life as a Pawn'); assert.equal(l()[1].offer.state, 'open'); assert.equal(o.e.work.get('a').past.verpackung.length, 2); C.drop('a', 'verpackung', l()[1].id); assert.equal(l()[1].offer.state, 'dropped');
  o.f.mode.claudeWait = 60; C.send('a', 'verpackung', 'Gefällt dir das?'); await wait(20); C.send('a', 'verpackung', 'Und das?'); assert.ok(await done(6) || await done(5)); const q = o.f.asked.at(-1); assert.equal(q.task, 'chat:verpackung'); assert.equal(q.messages[0].role, 'user'); assert.match(JSON.stringify(q.messages), /Law of Attraction/); assert.match(JSON.stringify(q.messages), /It was dropped/); assert.ok(!l().at(-1).offer);
  assert.equal(o.said.filter(s => s[0] === 'work').at(-1)[1].id, 'a'); await assert.rejects(C.back('a', 'verpackung', 'nein')); assert.throws(() => C.send('a', 'skript2', 'x'));
});
test('the page can only ask for what is meant for it', async t => {
  const o = await setup(t); for (const [p, w] of [['claude', 'constructor'], ['constructor', 'x'], ['__proto__', 'toString'], ['jobs', 'add'], ['teach', 'propose']]) assert.throws(() => o.e.call(p, w), /Unbekannter Auftrag/);
  o.e.call('work', 'rate', 'a', { step: 'verpackung', ref: 'c1', what: 'Bild', v: -1, note: 'zu bunt' }); o.e.call('work', 'rate', 'a', { step: 'verpackung', ref: 'c1', what: 'Bild', v: 1 }); assert.equal(o.e.work.get('a').rates.length, 1); assert.equal(o.e.call('work', 'get', 'a').rates[0].v, 1); o.e.tick('a', 'idee', 'Quellen geprüft'); assert.equal(o.i('a').tasks.idee[0].done, true);
});
test('a model that does not want the text around gets the text alone', async t => {
  const { e, f } = await setup(t, { mode: { eleven: 'alone' } }), r = await e.eleven.speak({ voice: 'v1', text: 'Now.', before: 'Then.' }); assert.ok(r.bytes.length); await e.eleven.speak({ voice: 'v1', text: 'Later.', before: 'Now.' });
  assert.deepEqual(f.spoken.map(s => [s.text, s.previous_text]), [['Now.', undefined], ['Later.', undefined]]);
});
