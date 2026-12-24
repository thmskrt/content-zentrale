// Claude through the subscription: Claude Code is started, never a key is used, nothing is paid on top, and at the limit it waits
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const { setup, until, item } = require('./mac.js'), { told, clean, Abo } = require('../main/engine/abo.js'), { obj, str, or, list } = require('../main/engine/claude.js').shape;
const SHAPE = obj({ names: list(str('Name')), more: or(str()) }), begin = async (t, o) => { const x = await setup(t, { on: false, ...o }); await x.e.call('abo', 'connect'); x.ask = (what = 'script:x', more) => x.e.writer.ask({ what, messages: 'Hallo', ...more }); return x; };

test('abo: no key and no detour gets through, a conversation becomes one message', () => {
  assert.deepEqual(clean({ PATH: 'a', HOME: 'b', ANTHROPIC_API_KEY: 'x', ANTHROPIC_BASE_URL: 'x', CLAUDE_CODE_USE_BEDROCK: '1', CLAUDECODE: '1', CLAUDE_CONFIG_DIR: 'c' }), { PATH: 'a', HOME: 'b', CLAUDE_CONFIG_DIR: 'c' });
  assert.deepEqual(told('x'), [{ type: 'text', text: 'x' }]); const l = told([{ role: 'user', content: 'Eins' }, { role: 'assistant', content: 'Zwei' }, { role: 'user', content: [{ type: 'text', text: 'Drei', cache_control: {} }] }]).map(b => b.text); assert.deepEqual(l.slice(1), ['The person:', 'Eins', 'You:', 'Zwei', 'Now answer this:', 'Drei']);
  assert.equal(told([{ role: 'user', content: [{ type: 'text', text: '<now>' }, { type: 'text', text: '/model' }] }]).at(-1).text, 'The person writes:\n/model', 'not a command of Claude Code'); assert.equal(told('Und/oder')[0].text, 'Und/oder');
});
test('abo: connecting says what is missing, and it writes from then on', async t => {
  const x = await setup(t, { on: false, mode: { abo: 'out' } }), go = () => x.e.call('abo', 'connect'); await assert.rejects(go(), /noch nicht mit deinem Abo/); assert.match(x.e.abo.state().line, /^'.*claude code' auth login$/); x.f.mode.abo = 'key'; await assert.rejects(go(), /mit einem Schlüssel/); assert.ok(!x.e.abo.on);
  x.f.mode.abo = null; await x.e.call('gemini', 'connect', x.f.GEMINI); assert.equal(x.e.writer.by, 'gemini'); await go(); assert.equal(x.e.writer.by, 'abo'); assert.equal(x.e.writer.search, true); assert.equal(x.e.abo.state().line, null); assert.deepEqual(Object.keys(x.boxes.abo), ['bin', 'plan']);
  x.e.call('writer', 'choose', 'gemini'); assert.equal(x.e.writer.by, 'gemini'); x.e.call('writer', 'choose', 'abo'); x.e.call('abo', 'off'); assert.equal(x.e.writer.by, 'gemini');
  const none = new Abo({ mem: { get: () => ({}), set() {} }, dir: x.dir + '/leer', paths: ['/nirgends/claude'], shell: null }); await assert.rejects(none.connect(), /fehlt noch Claude Code/); assert.match(none.line, /^curl -fsSL https:\/\/claude\.ai\/install\.sh/);
});
test('abo: a question, its shape, its stream, its pictures, a search', async t => {
  process.env.ANTHROPIC_API_KEY = 'nie'; t.after(() => delete process.env.ANTHROPIC_API_KEY); const x = await begin(t); let heard = ''; const r = await x.ask('probe', { system: ['Steady.', null], effort: 'high', onText: s => heard = s }); assert.equal(heard, r.text); assert.equal(r.usd, 0); assert.equal(x.e.claude.spent, 0);
  const q = x.f.asked[0]; assert.equal(q.model, 'opus'); assert.equal(q.effort, 'high'); assert.equal(q.system[0].text, 'Steady.\n\nTASK: probe'); const pic = { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } };
  const v = await x.ask('script:x', { schema: SHAPE, effort: 'low', messages: [{ role: 'user', content: [pic, { type: 'text', text: 'Hm' }] }], onText: s => heard = s }); assert.deepEqual(v.value, { names: ['(names)', '(names)'], more: '(more)' }); assert.deepEqual(JSON.parse(heard), v.value); assert.equal(x.f.asked[1].model, 'sonnet'); assert.deepEqual(x.f.asked[1].messages[0].content[0], pic);
  x.save(item('a', { premise: 'Something is claimed.' })); x.e.call('idea', 'sources', 'a'); assert.ok(await until(() => x.i('a').sources?.length)); assert.ok(x.f.asked.at(-1).search);
});
test('abo: at the limit it waits, also before it would cost something', async t => {
  for (const m of ['full', 'over', 'again']) { const x = await begin(t); x.f.mode.abo = m; await assert.rejects(x.ask(), e => e.kind === 'later' && e.service === 'abo' && /ausgeschöpft/.test(e.message) && e.after > (m === 'again' ? 8e5 : 7e6)); const n = x.f.log.length; await assert.rejects(x.ask(), { kind: 'later' }); assert.equal(x.f.log.length, n, 'it does not go on asking'); assert.ok(x.e.abo.state().until); assert.equal(x.f.asked.length, 0); }
});
test('abo: hiccups, signed out, stopped, and what waited goes on', async t => {
  const x = await begin(t), kind = async m => { x.f.mode.abo = m; return x.ask().then(() => 'fine', e => e.kind); }; assert.equal(await kind('odd'), 'fine'); assert.equal(await kind('down'), 'later'); assert.equal(await kind('refuse'), 'refused'); assert.equal(await kind('expired'), 'login'); assert.equal(x.e.abo.state().trouble.kind, 'login');
  x.e.call('idea', 'titles', 'a'); const job = () => x.e.jobs.list.find(j => j.kind === 'titles'); assert.ok(await until(() => job()?.state === 'needs')); x.f.mode.abo = null; await x.e.call('abo', 'connect'); assert.ok(await until(() => job()?.state === 'ready')); assert.equal(x.e.abo.state().trouble, null);
  x.f.mode.claudeWait = 3000; const s = new AbortController(), p = x.ask('probe', { signal: s.signal }), t0 = Date.now(); setTimeout(() => s.abort(), 300); await assert.rejects(p, { kind: 'stopped' }); assert.ok(Date.now() - t0 < 2000);
  fs.rmSync(x.boxes.abo.bin); x.f.mode.claudeWait = 0; await assert.rejects(x.ask(), /nicht mehr auf diesem Mac/);
});
