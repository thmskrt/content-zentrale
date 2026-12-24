// Step "Idee" on the Mac: proposals, scores, texts, sources, and the way back. Without a window.
const test = require('node:test'), assert = require('node:assert/strict'), { setup, item, until, wait } = require('./mac.js'), { scoreOf, sift, alike } = require('../main/engine/parts/idea.js');
const TICKS = { idee: [{ t: 'Kernfrage in einem Satz', done: false }, { t: 'Quellen geprüft', done: false }], verpackung: [{ t: 'Titel gewählt', done: false }, { t: 'Bild gewählt', done: false }] };
const fresh = (id, o) => item(id, { title: 'Law of Attraction', topic: 'Law of Attraction', titles: ['Law of Attraction'], premise: '', why: '', tasks: structuredClone(TICKS), state: 'idea', ...o });
const tools = o => ({ w: (id = 'a') => o.e.work.get(id), idle: (id = 'a') => until(() => !o.e.jobs.list.some(j => j.item === id && ['waiting', 'running'].includes(j.state))), ask: (what, ...a) => o.e.call('idea', what, ...a), tasks: n => o.f.asked.filter(q => q.task === n), said: q => { const c = q.messages.at(-1).content; return typeof c === 'string' ? c : c[0].text; } });
const raw = (title, o) => ({ title, angle: 'Winkel', curiosity: 80, clarity: 80, fit: 80, ads: 'yes', note: null, say: 'Weil.', premise: 'Darum.', because: 'Weil es so ist.', ...o });

test('score: worked out from the three values, nonsense is thrown out', () => {
  assert.equal(scoreOf({ curiosity: 100, clarity: 0, fit: 0 }), 45); assert.equal(scoreOf({ curiosity: 84, clarity: 92, fit: 80 }), 85); assert.equal(scoreOf({ curiosity: 100, clarity: 100, fit: 100 }), 100);
  assert.ok(alike('How the Law of Attraction Really Works', 'How the law of attraction really works?')); assert.ok(alike('How the Law of Attraction Really Works', 'How the Law of Attraction Actually Works')); assert.ok(!alike('How the Law of Attraction Really Works', 'The Man Who Wished for Nothing')); assert.ok(alike('Über Nacht', 'über  nacht')); assert.ok(!alike('Почему', 'Зачем'));
  const [l, no] = sift([raw('„One Question“', { curiosity: 140, clarity: -3, ads: 'limited' }), raw(' '), raw('x'.repeat(90)), raw('One question?'), raw('Known Title'), raw('A Second Way to See It')], ['Known title']);
  assert.deepEqual(l.map(x => x.title), ['One Question', 'A Second Way to See It']); assert.equal(l[0].curiosity, 100); assert.equal(l[0].clarity, 0); assert.equal(l[0].score, 65); assert.ok(l[0].note); assert.equal(l[1].note, null); assert.equal(no.length, 4);
});

test('one click: a recommendation, two alternatives, both texts, and nothing is taken yet', async t => {
  const o = await setup(t, { items: [fresh('a'), fresh('b', { title: 'Zugzwang', topic: 'Zugzwang', titles: ['Zugzwang'], kind: 'clip' })] }), { w, ask, idle, tasks, said } = tools(o); ask('titles', 'a'); ask('titles', 'b'); ask('titles', 'a'); assert.ok(await idle('a') && await idle('b')); assert.equal(tasks('titles').length, 2, 'two videos at once, one request each');
  const [r] = w().titles; assert.equal(r.topic, 'Law of Attraction'); assert.deepEqual(r.list.map(x => x.title), ['How the Law of Attraction Really Works', 'You Already Attracted This', 'The Man Who Wished for Nothing']); assert.deepEqual(r.list.map(x => x.score), [85, 78, 77]); assert.ok(r.list.every(x => x.score === scoreOf(x)));
  assert.equal(o.i('a').title, 'Law of Attraction'); assert.equal(o.i('a').premise, r.list[0].texts.premise); assert.equal(o.i('a').why, 'Weil man heimlich hofft, dass doch etwas dran ist.'); assert.equal(o.e.jobs.list.find(j => j.item === 'a').state, 'ready'); assert.equal(tasks('idea:sources').length, 0);
  const q = tasks('titles')[0], sys = q.system.map(s => s.text).join('\n'); assert.match(sys, /three different angles/); assert.match(sys, /advertiser rules/); assert.match(sys, /share of watch time/); assert.match(sys, /videos of this channel are in English/); assert.equal(q.output_config.effort, 'high'); assert.match(said(q), /Topic: Law of Attraction/); assert.ok(!/^Title:/m.test(said(q)), 'a topic is not passed off as a title'); assert.match(said(tasks('titles')[1]), /upright/);
});

