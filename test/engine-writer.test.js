// Google writes, free of charge: which model for what, what happens when the day is used up, and the choice between Google and Claude
const test = require('node:test'), assert = require('node:assert');
const { setup, item, until, wait } = require('./mac.js'), { wayOf, WAYS, fits } = require('../main/engine/writer.js'), { newDay } = require('../main/engine/gemini.js'), { obj, str, list, or, one } = require('../main/engine/claude.js').shape;
const H = 'gemini-4-hydrogen', E = 'gemini-helium', F = 'gemini-3.8-flash', SHAPE = obj({ kind: one(['a', 'b']), names: list(str('Name')), more: or(str()) });
const begin = async (t, o) => { const x = await setup(t, { on: false, ...o }); await x.e.gemini.connect(x.f.GEMINI); x.ask = (what = 'titles:x', more) => x.e.writer.ask({ what, messages: 'Hallo', ...more }); x.models = () => x.f.asked.map(a => a.model); return x; };

test('writer: the best model for what the audience gets, the others for the rest', () => {
  for (const w of ['titles', 'script:plan', 'script:write', 'script:check', 'probe', 'thumbnail', 'description']) assert.equal(wayOf(w, 'high'), WAYS.text, w); assert.equal(wayOf('chat:skript', 'medium')[0], H);
  assert.equal(wayOf('scenes:write', 'medium')[0], E); assert.equal(wayOf('thumbnail check', 'low')[0], F); assert.ok(!WAYS.text.includes('gemini-3.5-flash-lite'), 'a script waits rather than being written by the weakest');
  assert.ok(fits({ kind: 'a', names: [], more: null, extra: 1 }, SHAPE)); assert.ok(!fits({ kind: 'c', names: [], more: null }, SHAPE)); assert.ok(!fits({ kind: 'a', names: [] }, SHAPE));
});
test('writer: a question to Google, its form, its stream, no costs', async t => {
  const x = await begin(t); let heard = ''; const r = await x.ask('probe', { system: ['Steady.', null, 'Style.'], onText: s => heard = s }); assert.equal(heard, r.text); assert.equal(r.usd, 0); assert.ok(!/Thinking/.test(r.text)); assert.equal(x.e.claude.spent, 0);
  const q = x.f.asked[0]; assert.equal(q.model, H); assert.equal(q.effort, 'MEDIUM'); assert.deepEqual(q.system.map(s => s.text), ['Steady.', 'Style.', 'TASK: probe']); assert.equal(x.e.gemini.state().used[H], 1);
  const pic = { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } }, v = await x.ask('shape', { schema: SHAPE, effort: 'low', messages: [{ role: 'user', content: [pic, { type: 'text', text: 'Hm' }] }, { role: 'assistant', content: 'Ja' }, { role: 'user', content: 'Und?' }] });
  assert.deepEqual(v.value, { kind: 'a', names: ['(names)', '(names)'], more: '(more)' }); assert.deepEqual(x.f.asked[1].messages.map(m => m.role), ['user', 'assistant', 'user']); assert.equal(x.f.asked[1].messages[0].content[0].source.mimeType, 'image/jpeg');
  await x.ask('script:plan', { effort: 'high' }); assert.equal(x.f.asked.at(-1).effort, 'XHIGH'); await x.ask('scenes:plan', { effort: 'high' }); assert.equal(x.f.asked.at(-1).effort, 'HIGH'); assert.ok(!x.f.log.some(l => l.includes(x.f.GEMINI)));
});
test('writer: hiccups', async t => {
  const x = await begin(t), kind = async m => { x.f.mode.text = m; return x.ask('script:x', { schema: SHAPE }).then(() => 'fine', e => `${e.kind} ${e.service}`); };
  for (const m of ['minute', 'shape', 'complex']) { const n = x.models().length; assert.equal(await kind(m), 'fine', m); assert.ok(x.models().slice(n).every(y => y === H), m); } x.f.mode.text = null;
  assert.equal(await kind('busy'), 'fine'); assert.equal(x.models().at(-1), E, 'somebody else helps out'); assert.equal(await kind('odd'), 'fine'); assert.equal(await kind('cut'), 'refused gemini'); assert.equal(await kind('refuse'), 'refused gemini'); assert.equal(x.e.gemini.state().trouble, null);
  x.f.mode.claudeWait = 500; const s = new AbortController(), p = x.ask('probe', { signal: s.signal }); setTimeout(() => s.abort(), 40); await assert.rejects(p, e => e.kind === 'stopped');
});
test('writer: the day is used up, first the next model, then tomorrow', async t => {
  const x = await begin(t, { mode: { textLeft: { [H]: 1, [E]: 1, [F]: 0 } } }); await x.ask('probe'); await x.ask('probe'); assert.deepEqual(x.models(), [H, E]); assert.equal(x.e.gemini.state().limit[H], 20);
  await assert.rejects(x.ask('probe'), e => e.kind === 'later' && /Texte.*für heute aufgebraucht/.test(e.message) && Math.abs(e.after - (newDay(Date.now()) - Date.now())) < 5000); const n = x.f.log.length; await assert.rejects(x.ask('probe')); assert.equal(x.f.log.length, n, 'and it does not go on asking');
  await x.ask('chat:x', { schema: obj({ text: str(), offer: or(str()), rule: or(str()) }) }); assert.equal(x.models().at(-1), 'gemini-3.6-flash', 'a conversation goes on'); assert.equal(x.e.gemini.state().trouble, null);
});
test('writer: Google before Claude, the person decides otherwise, a key taken away', async t => {
  const x = await setup(t, { on: false }), w = x.e.writer; assert.equal(w.on, false); assert.equal(w.by, 'gemini'); await assert.rejects(w.ask({ what: 'probe', messages: 'x' }), e => e.kind === 'login' && e.service === 'gemini');
  await x.e.call('claude', 'connect', x.f.CLAUDE); assert.equal(w.by, 'claude'); assert.equal(w.search, true); await x.e.call('gemini', 'connect', x.f.GEMINI); assert.equal(w.by, 'gemini'); assert.equal(w.search, false); assert.throws(() => x.e.call('idea', 'sources', 'a'), /nur Claude/);
  x.e.call('writer', 'choose', 'claude'); await w.ask({ what: 'probe', messages: 'x' }); assert.equal(x.f.asked.at(-1).model, 'claude-opus-5-6'); assert.throws(() => x.e.call('writer', 'choose', 'mem')); x.e.call('claude', 'off'); assert.equal(w.by, 'gemini'); assert.ok(w.on);
});
test('writer: what waited for Claude goes on with Google', async t => {
  const x = await setup(t, { on: false }); await x.e.call('claude', 'connect', x.f.CLAUDE); x.f.mode.claude = 'money'; x.e.call('idea', 'titles', 'a'); const job = () => x.e.jobs.list.find(j => j.kind === 'titles'); assert.ok(await until(() => job()?.state === 'needs')); assert.equal(job().error.service, 'claude');
  await x.e.call('gemini', 'connect', x.f.GEMINI); assert.ok(await until(() => job()?.state === 'ready')); assert.equal(x.f.asked.at(-1).by, 'google'); assert.ok(x.e.work.get('a').titles.length); await wait(5);
});

test('a refusal without a known reason may be about one model only: the next one writes', async t => {
  const x = await begin(t); Object.assign(x.f.mode, { barred: 'The caller does not have permission', barredFor: 'gemini-4-hydrogen' }); await x.ask(); assert.equal(x.models().at(-1), 'gemini-helium'); assert.equal(x.e.gemini.state().trouble, null);
  Object.assign(x.f.mode, { barred: 'Your project has been denied access.', barredFor: null }); const n = x.f.asked.length; await assert.rejects(x.ask(), e => e.kind === 'login' && /Projekt gesperrt/.test(e.message)); assert.equal(x.f.asked.length, n);
});