test('taking a title brings its texts, changing one\'s mind costs nothing, and there is a way back', async t => {
  const o = await setup(t, { items: [fresh('a')] }), { w, ask, idle, tasks } = tools(o); ask('titles', 'a'); await idle(); const [a, b, c] = w().titles[0].list;
  const v = ask('take', 'a', b.id); assert.equal(o.i('a').title, b.title); assert.deepEqual(o.i('a').titles, [b.title], 'the topic is no variant'); assert.equal(o.i('a').topic, 'Law of Attraction'); assert.equal(o.i('a').premise, b.texts.premise); assert.equal(o.i('a').tasks.verpackung[0].done, true); assert.equal(o.i('a').tasks.idee[0].done, true); assert.equal(o.i('a').tasks.idee[1].done, false, 'only the person can check the sources');
  assert.equal(ask('take', 'a', b.id), null); await o.e.call('work', 'back', 'a', 'idee', v); const i = o.i('a'); assert.equal(i.title, 'Law of Attraction'); assert.deepEqual(i.titles, ['Law of Attraction']); assert.equal(i.premise, a.texts.premise); assert.equal(i.tasks.verpackung[0].done, false); assert.equal(w().idea.took, null);
  await idle(); const n = o.f.asked.length; ask('take', 'a', a.id); ask('take', 'a', c.id); assert.equal(o.i('a').why, c.texts.why); assert.deepEqual(o.i('a').titles, [a.title, c.title]); await idle(); assert.equal(tasks('titles').length, 1); assert.ok(o.f.asked.filter(q => q.task !== 'idea:potential').length <= n + 1, 'only the search for sources asked again'); assert.throws(() => ask('take', 'a', 'gibtesnicht'), /nicht mehr/);
  await o.save({ ...o.i('a'), title: a.title }); assert.equal(o.i('a').premise, a.texts.premise, 'chosen among the variants, its texts come along'); assert.equal(w().idea.took, a.id);
});

test('what the person has written is never touched, the new text waits below it', async t => {
  const o = await setup(t, { items: [fresh('a', { premise: 'Mein eigener Satz.' })] }), { w, ask, idle } = tools(o); ask('titles', 'a'); await idle(); const [a, b] = w().titles[0].list; assert.equal(o.i('a').premise, 'Mein eigener Satz.'); assert.equal(o.i('a').why, a.texts.why); assert.deepEqual(w().idea.offers, {}); assert.match(JSON.stringify(o.f.asked[0].messages), /Mein eigener Satz.*It is settled/s);
  ask('take', 'a', b.id); assert.equal(o.i('a').premise, 'Mein eigener Satz.'); assert.equal(o.i('a').why, b.texts.why); assert.equal(w().idea.offers.premise.text, b.texts.premise); ask('take', 'a', a.id); assert.equal(w().idea.offers.premise.text, a.texts.premise); assert.equal(ask('offer', 'a', 'premise', false), null); assert.equal(o.i('a').premise, 'Mein eigener Satz.'); assert.ok(!w().idea.offers.premise);
  ask('take', 'a', b.id); const v = ask('offer', 'a', 'premise', true); assert.equal(o.i('a').premise, b.texts.premise); await o.e.call('work', 'back', 'a', 'idee', v); assert.equal(o.i('a').premise, 'Mein eigener Satz.'); assert.equal(w().idea.offers.premise.text, b.texts.premise);
  await o.save({ ...o.i('a'), why: b.texts.why + ' Und mehr.' }); ask('take', 'a', a.id); assert.equal(o.i('a').why, b.texts.why + ' Und mehr.', 'one changed word makes it his own'); assert.equal(w().idea.offers.why.text, a.texts.why);
});

test('again: new angles, the old ones stay, a thumb down is heard', async t => {
  const o = await setup(t, { items: [fresh('a')] }), { w, ask, idle, tasks, said } = tools(o); ask('titles', 'a'); await idle(); const [a, b] = w().titles[0].list; o.e.call('work', 'rate', 'a', { step: 'idee', ref: b.id, what: 'Titel', v: -1, note: 'zu reißerisch' }); o.e.call('work', 'rate', 'a', { step: 'idee', ref: a.id, what: 'Titel', v: 1 });
  ask('titles', 'a'); await idle(); assert.equal(w().titles.length, 2); const all = w().titles.flatMap(r => r.list.map(x => x.title)); assert.equal(new Set(all).size, 6); assert.deepEqual(w().titles[0].list.map(x => x.ads), ['yes', 'yes', 'no'], 'what earns nothing is not recommended'); assert.equal(o.i('a').premise, w().titles[0].list[0].texts.premise, 'nothing taken yet, so the texts go with the new recommendation');
  const q = said(tasks('titles')[1]); assert.match(q, /"You Already Attracted This" \(Du steckst mittendrin\): disliked, because: zu reißerisch/); assert.match(q, /"How the Law of Attraction Really Works".*: liked/); assert.ok(!q.includes(a.texts.premise), 'its own last text does not steer it');
  // the fourth time the stand-in only repeats itself: that is noticed, asked once more, and said
  ask('titles', 'a'); await idle(); assert.equal(tasks('titles').length, 3); assert.equal(w().titles.length, 3); ask('titles', 'a'); await idle(); assert.equal(tasks('titles').length, 5); assert.equal(o.e.jobs.list.find(j => j.kind === 'titles').state, 'error'); assert.equal(w().titles.length, 3); assert.match(said(tasks('titles')[4]), /is too close to/);
});

test('the evidence: a few strong videos of others, the channel\'s own with numbers', async t => {
  const day = n => new Date(Date.now() - n * 864e5).toISOString(), on = (id, title, views, more) => fresh(id, { title, state: 'online', posts: [{ ch: 'yt', at: day(20), views, ctr: 5.2, hold: 48.2, ...more }] });
  const o = await setup(t, { items: [fresh('a'), on('x', 'Your Life as a Pawn', 5210), on('y', 'One question', 40210, { ctr: null }), fresh('p', { title: 'Three Doors', state: 'work' }), on('s', 'A Short', 9, {})] }), { ask, idle, tasks, said } = tools(o); await o.save({ ...o.i('s'), kind: 'clip' });
  o.data.save('channels', 'k', { id: 'k', p: 'yt', own: false, name: 'Quiet', usual: 1000 }); o.e.seen = () => ({ radar: [{ id: 'r1', ch: 'k', title: 'The Attraction Nobody Explains', at: day(9), views: 7200 }], numbers: { watched: { k: { usual: 2000, videos: [{ vid: '1', title: 'Your Life as a Shadow', at: day(8), views: 30000 }, { vid: '2', title: 'Just a Normal Upload', at: day(8), views: 2100 }] } } }, found: { found: [{ id: 'n', usual: 5000, videos: [{ vid: '3', title: 'Cheap Pasta in Ten Minutes', at: day(4), views: 900000 }, { vid: '4', title: 'Attraction Is a Filter', at: day(4), views: 21000 }] }] } });
  ask('titles', 'a'); await idle(); const q = said(tasks('titles')[0]), part = n => new RegExp(`<${n}>([\\s\\S]*)</${n}>`).exec(q)?.[1] || ''; assert.match(part('strong_elsewhere'), /"Attraction Is a Filter": 4\.2 times/); assert.match(part('strong_elsewhere'), /"The Attraction Nobody Explains": 3\.6 times/); assert.match(part('strong_elsewhere'), /"Your Life as a Shadow": 15 times/); assert.ok(!/Pasta|Normal/.test(q));
  assert.match(part('own_videos'), /"One question": 40,210 views, 48 % of it watched\n- "Your Life as a Pawn": 5,210 views, 5\.2 % clicked/); assert.ok(!q.includes('A Short')); assert.match(part('planned'), /Three Doors/); assert.equal(part('sparked_by'), '');
  o.data.save('radar', 'r9', { id: 'r9', ch: 'k', title: 'The Wish That Ruined Him', at: day(3), views: 812000 }); await o.save(fresh('q', { title: 'Wishes', topic: 'Wishes', titles: ['Wishes'], from: 'r9' })); ask('titles', 'q'); await idle('q'); assert.match(said(tasks('titles')[1]), /<sparked_by>[\s\S]*"The Wish That Ruined Him" by Quiet, 812,000 views/);
});

test('texts for one field, and what an own title means', async t => {
  const o = await setup(t, { items: [fresh('a', { title: 'My Own Title', titles: ['My Own Title'] })] }), { w, ask, idle, tasks, said } = tools(o); ask('words', 'a', 'why'); await idle(); assert.match(o.i('a').why, /^Weil/); assert.equal(o.i('a').premise, ''); assert.match(said(tasks('idea:words')[0]), /Title: My Own Title/); assert.equal(o.e.jobs.list.filter(j => j.kind !== 'pots').length, 0, 'done and gone');
  ask('words', 'a', 'premise'); await idle(); assert.match(o.i('a').premise, /genau zu diesem Titel/); await o.save({ ...o.i('a'), premise: 'Von mir.' }); ask('words', 'a', 'premise'); await idle(); assert.equal(o.i('a').premise, 'Von mir.'); assert.match(w().idea.offers.premise.text, /genau zu diesem Titel/); assert.throws(() => ask('words', 'a', 'title'), /Unbekannt/);
  ask('titles', 'a'); await idle(); assert.match(said(tasks('titles')[0]), /The title there is by the person/); assert.equal(o.i('a').title, 'My Own Title'); const x = w().titles[0].list[0]; ask('take', 'a', x.id); assert.deepEqual(o.i('a').titles, ['My Own Title', x.title], 'his own stays as a variant');
});

test('older entries: the title is the topic, and stays a variant', async t => {
  const o = await setup(t, { items: [fresh('a', { topic: undefined, title: 'Karma' , titles: ['Karma'] })] }), { w, ask, idle } = tools(o); ask('titles', 'a'); await idle(); assert.ok(o.i('a').premise); ask('take', 'a', w().titles[0].list[0].id); assert.equal(o.i('a').topic, 'Karma'); assert.deepEqual(o.i('a').titles, ['Karma', w().titles[0].list[0].title]);
  await o.save(fresh('leer', { topic: '', title: '' })); assert.throws(() => ask('titles', 'leer'), /Thema/); assert.throws(() => ask('titles', 'weg'), /nicht mehr/);
});

test('sources: only what the search has really found, and what was thrown out stays out', async t => {
  const o = await setup(t, { items: [fresh('a')] }), { w, ask, idle, tasks, said } = tools(o); ask('titles', 'a'); await idle(); ask('take', 'a', w().titles[0].list[0].id); assert.ok(await until(() => o.i('a').sources?.length)); await idle(); const s = o.i('a').sources; assert.deepEqual(s.map(x => new URL(x.url).hostname), ['plato.stanford.edu', 'en.wikipedia.org']); assert.deepEqual(Object.keys(s[0]), ['claim', 'title', 'url']); assert.equal(s[0].title, 'Selective attention');
  assert.match(w().idea.doubt.text, /nicht belegt/); assert.match(o.e.facts(o.i('a')), /Sources:\n- Aufmerksamkeit .*plato/); const q = tasks('idea:sources')[0]; assert.equal(q.tools[0].max_uses, 4);
  await o.save({ ...o.i('a'), sources: [s[0]] }); ask('sources', 'a'); await idle(); assert.equal(o.i('a').sources.length, 1); assert.match(said(tasks('idea:sources')[1]), /<removed>[\s\S]*wikipedia/); assert.equal(w().idea.none, true); ask('take', 'a', w().titles[0].list[1].id); await idle(); assert.equal(tasks('idea:sources').length, 2, 'by itself only once');
});

test('a restart loses nothing and pays nothing twice, no connection waits', async t => {
  const o = await setup(t, { items: [fresh('a')] }), { w, ask, idle } = tools(o); ask('titles', 'a'); await idle(); ask('take', 'a', w().titles[0].list[2].id); await idle(); await still(o); await wait(60); const job = o.e.jobs.list.find(j => j.kind === 'titles'), before = structuredClone(w()); o.e.jobs.put(job.id, { state: 'waiting' }); await wait(60); o.e.end();
  const p = await setup(t, { dir: o.dir }), T = tools(p); p.e.start(); await T.idle(); await wait(30); assert.equal(p.f.asked.length, 0); assert.deepEqual(T.w().titles, before.titles); assert.equal(T.w().idea.took, before.idea.took); T.ask('take', 'a', T.w().titles[0].list[0].id); assert.equal(p.i('a').premise, before.titles[0].list[0].texts.premise, 'still known as the engine\'s own text');
  p.e.claude.disconnect(); T.ask('titles', 'a'); assert.ok(await until(() => p.e.jobs.list.some(j => j.kind === 'titles' && j.state === 'needs' && j.error.kind === 'login'))); await p.e.call('claude', 'connect', p.f.CLAUDE); assert.ok(await until(() => T.w().titles.length === 2), 'goes on by itself once connected');
});

test('quitting while it thinks: the search goes on after the next start', async t => {
  const o = await setup(t, { items: [fresh('a')], mode: { claudeWait: 400 } }); o.e.call('idea', 'titles', 'a'); assert.ok(await until(() => o.f.asked.length)); o.e.end(); await wait(40);
  const p = await setup(t, { dir: o.dir }), T = tools(p); assert.equal(p.e.jobs.list.length, 1); p.e.start(); assert.ok(await until(() => T.w().titles?.length === 1)); assert.equal(p.i('a').premise, T.w().titles[0].list[0].texts.premise);
});

/* ---------- the potential ---------- */

const judged = f => f.asked.filter(q => q.task === 'idea:potential'), text = q => { const c = q.messages.at(-1).content; return typeof c === 'string' ? c : c[0].text; }, still = o => until(() => !o.e.jobs.list.some(j => j.kind === 'pots'));
test('potential: all ideas in one small request, only what is new or has changed is asked again', async t => {
  const o = await setup(t, { items: [fresh('a', { title: 'One Door', titles: ['One Door'] }), fresh('b', { title: 'The Town Where Nobody Can Lie', from: 'r1' }), fresh('c', { title: 'In Work', state: 'work' })], on: false });
  o.e.start(); await wait(80); assert.equal(o.e.jobs.list.length, 0, 'nobody writes, nothing waits'); assert.equal(o.i('a').pot, undefined);
  await o.e.call('claude', 'connect', o.f.CLAUDE); assert.ok(await until(() => o.i('a').pot && o.i('b').pot)); assert.ok(await still(o)); assert.equal(judged(o.f).length, 1); const q = judged(o.f)[0]; assert.equal(q.output_config.effort, 'low'); assert.ok(!/In Work/.test(text(q).split('Judge')[0].replace(/<planned>[^]*/, '')));
  assert.deepEqual([o.i('a').pot.v, o.i('b').pot.v], [48, 69], 'the answers came in another order, each finds its idea'); assert.ok(o.i('a').pot.why && o.i('a').pot.at && o.i('a').pot.by === 'engine'); assert.equal(o.i('c').pot, undefined);
  await o.save({ ...o.i('a'), note: 'x', why: 'Weil.' }); await wait(120); assert.equal(judged(o.f).length, 1, 'a note changes nothing');
  o.save({ ...o.i('a'), title: 'One Door Too M' }); await o.save({ ...o.i('a'), title: 'One Door Too Many' }); assert.ok(await until(() => o.i('a').pot.v === 57)); await still(o); assert.equal(judged(o.f).length, 2, 'typing is asked for once'); assert.ok(!/Nobody Can Lie"?\n/.test(text(judged(o.f)[1]).match(/<idea[^]*<\/idea>/)[0]), 'only the one that changed');
  const n = judged(o.f).length; o.e.moved(); await wait(80); assert.equal(judged(o.f).length, n);
});
test('potential: nonsense is not shown and not asked for over and over, the value of the radar only stands in', async t => {
  const pot = { v: 77, why: 'Wert aus dem Radar.', at: 1, by: 'radar' }, o = await setup(t, { items: [fresh('a', { title: 'Nonsense' }), fresh('b', { title: 'From the Radar', pot })] }); o.e.start();
  assert.ok(await until(() => o.i('b').pot.by === 'engine')); await still(o); await wait(80); assert.equal(o.i('b').pot.v, 54); assert.equal(o.i('a').pot, undefined); assert.equal(judged(o.f).length, 1);
});
test('potential: what goes wrong is not reported and leaves the value of the radar', async t => {
  const pot = { v: 77, why: 'Wert aus dem Radar.', at: 1, by: 'radar' }, o = await setup(t, { items: [fresh('b', { title: 'From the Radar', pot })] }); o.f.mode.claude = 'money'; o.e.start(); await wait(150); assert.ok(await still(o)); assert.deepEqual(o.i('b').pot, pot);
  o.f.mode.claude = null; await o.save(fresh('n', { title: 'Another One' })); assert.ok(await until(() => o.i('b').pot.by === 'engine' && o.i('n').pot), 'the next change tries again');
});
test('a hidden channel is no example', async t => {
  const day = n => new Date(Date.now() - n * 864e5).toISOString(), o = await setup(t, { items: [fresh('a')] }), { ask, idle, tasks, said } = tools(o); for (const [id, mute] of [['k', null], ['m', day(1)]]) o.data.save('channels', id, { id, p: 'yt', own: false, name: id, usual: 1000, ...(mute && { mute }) });
  o.e.seen = () => ({ radar: [{ id: 'r1', ch: 'k', title: 'The Attraction Nobody Explains', at: day(9), views: 7200 }, { id: 'r2', ch: 'm', title: 'Attraction Is a Trap', at: day(9), views: 9200 }], numbers: {} }); ask('titles', 'a'); await idle(); const q = said(tasks('titles')[0]); assert.match(q, /Nobody Explains/); assert.ok(!q.includes('Is a Trap'));
});
